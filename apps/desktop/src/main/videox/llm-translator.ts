import {
  batches,
  parseSummary,
  parseTranslation,
  summaryPrompt,
  translationPrompt,
  type GlossaryTerm,
  type SubtitleCue,
  type TranslationLangConfig,
  type VideoSummary,
  type VideoXSettings,
} from "@snap/core";

export function endpoint(base: string) {
  const url = new URL(base);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    )
  )
    throw new Error("服务地址须使用 HTTPS 或本机 HTTP");
  return url.href.replace(/\/+$/, "");
}
async function complete(
  settings: VideoXSettings,
  key: string,
  prompt: string,
  signal: AbortSignal,
) {
  const { provider, model, baseUrl } = settings;
  const anthropic = provider === "Anthropic";
  if (!model.trim()) throw new Error("请先配置模型");
  if (!key && provider !== "Ollama" && provider !== "Custom")
    throw new Error("请先在设置中填写 API Key");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (anthropic) {
    headers["x-api-key"] = key;
    headers["anthropic-version"] = "2023-06-01";
  } else if (key) headers.Authorization = "Bearer " + key;
  const response = await fetch(
    endpoint(baseUrl) + (anthropic ? "/messages" : "/chat/completions"),
    {
      method: "POST",
      headers,
      signal,
      redirect: "error",
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        ...(anthropic ? { max_tokens: 4096 } : {}),
        ...(provider === "Ollama" ? { think: false } : {}),
      }),
    },
  );
  const body = await response.text();
  const safe = key ? body.replaceAll(key, "[已隐藏]") : body;
  if (!response.ok) throw new Error("HTTP " + response.status + " " + safe.slice(0, 1000));
  const data = JSON.parse(safe);
  const content = anthropic
    ? data.content?.find((block: { type: string }) => block.type === "text")?.text
    : data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim())
    throw new Error("模型未返回文本 " + safe.slice(0, 500));
  return content;
}
export async function testConnection(settings: VideoXSettings, key: string, signal: AbortSignal) {
  await complete(settings, key, "Reply with OK.", signal);
}
export async function listOllamaModels(baseUrl: string, signal?: AbortSignal): Promise<string[]> {
  const root = endpoint(baseUrl).replace(/\/v1$/i, "");
  const res = await fetch(root + "/api/tags", { signal, redirect: "error" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { models?: Array<{ name?: string; model?: string }> };
  const names = (data.models ?? [])
    .map((m) => m.name || m.model || "")
    .filter((n): n is string => Boolean(n));
  return [...new Set(names)];
}
export async function summarizeVideo(
  title: string,
  cues: readonly SubtitleCue[],
  settings: VideoXSettings,
  key: string,
  signal: AbortSignal,
): Promise<VideoSummary> {
  if (!cues.length) throw new Error("当前视频没有字幕内容可供总结");
  const raw = await complete(
    settings,
    key,
    summaryPrompt(title, cues, settings.targetLang),
    signal,
  );
  return parseSummary(raw);
}
async function translateGroup(
  batch: ReturnType<typeof batches>[number],
  terms: GlossaryTerm[],
  settings: VideoXSettings,
  key: string,
  signal: AbortSignal,
  lang?: TranslationLangConfig,
): Promise<Map<number, string>> {
  signal.throwIfAborted();
  const effectiveLang: TranslationLangConfig = {
    sourceLang: lang?.sourceLang ?? settings.sourceLang,
    targetLang: lang?.targetLang ?? settings.targetLang,
  };
  const raw = await complete(settings, key, translationPrompt(batch, terms, effectiveLang), signal);
  try {
    return parseTranslation(raw, batch.items);
  } catch (err) {
    signal.throwIfAborted();
    if (batch.items.length === 1) {
      const single = raw
        .replace(/<think>[\s\S]*?<\/think>/gi, "")
        .trim()
        .replace(/^```(?:json)?\s*|\s*```$/gi, "")
        .replace(/^\d+\s*[.:：|\t]\s*/, "")
        .trim();
      if (single) return new Map([[batch.items[0]!.id, single]]);
      throw err;
    }
    const mid = Math.ceil(batch.items.length / 2);
    const left = await translateGroup(
      { items: batch.items.slice(0, mid), context: batch.context },
      terms,
      settings,
      key,
      signal,
      effectiveLang,
    );
    const right = await translateGroup(
      { items: batch.items.slice(mid), context: batch.items.slice(Math.max(0, mid - 3), mid) },
      terms,
      settings,
      key,
      signal,
      effectiveLang,
    );
    for (const [k, v] of right) left.set(k, v);
    return left;
  }
}

export async function translate(
  cues: SubtitleCue[],
  ids: Set<number> | undefined,
  terms: GlossaryTerm[],
  settings: VideoXSettings,
  key: string,
  signal: AbortSignal,
  writing: (ids: number[]) => void,
  save: (progress: number, remaining: number[]) => Promise<void>,
  lang?: TranslationLangConfig,
) {
  const groups = batches(cues, settings.batchSize, ids);
  if (!groups.length) throw new Error("没有需要翻译的字幕");
  for (const [i, batch] of groups.entries()) {
    signal.throwIfAborted();
    if (batch.items.some((c) => !c.en.trim())) throw new Error("所选字幕缺少原文");
    writing(batch.items.map((c) => c.id));
    const translations = await translateGroup(batch, terms, settings, key, signal, lang);
    signal.throwIfAborted();
    for (const cue of batch.items) {
      cue.zh = translations.get(cue.id)!;
      cue.status = "machine";
    }
    await save(
      (100 * (i + 1)) / groups.length,
      groups.slice(i + 1).flatMap((b) => b.items.map((c) => c.id)),
    );
  }
}

import {
  DEFAULT_SOURCE_LANG,
  DEFAULT_TARGET_LANG,
  TRANSLATION_LANGUAGES,
  type GlossaryTerm,
  type SubtitleCue,
  type TranslationSourceLang,
  type TranslationTargetLang,
  type VideoChapter,
  type VideoSummary,
} from "./types";

const TRAD_ZH_CHARS = /[這為說國會時來對們還個麼沒讓經點與從後進過關問開體學動發實當機業頭]/g;
const SIMP_ZH_CHARS = /[这为说国会时来对们还个么没让经点与从后进过关问开体学动发实当机业头]/g;

export function detectSubtitleLanguage(
  cues: readonly Pick<SubtitleCue, "en">[],
): TranslationTargetLang | undefined {
  let sample = "";
  for (const cue of cues) {
    const text = cue.en.trim();
    if (!text) continue;
    sample += (sample ? " " : "") + text;
    if (sample.length >= 4000) break;
  }
  const cleaned = sample.replace(/https?:\/\/\S+/gi, "").trim();
  if (!cleaned) return undefined;

  const count = (re: RegExp) => cleaned.match(re)?.length ?? 0;
  const kana = count(/[\u3040-\u30ff\u31f0-\u31ff]/g);
  const hangul = count(/[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/g);
  const cyrillic = count(/[\u0400-\u04ff]/g);
  const arabic = count(/[\u0600-\u06ff]/g);
  const cjk = count(/[\u4e00-\u9fff]/g);
  const latin = count(/[A-Za-zÀ-ÖØ-öø-ÿ]/g);

  if (kana >= 2 || (kana > 0 && kana + cjk > latin)) return "ja";
  if (hangul >= 2 || (hangul > 0 && hangul >= cjk && hangul >= latin)) return "ko";
  if (cyrillic >= 3 && cyrillic >= latin) return "ru";
  if (arabic >= 3 && arabic >= latin) return "ar";
  if (cjk >= 3 && cjk >= latin * 0.4) {
    const trad = count(TRAD_ZH_CHARS);
    const simp = count(SIMP_ZH_CHARS);
    return trad >= 2 && trad > simp * 1.5 ? "zh-TW" : "zh-CN";
  }
  if (latin >= 6) {
    const scores: Array<[TranslationTargetLang, number]> = [
      [
        "fr",
        count(/[àâçéèêëîïôùûüœ]/gi) * 2 +
          count(/\b(le|la|les|des|est|une|que|dans|pour|avec|nous|vous|c'est)\b/gi),
      ],
      [
        "de",
        count(/[äöüß]/gi) * 3 +
          count(/\b(der|die|das|und|ist|nicht|ein|eine|ich|wir|mit|für|auf)\b/gi),
      ],
      [
        "es",
        count(/[ñ¿¡]/gi) * 4 +
          count(/[áéíóú]/gi) * 1.5 +
          count(/\b(el|la|los|las|que|por|para|con|una|como|pero|más|está)\b/gi),
      ],
      [
        "pt",
        count(/[ãõ]/gi) * 4 +
          count(/[çêôáéíóú]/gi) * 1.5 +
          count(/\b(não|para|com|uma|como|mais|está|você|isso|também)\b/gi),
      ],
      ["en", count(/\b(the|and|that|with|for|this|you|are|from|have|not|but|what|they)\b/gi)],
    ];
    scores.sort((a, b) => b[1] - a[1]);
    const [bestLang, bestScore] = scores[0]!;
    if (
      bestLang !== "en" &&
      bestScore >= 4 &&
      bestScore > (scores.find((s) => s[0] === "en")?.[1] ?? 0) * 1.5
    ) {
      return bestLang;
    }
    return "en";
  }
  return undefined;
}
export function batches(cues: readonly SubtitleCue[], size = 25, ids?: ReadonlySet<number>) {
  if (!Number.isSafeInteger(size) || size < 1) throw new Error("批量句数须为正整数");
  const selected = cues.filter((c) => (ids ? ids.has(c.id) : c.status !== "reviewed"));
  const result = [];
  for (let i = 0; i < selected.length; i += size) {
    const items = selected.slice(i, i + size),
      start = cues.indexOf(items[0]!);
    result.push({ items, context: cues.slice(Math.max(0, start - 3), start) });
  }
  return result;
}
export interface TranslationLangConfig {
  sourceLang?: TranslationSourceLang;
  targetLang?: TranslationTargetLang;
}

export function translationPrompt(
  batch: ReturnType<typeof batches>[number],
  terms: readonly GlossaryTerm[],
  lang?: TranslationLangConfig,
) {
  const sourceLang = lang?.sourceLang ?? DEFAULT_SOURCE_LANG;
  const targetLang = lang?.targetLang ?? DEFAULT_TARGET_LANG;
  const targetMeta =
    TRANSLATION_LANGUAGES.find((l) => l.code === targetLang) ?? TRANSLATION_LANGUAGES[0];
  const sourceMeta =
    sourceLang === "auto" ? undefined : TRANSLATION_LANGUAGES.find((l) => l.code === sourceLang);
  const intro = sourceMeta
    ? `将下面每行${sourceMeta.label}字幕翻译为自然地道的${targetMeta.promptName}。`
    : `自动识别下面每行字幕的源语言，并将其翻译为自然地道的${targetMeta.promptName}。`;
  const parts: string[] = [
    `${intro}每行必须严格保留开头的编号和英文冒号（例如 ${batch.items[0]?.id ?? 1}: 译文），一共 ${batch.items.length} 行，不要合并、不要漏行、不要输出额外说明。`,
  ];
  if (terms.length) {
    parts.push("术语表：" + terms.map(({ source, target }) => `${source}=${target}`).join("，"));
  }
  if (batch.context.length) {
    parts.push(
      "前文参考（仅作语境参考，不要输出）：\n" +
        batch.context.map(({ en, zh }) => (zh ? `${en} -> ${zh}` : en)).join("\n"),
    );
  }
  parts.push(
    "待翻译字幕：\n" +
      batch.items.map(({ id, en }) => `${id}: ${en.replace(/\s+/g, " ").trim()}`).join("\n"),
  );
  return parts.join("\n\n");
}
export function parseTranslation(raw: string, items: readonly Pick<SubtitleCue, "id">[]) {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim()
    .replace(/^```(?:json)?\s*|\s*```$/gi, "")
    .trim();
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const numbered = lines.filter((l) => /^\d+\s*[.:：|\t]/.test(l));
  const jsonSlice =
    cleaned.includes("[") && cleaned.includes("]")
      ? cleaned.slice(cleaned.indexOf("["), cleaned.lastIndexOf("]") + 1)
      : cleaned;
  const data: unknown =
    numbered.length > 0 && numbered.length >= lines.length / 2
      ? numbered.map((l) => {
          const m = /^(\d+)\s*[.:：|\t]\s*(.*)$/.exec(l);
          return { id: Number(m?.[1]), zh: m?.[2] ?? "" };
        })
      : JSON.parse(jsonSlice);
  if (!Array.isArray(data) || data.length !== items.length)
    throw new Error("翻译返回条数与原文不符");
  const out = new Map<number, string>();
  for (const row of data) {
    const text =
      row && typeof row === "object" ? (row.zh ?? row.text ?? row.translation) : undefined;
    if (
      !row ||
      !Number.isInteger(row.id) ||
      typeof text !== "string" ||
      !text.trim() ||
      out.has(row.id)
    )
      throw new Error("译文为空或编号无效");
    out.set(row.id, text.trim());
  }
  if (items.some((c) => !out.has(c.id))) throw new Error("译文编号不匹配");
  return out;
}

function formatSec(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function summaryPrompt(
  title: string,
  cues: readonly SubtitleCue[],
  targetLang: TranslationTargetLang = DEFAULT_TARGET_LANG,
): string {
  const targetMeta =
    TRANSLATION_LANGUAGES.find((l) => l.code === targetLang) ?? TRANSLATION_LANGUAGES[0];
  const maxChars = 11000;
  const stride = Math.max(1, Math.ceil(cues.length / 260));
  const transcript: string[] = [];
  let used = 0;
  for (let i = 0; i < cues.length; i += stride) {
    const c = cues[i]!;
    const body = (c.zh.trim() || c.en.trim()).replace(/\s+/g, " ");
    if (!body) continue;
    const line = `[${Math.floor(c.start)}s / ${formatSec(c.start)}] ${body}`;
    if (used + line.length > maxChars) break;
    transcript.push(line);
    used += line.length + 1;
  }
  return [
    `根据下面的带时间戳视频字幕，用简洁自然的${targetMeta.promptName}生成视频总结与章节目录。`,
    '仅返回一个 JSON 对象，格式严格如下：{"overview":"2-3句总结","takeaways":["要点1","要点2","要点3"],"chapters":[{"startSec":0,"title":"章节标题","summary":"一句话概述"}]}',
    "要求：chapters 按时间升序，给出 3 到 8 个主要章节；startSec 必须是整数秒数；不要输出 Markdown 代码块以外的多余说明。",
    `视频标题：${title}`,
    "字幕内容：\n" + transcript.join("\n"),
  ].join("\n\n");
}

export function parseSummary(raw: string): VideoSummary {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim()
    .replace(/^```(?:json)?\s*|\s*```$/gi, "")
    .trim();
  const slice = (
    cleaned.includes("{") && cleaned.includes("}")
      ? cleaned.slice(cleaned.indexOf("{"), cleaned.lastIndexOf("}") + 1)
      : cleaned
  ).replace(/,\s*([}\]])/g, "$1");
  const parsed = JSON.parse(slice) as {
    overview?: unknown;
    takeaways?: unknown;
    chapters?: unknown;
  };
  const overview = typeof parsed.overview === "string" ? parsed.overview.trim() : "";
  if (!overview) throw new Error("模型未返回有效的内容概览");
  const takeaways = Array.isArray(parsed.takeaways)
    ? parsed.takeaways
        .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
        .map((x) => x.trim())
    : [];
  const chapters: VideoChapter[] = Array.isArray(parsed.chapters)
    ? parsed.chapters
        .map((ch) => {
          if (!ch || typeof ch !== "object") return null;
          const obj = ch as Record<string, unknown>;
          const startSec = Math.max(0, Math.floor(Number(obj.startSec) || 0));
          const title = typeof obj.title === "string" ? obj.title.trim() : "";
          const summary = typeof obj.summary === "string" ? obj.summary.trim() : "";
          return title ? { startSec, title, summary } : null;
        })
        .filter((x): x is VideoChapter => x !== null)
        .toSorted((a, b) => a.startSec - b.startSec)
    : [];
  return { overview, takeaways, chapters, generatedAt: Date.now() };
}

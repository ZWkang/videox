import {
  CheckCircle2Icon,
  CircleDashedIcon,
  ExternalLinkIcon,
  FolderOpenIcon,
  LayoutGridIcon,
  ListIcon,
  PlayIcon,
  PlusIcon,
  RotateCwIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { ExportFormat, VideoTask, VideoXSettings, VideoXSnapshot } from "@snap/core";
import { Btn, Field, Group, IconBtn, Radio, Seg, Toolbar } from "@snap/design/pages/videox/app/kit";
import { cn } from "../../../../../../packages/design/src/lib/utils";
import {
  durationShort,
  EXPORT_META,
  inputCls,
  LabeledSelect,
  poster,
  send,
  SOURCE_LANG_OPTS,
  TARGET_LANG_OPTS,
} from "./common";
import { Options } from "./downloads";

const PROVIDER_DEFAULTS: Record<VideoXSettings["provider"], { baseUrl: string; model: string }> = {
  DeepSeek: { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  OpenAI: { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  Ollama: { baseUrl: "http://127.0.0.1:11434/v1", model: "qwen2.5:7b" },
  Anthropic: { baseUrl: "https://api.anthropic.com/v1", model: "claude-3-5-sonnet-latest" },
  Custom: { baseUrl: "", model: "" },
};

const PROVIDER_OPTS = [
  { value: "DeepSeek", label: "DeepSeek" },
  { value: "OpenAI", label: "OpenAI" },
  { value: "Anthropic", label: "Claude (Anthropic)" },
  { value: "Ollama", label: "Ollama（本地）" },
  { value: "Custom", label: "自定义 OpenAI 兼容" },
] as const;

const TOOL_LABELS: Record<string, string> = {
  "yt-dlp": "yt-dlp 视频下载引擎",
  ffmpeg: "FFmpeg 音视频封装",
  ffprobe: "FFprobe 媒体探测",
  mlx_whisper: "mlx-whisper 本地转写",
  whisper: "Whisper 本地转写",
};

export function LibraryView({
  items,
  onPlay,
  onSubtitles,
}: {
  items: VideoTask[];
  onPlay: (id: string) => void;
  onSubtitles: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"全部" | "有字幕" | "无字幕">("全部");
  const [grid, setGrid] = useState(true);
  const [confirmDelId, setConfirmDelId] = useState<string | null>(null);

  const shown = items.filter(
    (t) =>
      t.title.toLowerCase().includes(query.toLowerCase()) &&
      (filter === "全部" || (filter === "有字幕") === t.count > 0),
  );

  return (
    <>
      <Toolbar>
        <label className="flex h-7 w-[210px] items-center gap-2 rounded-(--r) bg-(--field) px-2.5 ring-1 ring-(--hair) focus-within:ring-(--accent)">
          <SearchIcon className="size-3.5 shrink-0 text-(--fg)/40" />
          <input
            placeholder="搜索视频标题"
            className="h-full flex-1 bg-transparent text-[12px] text-(--fg) outline-none placeholder:text-(--fg)/35"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="ml-1 w-[190px]">
          <Seg
            full
            value={filter}
            options={["全部", "有字幕", "无字幕"] as const}
            onChange={setFilter}
          />
        </div>
        <span className="ml-auto text-[11.5px] text-(--fg)/45 tabular-nums">
          {shown.length} 个视频
        </span>
        <IconBtn
          icon={LayoutGridIcon}
          label="网格视图"
          active={grid}
          onClick={() => setGrid(true)}
        />
        <IconBtn icon={ListIcon} label="列表视图" active={!grid} onClick={() => setGrid(false)} />
        <Btn primary onClick={() => void send({ type: "importVideo" })}>
          <PlusIcon className="size-3.5" />
          导入视频
        </Btn>
      </Toolbar>

      <div className="min-h-0 flex-1 overflow-y-auto p-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {shown.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <p className="text-[13.5px] font-medium text-(--fg)/75">
              {items.length ? "没有匹配的视频" : "本地媒体库还是空的"}
            </p>
            <p className="text-[12px] text-(--fg)/45">
              {items.length
                ? "试试换个关键词或切换筛选条件"
                : "下载完成的视频会自动收纳到这里，也可以直接导入本地视频"}
            </p>
            {!items.length ? (
              <Btn primary onClick={() => void send({ type: "importVideo" })}>
                <PlusIcon className="size-3.5" />
                导入本地视频
              </Btn>
            ) : null}
          </div>
        ) : grid ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-x-4 gap-y-5">
            {shown.map((t) => {
              const hasBilingual = t.count > 0 && (t.translated ?? 0) > 0;
              const confirming = confirmDelId === t.id;
              return (
                <article
                  key={t.id}
                  className="group flex min-w-0 flex-col"
                  onDoubleClick={() => onSubtitles(t.id)}
                >
                  <button
                    type="button"
                    onClick={() => onSubtitles(t.id)}
                    className="relative aspect-video w-full overflow-hidden rounded-xl bg-black text-left shadow-sm outline-none ring-1 ring-(--hair) transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-lg group-hover:ring-(--accent)/45"
                  >
                    <img
                      src={poster(t.id)}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all group-hover:bg-black/30 group-hover:opacity-100">
                      <span className="flex size-10 items-center justify-center rounded-full bg-black/65 text-white ring-1 ring-white/20 backdrop-blur-md">
                        <PlayIcon className="size-4 fill-current pl-0.5" />
                      </span>
                    </span>
                    <span className="absolute right-2 bottom-2 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[10.5px] text-white/95 tabular-nums backdrop-blur-xs">
                      {durationShort(t.meta?.duration ?? 0)}
                    </span>
                    <span
                      className={cn(
                        "absolute top-2 left-2 rounded-md px-2 py-0.5 text-[10.5px] font-medium tabular-nums ring-1 ring-white/10 backdrop-blur-md",
                        t.state === "translating" || t.state === "extracting_subs"
                          ? "bg-black/70 text-(--accent)"
                          : hasBilingual
                            ? "bg-black/65 text-(--ok)"
                            : "bg-black/65 text-white/90",
                      )}
                    >
                      {t.state === "extracting_subs"
                        ? "生成字幕中…"
                        : t.state === "translating"
                          ? `翻译中 ${t.translated ?? 0}/${t.count}`
                          : t.count > 0
                            ? hasBilingual
                              ? "双语字幕"
                              : "原文字幕"
                            : "无字幕"}
                    </span>
                  </button>

                  <div className="mt-2 flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSubtitles(t.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="line-clamp-1 text-[13px] font-medium text-(--fg) group-hover:text-(--accent-text)">
                        {t.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-(--fg)/45 tabular-nums">
                        {t.meta
                          ? `${t.meta.width}×${t.meta.height} · ${(t.meta.size / 1048576).toFixed(1)} MB`
                          : ""}
                      </p>
                    </button>

                    <div
                      className={cn(
                        "flex shrink-0 items-center gap-1 transition-opacity",
                        confirming ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                      )}
                    >
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDelId(null);
                              void send({ type: "delete", id: t.id }, "已从媒体库移除");
                            }}
                            className="vx-press flex h-7 items-center rounded-(--r) bg-[#D13A30] px-2.5 text-[12px] font-medium whitespace-nowrap text-white shadow-[0_1px_1.5px_rgba(209,58,48,0.2)] transition-colors hover:bg-[#BC3229] dark:bg-[#DC443A] dark:hover:bg-[#E65248]"
                          >
                            移除
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelId(null)}
                            className="vx-press flex h-7 items-center rounded-(--r) bg-(--btn) px-2 text-[12px] font-medium whitespace-nowrap text-(--fg)/75 transition-colors hover:bg-(--btn-hover) hover:text-(--fg)"
                          >
                            取消
                          </button>
                        </>
                      ) : (
                        <>
                          <IconBtn
                            icon={ExternalLinkIcon}
                            label="弹出独立窗口播放"
                            onClick={() => onPlay(t.id)}
                          />
                          <IconBtn
                            icon={FolderOpenIcon}
                            label="在访达中显示"
                            onClick={() => void send({ type: "revealInFinder", id: t.id })}
                          />
                          <IconBtn
                            icon={Trash2Icon}
                            label="从媒体库移除"
                            onClick={() => setConfirmDelId(t.id)}
                          />
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}

            <button
              type="button"
              onClick={() => void send({ type: "importVideo" })}
              className="flex aspect-video flex-col items-center justify-center gap-1.5 rounded-(--r-lg) text-(--fg)/40 ring-1 ring-(--hair) transition-colors hover:bg-(--well) hover:text-(--fg)/75"
            >
              <PlusIcon className="size-5" strokeWidth={1.6} />
              <span className="text-[12px]">导入本地视频</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {shown.map((t) => (
              <div
                key={t.id}
                onDoubleClick={() => onSubtitles(t.id)}
                className="group flex items-center gap-3 rounded-(--r) px-3 py-2 transition-colors hover:bg-(--well)"
              >
                <img
                  src={poster(t.id)}
                  alt=""
                  loading="lazy"
                  className="aspect-video w-20 shrink-0 rounded-(--r-sm) bg-black object-cover"
                />
                <button
                  type="button"
                  onClick={() => onSubtitles(t.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-[13px] font-medium text-(--fg) group-hover:text-(--accent-text)">
                    {t.title}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-(--fg)/45 tabular-nums">
                    {durationShort(t.meta?.duration ?? 0)} ·{" "}
                    {t.meta ? `${t.meta.width}×${t.meta.height}` : ""} ·{" "}
                    {t.count > 0
                      ? (t.translated ?? 0) > 0
                        ? `双语字幕 (${t.count} 句)`
                        : `原文字幕 (${t.count} 句)`
                      : "无字幕"}
                  </p>
                </button>
                <IconBtn icon={PlayIcon} label="内嵌播放与字幕" onClick={() => onSubtitles(t.id)} />
                <IconBtn
                  icon={ExternalLinkIcon}
                  label="弹出独立窗口播放"
                  onClick={() => onPlay(t.id)}
                />
                <IconBtn
                  icon={FolderOpenIcon}
                  label="在访达中显示"
                  onClick={() => void send({ type: "revealInFinder", id: t.id })}
                />
                <IconBtn
                  icon={Trash2Icon}
                  label="从媒体库移除"
                  onClick={() => void send({ type: "delete", id: t.id }, "已从媒体库移除")}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

const updateSettings = (settings: Partial<VideoXSettings>) =>
  void send({ type: "settings", settings });

function ModelsSection({ value }: { value: VideoXSettings }) {
  const [provider, setProvider] = useState(value.provider);
  const [baseUrl, setBaseUrl] = useState(value.baseUrl);
  const [model, setModel] = useState(value.model);
  const [batchSize, setBatchSize] = useState(String(value.batchSize));
  const [key, setKey] = useState<string | undefined>(undefined);
  const [testing, setTesting] = useState(false);
  const [ollamaList, setOllamaList] = useState<string[]>([]);
  const [loadingOllama, setLoadingOllama] = useState(false);

  const changed = provider !== value.provider || baseUrl !== value.baseUrl;

  const refreshOllama = useCallback(async (url: string) => {
    setLoadingOllama(true);
    try {
      const list = await window.videox.ollamaModels(url);
      setOllamaList(list);
    } catch {
      setOllamaList([]);
    } finally {
      setLoadingOllama(false);
    }
  }, []);

  useEffect(() => {
    if (provider === "Ollama") {
      void refreshOllama(baseUrl || "http://127.0.0.1:11434/v1");
    }
  }, [provider, baseUrl, refreshOllama]);

  function onProviderChange(next: VideoXSettings["provider"]) {
    setProvider(next);
    const preset = PROVIDER_DEFAULTS[next];
    if (preset.baseUrl) setBaseUrl(preset.baseUrl);
    if (preset.model) setModel(preset.model);
  }

  async function save(runTest: boolean) {
    const parsedBatch = Math.max(5, Math.min(50, Number(batchSize) || 25));
    const ok = await send(
      {
        type: "settings",
        settings: {
          provider,
          baseUrl: baseUrl.trim(),
          model: model.trim(),
          batchSize: parsedBatch,
        },
        key,
      },
      runTest ? undefined : "翻译配置已保存",
    );
    if (!ok) return;
    setKey(undefined);
    if (runTest) {
      setTesting(true);
      try {
        await send({ type: "testConnection" });
      } finally {
        setTesting(false);
      }
    }
  }

  return (
    <Group title="大模型翻译引擎">
      <Field label="服务商">
        <LabeledSelect value={provider} options={PROVIDER_OPTS} onChange={onProviderChange} />
      </Field>
      <Field label="接口地址">
        <input
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder="https://api.deepseek.com/v1"
          className={inputCls + " flex-1 font-mono"}
        />
      </Field>
      <Field label="模型名">
        {provider === "Ollama" && ollamaList.length > 0 ? (
          <>
            <LabeledSelect
              value={ollamaList.includes(model) ? model : ollamaList[0]!}
              options={ollamaList.map((m) => ({ value: m, label: m }))}
              onChange={setModel}
            />
            <IconBtn
              label={loadingOllama ? "刷新中…" : "刷新本机 Ollama 模型列表"}
              icon={RotateCwIcon}
              onClick={() => void refreshOllama(baseUrl)}
            />
          </>
        ) : (
          <>
            <input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="deepseek-chat"
              className={inputCls + " flex-1 font-mono"}
            />
            {provider === "Ollama" ? (
              <IconBtn
                label="检测本机 Ollama 模型"
                icon={RotateCwIcon}
                onClick={() => void refreshOllama(baseUrl)}
              />
            ) : null}
          </>
        )}
      </Field>
      <Field label="API Key">
        <input
          type="password"
          value={key ?? ""}
          onChange={(e) => setKey(e.target.value)}
          placeholder={
            value.hasApiKey
              ? `已保存 (${value.keyPreview})，留空保持不变`
              : provider === "Ollama"
                ? "本地 Ollama 可留空"
                : "输入 API Key"
          }
          className={inputCls + " flex-1 font-mono"}
        />
      </Field>
      <Field label="每批句数" hint="滑动窗口">
        <input
          type="number"
          min={5}
          max={50}
          value={batchSize}
          onChange={(e) => setBatchSize(e.target.value)}
          className={inputCls + " w-20 font-mono tabular-nums"}
        />
      </Field>
      <p className="mt-2.5 text-[11.5px] leading-relaxed text-(--fg)/45">
        {changed
          ? "切换服务商或地址后，保存时会自动清除旧密钥。"
          : "密钥通过 macOS 系统钥匙串加密保存，绝不以明文写入本地配置。"}
      </p>
      <div className="mt-3.5 flex gap-2">
        <Btn primary onClick={() => void save(false)}>
          保存配置
        </Btn>
        <Btn onClick={() => void save(true)}>{testing ? "测试中…" : "保存并测试连通性"}</Btn>
      </div>
    </Group>
  );
}

const SETTINGS_TABS = ["通用", "下载", "翻译引擎", "导出", "存储与清理", "本地工具"] as const;

function formatDiskBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  if (bytes >= 1073741824) return `${(bytes / 1073741824).toFixed(2)} GB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export function SettingsView({ data }: { data: VideoXSnapshot }) {
  const { settings: s, capabilities: c, tasks } = data;
  const [tab, setTab] = useState<(typeof SETTINGS_TABS)[number]>("下载");
  const [installingAsr, setInstallingAsr] = useState(false);
  const [cleaning, setCleaning] = useState<string | null>(null);

  const totalVideoBytes = tasks.reduce((sum, t) => sum + (t.meta?.size ?? 0), 0);
  const completedCount = tasks.filter((t) => Boolean(t.meta && t.revision)).length;
  const failedCount = tasks.filter((t) => t.state === "error" || t.state === "cancelled").length;

  async function runCleanup(scope: "failed" | "posters" | "missing") {
    if (cleaning) return;
    setCleaning(scope);
    try {
      await send({ type: "cleanup", scope });
    } finally {
      setCleaning(null);
    }
  }

  return (
    <div className="flex min-h-0 flex-1">
      <nav className="w-[176px] shrink-0 border-r border-(--line) bg-(--panel) p-2">
        {SETTINGS_TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              "flex h-7 w-full items-center rounded-(--r) px-2.5 text-left text-[12.5px] transition-colors",
              tab === t
                ? "bg-(--sel) font-medium text-(--fg)"
                : "text-(--fg)/65 hover:bg-(--fg)/[0.04] hover:text-(--fg)",
            )}
          >
            {t}
          </button>
        ))}
      </nav>

      <div className="min-h-0 flex-1 overflow-y-auto p-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="mx-auto max-w-[540px] overflow-hidden rounded-(--r-lg) bg-(--panel) ring-1 ring-(--hair)">
          {tab === "通用" ? (
            <Group title="界面外观">
              <Field label="主题模式">
                <div className="w-40">
                  <Seg
                    full
                    options={["深色", "浅色"] as const}
                    value={s.appearance === "dark" ? "深色" : "浅色"}
                    onChange={(v) =>
                      updateSettings({ appearance: v === "深色" ? "dark" : "light" })
                    }
                  />
                </div>
              </Field>
            </Group>
          ) : null}

          {tab === "下载" ? (
            <Group title="默认下载与鉴权">
              <Field label="保存目录">
                <span
                  className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-(--fg)/70"
                  title={s.downloadDir}
                >
                  {s.downloadDir}
                </span>
                <Btn onClick={() => void send({ type: "chooseDownloadDir" })}>更改</Btn>
              </Field>
              <Options value={s} change={updateSettings} />
            </Group>
          ) : null}

          {tab === "翻译引擎" ? (
            <>
              <Group title="默认翻译语言">
                <Field label="源语言">
                  <LabeledSelect
                    value={s.sourceLang}
                    options={SOURCE_LANG_OPTS}
                    onChange={(sourceLang) => updateSettings({ sourceLang })}
                  />
                </Field>
                <Field label="目标语言">
                  <LabeledSelect
                    value={s.targetLang}
                    options={TARGET_LANG_OPTS}
                    onChange={(targetLang) => updateSettings({ targetLang })}
                  />
                </Field>
                <p className="mt-2 text-[11.5px] leading-relaxed text-(--fg)/45">
                  默认开启源语言自动识别，支持定向翻译为多国语言；也可在编辑器或下载任务中单独指定。
                </p>
              </Group>
              <ModelsSection value={s} />
            </>
          ) : null}

          {tab === "导出" ? (
            <Group title="默认导出方式">
              <div className="flex flex-col gap-1" role="radiogroup">
                {EXPORT_META.map((item) => (
                  <Radio
                    key={item.id}
                    checked={s.exportFormat === item.id}
                    onSelect={() => updateSettings({ exportFormat: item.id as ExportFormat })}
                    hint={item.hint}
                  >
                    {item.title}
                  </Radio>
                ))}
              </div>
            </Group>
          ) : null}

          {tab === "存储与清理" ? (
            <>
              <Group
                title="本地存储概览"
                action={
                  <Btn onClick={() => void send({ type: "openDownloadDir" })}>
                    <FolderOpenIcon className="size-3.5" />
                    打开下载目录
                  </Btn>
                }
              >
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-(--r) bg-(--well) px-3 py-2.5">
                    <p className="text-[11px] text-(--fg)/45">已收录视频</p>
                    <p className="mt-1 text-[15px] font-semibold text-(--fg) tabular-nums">
                      {completedCount} 个
                    </p>
                  </div>
                  <div className="rounded-(--r) bg-(--well) px-3 py-2.5">
                    <p className="text-[11px] text-(--fg)/45">视频占用空间</p>
                    <p className="mt-1 text-[15px] font-semibold text-(--fg) tabular-nums">
                      {formatDiskBytes(totalVideoBytes)}
                    </p>
                  </div>
                  <div className="rounded-(--r) bg-(--well) px-3 py-2.5">
                    <p className="text-[11px] text-(--fg)/45">失败 / 已取消</p>
                    <p className="mt-1 text-[15px] font-semibold text-(--fg) tabular-nums">
                      {failedCount} 条
                    </p>
                  </div>
                </div>
                <p
                  className="mt-2.5 truncate font-mono text-[11px] text-(--fg)/40"
                  title={s.downloadDir}
                >
                  目录：{s.downloadDir}
                </p>
              </Group>

              <Group title="安全清理">
                <div className="divide-y divide-(--hair)">
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-(--fg)">清理失败与已取消任务</p>
                      <p className="mt-0.5 text-[11px] text-(--fg)/45">
                        移除下载队列中的失败或已取消记录（不删除任何本地视频）
                      </p>
                    </div>
                    <Btn onClick={() => void runCleanup("failed")}>
                      {cleaning === "failed" ? "清理中…" : `清理 (${failedCount})`}
                    </Btn>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-(--fg)">清理封面缩略图缓存</p>
                      <p className="mt-0.5 text-[11px] text-(--fg)/45">
                        释放本地缓存的视频封面图，浏览媒体库时会自动重新生成
                      </p>
                    </div>
                    <Btn onClick={() => void runCleanup("posters")}>
                      {cleaning === "posters" ? "清理中…" : "清空缓存"}
                    </Btn>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-(--fg)">清理失效媒体记录</p>
                      <p className="mt-0.5 text-[11px] text-(--fg)/45">
                        自动检测并移除本地文件已被移动或手动删除的媒体库条目
                      </p>
                    </div>
                    <Btn onClick={() => void runCleanup("missing")}>
                      {cleaning === "missing" ? "扫描中…" : "扫描清理"}
                    </Btn>
                  </div>
                </div>
              </Group>
            </>
          ) : null}

          {tab === "本地工具" ? (
            <Group
              title="本机运行环境"
              action={
                <Btn onClick={() => void send({ type: "refresh" }, "已重新检测本地工具")}>
                  <RotateCwIcon className="size-3.5" />
                  重新检测
                </Btn>
              }
            >
              <div className="divide-y divide-(--hair)">
                {Object.entries(c).map(([name, b]) => (
                  <div key={name} className="flex items-center justify-between gap-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-(--fg)">
                        {TOOL_LABELS[name] ?? name}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-(--fg)/40">
                        {b.path ?? "未在系统路径中找到"}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "flex shrink-0 items-center gap-1.5 text-[11.5px] tabular-nums",
                        b.path ? "text-(--ok)" : "text-(--fg)/40",
                      )}
                    >
                      {b.path ? (
                        <CheckCircle2Icon className="size-3.5" />
                      ) : (
                        <CircleDashedIcon className="size-3.5" />
                      )}
                      {b.version ?? "未安装"}
                    </span>
                  </div>
                ))}
              </div>
              {!c.mlx_whisper.path ? (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-(--r) bg-(--well) px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-(--fg)">需要离线转写无字幕视频？</p>
                    <p className="mt-0.5 text-[11px] text-(--fg)/45">
                      一键为 Apple Silicon 安装 mlx-whisper（首次运行自动拉取模型）
                    </p>
                  </div>
                  <Btn
                    primary
                    onClick={async () => {
                      if (installingAsr) return;
                      setInstallingAsr(true);
                      try {
                        await send({ type: "installMlxWhisper" });
                      } finally {
                        setInstallingAsr(false);
                      }
                    }}
                  >
                    {installingAsr ? "安装中…" : "一键安装"}
                  </Btn>
                </div>
              ) : null}
              <p className="mt-3 text-[11.5px] leading-relaxed text-(--fg)/45">
                MP4 硬字幕烧录：
                {c.ffmpeg.libass
                  ? "系统 FFmpeg 已内置 libass"
                  : c.ffmpeg.burnPath
                    ? "已自动启用内置 libass 烧录模块"
                    : "缺少 libass，暂仅支持 MKV/SRT/ASS"}
              </p>
            </Group>
          ) : null}
        </div>
      </div>
    </div>
  );
}

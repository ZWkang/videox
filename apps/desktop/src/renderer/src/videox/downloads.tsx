import {
  ClipboardPasteIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FilmIcon,
  FolderOpenIcon,
  FolderUpIcon,
  KeyRoundIcon,
  Link2Icon,
  Loader2Icon,
  PauseIcon,
  PlayIcon,
  RotateCwIcon,
  SlidersHorizontalIcon,
  SubtitlesIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_SOURCE_LANG,
  DEFAULT_TARGET_LANG,
  type DownloadOptions,
  type ProbeResult,
  type VideoTask,
  type VideoXSnapshot,
} from "@snap/core";
import { Btn, Field, IconBtn, Seg, Toggle } from "@snap/design/pages/videox/app/kit";
import { cn } from "../../../../../../packages/design/src/lib/utils";
import {
  active,
  durationShort,
  formatError,
  inputCls,
  LabeledSelect,
  notice,
  poster,
  send,
  SOURCE_LANG_OPTS,
  TARGET_LANG_OPTS,
} from "./common";

function extractUrls(raw: string): string[] {
  const matches = raw.match(/https?:\/\/[^\s"'<>]+/gi);
  if (matches?.length) return matches;
  return raw.trim().split(/\s+/).filter(Boolean);
}

type QueueFilter = "全部" | "进行中" | "已完成" | "失败";

const STATE_LABELS: Record<VideoTask["state"], string> = {
  queued: "排队中",
  downloading: "下载中",
  extracting_subs: "生成字幕",
  translating: "翻译中",
  done: "已完成",
  error: "失败",
  cancelled: "已取消",
};

const QUALITY_OPTS = [
  { value: "best", label: "最佳画质" },
  { value: "2160", label: "4K · 2160p" },
  { value: "1440", label: "2K · 1440p" },
  { value: "1080", label: "1080p 高清" },
  { value: "720", label: "720p 标清" },
  { value: "480", label: "480p 流畅" },
  { value: "360", label: "360p 极速" },
] as const;

const FORMAT_OPTS = [
  { value: "mp4", label: "MP4" },
  { value: "mkv", label: "MKV" },
] as const;

const BROWSER_OPTS = [
  { value: "chrome", label: "Chrome" },
  { value: "safari", label: "Safari" },
  { value: "firefox", label: "Firefox" },
  { value: "arc", label: "Arc" },
] as const;

const ASR_OPTS = [
  { value: "off", label: "仅原生字幕" },
  { value: "mlx_whisper", label: "mlx-whisper" },
  { value: "whisper", label: "Whisper CLI" },
] as const;

function formatSize(bytes?: number) {
  if (!bytes || bytes <= 0) return "";
  if (bytes >= 1073741824) return `${(bytes / 1073741824).toFixed(2)} GB`;
  return `${(bytes / 1048576).toFixed(0)} MB`;
}

export function Options({
  value,
  change,
}: {
  value: DownloadOptions;
  change: (p: Partial<DownloadOptions>) => void;
}) {
  return (
    <>
      <Field label="画质">
        <LabeledSelect
          value={value.quality}
          options={QUALITY_OPTS}
          onChange={(quality) => change({ quality })}
        />
      </Field>
      <Field label="封装格式">
        <LabeledSelect
          value={value.format}
          options={FORMAT_OPTS}
          onChange={(format) => change({ format })}
        />
      </Field>
      <Field label="登录凭证">
        <Toggle checked={value.cookies} onChange={(cookies) => change({ cookies })} />
        <span className="text-[11.5px] text-(--fg)/45">读取浏览器 Cookies</span>
      </Field>
      {value.cookies ? (
        <Field label="浏览器">
          <LabeledSelect
            value={value.browser}
            options={BROWSER_OPTS}
            onChange={(browser) => change({ browser })}
          />
        </Field>
      ) : null}
      <Field label="自动翻译">
        <Toggle
          checked={value.autoTranslate}
          onChange={(autoTranslate) => change({ autoTranslate })}
        />
        <span className="text-[11.5px] text-(--fg)/45">下载完立即翻译字幕</span>
      </Field>
      {value.autoTranslate ? (
        <>
          <Field label="源语言">
            <LabeledSelect
              value={value.sourceLang ?? DEFAULT_SOURCE_LANG}
              options={SOURCE_LANG_OPTS}
              onChange={(sourceLang) => change({ sourceLang })}
            />
          </Field>
          <Field label="目标语言">
            <LabeledSelect
              value={value.targetLang ?? DEFAULT_TARGET_LANG}
              options={TARGET_LANG_OPTS}
              onChange={(targetLang) => change({ targetLang })}
            />
          </Field>
        </>
      ) : null}
      <Field label="语音识别">
        <LabeledSelect value={value.asr} options={ASR_OPTS} onChange={(asr) => change({ asr })} />
      </Field>
      <Field label="代理地址">
        <input
          value={value.proxy ?? ""}
          onChange={(e) => change({ proxy: e.target.value })}
          placeholder="如 http://127.0.0.1:7890（留空走系统默认）"
          className={cn(inputCls, "w-full font-mono")}
        />
      </Field>
    </>
  );
}

export function DownloadsView({
  data,
  onPlay,
  onSubtitles,
}: {
  data: VideoXSnapshot;
  onPlay: (id: string) => void;
  onSubtitles: (id: string) => void;
}) {
  const { tasks, settings, capabilities } = data;
  const [text, setText] = useState("");
  const [filter, setFilter] = useState<QueueFilter>("全部");
  const [opts, setOpts] = useState<DownloadOptions>(settings);
  const [showMoreOpts, setShowMoreOpts] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [probing, setProbing] = useState(false);
  const [probed, setProbed] = useState<ProbeResult | null>(null);
  const [pickedQuality, setPickedQuality] = useState<DownloadOptions["quality"]>(settings.quality);

  const visibleTasks = useMemo(() => {
    if (filter === "进行中") return tasks.filter((t) => active(t) || t.paused);
    if (filter === "已完成") return tasks.filter((t) => t.state === "done");
    if (filter === "失败") return tasks.filter((t) => t.state === "error");
    return tasks;
  }, [tasks, filter]);

  // Silently probe single valid URL in the background without blocking direct download
  useEffect(() => {
    const urls = extractUrls(text);
    if (urls.length !== 1 || !/^https?:\/\/.+\..+/i.test(urls[0]!)) {
      setProbed(null);
      setProbing(false);
      return;
    }
    const targetUrl = urls[0]!;
    if (probed?.url === targetUrl) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setProbing(true);
      void window.videox
        .probe(targetUrl, opts)
        .then((res) => {
          if (cancelled) return;
          setProbed(res);
          const preferred =
            res.formats.find((f) => f.quality === opts.quality)?.quality ??
            res.formats[0]?.quality ??
            "best";
          setPickedQuality(preferred);
        })
        .catch(() => {
          // Silent on background probe failure; user can still click Download directly
        })
        .finally(() => {
          if (!cancelled) setProbing(false);
        });
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [opts, probed?.url, text]);

  async function add(customQuality?: DownloadOptions["quality"]) {
    const urls = probed ? [probed.url] : extractUrls(text);
    if (!urls.length) return;
    const quality = customQuality ?? (probed ? pickedQuality : opts.quality);
    const finalOpts = { ...opts, quality };
    if (await send({ type: "addUrls", options: finalOpts, urls })) {
      setText("");
      setProbed(null);
    }
  }

  const hasText = text.trim().length > 0;
  const hasAdvancedOpts = opts.cookies || opts.asr !== "off" || Boolean(opts.proxy?.trim());

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-(--bg)">
      {/* Focused Hero Download Composer */}
      <div className="shrink-0 border-b border-(--hair) bg-(--bar)/50 px-6 pt-3.5 pb-2.5">
        <div className="mx-auto max-w-[920px]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-[10px] bg-(--field) pr-1 pl-3 ring-1 ring-(--hair) transition-all focus-within:ring-2 focus-within:ring-(--accent)/70">
              {probing ? (
                <Loader2Icon className="size-4 shrink-0 animate-spin text-(--accent-text)" />
              ) : (
                <Link2Icon className="size-4 shrink-0 text-(--fg)/40" />
              )}
              <input
                value={text}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void add();
                  }
                }}
                onChange={(e) => {
                  setText(e.target.value);
                  if (!e.target.value.trim()) setProbed(null);
                }}
                placeholder="粘贴 YouTube、X (Twitter)、Instagram 等视频链接，回车直接下载…"
                className="h-full flex-1 bg-transparent text-[13px] text-(--fg) outline-none placeholder:text-(--fg)/35"
              />
              {hasText ? (
                <button
                  type="button"
                  onClick={() => {
                    setText("");
                    setProbed(null);
                  }}
                  className="flex h-7 shrink-0 items-center gap-1 rounded-(--r) px-2 text-[12px] text-(--fg)/55 transition-colors hover:bg-(--btn) hover:text-(--fg)"
                >
                  <XIcon className="size-3.5" />
                  清空
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void window.videox.pasteClipboard().then(setText).catch(notice)}
                  className="flex h-7 shrink-0 items-center gap-1 rounded-(--r) px-2 text-[12px] text-(--fg)/55 transition-colors hover:bg-(--btn) hover:text-(--fg)"
                >
                  <ClipboardPasteIcon className="size-3.5" />
                  粘贴
                </button>
              )}
              <span className="h-4 w-px shrink-0 bg-(--hair)" />
              <Btn
                primary
                className={cn(
                  "h-8 rounded-[7px] px-3.5 transition-opacity",
                  !hasText && "opacity-45 hover:brightness-100",
                )}
                onClick={() => void add()}
              >
                <DownloadIcon className="size-3.5" />
                下载
              </Btn>
            </div>

            <button
              type="button"
              onClick={() => void send({ type: "importVideo" })}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] bg-(--field) px-3.5 text-[12.5px] font-medium whitespace-nowrap text-(--fg)/90 ring-1 ring-(--hair) transition-colors hover:bg-(--btn-hover)"
            >
              <FolderUpIcon className="size-3.5 text-(--fg)/65" />
              导入本地视频
            </button>
          </div>

          {/* Quiet Inline Options Strip */}
          <div className="mt-2 flex flex-wrap items-center gap-1 text-[12px]">
            <div className="flex items-center gap-1 pl-0.5">
              <span className="text-[12px] text-(--fg)/45">画质</span>
              <LabeledSelect
                className="h-7 w-auto flex-none bg-transparent px-1.5 font-medium text-(--fg)/90 hover:bg-(--btn) dark:bg-transparent dark:hover:bg-(--btn)"
                value={opts.quality}
                options={QUALITY_OPTS}
                onChange={(quality) => setOpts({ ...opts, quality })}
              />
            </div>

            <div className="ml-1.5 flex items-center gap-1">
              <span className="text-[12px] text-(--fg)/45">格式</span>
              <LabeledSelect
                className="h-7 w-auto flex-none bg-transparent px-1.5 font-medium text-(--fg)/90 hover:bg-(--btn) dark:bg-transparent dark:hover:bg-(--btn)"
                value={opts.format}
                options={FORMAT_OPTS}
                onChange={(format) => setOpts({ ...opts, format })}
              />
            </div>

            <span className="mx-1.5 h-3 w-px bg-(--hair)" />

            <label className="flex h-7 cursor-pointer items-center gap-2 rounded-(--r) px-2 text-[12px] text-(--fg)/75 transition-colors hover:bg-(--btn) hover:text-(--fg)">
              <Toggle
                checked={opts.autoTranslate}
                onChange={(autoTranslate) => setOpts({ ...opts, autoTranslate })}
              />
              <span>自动翻译字幕</span>
            </label>

            <span className="mx-1.5 h-3 w-px bg-(--hair)" />

            <button
              type="button"
              onClick={() => setShowMoreOpts((v) => !v)}
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-(--r) px-2 text-[12px] transition-colors",
                showMoreOpts
                  ? "bg-(--btn) text-(--fg)"
                  : "text-(--fg)/60 hover:bg-(--btn) hover:text-(--fg)",
              )}
            >
              <SlidersHorizontalIcon className="size-3.5" />
              更多选项
              {hasAdvancedOpts ? <span className="size-1.5 rounded-full bg-(--accent)" /> : null}
            </button>
          </div>

          {showMoreOpts ? (
            <div className="mt-2 rounded-xl bg-(--well) px-3.5 py-2.5 ring-1 ring-(--hair)">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <label className="flex items-center gap-2 text-[12px] text-(--fg)/75">
                  <Toggle
                    checked={opts.cookies}
                    onChange={(cookies) => setOpts({ ...opts, cookies })}
                  />
                  <span>读取浏览器 Cookies</span>
                </label>
                {opts.cookies ? (
                  <LabeledSelect
                    className="w-[100px] flex-none"
                    value={opts.browser}
                    options={BROWSER_OPTS}
                    onChange={(browser) => setOpts({ ...opts, browser })}
                  />
                ) : null}
                <div className="flex items-center gap-2 text-[12px] text-(--fg)/75">
                  <span className="text-(--fg)/50">本地语音识别</span>
                  <LabeledSelect
                    className="w-[116px] flex-none"
                    value={opts.asr}
                    options={ASR_OPTS}
                    onChange={(asr) => setOpts({ ...opts, asr })}
                  />
                </div>
                <div className="flex items-center gap-2 text-[12px] text-(--fg)/75">
                  <span className="text-(--fg)/50">代理</span>
                  <input
                    value={opts.proxy ?? ""}
                    onChange={(e) => setOpts({ ...opts, proxy: e.target.value })}
                    placeholder="http://127.0.0.1:7890"
                    className={cn(inputCls, "w-[180px] font-mono")}
                  />
                </div>
                {opts.browser === "arc" && opts.cookies && !capabilities["yt-dlp"].arc ? (
                  <span className="text-[11px] text-(--warn)">
                    当前 yt-dlp 不支持 Arc Cookies，建议改用 Chrome 或 Safari
                  </span>
                ) : null}
              </div>
              <p className="mt-2 text-[11px] text-(--fg)/45">
                Ins / 受限内容建议开启浏览器 Cookies，无法直连时可填写代理地址
              </p>
            </div>
          ) : null}

          {/* Probed Video Card */}
          {probed ? (
            <div className="mt-3 rounded-xl bg-(--panel) p-3.5 shadow-sm ring-1 ring-(--accent)/35">
              <div className="flex items-start gap-3.5">
                {probed.thumbnail ? (
                  <img
                    src={probed.thumbnail}
                    alt=""
                    className="aspect-video w-32 shrink-0 rounded-lg bg-black object-cover"
                  />
                ) : (
                  <div className="flex aspect-video w-32 shrink-0 items-center justify-center rounded-lg bg-(--well) text-(--fg)/30">
                    <FilmIcon className="size-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-1 text-[13.5px] font-medium text-(--fg)">
                      {probed.title}
                    </p>
                    <IconBtn label="关闭预览" icon={XIcon} onClick={() => setProbed(null)} />
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-(--fg)/50 tabular-nums">
                    {probed.channel ? <span>{probed.channel}</span> : null}
                    {probed.duration ? <span>{durationShort(probed.duration)}</span> : null}
                    {probed.subLang ? (
                      <span className="inline-flex items-center gap-1 rounded bg-(--ok)/15 px-1.5 py-0.5 text-[10.5px] text-(--ok)">
                        <SubtitlesIcon className="size-3" />
                        {probed.subNative ? "人工字幕" : "自动字幕"} ({probed.subLang})
                      </span>
                    ) : (
                      <span className="text-(--fg)/40">无原生字幕</span>
                    )}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {probed.formats.map((f) => {
                      const activeFmt = pickedQuality === f.quality;
                      return (
                        <button
                          key={f.quality}
                          type="button"
                          onClick={() => setPickedQuality(f.quality)}
                          className={cn(
                            "rounded-lg px-2.5 py-1 text-[11.5px] tabular-nums transition-colors",
                            activeFmt
                              ? "bg-(--primary) font-medium text-(--primary-fg)"
                              : "bg-(--well) text-(--fg)/75 hover:text-(--fg)",
                          )}
                        >
                          {f.label}
                          {f.fps && f.fps >= 50 ? ` ${f.fps}fps` : ""}
                          {f.sizeBytes ? ` · ${formatSize(f.sizeBytes)}` : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Clean Spacious Task List */}
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="mx-auto max-w-[920px]">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="w-[240px]">
              <Seg
                full
                value={filter}
                options={["全部", "进行中", "已完成", "失败"] as const}
                onChange={setFilter}
              />
            </div>
            <span className="text-[11.5px] text-(--fg)/45 tabular-nums">
              共 {visibleTasks.length} 项任务
            </span>
          </div>
          {visibleTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-20 text-center">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-(--well) text-(--fg)/35">
                <DownloadIcon className="size-5" strokeWidth={1.6} />
              </span>
              <p className="mt-1 text-[13.5px] font-medium text-(--fg)/75">
                {tasks.length ? "当前筛选下没有任务" : "粘贴链接即可开始下载"}
              </p>
              <p className="text-[12px] text-(--fg)/45">
                {tasks.length
                  ? "切换上方筛选条件查看其他任务"
                  : "下载完成后可直接在应用内播放，或按需一键生成字幕"}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {visibleTasks.map((t) => {
                const isRunning = active(t);
                const ready = Boolean(t.meta && t.revision > 0);
                const needsAuth =
                  t.state === "error" &&
                  /sign in|login|cookies|age|bot|403|401|412|rate-limit/i.test(t.error ?? "");
                const confirming = confirmDeleteId === t.id;

                return (
                  <div
                    key={t.id}
                    onClick={() => {
                      if (ready) onSubtitles(t.id);
                    }}
                    className={cn(
                      "group flex items-center gap-3.5 rounded-xl bg-(--panel) p-3 ring-1 ring-(--hair) transition-all",
                      ready && "cursor-pointer hover:bg-(--bar) hover:ring-(--accent)/30",
                    )}
                  >
                    {/* Thumbnail */}
                    <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-black/80 ring-1 ring-white/[0.06]">
                      {t.file && t.meta ? (
                        <>
                          <img
                            src={poster(t.id)}
                            alt=""
                            loading="lazy"
                            className="size-full object-cover"
                          />
                          <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all group-hover:bg-black/35 group-hover:opacity-100">
                            <span className="flex size-8 items-center justify-center rounded-full bg-black/75 text-white">
                              <PlayIcon className="size-3.5 fill-current pl-0.5" />
                            </span>
                          </span>
                          <span className="absolute right-1.5 bottom-1 rounded bg-black/75 px-1 py-0.5 font-mono text-[10px] text-white/90 tabular-nums">
                            {durationShort(t.meta.duration)}
                          </span>
                        </>
                      ) : (
                        <div className="flex size-full items-center justify-center text-(--fg)/30">
                          {isRunning ? (
                            <Loader2Icon className="size-4 animate-spin text-(--accent-text)" />
                          ) : (
                            <FilmIcon className="size-4" />
                          )}
                        </div>
                      )}
                    </div>

                    {/* Details */}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium text-(--fg)">{t.title}</p>

                      <div className="mt-1.5 flex items-center gap-2.5 text-[11.5px] text-(--fg)/50 tabular-nums">
                        <span
                          className={cn(
                            "inline-flex items-center rounded px-1.5 py-0.5 text-[10.5px] font-medium",
                            t.state === "error"
                              ? "bg-(--danger)/12 text-(--danger)"
                              : t.state === "done"
                                ? "bg-(--ok)/12 text-(--ok)"
                                : isRunning
                                  ? "bg-(--sel) text-(--accent-text)"
                                  : "bg-(--well) text-(--fg)/55",
                          )}
                        >
                          {t.paused ? "已暂停" : STATE_LABELS[t.state]}
                        </span>

                        {isRunning || t.paused ? (
                          <>
                            <span className="h-[4px] max-w-[180px] flex-1 overflow-hidden rounded-full bg-(--track)">
                              <span
                                className="block h-full rounded-full bg-(--accent) transition-[width] duration-200"
                                style={{ width: `${t.progress}%` }}
                              />
                            </span>
                            <span>
                              {t.state === "translating" && t.count > 0
                                ? `${t.translated ?? 0}/${t.count} 句 (${t.progress.toFixed(0)}%)`
                                : `${t.progress.toFixed(0)}%`}
                            </span>
                            {t.speed ? <span>{t.speed}</span> : null}
                            {t.eta ? <span>剩余 {t.eta}</span> : null}
                          </>
                        ) : t.meta ? (
                          <span>
                            {t.meta.width}×{t.meta.height} · {(t.meta.size / 1048576).toFixed(1)} MB
                            {t.count > 0
                              ? ` · ${(t.translated ?? 0) > 0 ? "双语字幕" : "原文字幕"} (${t.count} 句)`
                              : " · 无字幕"}
                          </span>
                        ) : t.error ? (
                          <span className="truncate text-(--danger)/85">
                            {formatError(t.error)}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {/* Actions */}
                    <div
                      className="flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {t.state === "downloading" && t.url ? (
                        <IconBtn
                          label="暂停下载"
                          icon={PauseIcon}
                          onClick={() => void send({ type: "pause", id: t.id })}
                        />
                      ) : null}

                      {isRunning || t.paused ? (
                        <IconBtn
                          label="取消任务"
                          icon={XIcon}
                          onClick={() => void send({ type: "cancel", id: t.id })}
                        />
                      ) : null}

                      {ready ? (
                        <>
                          <IconBtn
                            label="内嵌播放与字幕"
                            icon={PlayIcon}
                            onClick={() => onSubtitles(t.id)}
                          />
                          <IconBtn
                            label="弹出独立窗口"
                            icon={ExternalLinkIcon}
                            onClick={() => onPlay(t.id)}
                          />
                        </>
                      ) : null}

                      {t.file && t.meta ? (
                        <IconBtn
                          label="在访达中显示"
                          icon={FolderOpenIcon}
                          onClick={() => void send({ type: "revealInFinder", id: t.id })}
                        />
                      ) : null}

                      {!isRunning && t.state !== "done" ? (
                        needsAuth ? (
                          <Btn
                            primary
                            onClick={() =>
                              void send({
                                type: "retry",
                                id: t.id,
                                options: { ...t.options, cookies: true },
                              })
                            }
                          >
                            <KeyRoundIcon className="size-3.5" />用 {t.options.browser} 重试
                          </Btn>
                        ) : (
                          <IconBtn
                            label={t.paused ? "继续下载" : "重试"}
                            icon={t.paused ? PlayIcon : RotateCwIcon}
                            onClick={() =>
                              void send({ type: "retry", id: t.id, options: t.options })
                            }
                          />
                        )
                      ) : null}

                      {!isRunning ? (
                        confirming ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                void send({ type: "delete", id: t.id }, "已移除任务");
                              }}
                              className="vx-press flex h-7 items-center rounded-(--r) bg-[#D13A30] px-2.5 text-[12px] font-medium whitespace-nowrap text-white shadow-[0_1px_1.5px_rgba(209,58,48,0.2)] transition-colors hover:bg-[#BC3229] dark:bg-[#DC443A] dark:hover:bg-[#E65248]"
                            >
                              确认移除
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="vx-press flex h-7 items-center rounded-(--r) bg-(--btn) px-2.5 text-[12px] font-medium whitespace-nowrap text-(--fg)/75 transition-colors hover:bg-(--btn-hover) hover:text-(--fg)"
                            >
                              取消
                            </button>
                          </div>
                        ) : (
                          <IconBtn
                            label="移除任务（保留本地文件）"
                            icon={Trash2Icon}
                            onClick={() => setConfirmDeleteId(t.id)}
                          />
                        )
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

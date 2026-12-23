import {
  ClipboardPasteIcon,
  DownloadIcon,
  FilmIcon,
  FolderOpenIcon,
  FolderUpIcon,
  KeyRoundIcon,
  LanguagesIcon,
  Link2Icon,
  Loader2Icon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RotateCwIcon,
  SearchIcon,
  SubtitlesIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  DEFAULT_SOURCE_LANG,
  DEFAULT_TARGET_LANG,
  type DownloadOptions,
  type ProbeResult,
  type VideoTask,
  type VideoXSnapshot,
} from "@snap/core";
import {
  Btn,
  Field,
  Group,
  IconBtn,
  Seg,
  Toggle,
  Toolbar,
} from "@snap/design/pages/videox/app/kit";
import { cn } from "../../../../../../packages/design/src/lib/utils";
import {
  active,
  durationShort,
  formatError,
  LabeledSelect,
  notice,
  poster,
  send,
  SOURCE_LANG_OPTS,
  TARGET_LANG_OPTS,
} from "./common";

type QueueFilter = "全部" | "进行中" | "已完成" | "需处理";

const STATE_LABELS: Record<VideoTask["state"], string> = {
  queued: "排队中",
  downloading: "下载中",
  extracting_subs: "提取字幕",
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

function formatSize(bytes?: number) {
  if (!bytes || bytes <= 0) return "";
  if (bytes >= 1073741824) return `${(bytes / 1073741824).toFixed(2)} GB`;
  return `${(bytes / 1048576).toFixed(0)} MB`;
}

const FORMAT_OPTS = [
  { value: "mp4", label: "MP4（通用）" },
  { value: "mkv", label: "MKV（软字幕）" },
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

export function Options({
  value,
  change,
}: {
  value: DownloadOptions;
  change: (patch: Partial<DownloadOptions>) => void;
}) {
  return (
    <>
      <Field label="最高画质">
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
      <Field label="自动翻译">
        <Toggle
          checked={value.autoTranslate}
          onChange={(autoTranslate) => change({ autoTranslate })}
        />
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
      <Field label="登录态">
        <Toggle checked={value.cookies} onChange={(cookies) => change({ cookies })} />
        <LabeledSelect
          value={value.browser}
          options={BROWSER_OPTS}
          onChange={(browser) => change({ browser })}
        />
      </Field>
      <Field label="无字幕回退">
        <LabeledSelect value={value.asr} options={ASR_OPTS} onChange={(asr) => change({ asr })} />
      </Field>
    </>
  );
}

function isAuthError(err?: string) {
  return Boolean(err && /sign in|cookies|403|bot|login/i.test(err));
}

function TaskRetryPanel({ task }: { task: VideoTask }) {
  const [opts, setOpts] = useState(task.options);
  const retry = (cookies = opts.cookies) =>
    void send({ type: "retry", id: task.id, options: { ...opts, cookies } });
  return (
    <Group title="任务参数">
      <Options value={opts} change={(p) => setOpts({ ...opts, ...p })} />
      <div className="mt-3 flex flex-col gap-2">
        {task.error && !opts.cookies ? (
          <Btn primary className="w-full" onClick={() => retry(true)}>
            <KeyRoundIcon className="size-3.5" />
            使用 {opts.browser} 登录重试
          </Btn>
        ) : null}
        <Btn className="w-full" onClick={() => retry()}>
          <RotateCwIcon className="size-3.5" />
          {task.paused ? "继续下载" : "按当前参数重试"}
        </Btn>
      </div>
    </Group>
  );
}

function CoverImg({
  src,
  className,
  loading,
}: {
  src?: string;
  className: string;
  loading?: "lazy" | "eager";
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || failedSrc === src) {
    return (
      <div className="flex size-full items-center justify-center text-white/30">
        <FilmIcon className="size-5" strokeWidth={1.5} />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt=""
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
}

export function DownloadsView({
  data,
  open,
}: {
  data: VideoXSnapshot;
  open: (id: string) => void;
}) {
  const { tasks, settings, capabilities } = data;
  const [text, setText] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [filter, setFilter] = useState<QueueFilter>("全部");
  const [inspectorMode, setInspectorMode] = useState<"task" | "defaults">("defaults");
  const [opts, setOpts] = useState<DownloadOptions>(settings);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [probing, setProbing] = useState(false);
  const [probed, setProbed] = useState<ProbeResult | null>(null);
  const [pickedQuality, setPickedQuality] = useState<DownloadOptions["quality"]>(settings.quality);

  const visibleTasks = useMemo(() => {
    if (filter === "进行中") return tasks.filter((t) => active(t) || t.paused);
    if (filter === "已完成") return tasks.filter((t) => t.state === "done");
    if (filter === "需处理") return tasks.filter((t) => t.state === "error");
    return tasks;
  }, [tasks, filter]);

  const task = tasks.find((t) => t.id === selectedId) ?? visibleTasks[0];

  async function probeLink() {
    const first = text.trim().split(/\s+/).filter(Boolean)[0];
    if (!first) return;
    setProbing(true);
    try {
      const res = await window.videox.probe(first, opts);
      setProbed(res);
      const preferred =
        res.formats.find((f) => f.quality === opts.quality)?.quality ??
        res.formats[0]?.quality ??
        "best";
      setPickedQuality(preferred);
    } catch (e) {
      notice(e, "error");
    } finally {
      setProbing(false);
    }
  }

  async function add(customQuality?: DownloadOptions["quality"]) {
    const urls = probed ? [probed.url] : text.trim().split(/\s+/).filter(Boolean);
    if (!urls.length) return;
    const finalOpts = customQuality ? { ...opts, quality: customQuality } : opts;
    if (await send({ type: "addUrls", options: finalOpts, urls })) {
      setText("");
      setProbed(null);
      setSelectedId("");
      setInspectorMode("task");
    }
  }

  return (
    <div className="flex min-h-0 flex-1">
      {/* Main Queue Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Toolbar>
          <label className="flex h-7 flex-1 items-center gap-2 rounded-(--r) bg-(--field) px-2.5 ring-1 ring-(--hair) focus-within:ring-(--accent)">
            <Link2Icon className="size-3.5 shrink-0 text-(--fg)/40" />
            <input
              value={text}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const urls = text.trim().split(/\s+/).filter(Boolean);
                  if (urls.length === 1) void probeLink();
                  else void add();
                }
              }}
              onChange={(e) => {
                setText(e.target.value);
                if (!e.target.value.trim()) setProbed(null);
              }}
              placeholder="粘贴视频链接，回车解析可选清晰度（多链接可直接下载）…"
              className="h-full flex-1 bg-transparent text-[12.5px] text-(--fg) outline-none placeholder:text-(--fg)/35"
            />
            {text ? (
              <IconBtn
                label="清空"
                icon={XIcon}
                onClick={() => {
                  setText("");
                  setProbed(null);
                }}
              />
            ) : (
              <IconBtn
                label="从剪贴板粘贴"
                icon={ClipboardPasteIcon}
                onClick={() => void window.videox.pasteClipboard().then(setText).catch(notice)}
              />
            )}
          </label>
          <Btn onClick={() => void probeLink()}>
            {probing ? (
              <Loader2Icon className="size-3.5 animate-spin" />
            ) : (
              <SearchIcon className="size-3.5" />
            )}
            {probing ? "解析中" : "解析清晰度"}
          </Btn>
          <Btn primary={!probed} onClick={() => void add()}>
            <PlusIcon className="size-3.5" />
            直接下载
          </Btn>
          <IconBtn
            label="导入本地视频"
            icon={FolderUpIcon}
            onClick={() => void send({ type: "importVideo" })}
          />
        </Toolbar>

        {/* Quiet Filter Bar */}
        <div className="flex h-10 shrink-0 items-center justify-between border-b border-(--line) px-4">
          <div className="w-[260px]">
            <Seg
              full
              value={filter}
              options={["全部", "进行中", "已完成", "需处理"] as const}
              onChange={setFilter}
            />
          </div>
          <span className="text-[11.5px] text-(--fg)/45 tabular-nums">
            共 {visibleTasks.length} 条任务
          </span>
        </div>

        {/* Task List */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {probed ? (
            <div className="vx-enter-panel mb-3 rounded-(--r-lg) bg-(--panel) p-3.5 ring-1 ring-(--accent)/35">
              <div className="flex gap-3.5">
                <div className="relative h-[68px] w-[120px] shrink-0 overflow-hidden rounded-(--r-sm) bg-black">
                  <CoverImg src={probed.thumbnail} className="size-full object-cover" />
                  {probed.duration ? (
                    <span className="absolute right-1 bottom-1 rounded-[3px] bg-black/75 px-1 py-px font-mono text-[10px] text-white/90 tabular-nums">
                      {durationShort(probed.duration)}
                    </span>
                  ) : null}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-(--fg)">{probed.title}</p>
                      <p className="mt-0.5 flex items-center gap-2 text-[11.5px] text-(--fg)/50">
                        {probed.channel ? <span>{probed.channel}</span> : null}
                        <span className="inline-flex items-center gap-1 text-(--accent-text)">
                          <SubtitlesIcon className="size-3" />
                          {probed.subLang
                            ? `${probed.subNative ? "原生字幕" : "自动字幕"} (${probed.subLang})`
                            : "无原生字幕"}
                        </span>
                      </p>
                    </div>
                    <IconBtn label="关闭预览" icon={XIcon} onClick={() => setProbed(null)} />
                  </div>

                  {/* Selectable Resolution Chips */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {probed.formats.map((f) => {
                      const picked = pickedQuality === f.quality;
                      const sz = formatSize(f.sizeBytes);
                      return (
                        <button
                          key={f.quality}
                          type="button"
                          onClick={() => setPickedQuality(f.quality)}
                          className={cn(
                            "vx-press flex h-6 items-center gap-1.5 rounded-(--r-sm) px-2 text-[11.5px]",
                            picked
                              ? "bg-(--sel) font-medium text-(--fg) ring-1 ring-(--accent)"
                              : "bg-(--well) text-(--fg)/65 hover:text-(--fg)",
                          )}
                        >
                          <span>{f.label}</span>
                          {sz ? (
                            <span className="font-mono text-[10.5px] text-(--fg)/45 tabular-nums">
                              {sz}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-[11.5px] text-(--fg)/60">
                      <label className="flex items-center gap-1.5">
                        <span>下载后翻译</span>
                        <Toggle
                          checked={opts.autoTranslate}
                          onChange={(autoTranslate) => setOpts({ ...opts, autoTranslate })}
                        />
                      </label>
                      {opts.autoTranslate ? (
                        <div className="w-[132px]">
                          <LabeledSelect
                            value={opts.targetLang ?? settings.targetLang}
                            options={TARGET_LANG_OPTS}
                            onChange={(targetLang) => setOpts({ ...opts, targetLang })}
                          />
                        </div>
                      ) : null}
                      <div className="w-[124px]">
                        <LabeledSelect
                          value={opts.format}
                          options={FORMAT_OPTS}
                          onChange={(format) => setOpts({ ...opts, format })}
                        />
                      </div>
                    </div>
                    <Btn primary onClick={() => void add(pickedQuality)}>
                      <DownloadIcon className="size-3.5" />
                      按所选清晰度下载
                    </Btn>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
          {visibleTasks.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-(--well) text-(--fg)/40">
                <DownloadIcon className="size-5" strokeWidth={1.6} />
              </span>
              <div>
                <p className="text-[13.5px] font-medium text-(--fg)/80">
                  {tasks.length === 0 ? "粘贴视频链接开始下载" : "当前筛选下没有任务"}
                </p>
                <p className="mt-1 text-[12px] text-(--fg)/45">
                  自动拉取原生字幕，下载后可直接进入双语字幕校对与封装导出
                </p>
              </div>
              {tasks.length === 0 ? (
                <Btn onClick={() => void send({ type: "importVideo" })}>
                  <FolderUpIcon className="size-3.5" />
                  导入本地视频
                </Btn>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {visibleTasks.map((t) => {
                const isSelected = task?.id === t.id;
                const isRunning = active(t);
                const needsAuth = isAuthError(t.error) && !t.options.cookies;
                const confirmingDel = confirmDeleteId === t.id;

                return (
                  <div
                    key={t.id}
                    onClick={() => {
                      setSelectedId(t.id);
                      setInspectorMode("task");
                    }}
                    onDoubleClick={() => {
                      if (t.meta && t.revision > 0) open(t.id);
                    }}
                    className={cn(
                      "group flex items-center gap-3.5 rounded-(--r-lg) px-3 py-2.5 transition-colors",
                      isSelected
                        ? "bg-(--sel-weak) ring-1 ring-(--accent)/35"
                        : "hover:bg-(--well)",
                    )}
                  >
                    {/* 16:9 Thumbnail */}
                    <div className="relative h-[52px] w-[92px] shrink-0 overflow-hidden rounded-(--r-sm) bg-black/80">
                      <CoverImg
                        src={t.hasPoster || (t.file && t.meta) ? poster(t.id) : undefined}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                      {t.meta ? (
                        <span className="absolute right-1 bottom-1 rounded-[3px] bg-black/75 px-1 py-px font-mono text-[10px] text-white/90 tabular-nums">
                          {durationShort(t.meta.duration)}
                        </span>
                      ) : null}
                    </div>

                    {/* Info & Progress */}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-(--fg)">{t.title}</p>

                      <div className="mt-1.5 flex items-center gap-2.5 text-[11.5px] text-(--fg)/50 tabular-nums">
                        <span
                          className={cn(
                            "shrink-0 font-medium",
                            t.error
                              ? "text-(--danger)"
                              : t.state === "done"
                                ? "text-(--ok)"
                                : isRunning &&
                                    (t.state === "translating" || t.state === "extracting_subs")
                                  ? "vx-shimmer-text"
                                  : isRunning
                                    ? "text-(--accent-text)"
                                    : "",
                          )}
                        >
                          {t.paused ? "已暂停" : STATE_LABELS[t.state]}
                        </span>

                        {isRunning || t.paused ? (
                          <>
                            <span className="h-[4px] max-w-[160px] flex-1 overflow-hidden rounded-full bg-(--track)">
                              <span
                                className="block h-full rounded-full bg-(--accent) transition-[width] duration-(--motion-slide) ease-(--motion-ease)"
                                style={{ width: `${t.progress}%` }}
                              />
                            </span>
                            <span>
                              {t.state === "translating" && t.count > 0
                                ? `${t.translated ?? 0}/${t.count} 句 (${t.progress.toFixed(1)}%)`
                                : `${t.progress.toFixed(0)}%`}
                            </span>
                            {t.speed ? <span>{t.speed}</span> : null}
                            {t.eta ? <span>剩余 {t.eta}</span> : null}
                          </>
                        ) : t.meta ? (
                          <span>
                            {t.meta.width}×{t.meta.height} · {(t.meta.size / 1048576).toFixed(1)} MB
                            · {t.count} 句字幕
                          </span>
                        ) : t.error ? (
                          <span className="truncate text-(--danger)/85">
                            {formatError(t.error)}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {/* Icon-First Action Cluster */}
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

                      {t.meta && t.revision > 0 ? (
                        <IconBtn
                          label="进入字幕编辑器"
                          icon={LanguagesIcon}
                          active={isSelected}
                          onClick={() => open(t.id)}
                        />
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
                            <KeyRoundIcon className="size-3.5" />用 {t.options.browser} 登录重试
                          </Btn>
                        ) : (
                          <IconBtn
                            label={t.paused ? "继续下载" : "重试任务"}
                            icon={t.paused ? PlayIcon : RotateCwIcon}
                            onClick={() =>
                              void send({ type: "retry", id: t.id, options: t.options })
                            }
                          />
                        )
                      ) : null}

                      {!isRunning ? (
                        confirmingDel ? (
                          <div className="flex items-center gap-1 rounded-(--r) bg-(--well) px-1.5 py-0.5 text-[11.5px]">
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                void send({ type: "delete", id: t.id }, "已移除任务");
                              }}
                              className="px-1 font-medium text-(--danger) hover:underline"
                            >
                              确认删除
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-(--fg)/45 hover:text-(--fg)"
                            >
                              取消
                            </button>
                          </div>
                        ) : (
                          <IconBtn
                            label="移除任务（保留本地视频）"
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

      {/* Right Inspector: Switchable between New Task Defaults & Selected Task Details */}
      <aside className="flex w-[288px] shrink-0 flex-col border-l border-(--line) bg-(--panel)">
        <div className="flex h-[40px] shrink-0 items-center border-b border-(--line) bg-(--bar) px-3">
          <Seg
            full
            value={inspectorMode === "task" && task ? "任务详情" : "新任务预设"}
            options={task ? (["任务详情", "新任务预设"] as const) : (["新任务预设"] as const)}
            onChange={(v) => setInspectorMode(v === "任务详情" ? "task" : "defaults")}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {inspectorMode === "task" && task ? (
            <>
              <Group title="概览">
                {task.hasPoster || (task.file && task.meta) ? (
                  <div className="mb-3 aspect-video w-full overflow-hidden rounded-(--r) bg-black">
                    <CoverImg src={poster(task.id)} className="size-full object-cover" />
                  </div>
                ) : null}
                <p className="text-[13px] leading-snug font-medium text-(--fg)">{task.title}</p>
                {task.url ? (
                  <p className="mt-1 truncate text-[11px] text-(--fg)/45" title={task.url}>
                    {task.url}
                  </p>
                ) : null}
                {task.error ? (
                  <div className="mt-3 rounded-(--r) bg-(--danger)/10 p-2.5 text-[11.5px] leading-relaxed text-(--danger) break-words">
                    {formatError(task.error)}
                  </div>
                ) : null}
              </Group>

              {!active(task) && task.state !== "done" && !task.meta && task.url ? (
                <TaskRetryPanel key={task.id} task={task} />
              ) : null}

              {task.meta && task.revision > 0 ? (
                <div className="flex flex-col gap-2 p-3.5">
                  <Btn primary className="w-full" onClick={() => open(task.id)}>
                    <LanguagesIcon className="size-3.5" />
                    打开双语字幕编辑器
                  </Btn>
                  <Btn
                    className="w-full"
                    onClick={() => void send({ type: "revealInFinder", id: task.id })}
                  >
                    <FolderOpenIcon className="size-3.5" />
                    在访达中显示
                  </Btn>
                </div>
              ) : null}
            </>
          ) : (
            <Group title="新任务默认参数">
              <Options value={opts} change={(p) => setOpts({ ...opts, ...p })} />
              <p className="mt-3 text-[11.5px] leading-relaxed text-(--fg)/45">
                {opts.browser === "arc" && !capabilities["yt-dlp"].arc ? (
                  <span className="mb-1 block text-(--warn)">
                    当前 yt-dlp 版本不支持 Arc 浏览器 Cookies，建议改用 Chrome 或 Safari。
                  </span>
                ) : null}
                下载时优先拉取单条原生字幕（避免触发站点限流）。
                {!capabilities.whisper.path && !capabilities.mlx_whisper.path
                  ? " 本机未安装本地语音识别，无原生字幕时可在编辑器导入 SRT/VTT。"
                  : ""}
              </p>
            </Group>
          )}
        </div>
      </aside>
    </div>
  );
}

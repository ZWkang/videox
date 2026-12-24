import {
  ArrowLeftIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileUpIcon,
  FolderOpenIcon,
  InfoIcon,
  LanguagesIcon,
  Loader2Icon,
  LocateFixedIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  SearchIcon,
  SkipBackIcon,
  SkipForwardIcon,
  SparklesIcon,
  SubtitlesIcon,
  Trash2Icon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  defaultStyle,
  type BinaryCapabilities,
  type ExportFormat,
  type StylePreset,
  type SubtitleCue as Cue,
  type SubtitleStyle,
  type VideoTask,
  type VideoXSettings,
} from "@snap/core";
import {
  Btn,
  Field,
  Group,
  IconBtn,
  KeyValue,
  Radio,
  Range,
  Seg,
  Toggle,
} from "@snap/design/pages/videox/app/kit";
import { cn } from "../../../../../../packages/design/src/lib/utils";
import {
  active,
  clampVolume,
  durationShort,
  getExportMeta,
  inputCls,
  LabeledSelect,
  media,
  nextPlaybackSpeed,
  notice,
  PlayerVolumeControl,
  resolveMuteToggle,
  send,
} from "./common";
import { useI18n } from "./i18n";
import { SubtitleOverlay, useContainerSize } from "./subtitle-overlay";

type PanelTab = "subtitles" | "styleExport" | "info";
type Display = SubtitleStyle["display"];
type Backdrop = SubtitleStyle["backdrop"];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  if (bytes >= 1073741824) return `${(bytes / 1073741824).toFixed(2)} GB`;
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

const COLORS = ["#FFFFFF", "#FFE89A", "#BDE3FF"] as const;
const DISPLAY_CYCLE: readonly (Display | "隐藏")[] = ["双语", "仅中文", "仅原文", "隐藏"];

export function VideoTheaterView({
  task,
  settings,
  presets,
  capabilities,
  onBack,
  onPopOut,
}: {
  task: VideoTask;
  settings: VideoXSettings;
  presets: readonly StylePreset[];
  capabilities: BinaryCapabilities;
  onBack: () => void;
  onPopOut: (id: string, position?: number, style?: SubtitleStyle, speed?: number) => void;
}) {
  const { t } = useI18n();
  const [panelOpen, setPanelOpen] = useState(true);
  const [tab, setTab] = useState<PanelTab>("subtitles");
  const [cues, setCues] = useState<Cue[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [format, setFormat] = useState<ExportFormat>(
    settings.exportFormat === "md" ? "mkv" : settings.exportFormat,
  );
  const [style, setStyle] = useState<SubtitleStyle>(defaultStyle);
  const [subtitleHidden, setSubtitleHidden] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [confirmTrash, setConfirmTrash] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const cueRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const { width: stageWidth, height: stageHeight } = useContainerSize(stageRef);

  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(task.meta?.duration ?? 0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [volume, setVolume] = useState(100);
  const [muted, setMuted] = useState(false);
  const lastVolumeRef = useRef(100);
  const [autoFollow, setAutoFollow] = useState(true);
  const [hudVisible, setHudVisible] = useState(true);
  const hideTimer = useRef<number | null>(null);

  const isBusy = active(task);
  const hasAsr = Boolean(capabilities.mlx_whisper.path || capabilities.whisper.path);
  const translatedCount = useMemo(() => cues.filter((c) => c.zh.trim()).length, [cues]);
  const currentCue = useMemo(
    () => cues.find((c) => c.start <= position && c.end > position),
    [cues, position],
  );
  const activeCueId = currentCue?.id ?? null;
  const totalDuration = duration || task.meta?.duration || 0;
  const progressPct = totalDuration > 0 ? Math.min(100, (position / totalDuration) * 100) : 0;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void window.videox
      .cues(task.id)
      .then((list) => {
        if (!cancelled) setCues(list);
      })
      .catch(notice)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [task.id, task.revision]);

  // Keep subtitle list and playback speed synced even when popped out to standalone player window
  useEffect(() => {
    const off = window.videox.player.onChange((state) => {
      if (state.open && state.taskId === task.id) {
        if (Number.isFinite(state.position)) {
          setPosition(state.position);
        }
        if (Number.isFinite(state.speed) && state.speed > 0) {
          setSpeed(state.speed);
          if (videoRef.current) videoRef.current.playbackRate = state.speed;
        }
      }
    });
    return off;
  }, [task.id]);

  // Auto-scroll active subtitle cue smoothly into center of the list
  const scrollToCue = useCallback((cueId: number, behavior: ScrollBehavior = "smooth") => {
    const container = listRef.current;
    const node = cueRefs.current.get(cueId);
    if (!container || !node) return;
    const targetTop =
      node.offsetTop - container.offsetTop - container.clientHeight / 2 + node.clientHeight / 2;
    container.scrollTo({ top: Math.max(0, targetTop), behavior });
  }, []);

  useEffect(() => {
    if (
      !autoFollow ||
      !panelOpen ||
      tab !== "subtitles" ||
      activeCueId === null ||
      editingId !== null ||
      query.trim()
    ) {
      return;
    }
    scrollToCue(activeCueId, "smooth");
  }, [activeCueId, autoFollow, editingId, panelOpen, query, scrollToCue, tab]);

  const wakeHud = useCallback(() => {
    setHudVisible(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setHudVisible(false);
      }
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, []);

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(notice);
    } else {
      el.pause();
    }
    wakeHud();
  }, [wakeHud]);

  const seek = useCallback(
    (sec: number, autoPlay = false) => {
      const el = videoRef.current;
      if (!el) return;
      const clamped = Math.max(0, Math.min(totalDuration || sec, sec));
      el.currentTime = clamped;
      setPosition(clamped);
      if (autoPlay && el.paused) {
        void el.play().catch(notice);
      }
      wakeHud();
    },
    [totalDuration, wakeHud],
  );

  const applyVolume = useCallback((nextVolume: number, nextMuted: boolean) => {
    const clamped = clampVolume(nextVolume);
    const effectiveMuted = nextMuted || clamped === 0;
    if (clamped > 0) lastVolumeRef.current = clamped;
    setVolume(clamped);
    setMuted(effectiveMuted);
    if (videoRef.current) {
      videoRef.current.volume = effectiveMuted ? 0 : clamped / 100;
      videoRef.current.muted = effectiveMuted;
    }
  }, []);

  const toggleMute = useCallback(() => {
    const next = resolveMuteToggle(volume, muted, lastVolumeRef.current);
    lastVolumeRef.current = next.lastVolume;
    applyVolume(next.volume, next.muted);
    wakeHud();
  }, [applyVolume, muted, volume, wakeHud]);

  const cycleSpeed = useCallback(() => {
    const next = nextPlaybackSpeed(speed);
    setSpeed(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
    wakeHud();
  }, [speed, wakeHud]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        seek(position - 5);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        seek(position + 5);
      } else if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === "m") {
        e.preventDefault();
        toggleMute();
      } else if (e.key === "Escape" && editingId === null) {
        onBack();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editingId, onBack, position, seek, toggleMute, togglePlay]);

  const shownCues = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cues;
    return cues.filter((c) => c.en.toLowerCase().includes(q) || c.zh.toLowerCase().includes(q));
  }, [cues, query]);

  function updateStyle(patch: Partial<SubtitleStyle>) {
    const next = { ...style, ...patch };
    setStyle(next);
    void window.videox.player.update({ style: next }).catch(() => {});
  }

  function cycleDisplay() {
    const cur: Display | "隐藏" = subtitleHidden ? "隐藏" : style.display;
    const next = DISPLAY_CYCLE[(DISPLAY_CYCLE.indexOf(cur) + 1) % DISPLAY_CYCLE.length]!;
    if (next === "隐藏") {
      setSubtitleHidden(true);
    } else {
      setSubtitleHidden(false);
      updateStyle({ display: next });
    }
  }

  function popOut() {
    const el = videoRef.current;
    const cur = el ? el.currentTime : position;
    if (el && !el.paused) el.pause();
    onPopOut(task.id, cur, style, speed);
  }

  async function saveEdit(cueId: number) {
    const nextZh = draft.trim();
    setEditingId(null);
    const ok = await send({
      type: "edit",
      id: task.id,
      ids: [cueId],
      action: "edit",
      zh: nextZh,
      revision: task.revision,
    });
    if (ok) {
      setCues((prev) => prev.map((c) => (c.id === cueId ? { ...c, zh: nextZh } : c)));
    }
  }

  async function handleExport() {
    if (exporting || isBusy || cues.length === 0) return;
    setExporting(true);
    try {
      await send({ type: "export", id: task.id, options: { format, style } });
    } finally {
      setExporting(false);
    }
  }

  const drawerExports = useMemo(() => getExportMeta(t).filter((item) => item.id !== "md"), [t]);
  const fontOpts = useMemo(
    () =>
      [
        { value: "Songti SC", label: t("theater.style.font.song") },
        { value: "PingFang SC", label: t("theater.style.font.pingfang") },
        { value: "Kaiti SC", label: t("theater.style.font.kai") },
      ] as const,
    [t],
  );
  const tabLabels: Record<PanelTab, string> = {
    subtitles: t("theater.tab.subtitles"),
    styleExport: t("theater.tab.styleExport"),
    info: t("theater.tab.info"),
  };
  const displayLabel = (d: Display | "隐藏"): string => {
    if (d === "双语") return t("theater.style.display.bilingual");
    if (d === "仅中文") return t("theater.style.display.zhOnly");
    if (d === "仅原文") return t("theater.style.display.enOnly");
    return t("theater.style.display.hidden");
  };
  const backdropLabel = (b: Backdrop): string => {
    if (b === "无") return t("theater.style.backdrop.none");
    if (b === "阴影") return t("theater.style.backdrop.shadow");
    return t("theater.style.backdrop.bar");
  };
  const presetLabel = (p: StylePreset): string => {
    if (p.id === "builtin-doc") return t("theater.style.preset.doc");
    if (p.id === "builtin-clean") return t("theater.style.preset.clean");
    if (p.id === "builtin-vertical") return t("theater.style.preset.vertical");
    return p.name;
  };
  const copyText = (value: string, label: string) => {
    void navigator.clipboard
      .writeText(value)
      .then(() => notice(t("common.copied", { label }), "success"))
      .catch(notice);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-(--bg)">
      {/* Refined Top Bar */}
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-(--hair) bg-(--bar)/85 px-4 backdrop-blur-md">
        <button
          type="button"
          onClick={onBack}
          className="flex h-7 items-center gap-1.5 rounded-(--r) px-2.5 text-[12px] font-medium text-(--fg)/75 transition-colors hover:bg-(--well) hover:text-(--fg)"
        >
          <ArrowLeftIcon className="size-3.5" />
          <span>{t("theater.back")}</span>
        </button>

        <span className="h-3.5 w-px bg-(--hair)" />

        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-(--fg)" title={task.title}>
            {task.title}
          </p>
        </div>

        <div className="hidden items-center gap-1.5 text-[11px] text-(--fg)/45 tabular-nums sm:flex">
          {task.meta ? (
            <span className="rounded-md bg-(--well) px-2 py-0.5 ring-1 ring-(--hair)">
              {task.meta.width}×{task.meta.height}
            </span>
          ) : null}
          <span className="rounded-md bg-(--well) px-2 py-0.5 ring-1 ring-(--hair)">
            {cues.length > 0
              ? t("theater.cueCountBadge", { count: cues.length })
              : t("theater.noSubBadge")}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Btn onClick={popOut}>
            <ExternalLinkIcon className="size-3.5" />
            {t("theater.popOut")}
          </Btn>
          <IconBtn
            icon={InfoIcon}
            label={t("theater.mediaInfoTooltip")}
            active={panelOpen && tab === "info"}
            onClick={() => {
              if (panelOpen && tab === "info") {
                setPanelOpen(false);
              } else {
                setTab("info");
                setPanelOpen(true);
              }
            }}
          />
          <IconBtn
            icon={FolderOpenIcon}
            label={t("common.revealInFinder")}
            onClick={() => void send({ type: "revealInFinder", id: task.id })}
          />
          <IconBtn
            icon={panelOpen ? PanelRightCloseIcon : PanelRightOpenIcon}
            label={panelOpen ? t("theater.collapsePanel") : t("theater.expandPanel")}
            active={panelOpen}
            onClick={() => setPanelOpen((v) => !v)}
          />
        </div>
      </div>

      {/* Main Theater Body */}
      <div className="flex min-h-0 flex-1">
        {/* Widescreen Video Stage */}
        <div
          className="relative flex min-w-0 flex-1 flex-col items-center justify-center bg-[#08090C] p-5"
          onMouseMove={wakeHud}
          onMouseLeave={() => {
            if (playing) setHudVisible(false);
          }}
        >
          <div
            ref={stageRef}
            className="relative flex size-full max-h-full max-w-full items-center justify-center overflow-hidden rounded-2xl bg-black shadow-[0_24px_70px_-16px_rgba(0,0,0,0.85)] ring-1 ring-white/[0.08]"
          >
            <video
              ref={videoRef}
              key={task.id}
              src={media(task.id)}
              autoPlay
              playsInline
              muted={muted || volume === 0}
              onClick={togglePlay}
              onDoubleClick={popOut}
              onPlay={() => {
                setPlaying(true);
                wakeHud();
              }}
              onPause={() => {
                setPlaying(false);
                setHudVisible(true);
              }}
              onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => {
                const el = e.currentTarget;
                const effectiveMuted = muted || volume === 0;
                el.playbackRate = speed;
                el.volume = effectiveMuted ? 0 : volume / 100;
                el.muted = effectiveMuted;
                setDuration(el.duration || task.meta?.duration || 0);
              }}
              className="size-full cursor-pointer object-contain"
            />

            {!subtitleHidden ? (
              <SubtitleOverlay
                cue={currentCue}
                style={style}
                containerWidth={stageWidth}
                containerHeight={stageHeight}
                bottomOffsetPx={hudVisible ? 88 : 16}
              />
            ) : null}

            {/* Center Play Pill when Paused */}
            {!playing ? (
              <button
                type="button"
                aria-label={t("theater.playAria")}
                onClick={togglePlay}
                className="absolute inset-0 flex items-center justify-center bg-black/15 transition-colors hover:bg-black/25"
              >
                <span className="flex size-14 items-center justify-center rounded-full bg-black/60 text-white shadow-2xl ring-1 ring-white/20 backdrop-blur-md transition-transform hover:scale-105">
                  <PlayIcon className="size-6 fill-current pl-0.5" />
                </span>
              </button>
            ) : null}

            {/* Floating Glass Cinema Transport Pill */}
            <div
              className={cn(
                "absolute inset-x-4 bottom-3.5 z-20 rounded-2xl bg-black/68 px-4 pt-2.5 pb-2.5 shadow-[0_14px_36px_rgba(0,0,0,0.55)] ring-1 ring-white/12 backdrop-blur-xl transition-all duration-200",
                hudVisible
                  ? "translate-y-0 opacity-100"
                  : "pointer-events-none translate-y-1.5 opacity-0",
              )}
            >
              {/* Scrubber */}
              <div
                role="slider"
                aria-label={t("theater.progressAria")}
                aria-valuemin={0}
                aria-valuemax={Math.round(totalDuration)}
                aria-valuenow={Math.round(position)}
                tabIndex={0}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  seek(ratio * totalDuration);
                }}
                className="group relative mb-2 flex h-3 cursor-pointer items-center"
              >
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/20 transition-all group-hover:h-1.5">
                  <div
                    className="h-full rounded-full bg-(--accent) transition-[width] duration-75"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Controls Row */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  title={t("theater.seekBack")}
                  onClick={() => seek(position - 5)}
                  className="flex size-7 items-center justify-center rounded-(--r) text-white/75 transition-colors hover:bg-white/12 hover:text-white"
                >
                  <SkipBackIcon className="size-3.5" />
                </button>
                <button
                  type="button"
                  title={playing ? t("theater.pauseShortcut") : t("theater.playShortcut")}
                  onClick={togglePlay}
                  className="flex size-8 items-center justify-center rounded-full bg-white/18 text-white transition-colors hover:bg-white/28"
                >
                  {playing ? (
                    <PauseIcon className="size-4" />
                  ) : (
                    <PlayIcon className="size-4 fill-current pl-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  title={t("theater.seekForward")}
                  onClick={() => seek(position + 5)}
                  className="flex size-7 items-center justify-center rounded-(--r) text-white/75 transition-colors hover:bg-white/12 hover:text-white"
                >
                  <SkipForwardIcon className="size-3.5" />
                </button>

                <span className="ml-1.5 font-mono text-[11.5px] text-white/90 tabular-nums">
                  {durationShort(position)}
                  <span className="text-white/40"> / {durationShort(totalDuration)}</span>
                </span>

                <div className="ml-auto flex items-center gap-1.5">
                  <PlayerVolumeControl
                    volume={volume}
                    muted={muted}
                    muteLabel={muted || volume === 0 ? t("theater.unmute") : t("theater.mute")}
                    sliderLabel={t("player.volumeAria")}
                    onToggleMute={toggleMute}
                    onVolumeChange={(v) => {
                      applyVolume(v, v === 0);
                      wakeHud();
                    }}
                  />

                  <button
                    type="button"
                    title={t("theater.cycleSpeed")}
                    onClick={cycleSpeed}
                    className="h-7 rounded-(--r) bg-white/10 px-2 font-mono text-[11px] text-white/85 tabular-nums transition-colors hover:bg-white/20"
                  >
                    {speed}×
                  </button>

                  <button
                    type="button"
                    title={t("theater.cycleDisplay")}
                    onClick={cycleDisplay}
                    className={cn(
                      "flex h-7 items-center gap-1.5 rounded-(--r) px-2.5 text-[11.5px] transition-colors",
                      subtitleHidden
                        ? "bg-white/8 text-white/45 hover:bg-white/16"
                        : "bg-white/14 text-white/95 hover:bg-white/22",
                    )}
                  >
                    <SubtitlesIcon className="size-3.5" />
                    <span>{displayLabel(subtitleHidden ? "隐藏" : style.display)}</span>
                  </button>

                  {!subtitleHidden ? (
                    <div className="flex h-7 items-center overflow-hidden rounded-(--r) bg-white/10 text-[11px] text-white/85">
                      <button
                        type="button"
                        title={t("theater.decreaseFont")}
                        onClick={() => updateStyle({ size: Math.max(14, style.size - 2) })}
                        className="h-full px-2 transition-colors hover:bg-white/16 hover:text-white"
                      >
                        A-
                      </button>
                      <span className="px-1 font-mono text-[10.5px] text-white/55 tabular-nums">
                        {style.size}
                      </span>
                      <button
                        type="button"
                        title={t("theater.increaseFont")}
                        onClick={() => updateStyle({ size: Math.min(48, style.size + 2) })}
                        className="h-full px-2 transition-colors hover:bg-white/16 hover:text-white"
                      >
                        A+
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Collapsible Right Subtitle & Style Panel */}
        {panelOpen ? (
          <aside className="flex w-[356px] shrink-0 flex-col border-l border-(--hair) bg-(--panel)">
            <div className="flex shrink-0 flex-col gap-2 border-b border-(--hair) px-3.5 py-2.5">
              <Seg
                full
                value={tab}
                options={["subtitles", "styleExport", "info"] as const}
                renderLabel={(v) => tabLabels[v]}
                onChange={setTab}
              />
              {tab === "subtitles" ? (
                isBusy ? (
                  <div className="flex flex-col gap-1.5 rounded-lg bg-(--sel-weak) px-3 py-2 ring-1 ring-(--accent)/25">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2 text-[12px] font-medium text-(--accent-text)">
                        <Loader2Icon className="size-3.5 shrink-0 animate-spin" />
                        <span className="truncate tabular-nums">
                          {task.state === "extracting_subs"
                            ? t("theater.status.extracting")
                            : task.state === "translating"
                              ? t("theater.status.translating", {
                                  translated: task.translated ?? 0,
                                  total: task.count,
                                  progress: task.progress.toFixed(0),
                                })
                              : t("theater.status.processing")}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void send({ type: "cancel", id: task.id })}
                        className="flex h-6 shrink-0 items-center rounded-(--r-sm) px-2 text-[11.5px] text-(--fg)/60 transition-colors hover:bg-(--fg)/[0.07] hover:text-(--fg)"
                      >
                        {t("common.cancel")}
                      </button>
                    </div>
                    {task.state === "translating" ? (
                      <div className="h-[3px] w-full overflow-hidden rounded-full bg-(--accent)/15">
                        <div
                          className="h-full rounded-full bg-(--accent) transition-[width] duration-200"
                          style={{ width: `${Math.min(100, Math.max(2, task.progress))}%` }}
                        />
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[11.5px] text-(--fg)/45 tabular-nums">
                      {cues.length > 0
                        ? translatedCount > 0
                          ? t("theater.subSummaryTranslated", {
                              count: cues.length,
                              translated: translatedCount,
                            })
                          : t("theater.subSummary", { count: cues.length })
                        : t("theater.noSubBadge")}
                    </span>
                    <div className="flex items-center gap-1">
                      {cues.length > 0 ? (
                        <Btn primary onClick={() => void send({ type: "translate", id: task.id })}>
                          <LanguagesIcon className="size-3.5" />
                          {translatedCount > 0
                            ? t("theater.action.retranslate")
                            : t("theater.action.translate")}
                        </Btn>
                      ) : (
                        <Btn
                          primary
                          onClick={() =>
                            void send({
                              type: "generateSubs",
                              id: task.id,
                              autoTranslate: settings.autoTranslate,
                            })
                          }
                        >
                          <SparklesIcon className="size-3.5" />
                          {t("theater.action.generateSubs")}
                        </Btn>
                      )}
                      <IconBtn
                        icon={FileUpIcon}
                        label={t("theater.action.importSrt")}
                        onClick={() =>
                          void send(
                            { type: "importSubs", id: task.id },
                            t("theater.action.importedSubs"),
                          )
                        }
                      />
                    </div>
                  </div>
                )
              ) : null}
            </div>

            {tab === "subtitles" ? (
              <div className="relative flex min-h-0 flex-1 flex-col">
                {cues.length > 0 ? (
                  <div className="flex shrink-0 items-center gap-1.5 border-b border-(--hair) px-3.5 py-2">
                    <label className="flex h-7 flex-1 items-center gap-2 rounded-(--r) bg-(--field) px-2.5 ring-1 ring-(--hair) focus-within:ring-(--accent)">
                      <SearchIcon className="size-3.5 shrink-0 text-(--fg)/40" />
                      <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={t("theater.searchSubsPlaceholder")}
                        className="h-full flex-1 bg-transparent text-[12px] text-(--fg) outline-none placeholder:text-(--fg)/35"
                      />
                    </label>
                    <IconBtn
                      icon={LocateFixedIcon}
                      label={autoFollow ? t("theater.autoFollowOn") : t("theater.autoFollowOff")}
                      active={autoFollow}
                      onClick={() => {
                        setAutoFollow(true);
                        if (activeCueId !== null) scrollToCue(activeCueId, "smooth");
                      }}
                    />
                    {hasAsr && !isBusy ? (
                      <Btn
                        onClick={() =>
                          void send({
                            type: "generateSubs",
                            id: task.id,
                            autoTranslate: settings.autoTranslate,
                          })
                        }
                      >
                        {t("theater.action.retranscribe")}
                      </Btn>
                    ) : null}
                  </div>
                ) : null}

                <div
                  ref={listRef}
                  onWheel={() => {
                    if (autoFollow) setAutoFollow(false);
                  }}
                  className="min-h-0 flex-1 overflow-y-auto px-2.5 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {loading && cues.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-[12px] text-(--fg)/45">
                      {t("theater.loadingSubs")}
                    </div>
                  ) : cues.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center gap-3 px-5 text-center">
                      <span className="flex size-11 items-center justify-center rounded-2xl bg-(--well) text-(--fg)/40 ring-1 ring-(--hair)">
                        <SubtitlesIcon className="size-5" />
                      </span>
                      <div className="space-y-1">
                        <p className="text-[13px] font-medium text-(--fg)/80">
                          {t("theater.noSubsTitle")}
                        </p>
                        <p className="text-[11.5px] leading-relaxed text-(--fg)/45">
                          {hasAsr ? t("theater.noSubsHintAsr") : t("theater.noSubsHintNoAsr")}
                        </p>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <Btn
                          primary
                          className={isBusy ? "pointer-events-none opacity-50" : undefined}
                          onClick={() => {
                            if (isBusy) return;
                            void send({
                              type: "generateSubs",
                              id: task.id,
                              autoTranslate: settings.autoTranslate,
                            });
                          }}
                        >
                          <SparklesIcon className="size-3.5" />
                          {hasAsr
                            ? t("theater.action.generateSubs")
                            : t("theater.action.extractSubs")}
                        </Btn>
                        <Btn
                          className={isBusy ? "pointer-events-none opacity-50" : undefined}
                          onClick={() => {
                            if (isBusy) return;
                            void send(
                              { type: "importSubs", id: task.id },
                              t("theater.action.importedSubs"),
                            );
                          }}
                        >
                          {t("theater.action.importFile")}
                        </Btn>
                      </div>
                    </div>
                  ) : shownCues.length === 0 ? (
                    <p className="py-12 text-center text-[12px] text-(--fg)/45">
                      {t("theater.noMatchingSubs")}
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {shownCues.map((cue) => {
                        const isActive = activeCueId === cue.id;
                        const isEditing = editingId === cue.id;
                        return (
                          <div
                            key={cue.id}
                            ref={(el) => {
                              if (el) cueRefs.current.set(cue.id, el);
                              else cueRefs.current.delete(cue.id);
                            }}
                            onClick={() => {
                              if (isEditing) return;
                              setAutoFollow(true);
                              seek(cue.start, true);
                            }}
                            className={cn(
                              "group relative cursor-pointer rounded-xl px-3 py-2.5 transition-all",
                              isActive
                                ? "bg-(--sel) ring-1 ring-(--accent)/35"
                                : "hover:bg-(--well)",
                            )}
                          >
                            {/* Left Active Indicator Bar */}
                            {isActive ? (
                              <span className="absolute top-2.5 bottom-2.5 left-1 w-[2.5px] rounded-full bg-(--accent)" />
                            ) : null}

                            <div className="flex items-start gap-2.5">
                              <span
                                className={cn(
                                  "mt-0.5 shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums",
                                  isActive
                                    ? "bg-(--accent)/20 font-semibold text-(--accent-text)"
                                    : "bg-(--well) text-(--fg)/45 group-hover:text-(--fg)/70",
                                )}
                              >
                                {durationShort(cue.start)}
                              </span>

                              <div className="min-w-0 flex-1 space-y-1">
                                {isEditing ? (
                                  <input
                                    autoFocus
                                    value={draft}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) => setDraft(e.target.value)}
                                    onBlur={() => void saveEdit(cue.id)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        void saveEdit(cue.id);
                                      } else if (e.key === "Escape") {
                                        setEditingId(null);
                                      }
                                    }}
                                    placeholder={t("theater.editPlaceholder")}
                                    className={cn(inputCls, "w-full")}
                                  />
                                ) : (
                                  <p
                                    onDoubleClick={(e) => {
                                      e.stopPropagation();
                                      setEditingId(cue.id);
                                      setDraft(cue.zh);
                                    }}
                                    className={cn(
                                      "text-[12.5px] leading-snug break-words",
                                      isActive ? "font-medium text-(--fg)" : "text-(--fg)/90",
                                    )}
                                  >
                                    {cue.zh || (
                                      <span className="text-(--fg)/30 italic">
                                        {t("theater.editDoubleClick")}
                                      </span>
                                    )}
                                  </p>
                                )}
                                {cue.en ? (
                                  <p className="text-[11.5px] leading-snug text-(--fg)/45 break-words select-text">
                                    {cue.en}
                                  </p>
                                ) : null}
                              </div>

                              {!isEditing ? (
                                <button
                                  type="button"
                                  title={t("theater.editTooltip")}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingId(cue.id);
                                    setDraft(cue.zh);
                                  }}
                                  className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md text-(--fg)/40 opacity-0 transition-all group-hover:opacity-100 hover:bg-(--fg)/10 hover:text-(--fg)"
                                >
                                  <PencilIcon className="size-3" />
                                </button>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Floating Return-to-Active-Cue Pill when user scrolled away */}
                {!autoFollow && activeCueId !== null && !query.trim() ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAutoFollow(true);
                      scrollToCue(activeCueId, "smooth");
                    }}
                    className="absolute bottom-3.5 left-1/2 flex h-7 -translate-x-1/2 items-center gap-1.5 rounded-full bg-(--menu)/95 px-3 text-[11.5px] font-medium text-(--accent-text) shadow-lg ring-1 ring-(--accent)/35 backdrop-blur-md transition-transform hover:scale-[1.02]"
                  >
                    <LocateFixedIcon className="size-3.5" />
                    {t("theater.returnToCurrent")}
                  </button>
                ) : null}
              </div>
            ) : tab === "styleExport" ? (
              <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <Group title={t("theater.style.title")}>
                  <div className="mb-2.5 flex flex-wrap gap-1.5">
                    {presets.map((p) => {
                      const activePreset =
                        p.style.font === style.font &&
                        p.style.size === style.size &&
                        p.style.backdrop === style.backdrop &&
                        p.style.color === style.color;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => updateStyle(p.style)}
                          className={cn(
                            "flex h-6 items-center rounded-(--r) px-2.5 text-[11.5px] transition-colors",
                            activePreset
                              ? "bg-(--sel) font-medium text-(--fg) ring-1 ring-(--accent)/50"
                              : "bg-(--well) text-(--fg)/70 hover:text-(--fg)",
                          )}
                        >
                          {presetLabel(p)}
                        </button>
                      );
                    })}
                  </div>

                  <Field label={t("theater.style.display")}>
                    <Seg
                      full
                      value={style.display}
                      options={["双语", "仅中文", "仅原文"] as readonly Display[]}
                      renderLabel={displayLabel}
                      onChange={(display) => {
                        setSubtitleHidden(false);
                        updateStyle({ display });
                      }}
                    />
                  </Field>
                  {style.display === "双语" ? (
                    <Field label={t("theater.style.zhFirst")}>
                      <Toggle
                        checked={style.zhFirst}
                        onChange={(zhFirst) => updateStyle({ zhFirst })}
                      />
                    </Field>
                  ) : null}
                  <Field label={t("theater.style.font")}>
                    <LabeledSelect
                      value={style.font}
                      options={fontOpts}
                      onChange={(font) => updateStyle({ font })}
                    />
                  </Field>
                  <Field label={t("theater.style.size")} hint={`${style.size}px`}>
                    <Range
                      label={t("theater.style.sizeAria")}
                      min={14}
                      max={48}
                      value={style.size}
                      onChange={(size) => updateStyle({ size })}
                    />
                  </Field>
                  <Field label={t("theater.style.color")}>
                    <div className="flex items-center gap-2">
                      {COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={t("theater.style.colorAria", { color: c })}
                          onClick={() => updateStyle({ color: c })}
                          className={cn(
                            "size-5 rounded-full ring-1 ring-white/20 transition-transform",
                            style.color.toUpperCase() === c
                              ? "scale-110 ring-2 ring-(--accent)"
                              : "opacity-75 hover:opacity-100",
                          )}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </Field>
                  <Field label={t("theater.style.backdrop")}>
                    <Seg
                      full
                      value={style.backdrop}
                      options={["无", "阴影", "底条"] as readonly Backdrop[]}
                      renderLabel={backdropLabel}
                      onChange={(backdrop) => updateStyle({ backdrop })}
                    />
                  </Field>
                  <Field label={t("theater.style.margin")} hint={`${style.margin}%`}>
                    <Range
                      label={t("theater.style.margin")}
                      min={2}
                      max={20}
                      value={style.margin}
                      onChange={(margin) => updateStyle({ margin })}
                    />
                  </Field>
                  {style.display === "双语" ? (
                    <Field label={t("theater.style.enScale")} hint={`${style.enScale}%`}>
                      <Range
                        label={t("theater.style.enScaleAria")}
                        min={40}
                        max={90}
                        value={style.enScale}
                        onChange={(enScale) => updateStyle({ enScale })}
                      />
                    </Field>
                  ) : null}
                </Group>

                <Group title={t("theater.export.title")}>
                  <div className="flex flex-col gap-1" role="radiogroup">
                    {drawerExports.map((item) => (
                      <Radio
                        key={item.id}
                        checked={format === item.id}
                        onSelect={() => setFormat(item.id)}
                        hint={item.hint}
                      >
                        {item.title}
                      </Radio>
                    ))}
                  </div>
                  <div className="mt-3">
                    <Btn
                      primary
                      size="lg"
                      className={cn(
                        "w-full",
                        (exporting || isBusy || cues.length === 0) &&
                          "pointer-events-none opacity-50",
                      )}
                      onClick={() => void handleExport()}
                    >
                      {exporting ? (
                        <Loader2Icon className="size-3.5 animate-spin" />
                      ) : (
                        <DownloadIcon className="size-3.5" />
                      )}
                      {cues.length === 0
                        ? t("theater.export.needSubs")
                        : exporting
                          ? t("theater.export.exporting")
                          : t("theater.export.action")}
                    </Btn>
                  </div>
                </Group>
              </div>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <Group title={t("theater.info.mediaTitle")}>
                  <KeyValue
                    rows={[
                      [
                        t("theater.info.resolution"),
                        task.meta ? `${task.meta.width} × ${task.meta.height}` : "—",
                      ],
                      [
                        t("theater.info.fps"),
                        task.meta?.fps ? `${Number(task.meta.fps.toFixed(2))} fps` : "—",
                      ],
                      [
                        t("theater.info.duration"),
                        task.meta ? durationShort(task.meta.duration) : "—",
                      ],
                      [
                        t("theater.info.codec"),
                        task.meta?.codec ? task.meta.codec.toUpperCase() : "—",
                      ],
                      [t("theater.info.fileSize"), task.meta ? formatBytes(task.meta.size) : "—"],
                      [
                        t("theater.info.audioTrack"),
                        task.meta
                          ? task.meta.audio
                            ? t("theater.info.hasAudio")
                            : t("theater.info.noAudio")
                          : "—",
                      ],
                      [
                        t("theater.info.subStatus"),
                        cues.length > 0
                          ? translatedCount > 0
                            ? t("theater.info.subStatusTranslated", {
                                count: cues.length,
                                translated: translatedCount,
                              })
                            : t("theater.info.subStatusCount", { count: cues.length })
                          : t("theater.noSubBadge"),
                      ],
                    ]}
                  />
                </Group>

                <Group title={t("theater.info.sourceTitle")}>
                  <div className="flex flex-col gap-3 text-[12px]">
                    {task.url ? (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11.5px] text-(--fg)/50">
                            {t("theater.info.sourceUrl")}
                          </span>
                          <IconBtn
                            icon={CopyIcon}
                            label={t("theater.info.copySourceUrl")}
                            onClick={() => copyText(task.url, t("theater.info.sourceUrl"))}
                          />
                        </div>
                        <p className="rounded-lg bg-(--well) px-2.5 py-2 font-mono text-[11px] leading-relaxed text-(--fg)/75 break-all select-text">
                          {task.url}
                        </p>
                      </div>
                    ) : null}

                    {task.file ? (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11.5px] text-(--fg)/50">
                            {t("theater.info.localPath")}
                          </span>
                          <div className="flex items-center gap-0.5">
                            <IconBtn
                              icon={CopyIcon}
                              label={t("theater.info.copyLocalPath")}
                              onClick={() => copyText(task.file!, t("theater.info.localPath"))}
                            />
                            <IconBtn
                              icon={FolderOpenIcon}
                              label={t("common.revealInFinder")}
                              onClick={() => void send({ type: "revealInFinder", id: task.id })}
                            />
                          </div>
                        </div>
                        <p className="rounded-lg bg-(--well) px-2.5 py-2 font-mono text-[11px] leading-relaxed text-(--fg)/75 break-all select-text">
                          {task.file}
                        </p>
                      </div>
                    ) : null}

                    <div className="mt-1 flex items-center justify-between gap-2 border-t border-(--hair) pt-3">
                      <span className="text-[11.5px] text-(--fg)/45">
                        {task.url ? t("theater.info.trashHint") : t("theater.info.removeHint")}
                      </span>
                      {confirmTrash ? (
                        <div className="flex items-center gap-1.5">
                          <Btn
                            dangerSolid
                            onClick={async () => {
                              setConfirmTrash(false);
                              if (
                                await send(
                                  { type: "delete", id: task.id, deleteFiles: Boolean(task.url) },
                                  task.url
                                    ? t("theater.info.trashedToast")
                                    : t("library.toast.removed"),
                                )
                              ) {
                                onBack();
                              }
                            }}
                          >
                            {t("common.confirm")}
                          </Btn>
                          <Btn onClick={() => setConfirmTrash(false)}>{t("common.cancel")}</Btn>
                        </div>
                      ) : (
                        <Btn danger onClick={() => setConfirmTrash(true)}>
                          <Trash2Icon className="size-3.5" />
                          {task.url
                            ? t("theater.info.moveToTrash")
                            : t("theater.info.removeRecord")}
                        </Btn>
                      )}
                    </div>
                  </div>
                </Group>
              </div>
            )}
          </aside>
        ) : null}
      </div>
    </div>
  );
}

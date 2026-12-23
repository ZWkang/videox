import {
  AppWindowIcon,
  CheckIcon,
  ClockIcon,
  CrosshairIcon,
  DownloadIcon,
  FileTextIcon,
  FolderOpenIcon,
  LanguagesIcon,
  Loader2Icon,
  Maximize2Icon,
  MergeIcon,
  Minimize2Icon,
  PanelBottomCloseIcon,
  PanelBottomOpenIcon,
  PauseIcon,
  PictureInPicture2Icon,
  PlayIcon,
  PlusIcon,
  Redo2Icon,
  Repeat1Icon,
  ReplaceIcon,
  RotateCwIcon,
  ScissorsIcon,
  SkipBackIcon,
  SkipForwardIcon,
  SubtitlesIcon,
  Trash2Icon,
  Undo2Icon,
  Volume2Icon,
  WrapTextIcon,
  XIcon,
} from "lucide-react";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  defaultStyle,
  detectSubtitleLanguage,
  getTranslationLangLabel,
  type StylePreset,
  type SubtitleCue as Cue,
  type SubtitleStyle,
  type TranslationSourceLang,
  type TranslationTargetLang,
  type VideoTask,
  type VideoXSettings,
} from "@snap/core";
import {
  BatchBar,
  Btn,
  CAPTION_FONTS,
  type CaptionFont,
  Check,
  Field,
  Group,
  IconBtn,
  KeyValue,
  NativeSelect,
  Radio,
  Range,
  Seg,
  Toggle,
  Toolbar,
  useContextMenu,
} from "@snap/design/pages/videox/app/kit";
import { cn } from "../../../../../../packages/design/src/lib/utils";
import type { PlayerWindowMode, PlayerWindowState } from "../../../shared/videox-ipc";
import {
  active,
  durationShort,
  EXPORT_META,
  formatError,
  inputCls,
  LabeledSelect,
  media,
  notice,
  send,
  SOURCE_LANG_OPTS,
  TARGET_LANG_OPTS,
  time,
} from "./common";
import { SubtitleOverlay, useContainerSize } from "./subtitle-overlay";
import { Waveform } from "./waveform";

type InspectorTab = "样式" | "翻译" | "总结" | "文件" | "导出";
type Display = "双语" | "仅中文" | "仅原文";
type Backdrop = "无" | "阴影" | "底条";
type CueFilter = "全部" | "待译" | "未校对" | "语速快";

const COLORS = ["#FFFFFF", "#FFE89A", "#BDE3FF"] as const;
const SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;

function cps(cue: Cue) {
  const dur = Math.max(0.1, cue.end - cue.start);
  return Math.round((cue.zh || cue.en).length / dur);
}

const STATUS_LABEL: Record<Cue["status"], string> = {
  reviewed: "已校对",
  machine: "机翻",
  writing: "翻译中",
  pending: "待译",
};

const STATUS_TONE: Record<Cue["status"], string> = {
  reviewed: "text-(--ok)",
  machine: "text-(--fg)/45",
  writing: "text-(--accent-text)",
  pending: "text-(--fg)/30",
};

export function EditorView({
  task,
  settings,
  presets,
}: {
  task: VideoTask;
  settings: VideoXSettings;
  presets: readonly StylePreset[];
}) {
  const { id, revision } = task;
  const meta = task.meta!;

  const [rows, setCues] = useState<Cue[]>([]);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [position, setPosition] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const viewportSize = useContainerSize(viewportRef);
  const [theater, setTheater] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [playerWin, setPlayerWin] = useState<PlayerWindowState | null>(null);
  const [exporting, setExporting] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [format, setFormat] = useState(settings.exportFormat);
  const [checked, setChecked] = useState<ReadonlySet<number>>(new Set());
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [playing, setPlaying] = useState(false);
  const [loopCue, setLoopCue] = useState(false);
  const [volume, setVolume] = useState(100);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [tab, setTab] = useState<InspectorTab>("样式");
  const [cueFilter, setCueFilter] = useState<CueFilter>("全部");
  const [presetName, setPresetName] = useState("");
  const [sourceLang, setSourceLang] = useState<TranslationSourceLang>(
    () => task.sourceLang ?? settings.sourceLang,
  );
  const [targetLang, setTargetLang] = useState<TranslationTargetLang>(
    () => task.targetLang ?? settings.targetLang,
  );

  useEffect(() => {
    setSourceLang(task.sourceLang ?? settings.sourceLang);
    setTargetLang(task.targetLang ?? settings.targetLang);
  }, [id, task.sourceLang, task.targetLang, settings.sourceLang, settings.targetLang]);

  // Segment clip export
  const [clipEnabled, setClipEnabled] = useState(false);
  const [clipStart, setClipStart] = useState(0);
  const [clipEnd, setClipEnd] = useState(() => Math.min(60, Math.floor(meta.duration)));

  // Local undo/redo stack for inline subtitle edits
  const [undoStack, setUndoStack] = useState<Array<{ cueId: number; prev: string; next: string }>>(
    [],
  );
  const [redoStack, setRedoStack] = useState<Array<{ cueId: number; prev: string; next: string }>>(
    [],
  );

  // Inline Find & Replace
  const [findOpen, setFindOpen] = useState(false);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");

  // Subtitle visual style
  const [display, setDisplay] = useState<Display>("双语");
  const [zhFirst, setZhFirst] = useState(true);
  const [font, setFont] = useState<CaptionFont>("宋体");
  const [size, setSize] = useState(26);
  const [color, setColor] = useState<string>(COLORS[0]);
  const [backdrop, setBackdrop] = useState<Backdrop>("阴影");
  const [margin, setMargin] = useState(6);
  const [enScale, setEnScale] = useState(55);
  const [enOpacity, setEnOpacity] = useState(85);

  const menu = useContextMenu();

  useEffect(() => {
    let ignore = false;
    void window.videox
      .cues(id)
      .then((loaded) => {
        if (!ignore) setCues(loaded);
      })
      .catch(notice);
    return () => {
      ignore = true;
    };
  }, [id, revision]);

  useEffect(() => {
    let ignore = false;
    void window.videox
      .waveform(id)
      .then((data) => {
        if (!ignore) setPeaks(data);
      })
      .catch(notice);
    return () => {
      ignore = true;
    };
  }, [id]);

  const cues = useMemo(() => {
    if (!task.writing) return rows;
    const writing = new Set(task.writing);
    return rows.map((c) => (writing.has(c.id) ? { ...c, status: "writing" as const } : c));
  }, [rows, task.writing]);

  const current = cues.findIndex((c) => c.start <= position && c.end > position);
  const cue = cues[current];
  const nearestCue = cue ?? cues.find((c) => c.start >= position) ?? cues.at(-1);
  const writingCue = cues.find((c) => c.status === "writing");

  const visibleCues = useMemo(() => {
    const q = findOpen && findText.trim() ? findText.trim().toLowerCase() : "";
    return cues.filter((c) => {
      if (cueFilter === "待译" && Boolean(c.zh.trim())) return false;
      if (cueFilter === "未校对" && c.status === "reviewed") return false;
      if (cueFilter === "语速快" && !(Boolean(c.zh.trim()) && cps(c) > 9)) return false;
      if (q && !c.zh.toLowerCase().includes(q) && !c.en.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [cues, cueFilter, findOpen, findText]);

  const seek = useCallback((n: number) => {
    if (video.current) {
      video.current.currentTime = n;
      setPosition(n);
    }
  }, []);

  const togglePlay = useCallback(() => {
    const el = video.current;
    if (el?.paused) void el.play().catch(notice);
    else el?.pause();
  }, []);

  const step = useCallback(
    (next: boolean) => {
      const row = next
        ? cues.find((c) => c.start > position + 0.01)
        : cues.findLast((c) => c.start < position - 0.05);
      seek(row?.start ?? (next ? meta.duration : 0));
    },
    [cues, meta.duration, position, seek],
  );

  function scrollToCue(cueId: number) {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-cue-id="${cueId}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function cycleSpeed() {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1;
    setSpeed(next);
    if (video.current) video.current.playbackRate = next;
  }

  const applyUndo = useCallback(() => {
    const last = undoStack.at(-1);
    if (!last) return;
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, last]);
    void send({ type: "edit", id, revision, action: "edit", ids: [last.cueId], zh: last.prev });
  }, [id, revision, undoStack]);

  const applyRedo = useCallback(() => {
    const last = redoStack.at(-1);
    if (!last) return;
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, last]);
    void send({ type: "edit", id, revision, action: "edit", ids: [last.cueId], zh: last.next });
  }, [id, revision, redoStack]);

  const toggleFullscreen = useCallback(() => {
    const target = viewportRef.current;
    if (!target) return;
    if (document.fullscreenElement === target) {
      void document.exitFullscreen().catch(() => {});
    } else if (!document.fullscreenElement) {
      void target.requestFullscreen().catch(notice);
    }
  }, []);

  // Track viewport fullscreen state
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === viewportRef.current);
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  // Window lifecycle: pause inline playback when main window hides/minimizes or view unmounts
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) video.current?.pause();
    };
    const offLifecycle = window.videox.onWindowLifecycle(({ hidden }) => {
      if (hidden) video.current?.pause();
    });
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      offLifecycle();
      video.current?.pause();
      if (document.fullscreenElement === viewportRef.current) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, [id]);

  // Sync with standalone / PiP player window
  useEffect(() => {
    let activeFlag = true;
    void window.videox.player
      .getState()
      .then((s) => {
        if (activeFlag) setPlayerWin(s);
      })
      .catch(() => {});
    const off = window.videox.player.onChange((next) => {
      setPlayerWin((prev) => {
        if (next.open) {
          video.current?.pause();
        } else if (prev?.open && next.taskId === id && video.current) {
          video.current.currentTime = next.position;
          setPosition(next.position);
        }
        return next;
      });
    });
    return () => {
      activeFlag = false;
      off();
    };
  }, [id]);

  // Keyboard shortcuts (Space / ⌘F / ⌘Z / ⇧⌘Z / ↑↓ / F / T / Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setFindOpen((v) => !v);
        return;
      }
      if (!inInput && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) applyRedo();
        else applyUndo();
        return;
      }
      if (inInput) return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        step(false);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        step(true);
      } else if (e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key.toLowerCase() === "t" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setTheater((v) => !v);
      } else if (e.key === "Escape" && theater && !isFullscreen) {
        setTheater(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [applyRedo, applyUndo, isFullscreen, step, theater, toggleFullscreen, togglePlay]);

  const style: SubtitleStyle = useMemo(
    () => ({
      ...defaultStyle,
      display,
      zhFirst,
      font: CAPTION_FONTS[font].split(",")[0]!.replaceAll('"', ""),
      size,
      color,
      backdrop,
      margin,
      enScale,
      enOpacity,
    }),
    [display, zhFirst, font, size, color, backdrop, margin, enScale, enOpacity],
  );

  // Push live subtitle style changes to an open standalone / PiP player window for this video
  useEffect(() => {
    if (playerWin?.open && playerWin.taskId === id) {
      void window.videox.player.update({ style });
    }
  }, [id, playerWin?.open, playerWin?.taskId, style]);

  const openPlayerWindow = useCallback(
    (mode: PlayerWindowMode) => {
      const el = video.current;
      const currentPos = el ? el.currentTime : position;
      const wasPlaying = Boolean(el && !el.paused);
      el?.pause();
      void window.videox.player
        .open({
          taskId: id,
          mode,
          position: currentPos,
          playing: wasPlaying,
          speed,
          style,
        })
        .catch(notice);
    },
    [id, position, speed, style],
  );

  const selection = [...checked];
  const reviewed = cues.filter((c) => c.status === "reviewed").length;
  const translatedCount = cues.filter((c) => Boolean(c.zh.trim())).length;

  const toggleCheck = (cueId: number, on: boolean) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (on) next.add(cueId);
      else next.delete(cueId);
      return next;
    });

  const editCues = (action: "edit" | "review" | "delete", ids: number[], zh?: string) => {
    void send({ type: "edit", id, revision, action, ids, zh });
    if (action === "delete") setChecked(new Set());
  };

  const mergeIds = (ids: number[]) => {
    void send({ type: "mergeCues", id, ids, revision });
    setChecked(new Set());
  };

  const splitCurrent = (targetCue?: Cue) => {
    const target = targetCue ?? nearestCue;
    if (!target) return;
    const splitAt =
      position > target.start + 0.08 && position < target.end - 0.08 ? position : undefined;
    void send({ type: "splitCue", id, cueId: target.id, splitAt, revision });
  };

  const detectedSourceLang = useMemo(() => detectSubtitleLanguage(rows), [rows]);
  const effectiveTaskTargetLang = task.targetLang ?? settings.targetLang;
  const targetLangChanged = Boolean(effectiveTaskTargetLang !== targetLang && translatedCount > 0);
  const retranslate = (ids?: number[], force?: boolean) =>
    void send({ type: "translate", id, ids, sourceLang, targetLang, force });

  const commitEdit = (cueId: number) => {
    setEditing(null);
    const prev = cues.find((c) => c.id === cueId)?.zh ?? "";
    if (draft.trim() !== prev.trim()) {
      setUndoStack((s) => [...s.slice(-29), { cueId, prev, next: draft.trim() }]);
      setRedoStack([]);
    }
    editCues("edit", [cueId], draft);
  };

  function applyPreset(p: StylePreset) {
    setDisplay(p.style.display);
    setZhFirst(p.style.zhFirst);
    const fontKey =
      (Object.keys(CAPTION_FONTS) as CaptionFont[]).find((k) =>
        CAPTION_FONTS[k].includes(p.style.font),
      ) ?? "宋体";
    setFont(fontKey);
    setSize(p.style.size);
    setColor(p.style.color);
    setBackdrop(p.style.backdrop);
    setMargin(p.style.margin);
    setEnScale(p.style.enScale);
    setEnOpacity(p.style.enOpacity);
    notice(`已套用预设「${p.name}」`, "info");
  }

  const runSummarize = async () => {
    if (summarizing) return;
    setSummarizing(true);
    try {
      await send({ type: "summarize", id });
    } finally {
      setSummarizing(false);
    }
  };

  const runExport = async (fmt = format) => {
    if (exporting) return;
    setExporting(true);
    try {
      await send({
        type: "export",
        id,
        options: {
          format: fmt,
          style,
          ...(clipEnabled && clipEnd > clipStart + 0.1 ? { clipStart, clipEnd } : {}),
        },
      });
    } finally {
      setExporting(false);
    }
  };

  const rowMenu = (c: Cue, idx: number) => [
    {
      label: "编辑译文",
      shortcut: "双击",
      onSelect: () => {
        setEditing(c.id);
        setDraft(c.zh);
        seek(c.start);
      },
    },
    { label: "重译这一句", onSelect: () => retranslate([c.id]) },
    { label: "标记已校对", onSelect: () => editCues("review", [c.id]) },
    { label: "", separator: true },
    { label: "拆分这一句", onSelect: () => splitCurrent(c) },
    ...(cues[idx + 1]
      ? [{ label: "与下一句合并", onSelect: () => mergeIds([c.id, cues[idx + 1]!.id]) }]
      : []),
    { label: "", separator: true },
    {
      label: "复制双语",
      onSelect: () => {
        void navigator.clipboard?.writeText([c.zh, c.en].filter(Boolean).join("\n"));
        notice("已复制双语字幕", "success");
      },
    },
    { label: "", separator: true },
    { label: "删除这一句", danger: true, onSelect: () => editCues("delete", [c.id]) },
  ];

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      {/* Left Main Studio */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Toolbar>
          <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-(--fg)">
            {task.title}
          </p>
          <span
            className={cn(
              "shrink-0 text-[11.5px] tabular-nums",
              active(task) ? "vx-shimmer-text font-medium" : "text-(--fg)/45",
            )}
          >
            {active(task)
              ? `翻译中 ${translatedCount}/${cues.length} 句 (${task.progress.toFixed(1)}%)`
              : `${cues.length} 句 · 已译 ${translatedCount} · 已校对 ${reviewed}`}
          </span>
          {active(task) ? (
            <Btn danger onClick={() => void send({ type: "cancel", id })}>
              停止翻译
            </Btn>
          ) : (
            <>
              <IconBtn label="撤销编辑 (⌘Z)" icon={Undo2Icon} onClick={applyUndo} />
              <IconBtn label="重做编辑 (⇧⌘Z)" icon={Redo2Icon} onClick={applyRedo} />
              <span className="mx-0.5 h-3.5 w-px bg-(--hair)" />
              <IconBtn
                label="自动重断句（合并碎句）"
                icon={WrapTextIcon}
                onClick={() => void send({ type: "resegment", id, revision })}
              />
              <IconBtn label="拆分当前句" icon={ScissorsIcon} onClick={() => splitCurrent()} />
              <IconBtn
                label="合并所选句（或当前句与下一句）"
                icon={MergeIcon}
                onClick={() => {
                  if (selection.length >= 2) mergeIds(selection);
                  else if (current >= 0 && cues[current + 1])
                    mergeIds([cues[current]!.id, cues[current + 1]!.id]);
                  else notice("请勾选 2 句以上，或定位到要合并的句子", "info");
                }}
              />
              <IconBtn
                label="查找与替换 (⌘F)"
                icon={ReplaceIcon}
                active={findOpen}
                onClick={() => setFindOpen((v) => !v)}
              />
              <span className="mx-0.5 h-3.5 w-px bg-(--hair)" />
              <IconBtn
                label="导入 SRT / VTT 字幕"
                icon={SubtitlesIcon}
                onClick={() => void send({ type: "importSubs", id })}
              />
              <IconBtn
                label="翻译所有未校对句子"
                icon={RotateCwIcon}
                onClick={() => retranslate()}
              />
            </>
          )}
          <Btn primary onClick={() => setTab("导出")}>
            <DownloadIcon className="size-3.5" />
            导出
          </Btn>
        </Toolbar>

        {/* Cinema Video Viewport */}
        <div
          ref={viewportRef}
          className={cn(
            "relative min-h-0 overflow-hidden bg-[#090A0C]",
            theater ? "flex-1" : "flex-[1.05]",
          )}
        >
          <video
            ref={video}
            src={media(id)}
            playsInline
            onClick={togglePlay}
            onDoubleClick={toggleFullscreen}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime;
              if (loopCue && cue && t >= cue.end - 0.05) {
                e.currentTarget.currentTime = cue.start;
                setPosition(cue.start);
                return;
              }
              setPosition(t);
            }}
            onLoadedMetadata={(e) => {
              e.currentTarget.volume = volume / 100;
              e.currentTarget.playbackRate = speed;
            }}
            className="size-full cursor-pointer object-contain"
          />

          <SubtitleOverlay
            cue={cue}
            style={style}
            containerWidth={viewportSize.width}
            containerHeight={viewportSize.height}
            bottomOffsetPx={isFullscreen ? 54 : 0}
          />

          {playerWin?.open && playerWin.taskId === id && !isFullscreen ? (
            <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[11px] text-white/90 ring-1 ring-white/15 backdrop-blur-md">
              <span className="size-1.5 rounded-full bg-(--accent)" />
              <span>{playerWin.mode === "pip" ? "画中画播放中" : "独立窗口播放中"}</span>
              <button
                type="button"
                onClick={() => void window.videox.player.close()}
                className="ml-1 rounded px-1 text-white/70 hover:bg-white/15 hover:text-white"
              >
                收回
              </button>
            </div>
          ) : null}

          {isFullscreen ? (
            <div className="absolute inset-x-0 bottom-0 z-20 flex items-center gap-2 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-4 pt-6 pb-3 text-white">
              <button
                type="button"
                title="上一句 (↑)"
                onClick={() => step(false)}
                className="flex size-7 items-center justify-center rounded-md text-white/85 hover:bg-white/15"
              >
                <SkipBackIcon className="size-4" />
              </button>
              <button
                type="button"
                title={playing ? "暂停 (空格)" : "播放 (空格)"}
                onClick={togglePlay}
                className="flex size-8 items-center justify-center rounded-md bg-white/15 text-white hover:bg-white/25"
              >
                {playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4" />}
              </button>
              <button
                type="button"
                title="下一句 (↓)"
                onClick={() => step(true)}
                className="flex size-7 items-center justify-center rounded-md text-white/85 hover:bg-white/15"
              >
                <SkipForwardIcon className="size-4" />
              </button>
              <span className="ml-1 font-mono text-[12px] text-white/90 tabular-nums">
                {time(position)} <span className="text-white/45">/ {time(meta.duration)}</span>
              </span>
              <div
                role="slider"
                aria-label="全屏播放进度"
                aria-valuemin={0}
                aria-valuemax={Math.round(meta.duration)}
                aria-valuenow={Math.round(position)}
                tabIndex={0}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  seek(ratio * meta.duration);
                }}
                className="mx-2 flex h-4 flex-1 cursor-pointer items-center"
              >
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/25">
                  <div
                    className="h-full rounded-full bg-(--accent)"
                    style={{
                      width: `${meta.duration > 0 ? Math.min(100, (position / meta.duration) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={cycleSpeed}
                className="h-6 rounded-md bg-white/15 px-2 font-mono text-[11px] text-white/90 tabular-nums hover:bg-white/25"
              >
                {speed}×
              </button>
              <button
                type="button"
                title="退出全屏 (F)"
                onClick={toggleFullscreen}
                className="flex size-7 items-center justify-center rounded-md bg-white/15 text-white hover:bg-white/25"
              >
                <Minimize2Icon className="size-4" />
              </button>
            </div>
          ) : null}
        </div>

        {/* Transport & Uncluttered Audio Waveform */}
        <div className="shrink-0 border-y border-(--line) bg-(--bar) px-3.5 pt-2 pb-2.5">
          <div className="flex items-center gap-1">
            <IconBtn label="上一句 (↑)" icon={SkipBackIcon} onClick={() => step(false)} />
            <IconBtn
              label={playing ? "暂停 (空格)" : "播放 (空格)"}
              icon={playing ? PauseIcon : PlayIcon}
              onClick={togglePlay}
            />
            <IconBtn label="下一句 (↓)" icon={SkipForwardIcon} onClick={() => step(true)} />
            <span className="ml-2 font-mono text-[12px] text-(--fg)/90 tabular-nums">
              {time(position)}
            </span>
            <span className="font-mono text-[12px] text-(--fg)/35 tabular-nums">
              / {time(meta.duration)}
            </span>

            <button
              type="button"
              onClick={cycleSpeed}
              title="切换播放倍速"
              className="vx-press-icon ml-2 h-6 rounded-(--r-sm) bg-(--well) px-2 font-mono text-[11px] text-(--fg)/70 tabular-nums hover:bg-(--btn-hover) hover:text-(--fg)"
            >
              {speed}×
            </button>

            <IconBtn
              label={loopCue ? "关闭单句循环" : "开启单句循环"}
              icon={Repeat1Icon}
              active={loopCue}
              onClick={() => setLoopCue((v) => !v)}
            />

            <div className="ml-2 flex items-center gap-0.5 text-(--fg)/45">
              <ClockIcon className="mr-0.5 size-3" />
              <button
                type="button"
                title="全片字幕提前 0.2 秒"
                onClick={() => void send({ type: "shiftCues", id, offsetSec: -0.2, revision })}
                className="vx-press-icon h-6 rounded-(--r-sm) px-1.5 font-mono text-[10.5px] hover:bg-(--well) hover:text-(--fg)"
              >
                -0.2s
              </button>
              <button
                type="button"
                title="全片字幕延后 0.2 秒"
                onClick={() => void send({ type: "shiftCues", id, offsetSec: 0.2, revision })}
                className="vx-press-icon h-6 rounded-(--r-sm) px-1.5 font-mono text-[10.5px] hover:bg-(--well) hover:text-(--fg)"
              >
                +0.2s
              </button>
            </div>

            <div className="ml-auto flex items-center gap-1">
              <div className="mr-1 flex w-[116px] items-center gap-2 text-(--fg)/45">
                <Volume2Icon className="size-3.5 shrink-0" />
                <Range
                  label="音量"
                  value={volume}
                  min={0}
                  max={100}
                  onChange={(v) => {
                    setVolume(v);
                    if (video.current) video.current.volume = v / 100;
                  }}
                />
              </div>
              <span className="mx-0.5 h-3.5 w-px bg-(--hair)" />
              <IconBtn
                label="独立窗口播放"
                icon={AppWindowIcon}
                active={Boolean(
                  playerWin?.open && playerWin.taskId === id && playerWin.mode === "standard",
                )}
                onClick={() => openPlayerWindow("standard")}
              />
              <IconBtn
                label="画中画悬浮小窗"
                icon={PictureInPicture2Icon}
                active={Boolean(
                  playerWin?.open && playerWin.taskId === id && playerWin.mode === "pip",
                )}
                onClick={() => openPlayerWindow("pip")}
              />
              <IconBtn
                label={theater ? "退出影院模式 (T)" : "影院放大模式 (T)"}
                icon={theater ? PanelBottomOpenIcon : PanelBottomCloseIcon}
                active={theater}
                onClick={() => setTheater((v) => !v)}
              />
              <IconBtn
                label={isFullscreen ? "退出全屏 (F)" : "全屏播放 (F)"}
                icon={isFullscreen ? Minimize2Icon : Maximize2Icon}
                active={isFullscreen}
                onClick={toggleFullscreen}
              />
            </div>
          </div>

          <div className="mt-1.5 overflow-hidden px-0.5">
            <Waveform
              cues={cues}
              current={current}
              onSeek={seek}
              duration={meta.duration}
              position={position}
              peaks={peaks}
            />
          </div>
        </div>

        {/* Bilingual Subtitle Table */}
        {!theater ? (
          <div className="relative flex min-h-0 flex-1 flex-col bg-(--bg)">
            {/* Optional Find & Replace Strip */}
            {findOpen ? (
              <div className="vx-enter-panel flex shrink-0 items-center gap-2 border-b border-(--line) bg-(--bar) px-3.5 py-1.5">
                <input
                  autoFocus
                  value={findText}
                  onChange={(e) => setFindText(e.target.value)}
                  placeholder="查找原文或译文…"
                  className={inputCls + " w-44"}
                />
                <input
                  value={replaceText}
                  onChange={(e) => setReplaceText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && findText) {
                      void send({
                        type: "replaceAll",
                        id,
                        find: findText,
                        replace: replaceText,
                        revision,
                      });
                    }
                  }}
                  placeholder="替换译文为…"
                  className={inputCls + " w-44"}
                />
                <Btn
                  onClick={() =>
                    void send({
                      type: "replaceAll",
                      id,
                      find: findText,
                      replace: replaceText,
                      revision,
                    })
                  }
                >
                  全部替换
                </Btn>
                <span className="ml-auto text-[11px] text-(--fg)/45 tabular-nums">
                  匹配 {visibleCues.length} 句
                </span>
                <IconBtn label="关闭查找" icon={XIcon} onClick={() => setFindOpen(false)} />
              </div>
            ) : null}

            {checked.size > 0 ? (
              <BatchBar count={checked.size} onClear={() => setChecked(new Set())}>
                <Btn onClick={() => retranslate(selection)}>
                  <RotateCwIcon className="size-3.5" />
                  重译所选
                </Btn>
                <Btn onClick={() => editCues("review", selection)}>
                  <CheckIcon className="size-3.5" />
                  标记已校对
                </Btn>
                {selection.length >= 2 ? (
                  <Btn onClick={() => mergeIds(selection)}>
                    <MergeIcon className="size-3.5" />
                    合并
                  </Btn>
                ) : null}
                <Btn danger onClick={() => editCues("delete", selection)}>
                  <Trash2Icon className="size-3.5" />
                  删除
                </Btn>
              </BatchBar>
            ) : null}

            {/* Anomaly Filter & Column Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-(--line) px-3.5 py-1.5">
              <div className="w-[248px]">
                <Seg
                  full
                  value={cueFilter}
                  options={["全部", "待译", "未校对", "语速快"] as const}
                  onChange={setCueFilter}
                />
              </div>
              <span className="text-[11px] text-(--fg)/40 tabular-nums">
                显示 {visibleCues.length} / {cues.length} 句
              </span>
            </div>

            <div className="grid shrink-0 grid-cols-[28px_36px_74px_minmax(0,1fr)_minmax(0,1fr)_40px_48px] gap-3 border-b border-(--line) px-3.5 py-1.5 text-[11px] text-(--fg)/45">
              <Check
                label="全选"
                checked={checked.size === visibleCues.length && visibleCues.length > 0}
                onChange={(on) =>
                  setChecked(on ? new Set(visibleCues.map((c) => c.id)) : new Set())
                }
              />
              <span>#</span>
              <span>时间</span>
              <span>原文</span>
              <span>译文（双击编辑）</span>
              <span className="text-right">字/秒</span>
              <span>状态</span>
            </div>

            <div
              ref={listRef}
              className="min-h-0 flex-1 overflow-y-auto pb-12 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {visibleCues.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-2.5 text-(--fg)/45">
                  <p className="text-[12.5px]">
                    {cues.length === 0 ? "当前视频还没有字幕轨" : "当前筛选下没有匹配的字幕"}
                  </p>
                  {cues.length === 0 ? (
                    <Btn onClick={() => void send({ type: "importSubs", id })}>
                      <SubtitlesIcon className="size-3.5" />
                      导入 SRT / VTT 字幕
                    </Btn>
                  ) : null}
                </div>
              ) : (
                visibleCues.map((c, i) => {
                  const fast = cps(c) > 9 && Boolean(c.zh);
                  const isCurrent = cue?.id === c.id;
                  const fullIdx = cues.findIndex((x) => x.id === c.id);
                  return (
                    <div
                      key={c.id}
                      data-cue-id={c.id}
                      role="row"
                      onClick={() => seek(c.start)}
                      onDoubleClick={() => {
                        setEditing(c.id);
                        setDraft(c.zh);
                      }}
                      onContextMenu={(e) => {
                        seek(c.start);
                        menu.open(e, rowMenu(c, fullIdx));
                      }}
                      className={cn(
                        "grid cursor-default grid-cols-[28px_36px_74px_minmax(0,1fr)_minmax(0,1fr)_40px_48px] items-center gap-3 px-3.5 py-[6px] text-[12.5px] transition-colors",
                        isCurrent
                          ? "bg-(--sel)"
                          : checked.has(c.id)
                            ? "bg-(--sel-weak)"
                            : i % 2 === 1
                              ? "bg-(--fg)/[0.016]"
                              : "",
                      )}
                    >
                      <Check
                        label={`选择第 ${c.id} 句`}
                        checked={checked.has(c.id)}
                        onChange={(on) => toggleCheck(c.id, on)}
                      />
                      <span className="font-mono text-[11px] text-(--fg)/35 tabular-nums">
                        {c.id}
                      </span>
                      <span className="font-mono text-[11px] text-(--fg)/50 tabular-nums">
                        {time(c.start)}
                      </span>
                      <span
                        className={cn(
                          "truncate",
                          c.status === "pending" ? "text-(--fg)/45" : "text-(--fg)/65",
                        )}
                      >
                        {c.en || "—"}
                      </span>
                      {editing === c.id ? (
                        <input
                          autoFocus
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          onBlur={() => commitEdit(c.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commitEdit(c.id);
                            if (e.key === "Escape") setEditing(null);
                          }}
                          className="h-[22px] min-w-0 rounded-(--r-sm) bg-(--field) px-1.5 text-[12.5px] text-(--fg) ring-1 ring-(--accent) outline-none"
                        />
                      ) : (
                        <span className="truncate text-(--fg)">{c.zh || "—"}</span>
                      )}
                      <span
                        className={cn(
                          "text-right font-mono text-[11px] tabular-nums",
                          fast ? "text-(--warn)" : "text-(--fg)/35",
                        )}
                      >
                        {c.zh ? cps(c) : "—"}
                      </span>
                      <span className={cn("text-[11px]", STATUS_TONE[c.status])}>
                        {STATUS_LABEL[c.status]}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            {/* Floating Icon-Only Quick-Locate Buttons */}
            {visibleCues.length > 0 && (nearestCue || writingCue) ? (
              <div className="pointer-events-none absolute right-3.5 bottom-3 z-20 flex items-center gap-1.5">
                {writingCue ? (
                  <div className="vx-enter-float pointer-events-auto rounded-full bg-(--menu)/92 p-0.5 shadow-[0_4px_14px_rgba(0,0,0,0.3),0_0_0_1px_var(--hair)] backdrop-blur-md">
                    <IconBtn
                      side="top"
                      label={`定位翻译中 #${writingCue.id}`}
                      icon={LanguagesIcon}
                      active
                      onClick={() => scrollToCue(writingCue.id)}
                    />
                  </div>
                ) : null}
                {nearestCue ? (
                  <div className="vx-enter-float pointer-events-auto rounded-full bg-(--menu)/92 p-0.5 shadow-[0_4px_14px_rgba(0,0,0,0.3),0_0_0_1px_var(--hair)] backdrop-blur-md">
                    <IconBtn
                      side="top"
                      label={`定位当前行 #${nearestCue.id}`}
                      icon={CrosshairIcon}
                      onClick={() => scrollToCue(nearestCue.id)}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Right 5-Tab Inspector */}
      {!theater ? (
        <aside className="flex w-[296px] shrink-0 flex-col border-l border-(--line) bg-(--panel)">
          <div className="flex h-[40px] shrink-0 items-center border-b border-(--line) bg-(--bar) px-2.5">
            <Seg
              full
              value={tab}
              options={["样式", "翻译", "总结", "文件", "导出"] as const}
              onChange={setTab}
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tab === "样式" ? (
              <>
                <Group title="显示模式">
                  <Field label="语言">
                    <Seg
                      full
                      value={display}
                      options={["双语", "仅中文", "仅原文"] as const}
                      onChange={setDisplay}
                    />
                  </Field>
                  <Field label="中文在上">
                    <Toggle checked={zhFirst} onChange={setZhFirst} />
                  </Field>
                </Group>

                <Group title="中文字幕">
                  <Field label="字体">
                    <NativeSelect
                      value={font}
                      options={Object.keys(CAPTION_FONTS)}
                      onChange={(v) => setFont(v as CaptionFont)}
                      className="flex-1"
                    />
                  </Field>
                  <Field label="字号" hint={`${size}px`}>
                    <Range label="中文字号" value={size} min={16} max={40} onChange={setSize} />
                  </Field>
                  <Field label="颜色">
                    <div className="flex gap-2">
                      {COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={`颜色 ${c}`}
                          onClick={() => setColor(c)}
                          className={cn(
                            "size-5 rounded-full ring-offset-2 ring-offset-(--panel) transition-transform",
                            color === c
                              ? "scale-105 ring-2 ring-(--accent)"
                              : "ring-1 ring-(--fg)/20",
                          )}
                          style={{ background: c }}
                        />
                      ))}
                    </div>
                  </Field>
                </Group>

                <Group title="英文字幕">
                  <Field label="字号比例" hint={`${enScale}%`}>
                    <Range
                      label="英文字号比例"
                      value={enScale}
                      min={40}
                      max={90}
                      onChange={setEnScale}
                    />
                  </Field>
                  <Field label="不透明度" hint={`${enOpacity}%`}>
                    <Range
                      label="英文不透明度"
                      value={enOpacity}
                      min={40}
                      max={100}
                      onChange={setEnOpacity}
                    />
                  </Field>
                </Group>

                <Group title="位置与底衬">
                  <Field label="背景">
                    <Seg
                      full
                      value={backdrop}
                      options={["无", "阴影", "底条"] as const}
                      onChange={setBackdrop}
                    />
                  </Field>
                  <Field label="底边距" hint={`${margin}%`}>
                    <Range label="底边距" value={margin} min={2} max={20} onChange={setMargin} />
                  </Field>
                </Group>

                <Group title="样式预设库">
                  <div className="flex flex-wrap gap-1.5">
                    {presets.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center rounded-(--r-sm) bg-(--well) text-[11.5px]"
                      >
                        <button
                          type="button"
                          onClick={() => applyPreset(p)}
                          className="px-2 py-1 text-(--fg)/80 transition-colors hover:text-(--fg)"
                        >
                          {p.name}
                        </button>
                        {!p.builtin ? (
                          <button
                            type="button"
                            aria-label={`删除预设 ${p.name}`}
                            onClick={() => void send({ type: "deletePreset", id: p.id })}
                            className="pr-1.5 text-(--fg)/35 hover:text-(--danger)"
                          >
                            <XIcon className="size-3" />
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                  <div className="mt-2.5 flex gap-1.5">
                    <input
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      placeholder="新预设名称…"
                      className={inputCls + " flex-1"}
                    />
                    <Btn
                      onClick={async () => {
                        if (!presetName.trim()) return;
                        if (await send({ type: "savePreset", name: presetName, style })) {
                          setPresetName("");
                        }
                      }}
                    >
                      <PlusIcon className="size-3.5" />
                      保存
                    </Btn>
                  </div>
                </Group>
              </>
            ) : null}

            {tab === "翻译" ? (
              <>
                <Group title="翻译语言">
                  <Field
                    label="源语言"
                    hint={
                      sourceLang === "auto" && detectedSourceLang
                        ? `识别：${getTranslationLangLabel(detectedSourceLang)}`
                        : undefined
                    }
                  >
                    <LabeledSelect
                      value={sourceLang}
                      options={SOURCE_LANG_OPTS}
                      onChange={setSourceLang}
                    />
                  </Field>
                  <Field label="目标语言">
                    <LabeledSelect
                      value={targetLang}
                      options={TARGET_LANG_OPTS}
                      onChange={setTargetLang}
                    />
                  </Field>
                  {task.targetLang ? (
                    <p className="mt-2 text-[11px] text-(--fg)/45">
                      当前译文语言：{getTranslationLangLabel(task.targetLang)}
                    </p>
                  ) : null}
                </Group>

                <Group title="当前翻译配置">
                  <KeyValue
                    rows={[
                      ["服务商", settings.provider],
                      ["模型", settings.model],
                      ["批次大小", `${settings.batchSize} 句 / 批`],
                      ["上下文", "前 3 句滑动窗口"],
                    ]}
                  />
                  <p className="mt-3 text-[11.5px] leading-relaxed text-(--fg)/45">
                    自动套用全局与本项目术语表，已标记「已校对」的句子不会被覆盖（切换目标语言后可全量重译）。
                  </p>
                  <div className="mt-3.5 flex flex-col gap-2">
                    <Btn
                      primary
                      className="w-full"
                      onClick={() => retranslate(undefined, targetLangChanged)}
                    >
                      <RotateCwIcon className="size-3.5" />
                      {targetLangChanged
                        ? `全部重译为 ${getTranslationLangLabel(targetLang)}`
                        : "翻译所有未校对句子"}
                    </Btn>
                    {selection.length > 0 ? (
                      <Btn className="w-full" onClick={() => retranslate(selection)}>
                        重译已选 {selection.length} 句
                      </Btn>
                    ) : null}
                    {cue ? (
                      <Btn className="w-full" onClick={() => retranslate([cue.id])}>
                        重译当前句 (#{cue.id})
                      </Btn>
                    ) : null}
                  </div>
                  {task.error ? (
                    <div className="mt-3 rounded-(--r) bg-(--danger)/10 p-2.5 text-[11.5px] leading-relaxed text-(--danger) break-words">
                      {formatError(task.error)}
                    </div>
                  ) : null}
                </Group>
              </>
            ) : null}

            {tab === "总结" ? (
              <>
                <Group
                  title="AI 视频总结与章节"
                  action={
                    task.summary ? (
                      <IconBtn
                        label="重新生成总结"
                        icon={RotateCwIcon}
                        onClick={() => void runSummarize()}
                      />
                    ) : null
                  }
                >
                  {!task.summary ? (
                    <div className="flex flex-col gap-3">
                      <p className="text-[12px] leading-relaxed text-(--fg)/55">
                        基于当前字幕自动生成中文内容概览、核心要点与可点击跳转的章节目录（支持导出为
                        Markdown 笔记）。
                      </p>
                      <Btn primary className="w-full" onClick={() => void runSummarize()}>
                        {summarizing ? (
                          <Loader2Icon className="size-3.5 animate-spin" />
                        ) : (
                          <FileTextIcon className="size-3.5" />
                        )}
                        {summarizing ? "正在生成总结…" : "生成 AI 章节总结"}
                      </Btn>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3.5">
                      <p className="text-[12.5px] leading-relaxed text-(--fg)/85">
                        {task.summary.overview}
                      </p>

                      {task.summary.takeaways.length > 0 ? (
                        <div>
                          <p className="mb-1.5 text-[11px] font-medium text-(--fg)/45">核心要点</p>
                          <ul className="space-y-1 text-[12px] leading-relaxed text-(--fg)/75">
                            {task.summary.takeaways.map((point, idx) => (
                              <li key={idx} className="flex gap-1.5">
                                <span className="text-(--accent-text)">•</span>
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {task.summary.chapters.length > 0 ? (
                        <div>
                          <p className="mb-1.5 text-[11px] font-medium text-(--fg)/45">
                            章节导航（点击跳转）
                          </p>
                          <div className="flex flex-col gap-1">
                            {task.summary.chapters.map((ch, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => seek(ch.startSec)}
                                style={{ "--stagger-i": Math.min(idx, 6) } as CSSProperties}
                                className="vx-stagger-item vx-press rounded-(--r) bg-(--well) px-2.5 py-2 text-left hover:bg-(--sel-weak)"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate text-[12px] font-medium text-(--fg)">
                                    {ch.title}
                                  </span>
                                  <span className="shrink-0 font-mono text-[10.5px] text-(--accent-text) tabular-nums">
                                    {durationShort(ch.startSec)}
                                  </span>
                                </div>
                                {ch.summary ? (
                                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-(--fg)/50">
                                    {ch.summary}
                                  </p>
                                ) : null}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      <Btn className="w-full" onClick={() => void runExport("md")}>
                        <FileTextIcon className="size-3.5" />
                        导出 Markdown 双语笔记
                      </Btn>
                    </div>
                  )}
                </Group>
              </>
            ) : null}

            {tab === "文件" ? (
              <>
                <Group title="媒体参数">
                  <KeyValue
                    rows={[
                      ["分辨率", `${meta.width} × ${meta.height}`],
                      ["帧率", `${meta.fps.toFixed(2)} fps`],
                      ["视频编码", meta.codec.toUpperCase()],
                      ["时长", time(meta.duration)],
                      ["文件大小", `${(meta.size / 1048576).toFixed(1)} MB`],
                      ["音轨", meta.audio ? "含音轨" : "静音"],
                    ]}
                  />
                </Group>
                <div className="p-3.5">
                  <Btn className="w-full" onClick={() => void send({ type: "revealInFinder", id })}>
                    <FolderOpenIcon className="size-3.5" />
                    在访达中显示原文件
                  </Btn>
                </div>
              </>
            ) : null}

            {tab === "导出" ? (
              <>
                <Group title="导出封装格式">
                  <div className="flex flex-col gap-1" role="radiogroup">
                    {EXPORT_META.map((item) => (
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
                </Group>
                <Group title="片段截取导出">
                  <Field label="仅导片段">
                    <Toggle checked={clipEnabled} onChange={setClipEnabled} />
                  </Field>
                  {clipEnabled ? (
                    <div className="mt-2 flex flex-col gap-2 text-[11.5px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-(--fg)/70 tabular-nums">
                          入点 {time(clipStart)}
                        </span>
                        <Btn
                          onClick={() => {
                            const s = Math.max(0, Number(position.toFixed(2)));
                            setClipStart(s);
                            if (clipEnd <= s + 0.5) setClipEnd(Math.min(meta.duration, s + 30));
                          }}
                        >
                          设为当前播放点
                        </Btn>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-(--fg)/70 tabular-nums">
                          出点 {time(clipEnd)}
                        </span>
                        <Btn
                          onClick={() => {
                            const e = Math.max(clipStart + 0.5, Number(position.toFixed(2)));
                            setClipEnd(Math.min(meta.duration, e));
                          }}
                        >
                          设为当前播放点
                        </Btn>
                      </div>
                      <p className="text-[11px] text-(--fg)/45 tabular-nums">
                        片段时长 {durationShort(Math.max(0, clipEnd - clipStart))}
                        （字幕时间轴自动归零对齐）
                      </p>
                    </div>
                  ) : null}
                </Group>
                <div className="p-3.5">
                  <Btn primary className="w-full" onClick={() => void runExport()}>
                    <DownloadIcon className="size-3.5" />
                    {exporting ? "正在导出…" : clipEnabled ? "导出所选片段" : "选择位置并导出"}
                  </Btn>
                </div>
              </>
            ) : null}
          </div>
        </aside>
      ) : null}

      {menu.node}
    </div>
  );
}

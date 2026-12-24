import {
  createTranslator,
  defaultStyle,
  resolveUiLocale,
  type SubtitleCue as Cue,
  type SubtitleStyle,
  type VideoXSnapshot,
} from "@snap/core";
import { TooltipProvider } from "@snap/design";
import {
  LayoutGridIcon,
  Maximize2Icon,
  Minimize2Icon,
  PauseIcon,
  PictureInPicture2Icon,
  PinIcon,
  PlayIcon,
  SkipBackIcon,
  SkipForwardIcon,
  SubtitlesIcon,
  XIcon,
} from "lucide-react";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "../../../../../../packages/design/src/lib/utils";
import { lookVars } from "../../../../../../packages/design/src/pages/videox/app/look";
import type { PlayerWindowState } from "../../../shared/videox-ipc";
import { IS_MAC } from "../lib/platform";
import {
  clampVolume,
  durationShort,
  media,
  nextPlaybackSpeed,
  notice,
  PlayerVolumeControl,
  resolveMuteToggle,
} from "./common";
import { SubtitleOverlay, useContainerSize } from "./subtitle-overlay";

const DISPLAY_MODES = ["双语", "仅中文", "仅原文", "隐藏"] as const;
type LocalDisplay = (typeof DISPLAY_MODES)[number];

const DRAG_STYLE = { WebkitAppRegion: "drag" } as CSSProperties;
const NO_DRAG_STYLE = { WebkitAppRegion: "no-drag" } as CSSProperties;

export function VideoXPlayerApp() {
  const [snapshot, setSnapshot] = useState<VideoXSnapshot>();
  const [playerState, setPlayerState] = useState<PlayerWindowState | null>(null);
  const [cues, setCues] = useState<Cue[]>([]);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [volume, setVolume] = useState(100);
  const [muted, setMuted] = useState(false);
  const lastVolumeRef = useRef(100);
  const [displayOverride, setDisplayOverride] = useState<LocalDisplay | null>(null);
  const [hudVisible, setHudVisible] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const loadedTaskRef = useRef<string | null>(null);
  const pendingSeekRef = useRef<{ position: number; autoplay: boolean; speed: number } | null>(
    null,
  );
  const { width, height } = useContainerSize(containerRef);

  const mode = snapshot?.settings.appearance ?? "dark";

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", mode === "dark");
    const vars = lookVars(mode) as Record<string, string>;
    for (const [k, v] of Object.entries(vars)) {
      if (k.startsWith("--")) root.style.setProperty(k, v);
    }
  }, [mode]);

  useEffect(() => {
    const updateSnap = (s: VideoXSnapshot) =>
      setSnapshot((old) => (old && old.sequence > s.sequence ? old : s));
    const offSnap = window.videox.onChange(updateSnap);
    const offPlayer = window.videox.player.onChange((next) => {
      setPlayerState((prev) => {
        if (next.taskId && next.taskId !== prev?.taskId) {
          pendingSeekRef.current = {
            position: next.position,
            autoplay: next.playing,
            speed: next.speed || 1,
          };
          setSpeed(next.speed || 1);
          setPosition(next.position);
        }
        return next;
      });
    });

    void window.videox.snapshot().then(updateSnap).catch(notice);
    void window.videox.player
      .getState()
      .then((initial) => {
        if (initial.taskId) {
          pendingSeekRef.current = {
            position: initial.position,
            autoplay: initial.playing,
            speed: initial.speed || 1,
          };
          setSpeed(initial.speed || 1);
          setPosition(initial.position);
        }
        setPlayerState(initial);
      })
      .catch(notice);

    return () => {
      offSnap();
      offPlayer();
    };
  }, []);

  const taskId = playerState?.taskId ?? null;
  const task = useMemo(
    () => snapshot?.tasks.find((t) => t.id === taskId),
    [snapshot?.tasks, taskId],
  );
  const revision = task?.revision ?? 0;

  useEffect(() => {
    if (!taskId) {
      setCues([]);
      return;
    }
    let ignore = false;
    void window.videox
      .cues(taskId)
      .then((loaded) => {
        if (!ignore) setCues(loaded);
      })
      .catch(notice);
    return () => {
      ignore = true;
    };
  }, [taskId, revision]);

  const effectiveStyle: SubtitleStyle = useMemo(() => {
    const base = playerState?.style ?? defaultStyle;
    if (displayOverride && displayOverride !== "隐藏") {
      return { ...base, display: displayOverride };
    }
    return base;
  }, [playerState?.style, displayOverride]);

  const adjustSubtitleSize = useCallback(
    (delta: number) => {
      const nextSize = Math.max(14, Math.min(48, effectiveStyle.size + delta));
      void window.videox.player.update({
        style: { ...effectiveStyle, size: nextSize },
      });
    },
    [effectiveStyle],
  );

  const currentCue = useMemo(
    () => cues.find((c) => c.start <= position && c.end > position),
    [cues, position],
  );

  const reportPlayback = useCallback(
    (patch?: { position?: number; playing?: boolean; speed?: number }) => {
      const el = videoRef.current;
      void window.videox.player.update({
        position: patch?.position ?? el?.currentTime ?? position,
        playing: patch?.playing ?? (el ? !el.paused : playing),
        speed: patch?.speed ?? speed,
      });
    },
    [playing, position, speed],
  );

  // Periodically sync playback position back to main process while playing
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const el = videoRef.current;
      if (el) {
        void window.videox.player.update({ position: el.currentTime, playing: true });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing]);

  // Sync position before window unloads
  useEffect(() => {
    const onUnload = () => {
      const el = videoRef.current;
      if (el) {
        void window.videox.player.update({ position: el.currentTime, playing: false });
      }
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, []);

  const revealHud = useCallback(() => {
    setHudVisible(true);
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    if (playing) {
      hideTimerRef.current = window.setTimeout(() => setHudVisible(false), 2200);
    }
  }, [playing]);

  useEffect(() => {
    if (!playing) {
      setHudVisible(true);
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
      return;
    }
    hideTimerRef.current = window.setTimeout(() => setHudVisible(false), 2200);
    return () => {
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    };
  }, [playing]);

  const seek = useCallback(
    (next: number) => {
      const el = videoRef.current;
      const total = el?.duration || task?.meta?.duration || duration || 0;
      const clamped = Math.max(0, total > 0 ? Math.min(total, next) : next);
      if (el) el.currentTime = clamped;
      setPosition(clamped);
      reportPlayback({ position: clamped });
    },
    [duration, reportPlayback, task?.meta?.duration],
  );

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) void el.play().catch(notice);
    else el.pause();
  }, []);

  const stepCue = useCallback(
    (next: boolean) => {
      const row = next
        ? cues.find((c) => c.start > position + 0.05)
        : cues.findLast((c) => c.start < position - 0.15);
      seek(row?.start ?? (next ? duration : 0));
    },
    [cues, duration, position, seek],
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
    revealHud();
  }, [applyVolume, muted, revealHud, volume]);

  const cycleSpeed = useCallback(() => {
    const next = nextPlaybackSpeed(speed);
    setSpeed(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
    reportPlayback({ speed: next });
  }, [reportPlayback, speed]);

  const cycleDisplay = useCallback(() => {
    const current: LocalDisplay = displayOverride ?? effectiveStyle.display;
    const idx = DISPLAY_MODES.indexOf(current);
    setDisplayOverride(DISPLAY_MODES[(idx + 1) % DISPLAY_MODES.length] ?? "双语");
  }, [displayOverride, effectiveStyle.display]);

  const isPip = playerState?.mode === "pip";
  const isFullscreen = Boolean(playerState?.fullscreen);
  const isAlwaysOnTop = Boolean(playerState?.alwaysOnTop);
  const compact = isPip && width < 350;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.key === "Escape" && isFullscreen) {
        e.preventDefault();
        void window.videox.player.update({ fullscreen: false });
        revealHud();
        return;
      }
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
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        stepCue(false);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        stepCue(true);
      } else if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === "m") {
        e.preventDefault();
        toggleMute();
      } else if (e.key.toLowerCase() === "f" && !isPip) {
        e.preventDefault();
        void window.videox.player.update({ fullscreen: !isFullscreen });
      } else if (e.key.toLowerCase() === "p") {
        e.preventDefault();
        void window.videox.player.update({ mode: isPip ? "standard" : "pip" });
      } else if (e.key.toLowerCase() === "t") {
        e.preventDefault();
        void window.videox.player.update({ alwaysOnTop: !isAlwaysOnTop });
      }
      revealHud();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isAlwaysOnTop,
    isFullscreen,
    isPip,
    position,
    revealHud,
    seek,
    stepCue,
    toggleMute,
    togglePlay,
  ]);

  const totalDuration = duration || task?.meta?.duration || 0;
  const progressPct = totalDuration > 0 ? Math.min(100, (position / totalDuration) * 100) : 0;
  const subtitleHidden = displayOverride === "隐藏";
  const uiLocale = resolveUiLocale(
    snapshot?.settings.locale,
    typeof navigator !== "undefined" ? (navigator.languages?.[0] ?? navigator.language) : undefined,
  );
  const t = useMemo(() => createTranslator(uiLocale), [uiLocale]);
  const activeDisplay: LocalDisplay = displayOverride ?? effectiveStyle.display;
  const activeDisplayLabel =
    activeDisplay === "双语"
      ? t("theater.style.display.bilingual")
      : activeDisplay === "仅中文"
        ? t("theater.style.display.zhOnly")
        : activeDisplay === "仅原文"
          ? t("theater.style.display.enOnly")
          : t("theater.style.display.hidden");

  return (
    <TooltipProvider>
      <div
        ref={containerRef}
        style={lookVars(mode)}
        onMouseMove={revealHud}
        onMouseLeave={() => {
          if (playing) setHudVisible(false);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          void window.videox.player.showMenu();
        }}
        className="relative flex h-screen w-screen select-none flex-col overflow-hidden bg-[#090A0C] text-white"
      >
        {taskId ? (
          <video
            ref={videoRef}
            key={taskId}
            src={media(taskId)}
            playsInline
            muted={muted || volume === 0}
            onClick={togglePlay}
            onDoubleClick={() => {
              if (isPip) {
                void window.videox.player.update({ mode: "standard" });
              } else {
                void window.videox.player.update({ fullscreen: !isFullscreen });
              }
            }}
            onPlay={() => {
              setPlaying(true);
              reportPlayback({ playing: true });
            }}
            onPause={() => {
              setPlaying(false);
              reportPlayback({ playing: false });
            }}
            onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => {
              const el = e.currentTarget;
              const effectiveMuted = muted || volume === 0;
              setDuration(el.duration || task?.meta?.duration || 0);
              el.volume = effectiveMuted ? 0 : volume / 100;
              el.muted = effectiveMuted;
              const pending = pendingSeekRef.current;
              if (pending && loadedTaskRef.current !== taskId) {
                loadedTaskRef.current = taskId;
                el.playbackRate = pending.speed;
                el.currentTime = pending.position;
                setPosition(pending.position);
                if (pending.autoplay) {
                  void el.play().catch(notice);
                }
                pendingSeekRef.current = null;
              } else {
                el.playbackRate = speed;
              }
            }}
            className="size-full cursor-pointer object-contain"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-[13px] text-white/50">
            {t("player.waitingVideo")}
          </div>
        )}

        {/* Adaptive Bilingual Subtitles */}
        {!subtitleHidden ? (
          <SubtitleOverlay
            cue={currentCue}
            style={effectiveStyle}
            containerWidth={width}
            containerHeight={height}
            bottomOffsetPx={hudVisible ? (compact ? 42 : 58) : 0}
          />
        ) : null}

        {/* Top Chrome / Drag Bar */}
        <div
          style={DRAG_STYLE}
          className={cn(
            "absolute inset-x-0 top-0 z-20 flex h-10 items-center justify-between gap-2 bg-gradient-to-b from-black/75 via-black/35 to-transparent px-3 transition-opacity duration-200",
            IS_MAC && !isPip && !isFullscreen && "pl-[76px]",
            hudVisible ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        >
          <p className="min-w-0 flex-1 truncate text-[12px] font-medium text-white/90 drop-shadow-xs">
            {task?.title ?? t("player.defaultTitle")}
          </p>

          <div style={NO_DRAG_STYLE} className="flex shrink-0 items-center gap-1">
            {!compact ? (
              <button
                type="button"
                title={t("player.backToMain")}
                onClick={() => {
                  reportPlayback({ playing: false });
                  videoRef.current?.pause();
                  void window.videox.player.focusMain();
                }}
                className="flex h-6 items-center gap-1 rounded-md bg-white/10 px-2 text-[11px] text-white/85 backdrop-blur-xs transition-colors hover:bg-white/20"
              >
                <LayoutGridIcon className="size-3" />
                {!isPip ? <span>{t("player.mainWindow")}</span> : null}
              </button>
            ) : null}

            <button
              type="button"
              title={isAlwaysOnTop ? t("player.unpin") : t("player.pin")}
              onClick={() => void window.videox.player.update({ alwaysOnTop: !isAlwaysOnTop })}
              className={cn(
                "flex size-6 items-center justify-center rounded-md backdrop-blur-xs transition-colors",
                isAlwaysOnTop
                  ? "bg-(--accent) text-(--primary-fg)"
                  : "bg-white/10 text-white/85 hover:bg-white/20",
              )}
            >
              <PinIcon className="size-3" />
            </button>

            <button
              type="button"
              title={isPip ? t("player.expandWindow") : t("player.switchToPip")}
              onClick={() => void window.videox.player.update({ mode: isPip ? "standard" : "pip" })}
              className={cn(
                "flex size-6 items-center justify-center rounded-md backdrop-blur-xs transition-colors",
                isPip
                  ? "bg-(--accent) text-(--primary-fg)"
                  : "bg-white/10 text-white/85 hover:bg-white/20",
              )}
            >
              <PictureInPicture2Icon className="size-3" />
            </button>

            {!isPip ? (
              <button
                type="button"
                title={isFullscreen ? t("player.exitFullscreen") : t("player.enterFullscreen")}
                onClick={() => void window.videox.player.update({ fullscreen: !isFullscreen })}
                className="flex size-6 items-center justify-center rounded-md bg-white/10 text-white/85 backdrop-blur-xs transition-colors hover:bg-white/20"
              >
                {isFullscreen ? (
                  <Minimize2Icon className="size-3" />
                ) : (
                  <Maximize2Icon className="size-3" />
                )}
              </button>
            ) : (
              <button
                type="button"
                title={t("player.closePip")}
                onClick={() => {
                  reportPlayback({ playing: false });
                  void window.videox.player.close();
                }}
                className="flex size-6 items-center justify-center rounded-md bg-white/10 text-white/85 backdrop-blur-xs transition-colors hover:bg-red-500/80 hover:text-white"
              >
                <XIcon className="size-3" />
              </button>
            )}
          </div>
        </div>

        {/* Bottom Transport HUD */}
        <div
          style={NO_DRAG_STYLE}
          className={cn(
            "absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-3 pt-4 pb-2.5 transition-opacity duration-200",
            hudVisible ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        >
          {/* Progress Bar */}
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
            <div className="h-1 w-full overflow-hidden rounded-full bg-white/25 transition-all group-hover:h-1.5">
              <div
                className="h-full rounded-full bg-(--accent)"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Controls Row */}
          <div className="flex items-center gap-1.5">
            {!compact ? (
              <button
                type="button"
                title={t("player.prevCue")}
                onClick={() => stepCue(false)}
                className="flex size-6 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <SkipBackIcon className="size-3" />
              </button>
            ) : null}

            <button
              type="button"
              title={playing ? t("theater.pauseShortcut") : t("theater.playShortcut")}
              onClick={togglePlay}
              className="flex size-7 items-center justify-center rounded-full bg-white/18 text-white transition-colors hover:bg-white/28"
            >
              {playing ? (
                <PauseIcon className="size-3.5" />
              ) : (
                <PlayIcon className="size-3.5 fill-current pl-0.5" />
              )}
            </button>

            {!compact ? (
              <button
                type="button"
                title={t("player.nextCue")}
                onClick={() => stepCue(true)}
                className="flex size-6 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <SkipForwardIcon className="size-3" />
              </button>
            ) : null}

            <span className="ml-1 font-mono text-[11px] text-white/90 tabular-nums">
              {durationShort(position)}
              <span className="text-white/45"> / {durationShort(totalDuration)}</span>
            </span>

            <div className="ml-auto flex items-center gap-1.5">
              {!compact ? (
                <>
                  <PlayerVolumeControl
                    size="sm"
                    compactSlider={isPip}
                    volume={volume}
                    muted={muted}
                    muteLabel={muted || volume === 0 ? t("theater.unmute") : t("theater.mute")}
                    sliderLabel={t("player.volumeAria")}
                    onToggleMute={toggleMute}
                    onVolumeChange={(v) => {
                      applyVolume(v, v === 0);
                      revealHud();
                    }}
                  />

                  <button
                    type="button"
                    title={t("player.cycleSpeedTooltip")}
                    onClick={cycleSpeed}
                    className="h-6 rounded-md bg-white/12 px-2 font-mono text-[11px] text-white/85 tabular-nums transition-colors hover:bg-white/22"
                  >
                    {speed}×
                  </button>

                  <button
                    type="button"
                    title={t("player.cycleDisplayTooltip")}
                    onClick={cycleDisplay}
                    className={cn(
                      "flex h-6 items-center gap-1 rounded-md px-2 text-[11px] transition-colors",
                      subtitleHidden
                        ? "bg-white/10 text-white/45 hover:bg-white/20"
                        : "bg-white/15 text-white/90 hover:bg-white/25",
                    )}
                  >
                    <SubtitlesIcon className="size-3" />
                    <span>{activeDisplayLabel}</span>
                  </button>

                  {!subtitleHidden ? (
                    <div className="flex h-6 items-center overflow-hidden rounded-md bg-white/12 text-[10.5px] text-white/85">
                      <button
                        type="button"
                        title={t("theater.decreaseFont")}
                        onClick={() => adjustSubtitleSize(-2)}
                        className="h-full px-1.5 transition-colors hover:bg-white/15 hover:text-white"
                      >
                        A-
                      </button>
                      <span className="px-1 font-mono text-[10px] text-white/60 tabular-nums">
                        {effectiveStyle.size}
                      </span>
                      <button
                        type="button"
                        title={t("theater.increaseFont")}
                        onClick={() => adjustSubtitleSize(2)}
                        className="h-full px-1.5 transition-colors hover:bg-white/15 hover:text-white"
                      >
                        A+
                      </button>
                    </div>
                  ) : null}
                </>
              ) : (
                <button
                  type="button"
                  title={t("player.cycleSpeedTooltip")}
                  onClick={cycleSpeed}
                  className="h-6 rounded-md bg-white/12 px-1.5 font-mono text-[10.5px] text-white/85 tabular-nums hover:bg-white/22"
                >
                  {speed}×
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}

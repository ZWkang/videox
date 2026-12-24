import { Volume2Icon, VolumeXIcon } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, toast } from "@snap/design";
import {
  TRANSLATION_LANGUAGES,
  type ExportFormat,
  type Translator,
  type TranslationSourceLang,
  type TranslationTargetLang,
  type VideoTask,
} from "@snap/core";
import type { VideoXCommand } from "../../../shared/videox-ipc";
import { cn } from "../../../../../../packages/design/src/lib/utils";
import { clampVolume } from "./playback-controls";

export {
  PLAYBACK_SPEEDS,
  clampVolume,
  nextPlaybackSpeed,
  resolveMuteToggle,
} from "./playback-controls";

export const inputCls =
  "h-7 min-w-0 rounded-(--r) bg-(--field) px-2.5 text-[12px] text-(--fg) ring-1 ring-(--hair) outline-none placeholder:text-(--fg)/35 focus:ring-(--accent)";

export function formatError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const cleaned = raw.replace(/^Error:\s*/i, "").trim();
  const errorLine = cleaned
    .split("\n")
    .map((l) => l.trim())
    .findLast((l) => /^ERROR:/i.test(l));
  if (errorLine) return errorLine.replace(/^ERROR:\s*/i, "").trim();
  return cleaned.length > 180 ? `${cleaned.slice(0, 180)}…` : cleaned;
}

export function notice(message: unknown, kind: "info" | "success" | "error" = "error") {
  const text = formatError(message);
  if (!text) return;
  if (kind === "success") {
    toast.success(text, { id: "videox-toast" });
  } else if (kind === "info") {
    toast(text, { id: "videox-toast" });
  } else {
    toast.error(text, { id: "videox-toast-err" });
  }
}

export async function send(command: VideoXCommand, okMsg?: string) {
  try {
    const result = await window.videox.command(command);
    if (result) notice(result, "success");
    else if (okMsg) notice(okMsg, "success");
    return true;
  } catch (e) {
    notice(e, "error");
    return false;
  }
}

export function media(id: string) {
  return "videox-media://item/" + id + "/video";
}

export function poster(id: string) {
  return "videox-media://item/" + id + "/poster";
}

export function active(t: VideoTask) {
  return !t.paused && !["cancelled", "error", "done"].includes(t.state);
}

export function time(n: number) {
  const safe = Number.isFinite(n) && n >= 0 ? n : 0;
  return (
    String(Math.floor(safe / 60)).padStart(2, "0") +
    ":" +
    String(Math.floor(safe % 60)).padStart(2, "0") +
    "." +
    String(Math.floor(safe * 100) % 100).padStart(2, "0")
  );
}

export function durationShort(n: number) {
  const safe = Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function getSourceLangOptions(
  t: Translator,
): readonly { value: TranslationSourceLang; label: string }[] {
  return [
    { value: "auto", label: t("common.autoDetect") },
    ...TRANSLATION_LANGUAGES.map((l) => ({ value: l.code, label: l.label })),
  ];
}

export const TARGET_LANG_OPTS: readonly { value: TranslationTargetLang; label: string }[] =
  TRANSLATION_LANGUAGES.map((l) => ({ value: l.code, label: l.label }));

export function getExportMeta(
  t: Translator,
): readonly { id: ExportFormat; title: string; hint: string }[] {
  return [
    { id: "mkv", title: t("export.mkv.title"), hint: t("export.mkv.hint") },
    { id: "mp4", title: t("export.mp4.title"), hint: t("export.mp4.hint") },
    { id: "srt", title: t("export.srt.title"), hint: t("export.srt.hint") },
    { id: "ass", title: t("export.ass.title"), hint: t("export.ass.hint") },
    { id: "md", title: t("export.md.title"), hint: t("export.md.hint") },
  ];
}

export function LabeledSelect<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  const currentLabel = options.find((o) => o.value === value)?.label ?? value;
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (next) onChange(next as T);
      }}
    >
      <SelectTrigger
        size="sm"
        className={cn(
          "h-7 min-w-0 flex-1 rounded-(--r) border-0 bg-(--btn) px-2.5 text-[12px] text-(--fg)/90 hover:bg-(--btn-hover) focus-visible:ring-2 focus-visible:ring-(--accent-ring) dark:bg-(--btn) dark:hover:bg-(--btn-hover) [&_svg]:size-3 [&_svg]:text-(--fg)/45",
          className,
        )}
      >
        <SelectValue className="truncate">{currentLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent
        alignItemWithTrigger={false}
        className="rounded-(--r-lg) bg-(--menu) p-1 text-[12px] text-(--fg) shadow-xl ring-1 ring-(--hair)"
      >
        {options.map((o) => (
          <SelectItem
            key={o.value}
            value={o.value}
            className="rounded-(--r-sm) py-1.5 pr-7 pl-2 text-[12px] text-(--fg)/90 focus:bg-(--sel) focus:text-(--fg)"
          >
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function PlayerVolumeControl({
  volume,
  muted,
  muteLabel,
  sliderLabel,
  size = "md",
  compactSlider = false,
  onToggleMute,
  onVolumeChange,
}: {
  volume: number;
  muted: boolean;
  muteLabel: string;
  sliderLabel: string;
  size?: "sm" | "md";
  compactSlider?: boolean;
  onToggleMute: () => void;
  onVolumeChange: (next: number) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [sliderFocused, setSliderFocused] = useState(false);
  const [wheelActive, setWheelActive] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wheelTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!hovered) return;
    const onMove = (e: PointerEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      ) {
        setHovered(false);
      }
    };
    window.addEventListener("pointermove", onMove, true);
    return () => window.removeEventListener("pointermove", onMove, true);
  }, [hovered]);

  useEffect(() => {
    if (!dragging) return;
    const stop = () => setDragging(false);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("blur", stop);
    };
  }, [dragging]);

  useEffect(() => {
    const onBlur = () => setHovered(false);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("blur", onBlur);
      if (wheelTimerRef.current !== null) window.clearTimeout(wheelTimerRef.current);
    };
  }, []);

  const shown = muted ? 0 : clampVolume(volume);
  const pct = `${shown}%`;
  const isSm = size === "sm";
  const expanded = hovered || dragging || sliderFocused || wheelActive;

  return (
    <div
      ref={containerRef}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onWheel={(e) => {
        if (e.deltaY === 0) return;
        e.preventDefault();
        if (wheelTimerRef.current !== null) window.clearTimeout(wheelTimerRef.current);
        setWheelActive(true);
        wheelTimerRef.current = window.setTimeout(() => setWheelActive(false), 1000);
        onVolumeChange(clampVolume(shown + (e.deltaY < 0 ? 5 : -5)));
      }}
      className={cn(
        "flex items-center transition-colors duration-150",
        isSm ? "rounded-md" : "rounded-(--r)",
        expanded && (isSm ? "bg-white/12" : "bg-white/10"),
      )}
    >
      <div
        className={cn(
          "flex items-center overflow-hidden transition-[width,opacity,padding] duration-150 ease-out",
          isSm ? "h-6" : "h-7",
          expanded
            ? compactSlider
              ? "w-14 pl-2 pr-1 opacity-100"
              : isSm
                ? "w-16 pl-2 pr-1 opacity-100"
                : "w-[76px] pl-2.5 pr-1 opacity-100"
            : "pointer-events-none w-0 pl-0 pr-0 opacity-0",
        )}
      >
        <input
          type="range"
          aria-label={sliderLabel}
          title={`${sliderLabel} ${pct}`}
          min={0}
          max={100}
          value={shown}
          onPointerDown={() => setDragging(true)}
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible")) setSliderFocused(true);
          }}
          onBlur={() => setSliderFocused(false)}
          onChange={(e) => onVolumeChange(Number(e.target.value))}
          style={{ "--pct": pct } as CSSProperties}
          className="h-full w-full min-w-0 cursor-pointer appearance-none bg-transparent outline-none [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--accent)_var(--pct),rgba(255,255,255,0.24)_var(--pct))] [&::-webkit-slider-thumb]:-mt-1 [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_1px_3px_rgba(0,0,0,0.45)] focus-visible:[&::-webkit-slider-thumb]:shadow-[0_0_0_3px_var(--accent-ring)]"
        />
      </div>

      <button
        type="button"
        title={`${muteLabel} (${pct})`}
        aria-label={muteLabel}
        onClick={onToggleMute}
        className={cn(
          "flex shrink-0 items-center justify-center transition-colors",
          isSm
            ? "size-6 rounded-md text-white/80 hover:bg-white/15 hover:text-white"
            : "size-7 rounded-(--r) text-white/75 hover:bg-white/12 hover:text-white",
        )}
      >
        {shown === 0 ? (
          <VolumeXIcon className={isSm ? "size-3" : "size-3.5"} />
        ) : (
          <Volume2Icon className={isSm ? "size-3" : "size-3.5"} />
        )}
      </button>
    </div>
  );
}

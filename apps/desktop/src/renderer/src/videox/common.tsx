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
          "h-[26px] min-w-0 flex-1 rounded-(--r) border-0 bg-(--btn) px-2.5 text-[12px] text-(--fg)/90 hover:bg-(--btn-hover) focus-visible:ring-2 focus-visible:ring-(--accent-ring) dark:bg-(--btn) dark:hover:bg-(--btn-hover) [&_svg]:size-3 [&_svg]:text-(--fg)/45",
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

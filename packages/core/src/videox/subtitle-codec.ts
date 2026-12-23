import { defaultStyle, type SubtitleCue, type SubtitleStyle, type VideoSummary } from "./types";

function seconds(value: string) {
  return value
    .replace(",", ".")
    .split(":")
    .reduce((n, p) => n * 60 + Number(p), 0);
}
const timing =
  /^((?:\d+:)?\d{2}:\d{2}[.,]\d{1,3})\s*-->\s*((?:\d+:)?\d{2}:\d{2}[.,]\d{1,3})(?:\s.*)?$/;
const entities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  nbsp: " ",
  quot: '"',
  apos: "'",
};
function clean(line: string) {
  return line
    .replace(/<[^>]*>/g, "")
    .replace(/&(amp|lt|gt|nbsp|quot|apos);/g, (_, k: string) => entities[k]!)
    .trim();
}
export function parseSubtitles(input: string): SubtitleCue[] {
  const text = input
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .trim();
  const vtt = text.startsWith("WEBVTT");
  const cues: SubtitleCue[] = [];
  let previous: string[] = [];
  for (const block of text.split(/\n[ \t]*\n+/)) {
    if (/^(NOTE|STYLE|REGION)(\s|$)/.test(block)) continue;
    const lines = block.split("\n");
    const at = lines.findIndex((l) => timing.test(l.trim()));
    if (at < 0) continue;
    const match = timing.exec(lines[at]!.trim())!;
    const start = seconds(match[1]!),
      end = seconds(match[2]!);
    if (end <= start) continue;
    const rows = lines
      .slice(at + 1)
      .map(clean)
      .filter(Boolean);
    const last = cues.at(-1);
    let overlap = 0;
    if (vtt && last && start <= last.end + 0.1) {
      for (let i = 1; i <= Math.min(previous.length, rows.length); i++) {
        if (previous.slice(-i).every((line, j) => line === rows[j])) overlap = i;
      }
      if (overlap && overlap === rows.length) {
        last.end = Math.max(last.end, end);
        continue;
      }
      if (overlap && start > last.start) last.end = Math.min(last.end, start);
    }
    previous = rows;
    const en = rows.slice(overlap).join("\n");
    if (en) cues.push({ id: cues.length + 1, start, end, en, zh: "", status: "pending" });
  }
  return cues;
}
const padded = (v: number) => String(Math.floor(v)).padStart(2, "0");
function clock(time: number, ass: boolean) {
  const scale = ass ? 100 : 1000,
    n = Math.round(time * scale);
  const h = Math.floor(n / scale / 3600);
  return (
    (ass ? h : padded(h)) +
    ":" +
    padded((n / scale / 60) % 60) +
    ":" +
    padded((n / scale) % 60) +
    (ass ? "." : ",") +
    String(n % scale).padStart(ass ? 2 : 3, "0")
  );
}
export function assColor(hex: string) {
  if (!/^#[a-f\d]{6}$/i.test(hex)) throw new Error("字幕颜色无效");
  return "&H00" + (hex.slice(5) + hex.slice(3, 5) + hex.slice(1, 3)).toUpperCase();
}
function caption(c: SubtitleCue, s: SubtitleStyle, ass = false) {
  const escape = (v: string) =>
    ass
      ? v
          .replaceAll("\\", "\\\u200b")
          .replaceAll("{", "｛")
          .replaceAll("}", "｝")
          .replace(/\r?\n/g, "\\N")
      : v;
  const zh = s.display === "仅原文" ? "" : escape(c.zh.trim());
  const alpha = Math.round(255 * (1 - s.enOpacity / 100))
    .toString(16)
    .padStart(2, "0");
  const en =
    s.display === "仅中文" || !c.en.trim()
      ? ""
      : (ass
          ? "{\\fs" + Math.round((s.size * s.enScale) / 100) + "\\1c&HFFFFFF&\\1a&H" + alpha + "&}"
          : "") + escape(c.en.trim());
  return (s.zhFirst ? [zh, en] : [en, zh]).filter(Boolean).join(ass ? "\\N{\\r}" : "\n");
}
export function serializeSrt(cues: readonly SubtitleCue[], style: SubtitleStyle = defaultStyle) {
  let i = 0;
  return cues
    .map((c) => {
      const line = caption(c, style);
      return line
        ? ++i + "\n" + clock(c.start, false) + " --> " + clock(c.end, false) + "\n" + line + "\n"
        : "";
    })
    .filter(Boolean)
    .join("\n");
}
export function serializeAss(cues: readonly SubtitleCue[], s: SubtitleStyle = defaultStyle) {
  if (/[,\r\n]/.test(s.font) || ![s.size, s.margin, s.enScale, s.enOpacity].every(Number.isFinite))
    throw new Error("字幕样式无效");
  const box = s.backdrop === "底条";
  return (
    `[Script Info]
ScriptType: v4.00+
PlayResX: 640
PlayResY: 360
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${s.font},${s.size},${assColor(s.color)},&H00FFFFFF,&H66000000,&H55000000,0,0,0,0,100,100,0,0,${box ? 3 : 1},${box ? 3 : 0},${s.backdrop === "阴影" ? 2 : 0},2,16,16,${Math.round(3.6 * s.margin)},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
` +
    cues
      .map((c) => {
        const line = caption(c, s, true);
        return line
          ? `Dialogue: 0,${clock(c.start, true)},${clock(c.end, true)},Default,,0,0,0,,${line}\n`
          : "";
      })
      .join("")
  );
}

const SENTENCE_END = /[.!?。！？…]$/;

export function resegmentCues(cues: readonly SubtitleCue[]): SubtitleCue[] {
  if (cues.length <= 1) return cues.map((c, i) => ({ ...c, id: i + 1 }));
  const out: SubtitleCue[] = [];
  for (const cue of cues) {
    const prev = out.at(-1);
    const en = cue.en.replace(/\s+/g, " ").trim();
    const zh = cue.zh.replace(/\s+/g, " ").trim();
    if (prev) {
      const gap = cue.start - prev.end;
      const mergedDur = cue.end - prev.start;
      const mergedEn = [prev.en, en].filter(Boolean).join(" ");
      const mergedZh = [prev.zh, zh].filter(Boolean).join("");
      const prevEndsSentence = SENTENCE_END.test(prev.en.trim() || prev.zh.trim());
      if (
        !prevEndsSentence &&
        gap <= 0.85 &&
        mergedDur <= 7.5 &&
        mergedEn.length <= 95 &&
        mergedZh.length <= 42
      ) {
        prev.end = Math.max(prev.end, cue.end);
        prev.en = mergedEn;
        prev.zh = mergedZh;
        prev.status =
          prev.status === "reviewed" && cue.status === "reviewed"
            ? "reviewed"
            : prev.zh
              ? "machine"
              : "pending";
        continue;
      }
    }
    out.push({
      id: out.length + 1,
      start: cue.start,
      end: cue.end,
      en,
      zh,
      status: cue.status,
    });
  }
  return out;
}

function mdStamp(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function serializeMarkdown(
  title: string,
  cues: readonly SubtitleCue[],
  summary?: VideoSummary,
): string {
  const lines: string[] = [`# ${title}`, ""];
  if (summary) {
    lines.push("## 内容概览", "", summary.overview, "");
    if (summary.takeaways.length) {
      lines.push("## 核心要点", "");
      for (const point of summary.takeaways) lines.push(`- ${point}`);
      lines.push("");
    }
    if (summary.chapters.length) {
      lines.push("## 章节导航", "");
      for (const ch of summary.chapters) {
        lines.push(`- **[${mdStamp(ch.startSec)}] ${ch.title}** — ${ch.summary}`);
      }
      lines.push("");
    }
  }
  lines.push("## 双语字幕稿", "");
  for (const c of cues) {
    const zh = c.zh.trim();
    const en = c.en.trim();
    if (!zh && !en) continue;
    lines.push(`- **[${mdStamp(c.start)}]** ${zh || en}`);
    if (zh && en) lines.push(`  > ${en}`);
  }
  return lines.join("\n") + "\n";
}

export function shiftCues(cues: readonly SubtitleCue[], offsetSec: number): SubtitleCue[] {
  if (!Number.isFinite(offsetSec) || offsetSec === 0) return cues.map((c) => ({ ...c }));
  return cues.map((c) => {
    const dur = Math.max(0.1, c.end - c.start);
    const start = Math.max(0, Number((c.start + offsetSec).toFixed(3)));
    const end = Number(
      Math.max(start + 0.1, c.end + offsetSec > 0 ? c.end + offsetSec : start + dur).toFixed(3),
    );
    return { ...c, start, end };
  });
}

export function clipCues(
  cues: readonly SubtitleCue[],
  clipStart: number,
  clipEnd: number,
): SubtitleCue[] {
  const s = Math.max(0, clipStart);
  const e = Math.max(s + 0.1, clipEnd);
  const out: SubtitleCue[] = [];
  for (const c of cues) {
    if (c.end <= s || c.start >= e) continue;
    const start = Number(Math.max(0, c.start - s).toFixed(3));
    const end = Number(Math.min(e - s, c.end - s).toFixed(3));
    if (end <= start) continue;
    out.push({ ...c, id: out.length + 1, start, end });
  }
  return out;
}

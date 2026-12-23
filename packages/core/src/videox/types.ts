export type TaskState =
  | "queued"
  | "downloading"
  | "extracting_subs"
  | "translating"
  | "done"
  | "error"
  | "cancelled";
export type CueStatus = "pending" | "writing" | "machine" | "reviewed";
export interface SubtitleCue {
  id: number;
  start: number;
  end: number;
  en: string;
  zh: string;
  status: CueStatus;
}
export interface GlossaryTerm {
  id: string;
  source: string;
  target: string;
  taskId?: string;
}
export interface SubtitleStyle {
  display: "双语" | "仅中文" | "仅原文";
  zhFirst: boolean;
  font: string;
  size: number;
  color: string;
  backdrop: "无" | "阴影" | "底条";
  margin: number;
  enScale: number;
  enOpacity: number;
}
export const defaultStyle: SubtitleStyle = {
  display: "双语",
  zhFirst: true,
  font: "Songti SC",
  size: 26,
  color: "#ffffff",
  backdrop: "阴影",
  margin: 6,
  enScale: 55,
  enOpacity: 85,
};
export interface StylePreset {
  id: string;
  name: string;
  style: SubtitleStyle;
  builtin?: boolean;
}
export const BUILTIN_STYLE_PRESETS: readonly StylePreset[] = [
  {
    id: "builtin-doc",
    name: "纪录片宋体",
    builtin: true,
    style: {
      ...defaultStyle,
      font: "Songti SC",
      size: 26,
      color: "#FFFFFF",
      backdrop: "阴影",
      margin: 6,
    },
  },
  {
    id: "builtin-clean",
    name: "双语精简",
    builtin: true,
    style: {
      ...defaultStyle,
      font: "PingFang SC",
      size: 22,
      color: "#FFFFFF",
      backdrop: "底条",
      margin: 5,
      enScale: 60,
      enOpacity: 80,
    },
  },
  {
    id: "builtin-vertical",
    name: "竖屏大字",
    builtin: true,
    style: {
      ...defaultStyle,
      font: "PingFang SC",
      size: 34,
      color: "#FFE89A",
      backdrop: "阴影",
      margin: 14,
      enScale: 50,
      enOpacity: 85,
    },
  },
];
export type ExportFormat = "mkv" | "mp4" | "srt" | "ass" | "md";
export interface VideoChapter {
  startSec: number;
  title: string;
  summary: string;
}
export interface VideoSummary {
  overview: string;
  takeaways: string[];
  chapters: VideoChapter[];
  generatedAt: number;
}
export interface ExportOptions {
  format: ExportFormat;
  style: SubtitleStyle;
  clipStart?: number;
  clipEnd?: number;
}
export interface DownloadOptions {
  quality: "best" | "2160" | "1440" | "1080" | "720" | "480" | "360";
  format: "mp4" | "mkv";
  cookies: boolean;
  browser: "chrome" | "safari" | "firefox" | "arc";
  autoTranslate: boolean;
  asr: "off" | "mlx_whisper" | "whisper";
}
export interface VideoFormatOption {
  quality: DownloadOptions["quality"];
  label: string;
  height: number;
  fps?: number;
  sizeBytes?: number;
}
export interface ProbeResult {
  url: string;
  title: string;
  channel?: string;
  duration?: number;
  thumbnail?: string;
  subLang?: string;
  subNative?: boolean;
  formats: VideoFormatOption[];
}
export interface VideoXSettings extends DownloadOptions {
  appearance: "dark" | "light";
  downloadDir: string;
  exportFormat: ExportFormat;
  provider: "DeepSeek" | "OpenAI" | "Ollama" | "Anthropic" | "Custom";
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
  keyPreview: string;
  batchSize: number;
}
export interface VideoMetadata {
  width: number;
  height: number;
  fps: number;
  duration: number;
  codec: string;
  size: number;
  audio: boolean;
}
export interface VideoTask {
  id: string;
  title: string;
  url: string;
  dir: string;
  file?: string;
  options: DownloadOptions;
  state: TaskState;
  paused?: boolean;
  translationIds?: number[];
  writing?: number[];
  error?: string;
  progress: number;
  speed?: string;
  eta?: string;
  total?: string;
  meta?: VideoMetadata;
  hasPoster?: boolean;
  count: number;
  translated?: number;
  reviewed: number;
  revision: number;
  opened?: number;
  summary?: VideoSummary;
}
export type BinaryName = "ffmpeg" | "ffprobe" | "yt-dlp" | "mlx_whisper" | "whisper";
export type BinaryCapabilities = Record<
  BinaryName,
  {
    path?: string;
    version?: string;
    error?: string;
    libass?: boolean;
    burnPath?: string;
    arc?: boolean;
    jsRuntime?: string;
  }
>;
export interface VideoXSnapshot {
  settings: VideoXSettings;
  tasks: VideoTask[];
  terms: GlossaryTerm[];
  presets: StylePreset[];
  capabilities: BinaryCapabilities;
  sequence: number;
}

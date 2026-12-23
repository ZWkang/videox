import type { UiLocalePreference } from "./i18n";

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
export const TRANSLATION_LANGUAGES = [
  { code: "zh-CN", label: "简体中文", promptName: "简体中文" },
  { code: "zh-TW", label: "繁體中文", promptName: "繁体中文" },
  { code: "en", label: "English（英语）", promptName: "English" },
  { code: "ja", label: "日本語（日语）", promptName: "日本語（自然地道的日语）" },
  { code: "ko", label: "한국어（韩语）", promptName: "한국어（自然地道的韩语）" },
  { code: "fr", label: "Français（法语）", promptName: "Français（自然地道的法语）" },
  { code: "de", label: "Deutsch（德语）", promptName: "Deutsch（自然地道的德语）" },
  { code: "es", label: "Español（西班牙语）", promptName: "Español（自然地道的西班牙语）" },
  { code: "ru", label: "Русский（俄语）", promptName: "Русский（自然地道的俄语）" },
  { code: "pt", label: "Português（葡萄牙语）", promptName: "Português（自然地道的葡萄牙语）" },
  { code: "ar", label: "العربية（阿拉伯语）", promptName: "العربية（自然地道的阿拉伯语）" },
] as const;

export type TranslationTargetLang = (typeof TRANSLATION_LANGUAGES)[number]["code"];
export type TranslationSourceLang = "auto" | TranslationTargetLang;

export const DEFAULT_SOURCE_LANG: TranslationSourceLang = "auto";
export const DEFAULT_TARGET_LANG: TranslationTargetLang = "zh-CN";

export function isTranslationTargetLang(value: unknown): value is TranslationTargetLang {
  return typeof value === "string" && TRANSLATION_LANGUAGES.some((lang) => lang.code === value);
}

export function isTranslationSourceLang(value: unknown): value is TranslationSourceLang {
  return value === "auto" || isTranslationTargetLang(value);
}

export function getTranslationLangLabel(code: TranslationSourceLang): string {
  if (code === "auto") return "自动识别";
  return TRANSLATION_LANGUAGES.find((lang) => lang.code === code)?.label ?? code;
}

export interface DownloadOptions {
  quality: "best" | "2160" | "1440" | "1080" | "720" | "480" | "360";
  format: "mp4" | "mkv";
  cookies: boolean;
  browser: "chrome" | "safari" | "firefox" | "arc";
  autoTranslate: boolean;
  asr: "off" | "mlx_whisper" | "whisper";
  proxy?: string;
  sourceLang?: TranslationSourceLang;
  targetLang?: TranslationTargetLang;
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
  locale: UiLocalePreference;
  downloadDir: string;
  exportFormat: ExportFormat;
  provider: "DeepSeek" | "OpenAI" | "Ollama" | "Anthropic" | "Custom";
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
  keyPreview: string;
  batchSize: number;
  sourceLang: TranslationSourceLang;
  targetLang: TranslationTargetLang;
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
  sourceLang?: TranslationSourceLang;
  targetLang?: TranslationTargetLang;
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

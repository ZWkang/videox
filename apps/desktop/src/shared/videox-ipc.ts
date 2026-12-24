import type {
  DownloadOptions,
  ExportOptions,
  GlossaryTerm,
  ProbeResult,
  SubtitleCue,
  SubtitleStyle,
  TranslationSourceLang,
  TranslationTargetLang,
  VideoXSettings,
  VideoXSnapshot,
} from "@snap/core";
export const VIDEOX_IPC_CHANNELS = {
  snapshot: "videox:snapshot",
  command: "videox:command",
  changed: "videox:changed",
  cues: "videox:cues",
  waveform: "videox:waveform",
  probe: "videox:probe",
  ollamaModels: "videox:ollamaModels",
  pasteClipboard: "videox:pasteClipboard",
  error: "videox:error",
  playerOpen: "videox:player:open",
  playerState: "videox:player:state",
  playerUpdate: "videox:player:update",
  playerClose: "videox:player:close",
  playerFocusMain: "videox:player:focusMain",
  playerMenu: "videox:player:menu",
  playerChanged: "videox:player:changed",
  windowLifecycle: "videox:window:lifecycle",
  checkUpdate: "videox:update:check",
  openExternal: "videox:openExternal",
} as const;
export interface UpdateCheckResult {
  status: "available" | "up-to-date" | "error";
  currentVersion: string;
  latestVersion: string | null;
  releaseName: string | null;
  releaseNotes: string | null;
  publishedAt: string | null;
  releaseUrl: string;
  downloadUrl: string | null;
  assetName: string | null;
  assetSize: number | null;
  checkedAt: number;
  error?: string;
}
export type PlayerWindowMode = "standard" | "pip";
export interface PlayerWindowState {
  open: boolean;
  taskId: string | null;
  mode: PlayerWindowMode;
  alwaysOnTop: boolean;
  fullscreen: boolean;
  position: number;
  playing: boolean;
  speed: number;
  style?: SubtitleStyle;
}
export interface PlayerOpenOptions {
  taskId: string;
  mode?: PlayerWindowMode;
  position?: number;
  playing?: boolean;
  speed?: number;
  style?: SubtitleStyle;
}
export interface PlayerUpdatePatch {
  mode?: PlayerWindowMode;
  alwaysOnTop?: boolean;
  fullscreen?: boolean;
  position?: number;
  playing?: boolean;
  speed?: number;
  style?: SubtitleStyle;
}
export interface WindowLifecycleEvent {
  hidden: boolean;
}
export type VideoXCommand =
  | { type: "addUrls"; urls: string[]; options: DownloadOptions }
  | {
      type:
        | "refresh"
        | "chooseDownloadDir"
        | "openDownloadDir"
        | "importVideo"
        | "testConnection"
        | "installMlxWhisper";
    }
  | { type: "cleanup"; scope: "failed" | "posters" | "missing" }
  | { type: "importFiles"; paths: string[]; taskId?: string }
  | { type: "savePreset"; name: string; style: SubtitleStyle }
  | { type: "deletePreset"; id: string }
  | {
      type: "settings";
      settings: Partial<Omit<VideoXSettings, "downloadDir" | "keyPreview" | "hasApiKey">>;
      key?: string;
    }
  | { type: "terms"; terms: GlossaryTerm[] }
  | { type: "retry"; id: string; options: DownloadOptions }
  | {
      type: "pause" | "cancel" | "open" | "revealInFinder" | "importSubs" | "summarize";
      id: string;
    }
  | { type: "delete"; id: string; deleteFiles?: boolean }
  | { type: "resegment"; id: string; revision: number }
  | { type: "mergeCues"; id: string; ids: number[]; revision: number }
  | { type: "splitCue"; id: string; cueId: number; splitAt?: number; revision: number }
  | { type: "replaceAll"; id: string; find: string; replace: string; revision: number }
  | { type: "shiftCues"; id: string; offsetSec: number; revision: number }
  | {
      type: "translate";
      id: string;
      ids?: number[];
      sourceLang?: TranslationSourceLang;
      targetLang?: TranslationTargetLang;
      force?: boolean;
    }
  | { type: "generateSubs"; id: string; asr?: DownloadOptions["asr"]; autoTranslate?: boolean }
  | {
      type: "edit";
      id: string;
      ids: number[];
      action: "review" | "delete" | "edit";
      zh?: string;
      revision: number;
    }
  | { type: "export"; id: string; options: ExportOptions };
export interface VideoXApi {
  readonly platform: string;
  snapshot(): Promise<VideoXSnapshot>;
  command(command: VideoXCommand): Promise<string | undefined>;
  cues(id: string): Promise<SubtitleCue[]>;
  waveform(id: string): Promise<number[]>;
  probe(url: string, options: DownloadOptions): Promise<ProbeResult>;
  ollamaModels(baseUrl: string): Promise<string[]>;
  getPathForFile(file: File): string;
  pasteClipboard(): Promise<string>;
  checkUpdate(): Promise<UpdateCheckResult>;
  openExternal(url: string): Promise<void>;
  onChange(listener: (snapshot: VideoXSnapshot) => void): () => void;
  onError(listener: (message: string) => void): () => void;
  onWindowLifecycle(listener: (event: WindowLifecycleEvent) => void): () => void;
  player: {
    open(options: PlayerOpenOptions): Promise<PlayerWindowState>;
    getState(): Promise<PlayerWindowState>;
    update(patch: PlayerUpdatePatch): Promise<PlayerWindowState>;
    close(): Promise<void>;
    focusMain(): Promise<void>;
    showMenu(): Promise<void>;
    onChange(listener: (state: PlayerWindowState) => void): () => void;
  };
}

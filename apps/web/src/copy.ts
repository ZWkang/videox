import type { LatestReleaseInfo, ReleaseAsset, VisitorPlatform } from "./releases";

export type Lang = "zh" | "en";
export type ShotId = "theater" | "downloads" | "library";
export type VariantId = "flare" | "cinema" | "desktop" | "swiss" | "mono";

export const XATTR_CMD = "xattr -cr /Applications/VideoX.app";
export const BREW_CMD = "brew install yt-dlp ffmpeg";

export interface VariantProps {
  readonly lang: Lang;
  readonly onToggleLang: () => void;
  readonly shot: ShotId;
  readonly onSelectShot: (shot: ShotId) => void;
  readonly platform: VisitorPlatform;
  readonly release: LatestReleaseInfo | null;
  readonly primaryAsset: ReleaseAsset | null;
  readonly primaryHref: string;
  readonly copiedCmd: string | null;
  readonly onCopyCommand: (cmd: string) => void;
}

export const VARIANT_OPTIONS: readonly {
  readonly id: VariantId;
  readonly key: string;
  readonly zh: string;
  readonly en: string;
  readonly hintZh: string;
  readonly hintEn: string;
}[] = [
  {
    id: "flare",
    key: "1",
    zh: "双语影院旗舰风",
    en: "Bilingual Studio",
    hintZh: "冰蓝品牌色 · 明暗剧场分段 · 交互字幕试看",
    hintEn: "Ice-Blue Brand · Dark/Light Stage · Live Subtitle Demo",
  },
  {
    id: "cinema",
    key: "2",
    zh: "放映室字幕台",
    en: "Cinema Editorial",
    hintZh: "黑曜底 · 衬线标题 · 时间轴台本",
    hintEn: "Obsidian · Serif · Cue Ledger",
  },
  {
    id: "desktop",
    key: "3",
    zh: "macOS 原生工作台",
    en: "macOS Native",
    hintZh: "桌面窗口 · 快捷键 · 画中画浮窗",
    hintEn: "Window Stage · Keycaps · PiP",
  },
  {
    id: "swiss",
    key: "4",
    zh: "瑞士纸感说明书",
    en: "Swiss Manual",
    hintZh: "暖白纸感 · 12栏网格 · 高反差画框",
    hintEn: "Warm Paper · Hairline Grid",
  },
  {
    id: "mono",
    key: "5",
    zh: "本地流水线工坊",
    en: "Pipeline Mono",
    hintZh: "等宽字体 · 引擎拓扑 · 硬核参数",
    hintEn: "Monospace · Engine Graph",
  },
];

export interface SpottingCue {
  readonly time: string;
  readonly shot: ShotId;
  readonly en: string;
  readonly zh: string;
  readonly tagZh: string;
  readonly tagEn: string;
}

export const SPOTTING_CUES: readonly SpottingCue[] = [
  {
    time: "00:14.20",
    shot: "theater",
    en: "Great tools stay quiet until the exact moment you need subtitles.",
    zh: "好的工具保持安静，只在你需要时按需生成双语字幕。",
    tagZh: "影院双语同步",
    tagEn: "Theater Sync",
  },
  {
    time: "01:08.45",
    shot: "downloads",
    en: "Paste a share text or link — resolution and cover probe in the background.",
    zh: "直接粘贴分享文本或链接，后台静默探测最高画质与封面。",
    tagZh: "下载队列",
    tagEn: "Download Queue",
  },
  {
    time: "03:42.10",
    shot: "library",
    en: "Export lossless soft-sub MKV or burned-in MP4 straight from your disk.",
    zh: "从本地媒体库直接导出无损软字幕 MKV 或硬烧录 MP4。",
    tagZh: "本地媒体库",
    tagEn: "Local Library",
  },
];

export const WEB_COPY = {
  zh: {
    downloadMac: "下载 macOS 版 (Apple Silicon)",
    downloadWin: "下载 Windows 版 (x64 安装包)",
    downloadFallback: "前往 GitHub Releases 下载",
    allReleases: "全部版本与源码",
    latestVersion: "最新版本",
    awaitingFirstRelease: "推送首个版本 Tag 后自动激活安装包直链",
    copied: "已复制",
    copy: "复制",
    shots: {
      theater: {
        label: "影院与双语字幕",
        caption: "播放进度与双语字幕列表双向同步，点击任一句跳转，原地修正错别字",
      },
      downloads: {
        label: "下载与队列",
        caption: "自动提取分享文案中的链接，可选 4K/1080p、MP4/MKV、浏览器 Cookies 与代理",
      },
      library: {
        label: "本地媒体库",
        caption: "检索已下载与拖入的本地视频，一键导出 MKV 软字幕、MP4 硬字幕、SRT 或 ASS",
      },
    },
    headline: "把外语视频留在本地，按需配好双语字幕",
    subheadline:
      "VideoX 将 yt-dlp、FFmpeg 与本地 Whisper 整合进一个安静的 macOS / Windows 桌面播放器。粘贴链接直接下载，需要看译文时再离线转写与翻译，支持宽屏影院与置顶画中画。",
    workflow: [
      {
        step: "01",
        title: "粘贴链接或拖入本地视频",
        detail:
          "支持 YouTube、X、Instagram 等 yt-dlp 站点；后台探测画质与封面，不阻塞直接下载，也可拖入本地 .mp4 / .mkv / .srt。",
        meta: "yt-dlp · Cookies · HTTP/SOCKS5",
      },
      {
        step: "02",
        title: "按需离线转写与多模型翻译",
        detail:
          "优先提取原片字幕；无字幕视频可在设置内一键安装 mlx-whisper 本地转写，再接入 DeepSeek、OpenAI、Anthropic 或本机 Ollama 翻译。",
        meta: "mlx-whisper · Ollama · Keychain",
      },
      {
        step: "03",
        title: "影院精读、画中画置顶与导出",
        detail:
          "在主窗口边看边改字幕样式与译文，或一键切到独立置顶小窗；完成后导出无损软字幕 MKV 或硬烧录 MP4。",
        meta: "PiP 置顶 · MKV 软字幕 · MP4 硬烧录",
      },
    ],
    unsignedTitle: "macOS 首次打开说明（未公证构建）",
    unsignedBody:
      "当前构建尚未接入 Apple Developer 付费公证。若首次启动提示「无法验证开发者」，拖入「应用程序」后在终端运行一次：",
    depsTitle: "本机命令行依赖",
    depsBody: "需在系统 PATH 中安装 yt-dlp 与 ffmpeg（macOS 推荐使用 Homebrew）：",
    releaseNotesTitle: "最近版本更新",
    viewReleasePage: "查看 GitHub Release",
    privacyNote: "所有视频文件、字幕缓存均存放在本地磁盘；翻译 API Key 使用系统密钥存储加密保存。",
  },
  en: {
    downloadMac: "Download for macOS (Apple Silicon)",
    downloadWin: "Download for Windows (x64 Installer)",
    downloadFallback: "Download from GitHub Releases",
    allReleases: "All Releases & Source",
    latestVersion: "Latest release",
    awaitingFirstRelease: "Direct installer links activate automatically on first tagged release",
    copied: "Copied",
    copy: "Copy",
    shots: {
      theater: {
        label: "Theater & Subtitles",
        caption:
          "Bidirectional video and bilingual cue list sync — click any line to seek or edit typos inline",
      },
      downloads: {
        label: "Downloads & Queue",
        caption:
          "Extracts URLs from pasted text with 4K/1080p quality, MP4/MKV container, browser Cookies, and proxy controls",
      },
      library: {
        label: "Local Library",
        caption:
          "Manage downloaded and local media, then export lossless soft-sub MKV, burned-in MP4, SRT, or ASS",
      },
    },
    headline: "Keep foreign videos local. Generate bilingual subtitles on demand.",
    subheadline:
      "VideoX pairs yt-dlp, FFmpeg, and local Whisper inside one focused macOS & Windows player. Paste a link to download, transcribe or translate only when you need it, and watch inline or in floating PiP.",
    workflow: [
      {
        step: "01",
        title: "Paste a link or drop local files",
        detail:
          "Supports YouTube, X, Instagram, and yt-dlp sites. Probes resolution and cover art in the background without blocking downloads.",
        meta: "yt-dlp · Cookies · HTTP/SOCKS5",
      },
      {
        step: "02",
        title: "Transcribe offline & translate with your model",
        detail:
          "Pulls native captions first, or transcribes locally via one-click mlx-whisper. Translate with DeepSeek, OpenAI, Anthropic, or local Ollama.",
        meta: "mlx-whisper · Ollama · Keychain",
      },
      {
        step: "03",
        title: "Watch in theater, float in PiP, or mux to disk",
        detail:
          "Tune bilingual typography live, pop out an always-on-top floating player, and export lossless soft-sub MKV or burned-in MP4.",
        meta: "Floating PiP · Soft MKV · Hard MP4",
      },
    ],
    unsignedTitle: "macOS First-Launch Command (Unsigned Build)",
    unsignedBody:
      "Builds are not yet notarized with an Apple Developer certificate. After dragging VideoX.app to Applications, run once in Terminal:",
    depsTitle: "System CLI Dependencies",
    depsBody: "Requires yt-dlp and ffmpeg in your system PATH (via Homebrew on macOS):",
    releaseNotesTitle: "Latest Release Notes",
    viewReleasePage: "View on GitHub",
    privacyNote:
      "All downloaded videos and caches stay on your disk; API keys are encrypted with OS-native credential storage.",
  },
} as const;

export function resolvePrimaryDownloadLabel(lang: Lang, platform: VisitorPlatform): string {
  const c = WEB_COPY[lang];
  if (platform === "windows") return c.downloadWin;
  if (platform === "macos") return c.downloadMac;
  return c.downloadFallback;
}

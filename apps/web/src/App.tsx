import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  GlobeIcon,
  LanguagesIcon,
  PictureInPicture2Icon,
  ShieldAlertIcon,
  TerminalIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  detectVisitorPlatform,
  fetchLatestRelease,
  formatBytes,
  GITHUB_RELEASES_URL,
  GITHUB_REPO_URL,
  pickPrimaryAsset,
  type LatestReleaseInfo,
} from "./releases";

type Lang = "zh" | "en";
type ShotId = "downloads" | "theater" | "library";

const COPY = {
  zh: {
    badge: "本地优先 · 开源桌面应用",
    headline: "下载视频，按需生成双语字幕",
    subheadline:
      "基于 Electron、yt-dlp、FFmpeg 与本地 Whisper 打造。粘贴链接即可高速下载，仅在需要时离线转写与翻译，支持影院视图与置顶画中画播放。",
    downloadMac: "下载 macOS 版 (Apple Silicon)",
    downloadWin: "下载 Windows 便携版 (x64)",
    downloadFallback: "前往 GitHub Releases 下载",
    allReleases: "全部版本与源码",
    latestTag: "最新版本",
    prereleaseHint: "首次构建发布后将自动显示直链",
    shots: {
      downloads: { label: "下载队列", desc: "粘贴链接自动解析画质、封面与多任务队列" },
      theater: { label: "影院与双语字幕", desc: "播放进度与双语字幕双向同步，点击跳转与即时微调" },
      library: { label: "本地媒体库", desc: "统一管理已下载视频、本地导入素材与多格式导出" },
    },
    features: [
      {
        title: "纯净高速下载",
        desc: "内置 yt-dlp 与 FFmpeg 管线，支持 YouTube / X / Instagram 等站点，自动提取分享文案中的链接并支持浏览器 Cookies 与代理。",
      },
      {
        title: "按需离线字幕与翻译",
        desc: "优先拉取原生字幕，无字幕时通过 Apple Silicon mlx-whisper 本地转写；支持 DeepSeek、OpenAI、Anthropic 及 Ollama 本地模型翻译。",
      },
      {
        title: "影院视图与置顶画中画",
        desc: "宽屏影院与独立置顶浮窗无缝切换，自定义双语字幕样式，支持无损软字幕 MKV 或硬烧录 MP4 导出。",
      },
    ],
    unsignedTitle: "macOS 首次打开提示（未签名构建）",
    unsignedDesc:
      "当前版本尚未接入 Apple Developer 付费公证，首次打开若提示「无法验证开发者」或「已损坏」，将应用拖入「应用程序」后在终端执行一次即可：",
    copied: "已复制",
    copy: "复制命令",
    prereqTitle: "运行环境依赖",
    prereqDesc: "需在系统 PATH 中安装 yt-dlp 与 ffmpeg（macOS 可通过 Homebrew 一键安装）：",
    releaseNotesTitle: "最近更新",
    viewOnGithub: "在 GitHub 查看完整发布页",
    footer: "所有下载视频与 API 密钥均仅保存在你的本机设备。",
  },
  en: {
    badge: "Local-First · Open-Source Desktop App",
    headline: "Download videos. Bilingual subtitles on demand.",
    subheadline:
      "Built with Electron, yt-dlp, FFmpeg, and local Whisper. Paste any link to download cleanly, transcribe or translate only when needed, and watch in theater or floating PiP.",
    downloadMac: "Download for macOS (Apple Silicon)",
    downloadWin: "Download for Windows (x64 Portable)",
    downloadFallback: "Download from GitHub Releases",
    allReleases: "All Releases & Source",
    latestTag: "Latest Release",
    prereleaseHint: "Direct download links appear automatically after the first tag release",
    shots: {
      downloads: {
        label: "Downloads & Queue",
        desc: "Paste links with background resolution probing and multi-task queue",
      },
      theater: {
        label: "Theater & Subtitles",
        desc: "Bidirectional playback and bilingual subtitle sync with inline editing",
      },
      library: {
        label: "Media Library",
        desc: "Manage downloaded videos, local imports, and soft/hard-sub exports",
      },
    },
    features: [
      {
        title: "Streamlined Downloading",
        desc: "Powered by yt-dlp & FFmpeg for YouTube, X, Instagram, and more—with browser Cookies, proxy support, and automatic URL extraction.",
      },
      {
        title: "On-Demand Subtitles & LLM Translation",
        desc: "Pull native subtitles or transcribe locally with Apple Silicon mlx-whisper. Translate with DeepSeek, OpenAI, Anthropic, or local Ollama.",
      },
      {
        title: "In-App Theater & Floating PiP",
        desc: "Switch seamlessly between widescreen theater and always-on-top floating player, and export lossless soft-sub MKV or burned-in MP4.",
      },
    ],
    unsignedTitle: "macOS First-Launch Note (Unsigned Build)",
    unsignedDesc:
      "Builds are not yet notarized with an Apple Developer certificate. If macOS warns the app cannot be verified, drag VideoX.app to Applications and run:",
    copied: "Copied",
    copy: "Copy",
    prereqTitle: "Requirements",
    prereqDesc: "Install yt-dlp and ffmpeg in your system PATH (on macOS via Homebrew):",
    releaseNotesTitle: "Latest Release Notes",
    viewOnGithub: "View full release on GitHub",
    footer: "All downloaded media and API keys stay strictly on your local machine.",
  },
} as const;

const XATTR_CMD = "xattr -cr /Applications/VideoX.app";
const BREW_CMD = "brew install yt-dlp ffmpeg";

function Logo() {
  return (
    <span className="flex size-7 items-center justify-center rounded-lg bg-(--accent) text-(--primary-fg) shadow-sm">
      <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
        <path d="M3 3.5h10v6H8.5L5.5 12v-2.5H3z" fill="currentColor" />
      </svg>
    </span>
  );
}

export function App() {
  const [lang, setLang] = useState<Lang>(() =>
    typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("zh")
      ? "zh"
      : "en",
  );
  const [shot, setShot] = useState<ShotId>("theater");
  const [release, setRelease] = useState<LatestReleaseInfo | null>(null);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const platform =
    typeof navigator !== "undefined" ? detectVisitorPlatform(navigator.userAgent) : "macos";

  useEffect(() => {
    let active = true;
    void fetchLatestRelease()
      .then((info) => {
        if (active) setRelease(info);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const t = COPY[lang];
  const primaryAsset = release ? pickPrimaryAsset(release.assets, platform) : null;
  const primaryHref = primaryAsset?.url ?? release?.releaseUrl ?? GITHUB_RELEASES_URL;
  const primaryLabel =
    platform === "windows"
      ? t.downloadWin
      : platform === "macos"
        ? t.downloadMac
        : t.downloadFallback;

  function copyCommand(cmd: string) {
    void navigator.clipboard.writeText(cmd).then(() => {
      setCopiedCmd(cmd);
      window.setTimeout(() => setCopiedCmd((cur) => (cur === cmd ? null : cur)), 1800);
    });
  }

  return (
    <div className="min-h-screen bg-(--bg) text-(--fg)">
      {/* Top Navigation */}
      <header className="sticky top-0 z-20 border-b border-(--hair) bg-(--bg)/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
          <a
            href="#top"
            className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight"
          >
            <Logo />
            <span>VideoX</span>
            {release ? (
              <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] font-normal text-(--muted)">
                v{release.version}
              </span>
            ) : null}
          </a>

          <div className="flex items-center gap-2">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] text-(--muted) transition-colors hover:bg-white/[0.06] hover:text-(--fg)"
            >
              GitHub
              <ExternalLinkIcon className="size-3.5 opacity-70" />
            </a>
            <button
              type="button"
              onClick={() => setLang((cur) => (cur === "zh" ? "en" : "zh"))}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-(--hair) bg-(--panel) px-2.5 text-[12.5px] text-(--fg)/85 transition-colors hover:bg-(--elevated)"
            >
              <GlobeIcon className="size-3.5 text-(--accent)" />
              {lang === "zh" ? "EN" : "中文"}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-5xl px-6 pt-16 pb-24">
        {/* Hero */}
        <section className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-(--hair) bg-(--panel) px-3 py-1 text-[12px] text-(--muted)">
            <span className="size-1.5 rounded-full bg-(--accent)" />
            {t.badge}
          </div>

          <h1 className="mt-5 text-[36px] leading-[1.15] font-semibold tracking-[-0.025em] sm:text-[46px]">
            {t.headline}
          </h1>

          <p className="mt-4 text-[15.5px] leading-relaxed text-(--muted)">{t.subheadline}</p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href={primaryHref}
              className="inline-flex h-11 items-center gap-2.5 rounded-xl bg-(--accent) px-5 text-[14px] font-semibold text-(--primary-fg) shadow-[0_8px_30px_-8px_rgba(124,196,255,0.55)] transition-transform hover:-translate-y-0.5 hover:brightness-105"
            >
              <DownloadIcon className="size-4" />
              <span>{primaryLabel}</span>
              {primaryAsset?.size ? (
                <span className="rounded-md bg-black/15 px-1.5 py-0.5 font-mono text-[11px] font-medium">
                  {formatBytes(primaryAsset.size)}
                </span>
              ) : null}
            </a>

            <a
              href={GITHUB_RELEASES_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-(--hair) bg-(--panel) px-4 text-[13.5px] font-medium text-(--fg)/85 transition-colors hover:bg-(--elevated) hover:text-(--fg)"
            >
              <span>{t.allReleases}</span>
              <ExternalLinkIcon className="size-3.5 opacity-70" />
            </a>
          </div>

          <p className="mt-3 text-[12px] text-(--muted)/80">
            {release
              ? `${t.latestTag}: v${release.version}${
                  release.assets.length > 0
                    ? ` · ${release.assets.map((a) => a.name).join(" / ")}`
                    : ""
                }`
              : t.prereleaseHint}
          </p>
        </section>

        {/* Interactive Screenshot Showcase */}
        <section className="mt-14">
          <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
            {(["downloads", "theater", "library"] as const).map((id) => {
              const active = shot === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setShot(id)}
                  className={`rounded-lg px-3.5 py-1.5 text-[13px] transition-colors ${
                    active
                      ? "bg-white/[0.1] font-medium text-white ring-1 ring-white/15"
                      : "text-(--muted) hover:bg-white/[0.04] hover:text-(--fg)"
                  }`}
                >
                  {t.shots[id].label}
                </button>
              );
            })}
          </div>

          <div className="overflow-hidden rounded-2xl border border-(--hair) bg-(--panel) shadow-[0_32px_90px_-24px_rgba(0,0,0,0.75)]">
            <img
              src={`./screenshots/${shot}.png`}
              alt={t.shots[shot].label}
              className="block w-full object-cover"
            />
          </div>
          <p className="mt-3 text-center text-[13px] text-(--muted)">{t.shots[shot].desc}</p>
        </section>

        {/* Core Features */}
        <section className="mt-20 grid gap-4 sm:grid-cols-3">
          {[DownloadIcon, LanguagesIcon, PictureInPicture2Icon].map((Icon, idx) => {
            const item = t.features[idx]!;
            return (
              <div key={item.title} className="rounded-2xl border border-(--hair) bg-(--panel) p-5">
                <div className="flex size-9 items-center justify-center rounded-lg bg-(--accent)/12 text-(--accent)">
                  <Icon className="size-4.5" />
                </div>
                <h2 className="mt-4 text-[15px] font-semibold">{item.title}</h2>
                <p className="mt-2 text-[13px] leading-relaxed text-(--muted)">{item.desc}</p>
              </div>
            );
          })}
        </section>

        {/* Unsigned macOS + Requirements */}
        <section className="mt-12 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-(--hair) bg-(--panel) p-5">
            <div className="flex items-center gap-2 text-[14px] font-semibold text-(--warn)">
              <ShieldAlertIcon className="size-4 shrink-0" />
              <h3>{t.unsignedTitle}</h3>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-(--muted)">{t.unsignedDesc}</p>
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-(--hair) bg-(--bg) px-3.5 py-2.5 font-mono text-[12px]">
              <code className="truncate text-(--fg)/90">{XATTR_CMD}</code>
              <button
                type="button"
                onClick={() => copyCommand(XATTR_CMD)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/[0.06] px-2 py-1 text-[11px] text-(--fg)/85 hover:bg-white/[0.12]"
              >
                {copiedCmd === XATTR_CMD ? (
                  <>
                    <CheckIcon className="size-3 text-(--ok)" />
                    {t.copied}
                  </>
                ) : (
                  <>
                    <CopyIcon className="size-3" />
                    {t.copy}
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-(--hair) bg-(--panel) p-5">
            <div className="flex items-center gap-2 text-[14px] font-semibold">
              <TerminalIcon className="size-4 shrink-0 text-(--accent)" />
              <h3>{t.prereqTitle}</h3>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-(--muted)">{t.prereqDesc}</p>
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-(--hair) bg-(--bg) px-3.5 py-2.5 font-mono text-[12px]">
              <code className="truncate text-(--fg)/90">{BREW_CMD}</code>
              <button
                type="button"
                onClick={() => copyCommand(BREW_CMD)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/[0.06] px-2 py-1 text-[11px] text-(--fg)/85 hover:bg-white/[0.12]"
              >
                {copiedCmd === BREW_CMD ? (
                  <>
                    <CheckIcon className="size-3 text-(--ok)" />
                    {t.copied}
                  </>
                ) : (
                  <>
                    <CopyIcon className="size-3" />
                    {t.copy}
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Latest Release Notes (when available) */}
        {release?.notes ? (
          <section className="mt-12 rounded-2xl border border-(--hair) bg-(--panel) p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold">
                {t.releaseNotesTitle} · v{release.version}
              </h3>
              <a
                href={release.releaseUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[12.5px] text-(--accent) hover:underline"
              >
                {t.viewOnGithub}
                <ExternalLinkIcon className="size-3.5" />
              </a>
            </div>
            <pre className="mt-3 max-h-64 overflow-y-auto font-sans text-[13px] leading-relaxed whitespace-pre-wrap text-(--muted)">
              {release.notes}
            </pre>
          </section>
        ) : null}
      </main>

      <footer className="border-t border-(--hair) py-8 text-center text-[12.5px] text-(--muted)/75">
        <div className="mx-auto max-w-5xl px-6">{t.footer}</div>
      </footer>
    </div>
  );
}

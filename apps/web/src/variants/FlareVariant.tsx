import {
  ArrowUpRightIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  GlobeIcon,
  LayersIcon,
  LockIcon,
  PinIcon,
  PlayIcon,
  SlidersHorizontalIcon,
  TerminalIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  BREW_CMD,
  resolvePrimaryDownloadLabel,
  WEB_COPY,
  XATTR_CMD,
  type ShotId,
  type VariantProps,
} from "../copy";
import { formatBytes, GITHUB_RELEASES_URL, GITHUB_REPO_URL } from "../releases";
import { StageMedia, type StageMediaId } from "../StageMedia";

type SubMode = "bilingual" | "zhOnly" | "enOnly";
type SubPreset = "glass" | "cinema" | "clean";

const STUDIO_COPY = {
  zh: {
    navProduct: "实录演示",
    navPlayground: "核心功能",
    navInstall: "下载与环境",
    openSourceTag: "开源桌面应用 · macOS & Windows",
    headlineTop: "把想看的外语视频留在本地，",
    headlineAccent: "需要时再配好双语字幕。",
    subheadline:
      "VideoX 基于 Electron、yt-dlp、FFmpeg 与本地 Whisper 构建。粘贴链接直接下载，按需离线转写并调用你自己的大模型翻译，支持影院精读与独立置顶画中画。",
    localPromise: "无账号 · 无云端上传 · 零遥测",
    shotsMeta: {
      theater: {
        tag: "01 · 影院双语跟读",
        note: "播放画面与右侧双语台本双向联动，实时切换字幕预设",
      },
      downloads: {
        tag: "02 · 链接解析与队列",
        note: "粘贴分享文案自动提取链接，1080p MP4 预览与队列进度",
      },
      pip: {
        tag: "03 · 置顶画中画浮窗",
        note: "独立置顶小窗悬浮在笔记或编辑器上方，边工作边看双语字幕",
      },
      library: {
        tag: "04 · 本地媒体库",
        note: "集中管理已下载与拖入的视频，一键导出软/硬字幕",
      },
    },
    sectionTitle: "专为「下载后精看」打磨的四个核心环节",
    sectionLead: "每一帧均为本机真实运行实录 —— 不上传云端，也不强制转写每一部视频。",
    liveDemoBadge: "实时交互体验",
    liveDemoTitle: "字幕样式与双语主次，边看边调",
    liveDemoDesc:
      "在下方直接点击切换显示模式与预设风格 —— 客户端内支持字号（A-/A+）、中英上下顺序、底衬透明度与边距实时同步到影院和画中画窗口。",
    modes: {
      bilingual: "中英双语",
      zhOnly: "仅看译文",
      enOnly: "仅看原文",
    },
    presets: {
      glass: "毛玻璃黑底",
      cinema: "经典影院黄",
      clean: "纯净描边",
    },
    sampleZh: "好的工具保持克制，只在你真正需要字幕的那一刻介入。",
    sampleEn: "Good tools stay out of the way until the exact moment you need subtitles.",
    asrTitle: "本地工具链自检 + Apple Silicon 离线转写",
    asrDesc:
      "自动检测 yt-dlp、ffmpeg 与本地 mlx-whisper 就绪状态；优先拉取原片字幕，无字幕时一键本地识别并接入 DeepSeek、OpenAI、Anthropic 或本机 Ollama 翻译。",
    pipTitle: "置顶画中画，悬浮在任何工作区之上",
    pipDesc:
      "按 P 键即可将当前视频切为独立置顶小窗，边写笔记或写代码边跟读双语字幕，不遮挡主屏视线。",
    muxTitle: "粘贴即解析下载，软硬字幕随心封装",
    muxDesc:
      "解析阶段即刻呈现标题与高清封面；看完后借助 FFmpeg + libass 秒级封装无损软字幕 MKV、烧录带样式 MP4，或单独导出 SRT / ASS。",
    specHeading: "技术透明，一切留在你的磁盘与钥匙串",
    specs: [
      {
        label: "支持站点与导入",
        value: "YouTube / X / Instagram 等 yt-dlp 站点，支持拖入本地视频与 SRT/VTT",
      },
      {
        label: "网络与鉴权",
        value: "直接读取 Chrome / Safari / Firefox / Arc Cookies，支持 HTTP / SOCKS5 代理",
      },
      {
        label: "密钥与隐私安全",
        value: "API Key 写入 macOS 系统钥匙串加密保存，删除素材安全移入废纸篓",
      },
      {
        label: "存储空间自洁",
        value: "内置磁盘占用统计，一键清理失败任务、孤立封面缓存与失效文件记录",
      },
    ],
    installHeading: "下载安装包与两步环境准备",
    installSub: "免费开源发布在 GitHub Releases，客户端内置远程新版本检测。",
    cardDownloadTag: "桌面客户端",
    cardDownloadDesc: "自动匹配当前操作系统安装包；发布新版后可在「设置 → 通用」一键检查更新。",
    cardCliTag: "macOS 终端准备",
    cardCliStep1: "安装音视频基础依赖（Homebrew）",
    cardCliStep2: "未公证构建首次打开如遇拦截，拖入「应用程序」后执行一次",
  },
  en: {
    navProduct: "Live Demos",
    navPlayground: "Features",
    navInstall: "Download & Setup",
    openSourceTag: "Open-Source Desktop App · macOS & Windows",
    headlineTop: "Keep foreign videos on your disk.",
    headlineAccent: "Add bilingual subtitles on demand.",
    subheadline:
      "Built on Electron, yt-dlp, FFmpeg, and local Whisper. Paste any link to download cleanly, transcribe offline and translate with your own LLM only when needed, and watch in theater or floating PiP.",
    localPromise: "No accounts · Zero cloud uploads · Zero telemetry",
    shotsMeta: {
      theater: {
        tag: "01 · Theater Sync",
        note: "Bidirectional playback and bilingual cue sync with live preset switching",
      },
      downloads: {
        tag: "02 · Queue & Probe",
        note: "Extracts URLs from share text with 1080p MP4 preview and queue progress",
      },
      pip: {
        tag: "03 · Floating PiP",
        note: "Always-on-top mini window floating above your notes or code editor",
      },
      library: {
        tag: "04 · Local Library",
        note: "Manage local media and export lossless soft-sub MKV or burned-in MP4",
      },
    },
    sectionTitle: "Four focused tools built around watching & understanding",
    sectionLead:
      "Every clip below is captured straight from the real desktop app — zero cloud uploads.",
    liveDemoBadge: "Interactive Preview",
    liveDemoTitle: "Tune bilingual subtitle layout & presets live",
    liveDemoDesc:
      "Try switching display modes and visual presets below — inside VideoX, font scale (A-/A+), language order, backdrop opacity, and margins sync live across Theater and PiP.",
    modes: {
      bilingual: "Bilingual",
      zhOnly: "Translated",
      enOnly: "Original",
    },
    presets: {
      glass: "Frosted Pill",
      cinema: "Cinema Amber",
      clean: "Crisp Outline",
    },
    sampleZh: "好的工具保持克制，只在你真正需要字幕的那一刻介入。",
    sampleEn: "Good tools stay out of the way until the exact moment you need subtitles.",
    asrTitle: "Local toolchain diagnostics + Apple Silicon ASR",
    asrDesc:
      "Verifies yt-dlp, ffmpeg, and mlx-whisper automatically. Pulls native captions first or transcribes locally, then translates via DeepSeek, OpenAI, Anthropic, or local Ollama.",
    pipTitle: "Always-on-top PiP across macOS Spaces",
    pipDesc:
      "Press P to pop out a floating player window above your notes, browser, or IDE with synced bilingual captions.",
    muxTitle: "Background URL probing & lossless FFmpeg muxing",
    muxDesc:
      "Probes title and cover art immediately on paste, then muxes toggleable soft-sub MKV in seconds or burns styled captions into MP4 via libass.",
    specHeading: "Transparent architecture, strictly on your machine",
    specs: [
      {
        label: "Sources & Local Import",
        value: "YouTube, X, Instagram & yt-dlp sites, plus drag-and-drop MP4/MKV/SRT/VTT",
      },
      {
        label: "Cookies & Proxy",
        value: "Reads Chrome, Safari, Firefox & Arc Cookies; supports HTTP/HTTPS/SOCKS5",
      },
      {
        label: "Keychain & Trash Safety",
        value: "API keys encrypted in macOS Keychain; deleted media moves safely to Trash",
      },
      {
        label: "Disk Hygiene",
        value: "One-click cleanup for failed tasks, cached thumbnails, and missing file entries",
      },
    ],
    installHeading: "Download & Two-Step CLI Setup",
    installSub: "Published openly on GitHub Releases with built-in remote update checks.",
    cardDownloadTag: "Desktop Installer",
    cardDownloadDesc:
      "Matches your OS automatically; check for new releases anytime in Settings → General.",
    cardCliTag: "macOS Terminal Setup",
    cardCliStep1: "Install media CLI dependencies via Homebrew",
    cardCliStep2: "For unsigned builds, run once after dragging VideoX.app to Applications",
  },
} as const;

const HERO_STAGE_IDS: readonly (ShotId | "pip")[] = ["theater", "downloads", "pip", "library"];

function VideoXLogo() {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[#7CC4FF] text-[#071829] shadow-xs">
      <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
        <path d="M3 3.5h10v6H8.5L5.5 12v-2.5H3z" fill="currentColor" />
      </svg>
    </span>
  );
}

export function FlareVariant(props: VariantProps) {
  const {
    lang,
    onToggleLang,
    onSelectShot,
    platform,
    release,
    primaryAsset,
    primaryHref,
    copiedCmd,
    onCopyCommand,
  } = props;
  const t = WEB_COPY[lang];
  const s = STUDIO_COPY[lang];
  const primaryLabel = resolvePrimaryDownloadLabel(lang, platform);

  const [heroStage, setHeroStage] = useState<StageMediaId>("theater");
  const [subMode, setSubMode] = useState<SubMode>("bilingual");
  const [subPreset, setSubPreset] = useState<SubPreset>("glass");
  const [scrolled, setScrolled] = useState(false);

  // Hysteresis + rAF prevents scroll-boundary flicker and keeps header geometry 100% layout-invariant
  useEffect(() => {
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY;
      setScrolled((prev) => (prev ? y > 8 : y > 22));
    };
    update();
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function selectStage(next: StageMediaId) {
    setHeroStage(next);
    if (next !== "pip") onSelectShot(next);
  }

  return (
    <div
      lang={lang === "zh" ? "zh-CN" : "en"}
      className="min-h-screen bg-[#0F1116] text-[#12151C] selection:bg-[#2F7FD8]/20"
    >
      {/* Zero-Reflow Full-Page Sticky Header: constant height & padding, GPU opacity backdrop only */}
      <header className="sticky top-0 z-40 h-15 w-full text-[#F0F2F6]">
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 border-b backdrop-blur-xl backdrop-saturate-150 transition-[background-color,border-color,box-shadow,opacity] duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            scrolled
              ? "border-white/12 bg-[#0F1116]/90 opacity-100 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.5)]"
              : "border-white/[0.06] bg-[#0F1116]/65 opacity-100"
          }`}
        />

        <div className="relative mx-auto flex h-full max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-7">
            <a
              href="#top"
              className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight transition-opacity duration-[150ms] hover:opacity-90"
            >
              <VideoXLogo />
              <span>VideoX</span>
            </a>

            <nav className="hidden items-center gap-6 text-[13.5px] text-[#F0F2F6]/68 md:flex">
              <a href="#stage" className="transition-colors duration-[150ms] hover:text-[#F0F2F6]">
                {s.navProduct}
              </a>
              <a href="#craft" className="transition-colors duration-[150ms] hover:text-[#F0F2F6]">
                {s.navPlayground}
              </a>
              <a
                href="#install"
                className="transition-colors duration-[150ms] hover:text-[#F0F2F6]"
              >
                {s.navInstall}
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] text-[#F0F2F6]/72 transition-[background-color,color,transform] duration-[150ms] hover:bg-white/[0.08] hover:text-[#F0F2F6] active:scale-[0.97]"
            >
              <GlobeIcon className="size-3.5 text-[#7CC4FF]" />
              <span>{lang === "zh" ? "EN" : "中文"}</span>
            </button>

            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden h-8 items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-3 text-[12.5px] font-medium text-[#F0F2F6]/88 transition-[background-color,transform] duration-[150ms] hover:bg-white/[0.09] active:scale-[0.98] sm:inline-flex"
            >
              <span>GitHub</span>
              <ArrowUpRightIcon className="size-3.5 opacity-65" />
            </a>

            <a
              href={primaryHref}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#7CC4FF] px-3.5 text-[12.5px] font-semibold text-[#071829] transition-[background-color,transform] duration-[150ms] hover:bg-[#95D0FF] active:scale-[0.97]"
            >
              <DownloadIcon className="size-3.5" />
              <span>{lang === "zh" ? "下载" : "Download"}</span>
            </a>
          </div>
        </div>
      </header>

      {/* Clean Dark Theater Stage */}
      <div id="top" className="-mt-15 bg-[#0F1116] pt-15 text-[#F0F2F6]">
        <section className="mx-auto max-w-6xl px-6 pt-16 pb-20 sm:pt-22 sm:pb-26">
          <div className="max-w-4xl">
            <p
              style={{ animationDelay: "0ms" }}
              className="animate-vx-enter font-code text-[12px] tracking-[0.02em] text-[#7CC4FF]"
            >
              {s.openSourceTag}
              {release ? ` · v${release.version}` : " · v0.1.0"}
            </p>

            <h1
              style={{ animationDelay: "40ms" }}
              className={`animate-vx-enter mt-4 text-[clamp(2.25rem,5.2vw,4.35rem)] font-bold ${
                lang === "zh"
                  ? "leading-[1.16] tracking-[-0.02em]"
                  : "leading-[1.06] tracking-[-0.038em]"
              }`}
            >
              <span className="block text-[#F5F7FA]">{s.headlineTop}</span>
              <span className="block text-[#7CC4FF]">{s.headlineAccent}</span>
            </h1>

            <p
              style={{ animationDelay: "80ms" }}
              className="animate-vx-enter mt-5 max-w-2xl text-[16px] leading-[1.7] text-[#F0F2F6]/64 sm:text-[17.5px]"
            >
              {s.subheadline}
            </p>

            <div
              style={{ animationDelay: "120ms" }}
              className="animate-vx-enter mt-8 flex flex-wrap items-center gap-4"
            >
              <a
                href={primaryHref}
                className="inline-flex h-12 items-center gap-2.5 rounded-xl bg-[#7CC4FF] px-6 text-[14.5px] font-semibold text-[#071829] shadow-[0_12px_36px_-10px_rgba(124,196,255,0.45)] transition-[background-color,transform] duration-[150ms] hover:bg-[#95D0FF] active:scale-[0.98]"
              >
                <DownloadIcon className="size-4.5" />
                <span>{primaryLabel}</span>
                {primaryAsset?.size ? (
                  <span className="rounded-md bg-[#071829]/12 px-1.5 py-0.5 font-code text-[11.5px] tabular-nums">
                    {formatBytes(primaryAsset.size)}
                  </span>
                ) : null}
              </a>

              <a
                href={GITHUB_RELEASES_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-5 text-[14px] font-medium text-[#F0F2F6]/88 transition-[background-color,transform] duration-[150ms] hover:bg-white/[0.08] active:scale-[0.98]"
              >
                <span>{t.allReleases}</span>
                <ArrowUpRightIcon className="size-4 opacity-65" />
              </a>

              <span className="text-[13px] text-[#F0F2F6]/45">{s.localPromise}</span>
            </div>
          </div>

          {/* Segmented Live Video Stage — Fixed 16:10 Container with Pre-Mounted Crossfade */}
          <div
            id="stage"
            style={{ animationDelay: "160ms" }}
            className="animate-vx-enter mt-14 scroll-mt-20"
          >
            <div className="mb-3.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {HERO_STAGE_IDS.map((id) => {
                const active = heroStage === id;
                const meta = s.shotsMeta[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => selectStage(id)}
                    className={`relative overflow-hidden rounded-xl border px-4 py-3 text-left transition-[background-color,border-color,transform] duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985] ${
                      active
                        ? "border-[#7CC4FF]/55 bg-[#181C25]"
                        : "border-white/[0.07] bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.045]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-code text-[11.5px] font-medium text-[#7CC4FF]">
                      <span>{meta.tag}</span>
                      <span
                        className={`size-1.5 rounded-full bg-[#7CC4FF] transition-opacity duration-[200ms] ${
                          active ? "opacity-100" : "opacity-0"
                        }`}
                      />
                    </div>
                    <p
                      className={`mt-1 text-[12px] leading-snug transition-colors duration-[200ms] ${
                        active ? "text-[#F0F2F6]/92" : "text-[#F0F2F6]/52"
                      }`}
                    >
                      {meta.note}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0D0F14] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85)]">
              <StageMedia shot={heroStage} alt={s.shotsMeta[heroStage].tag} />
            </div>
          </div>
        </section>
      </div>

      {/* Opaque Light Studio Surface Wrapper (prevents any dark/white seam or overscroll flash) */}
      <div className="bg-[#F4F6F9]">
        <section id="craft" className="mx-auto max-w-6xl scroll-mt-20 px-6 pt-20 pb-16 sm:pt-26">
          <div className="max-w-2xl">
            <h2 className="text-[28px] leading-[1.2] font-bold tracking-[-0.022em] text-[#12151C] sm:text-[36px]">
              {s.sectionTitle}
            </h2>
            <p className="mt-3 text-[15.5px] leading-relaxed text-[#525866]">{s.sectionLead}</p>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-12">
            {/* Card 1 (7 cols): Fixed-Height Interactive Bilingual Subtitle Style Playground */}
            <article className="flex flex-col justify-between rounded-2xl border border-[#DCE1EA] bg-white p-6 shadow-[0_2px_10px_rgba(15,17,22,0.03)] sm:p-7 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EBF4FF] px-2.5 py-1 font-code text-[11.5px] font-medium text-[#1B66B8]">
                    <SlidersHorizontalIcon className="size-3.5" />
                    {s.liveDemoBadge}
                  </span>

                  <div className="inline-flex rounded-lg bg-[#F1F3F7] p-0.5 text-[12px]">
                    {(["bilingual", "zhOnly", "enOnly"] as readonly SubMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSubMode(m)}
                        className={`rounded-md px-2.5 py-1 transition-[background-color,color,box-shadow] duration-[150ms] ${
                          subMode === m
                            ? "bg-white font-semibold text-[#12151C] shadow-2xs"
                            : "text-[#5A6070] hover:text-[#12151C]"
                        }`}
                      >
                        {s.modes[m]}
                      </button>
                    ))}
                  </div>
                </div>

                <h3 className="mt-4 text-[21px] font-bold tracking-[-0.015em] text-[#12151C]">
                  {s.liveDemoTitle}
                </h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#525866]">
                  {s.liveDemoDesc}
                </p>
              </div>

              <div className="mt-6 overflow-hidden rounded-xl border border-[#1E222D] bg-[#0F1117]">
                {/* Fixed h-[212px] stage so switching 2-line vs 1-line subtitles never shifts card height */}
                <div className="relative flex h-[212px] flex-col justify-end bg-[radial-gradient(80%_90%_at_50%_15%,#1F293D_0%,#0E1016_75%)] p-5">
                  <div className="absolute top-3.5 right-4 left-4 flex items-center justify-between font-code text-[11px] text-white/45 tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <PlayIcon className="size-3 fill-current text-[#7CC4FF]" />
                      00:14.20 / 12:48.00
                    </span>
                    <span>1080p · 1.0×</span>
                  </div>

                  <div className="mx-auto flex min-h-[68px] max-w-lg items-end justify-center text-center">
                    <div
                      key={`${subMode}-${subPreset}`}
                      className={`animate-vx-caption inline-block rounded-lg px-4 py-2.5 ring-1 transition-[background-color,box-shadow] duration-[200ms] ${
                        subPreset === "glass"
                          ? "bg-black/68 ring-white/12 backdrop-blur-md"
                          : subPreset === "cinema"
                            ? "bg-black/42 ring-transparent"
                            : "bg-transparent ring-transparent"
                      }`}
                    >
                      {subMode !== "enOnly" ? (
                        <p
                          className={`text-[15.5px] leading-snug font-semibold ${
                            subPreset === "cinema"
                              ? "text-[#FFD666] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
                              : subPreset === "clean"
                                ? "text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
                                : "text-white"
                          }`}
                        >
                          {s.sampleZh}
                        </p>
                      ) : null}
                      {subMode !== "zhOnly" ? (
                        <p
                          className={`${
                            subMode === "bilingual"
                              ? "mt-1 text-[12.5px]"
                              : "text-[14.5px] font-medium"
                          } leading-snug ${
                            subPreset === "cinema"
                              ? "text-[#FFEAA8]/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
                              : "text-white/80 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
                          }`}
                        >
                          {s.sampleEn}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-white/10 bg-[#151821] px-4 py-2.5 text-[12px] text-white/65">
                  <span className="font-code text-[11px] text-white/45">STYLE PRESET</span>
                  <div className="flex items-center gap-1.5">
                    {(["glass", "cinema", "clean"] as readonly SubPreset[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setSubPreset(p)}
                        className={`rounded-md px-2.5 py-1 text-[11.5px] ring-1 transition-[background-color,color,box-shadow] duration-[150ms] ${
                          subPreset === p
                            ? "bg-[#7CC4FF]/20 font-medium text-[#9AD0FF] ring-[#7CC4FF]/40"
                            : "text-white/55 ring-transparent hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        {s.presets[p]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </article>

            {/* Card 2 (5 cols): Soft Ice-Tint Local Toolchain + Pre-Sized Retina Capture */}
            <article className="flex flex-col justify-between rounded-2xl border border-[#CFE0F5] bg-[#EAF2FC] p-6 text-[#0D2137] sm:p-7 lg:col-span-5">
              <div>
                <span className="font-code text-[11.5px] font-semibold text-[#1B66B8]">
                  LOCAL ASR & TOOLCHAIN
                </span>
                <h3 className="mt-2.5 text-[20px] leading-snug font-bold tracking-[-0.015em]">
                  {s.asrTitle}
                </h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#243B55]/85">{s.asrDesc}</p>
              </div>

              <div className="mt-5 aspect-[1816/976] w-full overflow-hidden rounded-xl border border-[#1B66B8]/18 bg-[#12141B] shadow-md">
                <img
                  src="./media/demo-tools-export.png"
                  alt={s.asrTitle}
                  width={1816}
                  height={976}
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </div>
            </article>

            {/* Card 3 (6 cols): Deep Theater Slate Floating PiP Real Looping Video (Fixed 16:10) */}
            <article className="flex flex-col justify-between rounded-2xl bg-[#13161F] p-6 text-[#F0F2F6] sm:p-7 lg:col-span-6">
              <div>
                <span className="inline-flex items-center gap-1.5 font-code text-[11.5px] text-[#7CC4FF]">
                  <PinIcon className="size-3.5" />
                  FLOATING PIP (P / T)
                </span>
                <h3 className="mt-2.5 text-[20px] leading-snug font-bold tracking-[-0.015em]">
                  {s.pipTitle}
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#F0F2F6]/65">{s.pipDesc}</p>
              </div>

              <div className="mt-5 aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/12 bg-[#0D0F14]">
                <video
                  src="./media/demo-pip.mp4"
                  poster="./media/demo-pip.png"
                  preload="auto"
                  autoPlay
                  loop
                  muted
                  playsInline
                  aria-label={s.pipTitle}
                  className="h-full w-full object-cover"
                />
              </div>
            </article>

            {/* Card 4 (6 cols): Crisp White Real Download Flow Video (Fixed 16:10) */}
            <article className="flex flex-col justify-between rounded-2xl border border-[#DCE1EA] bg-white p-6 shadow-[0_2px_10px_rgba(15,17,22,0.03)] sm:p-7 lg:col-span-6">
              <div>
                <span className="inline-flex items-center gap-1.5 font-code text-[11.5px] font-semibold text-[#1B66B8]">
                  <LayersIcon className="size-3.5" />
                  YT-DLP QUEUE & FFMPEG MUX
                </span>
                <h3 className="mt-2.5 text-[20px] leading-snug font-bold tracking-[-0.015em] text-[#12151C]">
                  {s.muxTitle}
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#525866]">{s.muxDesc}</p>
              </div>

              <div className="mt-5 aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#DCE1EA] bg-[#12141B]">
                <video
                  src="./media/demo-download.mp4"
                  poster="./media/demo-download.png"
                  preload="auto"
                  autoPlay
                  loop
                  muted
                  playsInline
                  aria-label={s.muxTitle}
                  className="h-full w-full object-cover"
                />
              </div>
            </article>
          </div>

          {/* Clean 2x2 Architectural Spec Ledger */}
          <div className="mt-14 rounded-2xl border border-[#DCE1EA] bg-white p-6 sm:p-8">
            <div className="flex items-center gap-2 text-[16px] font-bold text-[#12151C]">
              <LockIcon className="size-4 text-[#1B66B8]" />
              <h3>{s.specHeading}</h3>
            </div>
            <dl className="mt-5 grid gap-6 border-t border-[#E6EAF0] pt-5 sm:grid-cols-2">
              {s.specs.map((row) => (
                <div key={row.label}>
                  <dt className="text-[13.5px] font-semibold text-[#12151C]">{row.label}</dt>
                  <dd className="mt-1 text-[13.5px] leading-relaxed text-[#525866]">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Download & Two-Step Terminal Runbook Section */}
        <section id="install" className="mx-auto max-w-6xl scroll-mt-20 px-6 pb-24">
          <div className="border-t border-[#DCE1EA] pt-14">
            <h2 className="text-[26px] font-bold tracking-[-0.02em] text-[#12151C] sm:text-[32px]">
              {s.installHeading}
            </h2>
            <p className="mt-2 text-[15px] text-[#525866]">{s.installSub}</p>

            <div className="mt-8 grid gap-5 md:grid-cols-12">
              {/* Installer Card (5 cols) */}
              <div className="flex flex-col justify-between rounded-2xl bg-[#111319] p-6 text-[#F0F2F6] sm:p-7 md:col-span-5">
                <div>
                  <span className="font-code text-[11.5px] text-[#7CC4FF]">
                    {s.cardDownloadTag}
                  </span>
                  <p className="mt-2 text-[24px] font-bold tracking-tight">
                    VideoX {release ? `v${release.version}` : "v0.1.0"}
                  </p>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-[#F0F2F6]/65">
                    {s.cardDownloadDesc}
                  </p>
                </div>

                <div className="mt-7 flex flex-col gap-2.5">
                  <a
                    href={primaryHref}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#7CC4FF] px-5 text-[14px] font-semibold text-[#071829] transition-[background-color,transform] duration-[150ms] hover:bg-[#95D0FF] active:scale-[0.98]"
                  >
                    <DownloadIcon className="size-4" />
                    <span>{primaryLabel}</span>
                  </a>
                  <a
                    href={GITHUB_RELEASES_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] text-[13px] font-medium text-[#F0F2F6]/85 transition-[background-color,transform] duration-[150ms] hover:bg-white/[0.08] active:scale-[0.98]"
                  >
                    <span>{t.allReleases}</span>
                    <ArrowUpRightIcon className="size-3.5 opacity-70" />
                  </a>
                </div>
              </div>

              {/* macOS Two-Step Terminal Runbook Card (7 cols) */}
              <div className="rounded-2xl border border-[#DCE1EA] bg-white p-6 sm:p-7 md:col-span-7">
                <div className="flex items-center gap-2 font-code text-[12px] font-semibold text-[#1B66B8]">
                  <TerminalIcon className="size-4" />
                  <span>{s.cardCliTag}</span>
                </div>

                <div className="mt-4 space-y-4">
                  {[
                    { title: `1. ${s.cardCliStep1}`, cmd: BREW_CMD },
                    { title: `2. ${s.cardCliStep2}`, cmd: XATTR_CMD },
                  ].map((row) => (
                    <div key={row.cmd}>
                      <p className="text-[13px] font-medium text-[#2A303C]">{row.title}</p>
                      <div className="mt-1.5 flex items-center justify-between gap-3 rounded-xl border border-[#E2E6EE] bg-[#F6F8FB] px-3.5 py-2.5 font-code text-[12.5px]">
                        <code className="truncate text-[#12151C]">{row.cmd}</code>
                        <button
                          type="button"
                          onClick={() => onCopyCommand(row.cmd)}
                          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-[#D5DBE6] bg-white px-2.5 font-sans text-[12px] font-medium text-[#12151C] transition-[background-color,transform] duration-[150ms] hover:bg-[#EDF1F7] active:scale-[0.97]"
                        >
                          {copiedCmd === row.cmd ? (
                            <>
                              <CheckIcon className="size-3.5 text-[#1E8A4C]" />
                              <span>{t.copied}</span>
                            </>
                          ) : (
                            <>
                              <CopyIcon className="size-3.5 text-[#5A6070]" />
                              <span>{t.copy}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-[#DCE1EA] bg-white py-8 text-[12.5px] text-[#5A6070]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-2.5">
            <VideoXLogo />
            <span className="font-semibold text-[#12151C]">VideoX</span>
            <span>·</span>
            <span>{t.privacyNote}</span>
          </div>
          <div className="flex items-center gap-4 font-code text-[12px]">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="transition-colors duration-[150ms] hover:text-[#12151C]"
            >
              GitHub
            </a>
            <a
              href={GITHUB_RELEASES_URL}
              target="_blank"
              rel="noreferrer"
              className="transition-colors duration-[150ms] hover:text-[#12151C]"
            >
              Releases
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

import { CheckIcon, CopyIcon, DownloadIcon, ExternalLinkIcon, PinIcon } from "lucide-react";
import { useState } from "react";
import {
  BREW_CMD,
  resolvePrimaryDownloadLabel,
  WEB_COPY,
  XATTR_CMD,
  type ShotId,
  type VariantProps,
} from "../copy";
import { formatBytes, GITHUB_RELEASES_URL, GITHUB_REPO_URL } from "../releases";
import { StageMedia } from "../StageMedia";

function AppMark() {
  return (
    <span className="flex size-6 items-center justify-center rounded-[6px] bg-[#7CC4FF] text-[#071829]">
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
        <path d="M3 3.5h10v6H8.5L5.5 12v-2.5H3z" fill="currentColor" />
      </svg>
    </span>
  );
}

function Keycap({ children }: { readonly children: string }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] border border-white/14 bg-[#232630] px-1.5 font-code text-[11px] text-[#F0F1F4]/85 shadow-[0_1px_0_rgba(0,0,0,0.5)]">
      {children}
    </kbd>
  );
}

export function DesktopVariant(props: VariantProps) {
  const {
    lang,
    onToggleLang,
    shot,
    onSelectShot,
    platform,
    release,
    primaryAsset,
    primaryHref,
    copiedCmd,
    onCopyCommand,
  } = props;
  const t = WEB_COPY[lang];
  const primaryLabel = resolvePrimaryDownloadLabel(lang, platform);
  const [showPip, setShowPip] = useState(true);

  const tabs: readonly { id: ShotId; shortcut: string }[] = [
    { id: "theater", shortcut: "⌘1" },
    { id: "downloads", shortcut: "⌘2" },
    { id: "library", shortcut: "⌘3" },
  ];

  return (
    <div className="min-h-screen bg-[#111216] text-[#F0F1F4] selection:bg-[#7CC4FF]/25">
      {/* Native-style translucent bar */}
      <header className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#111216]/85 backdrop-blur-md">
        <div className="mx-auto flex h-13 max-w-6xl items-center justify-between px-6">
          <a href="#top" className="flex items-center gap-2.5 text-[14.5px] font-semibold">
            <AppMark />
            <span>VideoX</span>
            {release ? (
              <span className="rounded-[5px] bg-white/[0.06] px-1.5 py-0.5 font-code text-[11px] font-normal text-[#F0F1F4]/60 tabular-nums">
                v{release.version}
              </span>
            ) : null}
          </a>

          <div className="flex items-center gap-2.5">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="rounded-[7px] px-2.5 py-1.5 text-[13px] text-[#F0F1F4]/65 transition-colors hover:bg-white/[0.05] hover:text-[#F0F1F4]"
            >
              GitHub
            </a>
            <button
              type="button"
              onClick={onToggleLang}
              className="rounded-[7px] border border-white/[0.09] bg-[#17181D] px-2.5 py-1 text-[12px] text-[#F0F1F4]/85 transition-colors hover:bg-[#22242B]"
            >
              {lang === "zh" ? "EN" : "中文"}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl px-6 pt-12 pb-28">
        {/* Split Desktop Utility Header */}
        <section className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <h1 className="text-[34px] leading-[1.15] font-semibold tracking-[-0.025em] sm:text-[44px]">
              {t.headline}
            </h1>
            <p className="mt-3.5 text-[15px] leading-relaxed text-[#F0F1F4]/62">{t.subheadline}</p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <a
              href={primaryHref}
              className="inline-flex h-11 items-center gap-2.5 rounded-[9px] bg-[#7CC4FF] px-4.5 text-[13.5px] font-semibold text-[#071829] transition-colors hover:bg-[#93CEFF]"
            >
              <DownloadIcon className="size-4" />
              <span>{primaryLabel}</span>
              {primaryAsset?.size ? (
                <span className="rounded bg-[#071829]/12 px-1.5 py-0.5 font-code text-[11px] tabular-nums">
                  {formatBytes(primaryAsset.size)}
                </span>
              ) : null}
            </a>
            <a
              href={GITHUB_RELEASES_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-1.5 rounded-[9px] border border-white/[0.09] bg-[#17181D] px-4 text-[13.5px] text-[#F0F1F4]/85 transition-colors hover:bg-[#22242B]"
            >
              <span>{t.allReleases}</span>
              <ExternalLinkIcon className="size-3.5 opacity-65" />
            </a>
          </div>
        </section>

        {/* Simulated macOS Desktop Workspace Stage */}
        <section className="mt-9 overflow-hidden rounded-2xl border border-white/[0.09] bg-[#161820]">
          {/* macOS Menu Bar Strip */}
          <div className="flex h-8 items-center justify-between border-b border-white/[0.07] bg-[#0D0E12] px-4 text-[11.5px] text-[#F0F1F4]/70">
            <div className="flex items-center gap-4">
              <span className="font-semibold text-[#F0F1F4]">VideoX</span>
              <div className="flex items-center gap-1">
                {tabs.map((item) => {
                  const active = shot === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectShot(item.id)}
                      className={`inline-flex items-center gap-1.5 rounded-[5px] px-2 py-0.5 text-[11.5px] transition-colors ${
                        active
                          ? "bg-[#7CC4FF]/18 font-medium text-[#9AD0FF]"
                          : "text-[#F0F1F4]/55 hover:bg-white/[0.05] hover:text-[#F0F1F4]"
                      }`}
                    >
                      <span>{t.shots[item.id].label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-3 font-code text-[11px] tabular-nums">
              <button
                type="button"
                onClick={() => setShowPip((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-[5px] px-2 py-0.5 transition-colors ${
                  showPip
                    ? "bg-[#7CC4FF]/16 text-[#9AD0FF]"
                    : "bg-white/[0.05] text-[#F0F1F4]/55 hover:text-[#F0F1F4]"
                }`}
              >
                <PinIcon className="size-3" />
                <span>{lang === "zh" ? "置顶画中画 (P)" : "Floating PiP (P)"}</span>
              </button>
              <span className="hidden text-[#F0F1F4]/50 sm:inline">VX · 0</span>
            </div>
          </div>

          {/* Desktop Canvas holding Main Window + Optional Floating PiP */}
          <div className="relative p-4 sm:p-7">
            <div className="overflow-hidden rounded-xl border border-white/[0.1] bg-[#111216] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.75)]">
              <StageMedia
                shot={shot}
                alt={t.shots[shot].label}
                className="block w-full object-cover"
              />
            </div>

            {/* Simulated Always-on-Top PiP Window in bottom-right corner */}
            {showPip ? (
              <div className="mt-4 overflow-hidden rounded-xl border border-[#7CC4FF]/35 bg-[#111216] shadow-[0_20px_50px_rgba(0,0,0,0.85)] sm:absolute sm:right-10 sm:bottom-10 sm:mt-0 sm:w-[300px]">
                <div className="flex h-7 items-center justify-between border-b border-white/[0.08] bg-[#17181D] px-2.5 text-[11px] text-[#F0F1F4]/75">
                  <span className="flex items-center gap-1.5 font-medium">
                    <span className="size-1.5 rounded-full bg-[#6AD39B]" />
                    {lang === "zh" ? "置顶小窗 · 双语字幕" : "Always on Top · PiP"}
                  </span>
                  <span className="font-code text-[10px] text-[#9AD0FF]">T / P</span>
                </div>
                <div className="px-3.5 py-3">
                  <p className="text-center text-[12.5px] font-medium text-[#F0F1F4]">
                    {lang === "zh"
                      ? "在写代码或记笔记时悬浮观看"
                      : "Float above your editor or notes"}
                  </p>
                  <p className="mt-0.5 text-center text-[11px] text-[#F0F1F4]/55">
                    Watch while working in any macOS Space
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] bg-[#13141A] px-5 py-3 text-[12.5px] text-[#F0F1F4]/60">
            <span>{t.shots[shot].caption}</span>
            <div className="flex items-center gap-2">
              <Keycap>Space</Keycap>
              <Keycap>←/→</Keycap>
              <Keycap>A+</Keycap>
              <Keycap>P</Keycap>
            </div>
          </div>
        </section>

        {/* Asymmetric Bento Grid (1 wide workflow span + 2 asymmetric tiles) */}
        <section className="mt-10 grid gap-4 lg:grid-cols-12">
          {/* Wide Workflow Span */}
          <div className="rounded-xl border border-white/[0.08] bg-[#17181D] p-6 lg:col-span-7">
            <h2 className="text-[16px] font-semibold">
              {lang === "zh" ? "三步本地工作流" : "Three-step local workflow"}
            </h2>
            <div className="mt-4 divide-y divide-white/[0.07]">
              {t.workflow.map((w) => (
                <div key={w.step} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-medium text-[#F0F1F4]">
                      <span className="mr-2 font-code text-[12px] text-[#7CC4FF]">{w.step}</span>
                      {w.title}
                    </span>
                    <span className="hidden font-code text-[11px] text-[#F0F1F4]/45 sm:inline">
                      {w.meta}
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#F0F1F4]/58">{w.detail}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Setup & First-launch Cards */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="rounded-xl border border-white/[0.08] bg-[#17181D] p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-semibold text-[#F2B45A]">{t.unsignedTitle}</h3>
                <span className="font-code text-[11px] text-[#F0F1F4]/40">macOS Gatekeeper</span>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#F0F1F4]/60">
                {t.unsignedBody}
              </p>
              <div className="mt-3 flex items-center justify-between gap-2 rounded-[8px] border border-white/[0.08] bg-[#111216] px-3 py-2 font-code text-[11.5px]">
                <code className="truncate text-[#F0F1F4]/90">{XATTR_CMD}</code>
                <button
                  type="button"
                  onClick={() => onCopyCommand(XATTR_CMD)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-[5px] bg-[#22242B] px-2 py-1 font-sans text-[11px] text-[#F0F1F4]/85 hover:bg-[#2B2D36]"
                >
                  {copiedCmd === XATTR_CMD ? (
                    <>
                      <CheckIcon className="size-3 text-[#6AD39B]" />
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

            <div className="rounded-xl border border-white/[0.08] bg-[#17181D] p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-semibold">{t.depsTitle}</h3>
                <span className="font-code text-[11px] text-[#7CC4FF]">Homebrew</span>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#F0F1F4]/60">{t.depsBody}</p>
              <div className="mt-3 flex items-center justify-between gap-2 rounded-[8px] border border-white/[0.08] bg-[#111216] px-3 py-2 font-code text-[11.5px]">
                <code className="truncate text-[#F0F1F4]/90">{BREW_CMD}</code>
                <button
                  type="button"
                  onClick={() => onCopyCommand(BREW_CMD)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-[5px] bg-[#22242B] px-2 py-1 font-sans text-[11px] text-[#F0F1F4]/85 hover:bg-[#2B2D36]"
                >
                  {copiedCmd === BREW_CMD ? (
                    <>
                      <CheckIcon className="size-3 text-[#6AD39B]" />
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
          </div>
        </section>

        <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-6 text-[12px] text-[#F0F1F4]/45">
          <span>{t.privacyNote}</span>
          <span className="font-code tabular-nums">
            {release ? `${t.latestVersion}: v${release.version}` : t.awaitingFirstRelease}
          </span>
        </footer>
      </main>
    </div>
  );
}

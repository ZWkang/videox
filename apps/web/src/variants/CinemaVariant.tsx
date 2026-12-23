import { CheckIcon, CopyIcon, DownloadIcon, ExternalLinkIcon } from "lucide-react";
import {
  BREW_CMD,
  resolvePrimaryDownloadLabel,
  SPOTTING_CUES,
  WEB_COPY,
  XATTR_CMD,
  type VariantProps,
} from "../copy";
import { formatBytes, GITHUB_RELEASES_URL, GITHUB_REPO_URL } from "../releases";
import { StageMedia } from "../StageMedia";

export function CinemaVariant(props: VariantProps) {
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
  const activeCue = SPOTTING_CUES.find((c) => c.shot === shot) ?? SPOTTING_CUES[0]!;

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-[#F2EFE9] selection:bg-[#E5B567]/25">
      {/* Masthead */}
      <header className="border-b border-[#F2EFE9]/10">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-baseline gap-4">
            <a href="#top" className="font-editorial text-[21px] tracking-[-0.01em] text-[#F2EFE9]">
              VideoX
            </a>
            <span className="font-code text-[11.5px] text-[#F2EFE9]/45 tabular-nums">
              {release ? `v${release.version}` : "00:00.00 / LOCAL SCREENING"}
            </span>
          </div>

          <div className="flex items-center gap-5 text-[13px]">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="text-[#F2EFE9]/65 transition-colors hover:text-[#F2EFE9]"
            >
              GitHub
            </a>
            <a
              href={GITHUB_RELEASES_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden text-[#F2EFE9]/65 transition-colors hover:text-[#F2EFE9] sm:inline"
            >
              Releases
            </a>
            <button
              type="button"
              onClick={onToggleLang}
              className="rounded border border-[#F2EFE9]/15 px-2.5 py-1 font-code text-[11.5px] text-[#F2EFE9]/80 transition-colors hover:border-[#F2EFE9]/35 hover:text-[#F2EFE9]"
            >
              {lang === "zh" ? "EN" : "中文"}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl px-6 pt-14 pb-28">
        {/* Asymmetric Editorial Opening */}
        <section className="grid gap-10 border-b border-[#F2EFE9]/10 pb-12 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <h1 className="font-editorial text-[36px] leading-[1.16] font-normal tracking-[-0.015em] text-[#F7F4ED] sm:text-[50px]">
              {t.headline}
            </h1>
            <p className="mt-5 max-w-[62ch] text-[15.5px] leading-[1.7] text-[#F2EFE9]/65">
              {t.subheadline}
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 lg:col-span-4 lg:items-end">
            <a
              href={primaryHref}
              className="inline-flex h-12 items-center gap-3 rounded-lg bg-[#E5B567] px-5 text-[14px] font-medium text-[#14110B] transition-colors hover:bg-[#EDC37D]"
            >
              <DownloadIcon className="size-4" />
              <span>{primaryLabel}</span>
              {primaryAsset?.size ? (
                <span className="font-code text-[11.5px] text-[#14110B]/75 tabular-nums">
                  {formatBytes(primaryAsset.size)}
                </span>
              ) : null}
            </a>
            <div className="flex items-center gap-3 text-[12.5px] text-[#F2EFE9]/50">
              <a
                href={GITHUB_RELEASES_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#F2EFE9]/75 underline decoration-[#F2EFE9]/25 underline-offset-4 hover:text-[#E5B567]"
              >
                {t.allReleases}
                <ExternalLinkIcon className="size-3" />
              </a>
              <span>·</span>
              <span className="font-code text-[11.5px] tabular-nums">
                {release ? `v${release.version}` : "macOS 13+ / Win x64"}
              </span>
            </div>
          </div>
        </section>

        {/* Screening Stage + Spotting Cue Sheet */}
        <section className="mt-10 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="overflow-hidden rounded-xl border border-[#F2EFE9]/12 bg-[#121216]">
              <StageMedia
                shot={shot}
                alt={t.shots[shot].label}
                className="block w-full object-cover"
              />
              {/* Bilingual Cinema Caption Bar below frame */}
              <div className="border-t border-[#F2EFE9]/10 bg-[#0E0E11] px-5 py-4">
                <div className="flex items-center justify-between gap-4 font-code text-[11px] text-[#E5B567] tabular-nums">
                  <span>TC {activeCue.time}</span>
                  <span>{lang === "zh" ? activeCue.tagZh : activeCue.tagEn}</span>
                </div>
                <p className="mt-1.5 text-[15px] font-medium text-[#F7F4ED]">{activeCue.zh}</p>
                <p className="mt-0.5 text-[13px] text-[#F2EFE9]/55">{activeCue.en}</p>
              </div>
            </div>
          </div>

          {/* Interactive Spotting Ledger */}
          <aside className="flex flex-col justify-between rounded-xl border border-[#F2EFE9]/10 bg-[#111115] p-4 lg:col-span-4">
            <div>
              <div className="flex items-center justify-between border-b border-[#F2EFE9]/10 pb-3">
                <span className="text-[12.5px] font-medium text-[#F2EFE9]/80">
                  {lang === "zh" ? "台本幕次（点击切换画面）" : "Spotting Reel (Click to switch)"}
                </span>
                <span className="font-code text-[11px] text-[#F2EFE9]/40 tabular-nums">3 CUES</span>
              </div>

              <div className="mt-3 flex flex-col gap-2">
                {SPOTTING_CUES.map((cue) => {
                  const active = cue.shot === shot;
                  return (
                    <button
                      key={cue.time}
                      type="button"
                      onClick={() => onSelectShot(cue.shot)}
                      className={`w-full rounded-lg border p-3.5 text-left transition-colors ${
                        active
                          ? "border-[#E5B567]/55 bg-[#E5B567]/[0.08]"
                          : "border-transparent bg-[#F2EFE9]/[0.025] hover:bg-[#F2EFE9]/[0.05]"
                      }`}
                    >
                      <div className="flex items-center justify-between font-code text-[11px] tabular-nums">
                        <span className={active ? "text-[#E5B567]" : "text-[#F2EFE9]/45"}>
                          {cue.time}
                        </span>
                        <span className="text-[#F2EFE9]/60">
                          {lang === "zh" ? cue.tagZh : cue.tagEn}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[13px] leading-snug text-[#F2EFE9]/90">
                        {t.shots[cue.shot].caption}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="mt-4 border-t border-[#F2EFE9]/10 pt-3 text-[12px] leading-relaxed text-[#F2EFE9]/45">
              {release ? `${t.latestVersion} v${release.version}` : t.awaitingFirstRelease}
            </p>
          </aside>
        </section>

        {/* Editorial Chapter Ledger (Stepped Sequence + Terminal Commands) */}
        <section className="mt-20 grid gap-10 border-t border-[#F2EFE9]/10 pt-14 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="font-editorial text-[26px] leading-snug text-[#F7F4ED]">
              {lang === "zh" ? "从一条链接到双语成片" : "From raw link to bilingual cut"}
            </h2>
            <p className="mt-3 text-[13.5px] leading-relaxed text-[#F2EFE9]/55">{t.privacyNote}</p>
          </div>

          <div className="divide-y divide-[#F2EFE9]/10 lg:col-span-8">
            {t.workflow.map((item) => (
              <div key={item.step} className="grid gap-3 py-6 first:pt-0 sm:grid-cols-12">
                <span className="font-code text-[12px] text-[#E5B567] tabular-nums sm:col-span-2">
                  {item.step} / 03
                </span>
                <div className="sm:col-span-10">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-[16px] font-medium text-[#F7F4ED]">{item.title}</h3>
                    <span className="font-code text-[11.5px] text-[#F2EFE9]/45">{item.meta}</span>
                  </div>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#F2EFE9]/65">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* First-launch & CLI Setup Strip */}
        <section className="mt-14 grid gap-6 border-t border-[#F2EFE9]/10 pt-12 md:grid-cols-2">
          {[
            { title: t.unsignedTitle, body: t.unsignedBody, cmd: XATTR_CMD },
            { title: t.depsTitle, body: t.depsBody, cmd: BREW_CMD },
          ].map((block) => (
            <div
              key={block.cmd}
              className="flex flex-col justify-between rounded-xl border border-[#F2EFE9]/10 bg-[#111115] p-5"
            >
              <div>
                <h3 className="text-[14px] font-medium text-[#F7F4ED]">{block.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#F2EFE9]/58">{block.body}</p>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#F2EFE9]/10 bg-[#0A0A0C] px-3.5 py-2.5 font-code text-[12px]">
                <code className="truncate text-[#E5B567]">{block.cmd}</code>
                <button
                  type="button"
                  onClick={() => onCopyCommand(block.cmd)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[#F2EFE9]/[0.08] px-2.5 py-1 font-sans text-[11.5px] text-[#F2EFE9]/85 transition-colors hover:bg-[#F2EFE9]/[0.15]"
                >
                  {copiedCmd === block.cmd ? (
                    <>
                      <CheckIcon className="size-3.5 text-[#6AD39B]" />
                      {t.copied}
                    </>
                  ) : (
                    <>
                      <CopyIcon className="size-3.5" />
                      {t.copy}
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </section>

        {release?.notes ? (
          <section className="mt-12 rounded-xl border border-[#F2EFE9]/10 bg-[#111115] p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-editorial text-[19px]">
                {t.releaseNotesTitle} · v{release.version}
              </h3>
              <a
                href={release.releaseUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[12.5px] text-[#E5B567] hover:underline"
              >
                {t.viewReleasePage}
                <ExternalLinkIcon className="size-3.5" />
              </a>
            </div>
            <pre className="mt-3 max-h-56 overflow-y-auto font-sans text-[13px] leading-relaxed whitespace-pre-wrap text-[#F2EFE9]/65">
              {release.notes}
            </pre>
          </section>
        ) : null}
      </main>
    </div>
  );
}

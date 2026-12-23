import { ArrowUpRightIcon, CheckIcon, CopyIcon, DownloadIcon } from "lucide-react";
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

export function SwissVariant(props: VariantProps) {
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

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#141413] selection:bg-[#1D5FD6]/18">
      {/* Ruled Architectural Header */}
      <header className="border-b border-[#141413]/14">
        <div className="mx-auto grid h-14 max-w-6xl grid-cols-12 items-center px-6">
          <div className="col-span-6 flex items-baseline gap-3 sm:col-span-4">
            <a href="#top" className="text-[16px] font-semibold tracking-[-0.02em]">
              VideoX
            </a>
            <span className="font-code text-[11px] text-[#141413]/50 tabular-nums">
              {release ? `REL ${release.version}` : "MACOS / WIN"}
            </span>
          </div>

          <div className="hidden font-code text-[11.5px] text-[#141413]/55 sm:col-span-4 sm:block">
            yt-dlp + ffmpeg + mlx-whisper
          </div>

          <div className="col-span-6 flex items-center justify-end gap-4 text-[13px] sm:col-span-4">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 text-[#141413]/75 hover:text-[#1D5FD6]"
            >
              GitHub
              <ArrowUpRightIcon className="size-3.5" />
            </a>
            <button
              type="button"
              onClick={onToggleLang}
              className="border border-[#141413]/20 bg-white px-2.5 py-0.5 font-code text-[11.5px] text-[#141413] transition-colors hover:border-[#141413]/50"
            >
              {lang === "zh" ? "EN" : "中文"}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl px-6 pb-28">
        {/* Asymmetric 12-Column Split Hero */}
        <section className="grid border-b border-[#141413]/14 py-12 lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <h1 className="text-[32px] leading-[1.16] font-semibold tracking-[-0.028em] text-[#141413] sm:text-[40px]">
                {t.headline}
              </h1>
              <p className="mt-4 text-[15px] leading-[1.68] text-[#141413]/68">{t.subheadline}</p>

              <div className="mt-7 flex flex-col items-start gap-2.5">
                <a
                  href={primaryHref}
                  className="inline-flex h-11 items-center gap-2.5 rounded-[6px] bg-[#1D5FD6] px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#174FB5]"
                >
                  <DownloadIcon className="size-4" />
                  <span>{primaryLabel}</span>
                  {primaryAsset?.size ? (
                    <span className="font-code text-[11px] text-white/80 tabular-nums">
                      {formatBytes(primaryAsset.size)}
                    </span>
                  ) : null}
                </a>
                <a
                  href={GITHUB_RELEASES_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-[#141413]/75 underline decoration-[#141413]/30 underline-offset-4 hover:text-[#1D5FD6]"
                >
                  {t.allReleases}
                  <ArrowUpRightIcon className="size-3.5" />
                </a>
              </div>
            </div>

            {/* Compact Spec Ledger inside Hero Left Column */}
            <dl className="mt-8 grid grid-cols-2 gap-y-2.5 border-t border-[#141413]/14 pt-4 text-[12px]">
              <div>
                <dt className="text-[#141413]/50">{lang === "zh" ? "支持系统" : "Platform"}</dt>
                <dd className="mt-0.5 font-code text-[#141413]">macOS 13+ / Win x64</dd>
              </div>
              <div>
                <dt className="text-[#141413]/50">{lang === "zh" ? "导出容器" : "Export"}</dt>
                <dd className="mt-0.5 font-code text-[#141413]">MKV · MP4 · SRT · ASS</dd>
              </div>
              <div>
                <dt className="text-[#141413]/50">
                  {lang === "zh" ? "离线语音识别" : "Local ASR"}
                </dt>
                <dd className="mt-0.5 font-code text-[#141413]">mlx-whisper / whisper</dd>
              </div>
              <div>
                <dt className="text-[#141413]/50">{lang === "zh" ? "翻译接入" : "Translation"}</dt>
                <dd className="mt-0.5 font-code text-[#141413]">DeepSeek / OpenAI / Ollama</dd>
              </div>
            </dl>
          </div>

          {/* Right 7 Columns: High-contrast Dark Frame on Warm Paper */}
          <div className="mt-8 lg:col-span-7 lg:mt-0">
            <div className="flex items-center justify-between border border-b-0 border-[#141413]/16 bg-white px-3 py-2">
              <div className="flex items-center gap-1">
                {(["theater", "downloads", "library"] as readonly ShotId[]).map((id) => {
                  const active = shot === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectShot(id)}
                      className={`rounded-[4px] px-2.5 py-1 text-[12px] transition-colors ${
                        active
                          ? "bg-[#141413] font-medium text-[#F7F6F2]"
                          : "text-[#141413]/65 hover:bg-[#141413]/[0.06] hover:text-[#141413]"
                      }`}
                    >
                      {t.shots[id].label}
                    </button>
                  );
                })}
              </div>
              <span className="hidden font-code text-[11px] text-[#141413]/45 sm:inline">
                FIG. 0{shot === "theater" ? 1 : shot === "downloads" ? 2 : 3}
              </span>
            </div>

            <div className="overflow-hidden border border-[#141413]/16 bg-[#111216]">
              <StageMedia
                shot={shot}
                alt={t.shots[shot].label}
                className="block w-full object-cover"
              />
            </div>
            <p className="mt-2.5 text-[12.5px] text-[#141413]/65">{t.shots[shot].caption}</p>
          </div>
        </section>

        {/* 3-Column Ruled Process Sheet (True Sequence 01 -> 02 -> 03) */}
        <section className="grid border-b border-[#141413]/14 md:grid-cols-3 md:divide-x md:divide-[#141413]/14">
          {t.workflow.map((item, idx) => (
            <div
              key={item.step}
              className={`py-8 ${idx > 0 ? "border-t border-[#141413]/14 md:border-t-0 md:pl-7" : ""} ${idx < 2 ? "md:pr-7" : ""}`}
            >
              <div className="flex items-center justify-between font-code text-[11.5px] text-[#1D5FD6] tabular-nums">
                <span>STEP {item.step}</span>
                <span className="text-[#141413]/45">{item.meta}</span>
              </div>
              <h2 className="mt-3 text-[16.5px] font-semibold tracking-[-0.01em]">{item.title}</h2>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[#141413]/68">{item.detail}</p>
            </div>
          ))}
        </section>

        {/* Installation & Terminal Sheet */}
        <section className="grid gap-8 py-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 className="text-[18px] font-semibold tracking-[-0.015em]">
              {lang === "zh" ? "安装与终端准备" : "Installation & CLI Setup"}
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#141413]/65">{t.privacyNote}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
            {[
              { title: t.depsTitle, body: t.depsBody, cmd: BREW_CMD },
              { title: t.unsignedTitle, body: t.unsignedBody, cmd: XATTR_CMD },
            ].map((box) => (
              <div
                key={box.cmd}
                className="flex flex-col justify-between border border-[#141413]/15 bg-white p-5"
              >
                <div>
                  <h3 className="text-[14px] font-semibold">{box.title}</h3>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#141413]/65">
                    {box.body}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2 border border-[#141413]/15 bg-[#F7F6F2] px-3 py-2 font-code text-[11.5px]">
                  <code className="truncate text-[#141413]">{box.cmd}</code>
                  <button
                    type="button"
                    onClick={() => onCopyCommand(box.cmd)}
                    className="inline-flex shrink-0 items-center gap-1 border border-[#141413]/20 bg-white px-2 py-0.5 font-sans text-[11px] text-[#141413] hover:border-[#141413]/50"
                  >
                    {copiedCmd === box.cmd ? (
                      <>
                        <CheckIcon className="size-3 text-[#1E8A4C]" />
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
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

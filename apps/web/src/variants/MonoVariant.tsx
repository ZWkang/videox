import { CheckIcon, CopyIcon, DownloadIcon, ExternalLinkIcon } from "lucide-react";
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

export function MonoVariant(props: VariantProps) {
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

  const pipelineNodes =
    lang === "zh"
      ? [
          { bin: "yt-dlp", role: "流媒体探测与下载" },
          { bin: "mlx-whisper", role: "Apple Silicon 离线转写" },
          { bin: "LLM / Ollama", role: "上下文双语翻译" },
          { bin: "ffmpeg + libass", role: "软/硬字幕封装导出" },
        ]
      : [
          { bin: "yt-dlp", role: "Stream probe & fetch" },
          { bin: "mlx-whisper", role: "Apple Silicon local ASR" },
          { bin: "LLM / Ollama", role: "Bilingual cue translation" },
          { bin: "ffmpeg + libass", role: "Soft/hard subtitle mux" },
        ];

  return (
    <div className="min-h-screen bg-[#0C0E10] text-[#E6EDF3] selection:bg-[#5CE0A8]/25">
      {/* Top Status Strip */}
      <header className="border-b border-[#22272E] bg-[#0F1215] font-code text-[12px]">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <span className="inline-block size-2 bg-[#5CE0A8]" />
            <a href="#top" className="font-semibold text-[#E6EDF3]">
              videox://desktop
            </a>
            <span className="hidden text-[#7D8590] sm:inline">
              [{release ? `v${release.version}` : "local-first"}]
            </span>
          </div>

          <div className="flex items-center gap-4">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="text-[#8B949E] hover:text-[#E6EDF3]"
            >
              src:ZWkang/videox
            </a>
            <button
              type="button"
              onClick={onToggleLang}
              className="border border-[#30363D] bg-[#161B22] px-2 py-0.5 text-[11px] text-[#E6EDF3] hover:border-[#5CE0A8]"
            >
              {lang === "zh" ? "lang=en" : "lang=zh"}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl px-6 pt-10 pb-28">
        {/* Structured Box Hero */}
        <section className="border border-[#22272E] bg-[#111519]">
          <div className="grid divide-y divide-[#22272E] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            <div className="p-6 sm:p-8 lg:col-span-8">
              <p className="font-code text-[11.5px] text-[#5CE0A8]">
                $ videox --local-first --bilingual-player
              </p>
              <h1 className="mt-3 text-[28px] leading-[1.2] font-semibold tracking-[-0.02em] sm:text-[38px]">
                {t.headline}
              </h1>
              <p className="mt-3.5 max-w-[64ch] text-[14.5px] leading-relaxed text-[#8B949E]">
                {t.subheadline}
              </p>
            </div>

            <div className="flex flex-col justify-between bg-[#0E1114] p-6 lg:col-span-4">
              <div className="font-code text-[11.5px] text-[#8B949E]">
                <div className="flex justify-between py-1">
                  <span>target</span>
                  <span className="text-[#E6EDF3]">
                    {platform === "windows" ? "win32-x64" : "darwin-arm64"}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#22272E] py-1">
                  <span>version</span>
                  <span className="text-[#5CE0A8] tabular-nums">
                    {release ? `v${release.version}` : "v0.1.0"}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#22272E] py-1">
                  <span>telemetry</span>
                  <span className="text-[#E6EDF3]">none (0 bytes)</span>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2">
                <a
                  href={primaryHref}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-[4px] bg-[#5CE0A8] px-4 font-code text-[12.5px] font-semibold text-[#081710] transition-colors hover:bg-[#76E7B7]"
                >
                  <DownloadIcon className="size-4" />
                  <span>{primaryLabel}</span>
                  {primaryAsset?.size ? (
                    <span className="text-[11px] opacity-80 tabular-nums">
                      [{formatBytes(primaryAsset.size)}]
                    </span>
                  ) : null}
                </a>
                <a
                  href={GITHUB_RELEASES_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[4px] border border-[#30363D] bg-[#161B22] font-code text-[12px] text-[#C9D1D9] hover:border-[#8B949E]"
                >
                  <span>{t.allReleases}</span>
                  <ExternalLinkIcon className="size-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* Pipeline Topology Strip */}
          <div className="grid divide-y divide-[#22272E] border-t border-[#22272E] bg-[#0D1013] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            {pipelineNodes.map((node, i) => (
              <div key={node.bin} className="px-4 py-3">
                <div className="flex items-center justify-between font-code text-[12px]">
                  <span className="font-medium text-[#E6EDF3]">{node.bin}</span>
                  <span className="text-[#5CE0A8]/70">0{i + 1}</span>
                </div>
                <p className="mt-0.5 text-[12px] text-[#8B949E]">{node.role}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Tabbed Viewport Inspector */}
        <section className="mt-6 border border-[#22272E] bg-[#111519]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#22272E] bg-[#0E1114] px-3 py-2">
            <div className="flex items-center gap-1 font-code text-[12px]">
              {(["theater", "downloads", "library"] as readonly ShotId[]).map((id) => {
                const active = shot === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectShot(id)}
                    className={`rounded-[3px] px-3 py-1 transition-colors ${
                      active
                        ? "bg-[#5CE0A8]/15 text-[#5CE0A8] ring-1 ring-[#5CE0A8]/40"
                        : "text-[#8B949E] hover:bg-[#161B22] hover:text-[#E6EDF3]"
                    }`}
                  >
                    ./{id}
                  </button>
                );
              })}
            </div>
            <span className="font-code text-[11.5px] text-[#8B949E]">{t.shots[shot].caption}</span>
          </div>

          <div className="bg-[#090B0D] p-3 sm:p-5">
            <StageMedia
              shot={shot}
              alt={t.shots[shot].label}
              className="block w-full border border-[#22272E] object-cover"
            />
          </div>
        </section>

        {/* Two-Pane Shell Runbook & Workflow Specs */}
        <section className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="border border-[#22272E] bg-[#111519] p-5 lg:col-span-5">
            <h2 className="font-code text-[13px] font-semibold text-[#5CE0A8]">
              # quickstart.sh (macOS)
            </h2>

            <div className="mt-4 space-y-4">
              {[
                { comment: t.depsTitle, desc: t.depsBody, cmd: BREW_CMD },
                { comment: t.unsignedTitle, desc: t.unsignedBody, cmd: XATTR_CMD },
              ].map((step) => (
                <div
                  key={step.cmd}
                  className="border-t border-[#22272E] pt-3.5 first:border-t-0 first:pt-0"
                >
                  <p className="text-[13px] font-medium text-[#E6EDF3]">{step.comment}</p>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#8B949E]">{step.desc}</p>
                  <div className="mt-2.5 flex items-center justify-between gap-2 border border-[#22272E] bg-[#0B0D0F] px-3 py-2 font-code text-[12px]">
                    <code className="truncate text-[#5CE0A8]">$ {step.cmd}</code>
                    <button
                      type="button"
                      onClick={() => onCopyCommand(step.cmd)}
                      className="inline-flex shrink-0 items-center gap-1 border border-[#30363D] bg-[#161B22] px-2 py-0.5 text-[11px] text-[#C9D1D9] hover:border-[#5CE0A8]"
                    >
                      {copiedCmd === step.cmd ? (
                        <>
                          <CheckIcon className="size-3 text-[#5CE0A8]" />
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
          </div>

          <div className="border border-[#22272E] bg-[#111519] p-5 lg:col-span-7">
            <h2 className="font-code text-[13px] font-semibold text-[#E6EDF3]">
              # architecture & workflow
            </h2>
            <div className="mt-4 divide-y divide-[#22272E]">
              {t.workflow.map((w) => (
                <div key={w.step} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-code text-[12.5px]">
                    <span className="font-semibold text-[#E6EDF3]">
                      [{w.step}] {w.title}
                    </span>
                    <span className="text-[11px] text-[#5CE0A8]">{w.meta}</span>
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#8B949E]">{w.detail}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 border-t border-[#22272E] pt-3 font-code text-[11.5px] text-[#7D8590]">
              {t.privacyNote}
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

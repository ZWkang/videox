import { ChevronDownIcon, LayersIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { VARIANT_OPTIONS, type Lang, type ShotId, type VariantId, type VariantProps } from "./copy";
import {
  detectVisitorPlatform,
  fetchLatestRelease,
  GITHUB_RELEASES_URL,
  pickPrimaryAsset,
  type LatestReleaseInfo,
} from "./releases";
import { CinemaVariant } from "./variants/CinemaVariant";
import { DesktopVariant } from "./variants/DesktopVariant";
import { FlareVariant } from "./variants/FlareVariant";
import { MonoVariant } from "./variants/MonoVariant";
import { SwissVariant } from "./variants/SwissVariant";

function readInitialVariant(): VariantId {
  if (typeof window === "undefined") return "flare";
  const raw = new URLSearchParams(window.location.search).get("style");
  if (
    raw === "flare" ||
    raw === "cinema" ||
    raw === "desktop" ||
    raw === "swiss" ||
    raw === "mono"
  ) {
    return raw;
  }
  return "flare";
}

function isSwitcherEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("switcher") === "1";
}

export function App() {
  const [variant, setVariant] = useState<VariantId>(readInitialVariant);
  const [showSwitcher] = useState<boolean>(isSwitcherEnabled);
  const [dockCollapsed, setDockCollapsed] = useState(false);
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

  useEffect(() => {
    if (!showSwitcher) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      const matched = VARIANT_OPTIONS.find((opt) => opt.key === e.key);
      if (matched) {
        setVariant(matched.id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showSwitcher]);

  const primaryAsset = release ? pickPrimaryAsset(release.assets, platform) : null;
  const primaryHref = primaryAsset?.url ?? release?.releaseUrl ?? GITHUB_RELEASES_URL;

  function copyCommand(cmd: string) {
    void navigator.clipboard.writeText(cmd).then(() => {
      setCopiedCmd(cmd);
      window.setTimeout(() => setCopiedCmd((cur) => (cur === cmd ? null : cur)), 1800);
    });
  }

  const sharedProps: VariantProps = {
    lang,
    onToggleLang: () => setLang((cur) => (cur === "zh" ? "en" : "zh")),
    shot,
    onSelectShot: setShot,
    platform,
    release,
    primaryAsset,
    primaryHref,
    copiedCmd,
    onCopyCommand: copyCommand,
  };

  return (
    <>
      {variant === "flare" ? <FlareVariant {...sharedProps} /> : null}
      {variant === "cinema" ? <CinemaVariant {...sharedProps} /> : null}
      {variant === "desktop" ? <DesktopVariant {...sharedProps} /> : null}
      {variant === "swiss" ? <SwissVariant {...sharedProps} /> : null}
      {variant === "mono" ? <MonoVariant {...sharedProps} /> : null}

      {showSwitcher ? (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 px-3">
          {dockCollapsed ? (
            <button
              type="button"
              onClick={() => setDockCollapsed(false)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-white/15 bg-[#16181F]/95 px-3.5 text-[12px] font-medium text-[#F0F1F4] shadow-[0_12px_36px_rgba(0,0,0,0.55)] backdrop-blur-md hover:bg-[#1E212B]"
            >
              <LayersIcon className="size-3.5 text-[#7CC4FF]" />
              <span>{lang === "zh" ? "切换落地页方案 (1–5)" : "Switch Style (1–5)"}</span>
            </button>
          ) : (
            <div
              role="toolbar"
              aria-label={lang === "zh" ? "落地页风格方案切换" : "Landing page style switcher"}
              className="flex max-w-[94vw] items-center gap-1 overflow-x-auto rounded-xl border border-white/15 bg-[#15171E]/95 p-1.5 text-[#F0F1F4] shadow-[0_18px_48px_rgba(0,0,0,0.6)] backdrop-blur-md"
            >
              {VARIANT_OPTIONS.map((opt) => {
                const active = variant === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setVariant(opt.id)}
                    title={lang === "zh" ? opt.hintZh : opt.hintEn}
                    className={`flex shrink-0 items-center gap-2 rounded-[8px] px-3 py-1.5 text-left text-[12.5px] transition-colors ${
                      active
                        ? "bg-[#F0F1F4] font-semibold text-[#111216]"
                        : "text-[#F0F1F4]/72 hover:bg-white/[0.08] hover:text-[#F0F1F4]"
                    }`}
                  >
                    <span
                      className={`inline-flex size-4 items-center justify-center rounded-[4px] font-code text-[10.5px] ${
                        active ? "bg-[#111216]/12 text-[#111216]" : "bg-white/10 text-[#F0F1F4]/70"
                      }`}
                    >
                      {opt.key}
                    </span>
                    <span className="whitespace-nowrap">{lang === "zh" ? opt.zh : opt.en}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setDockCollapsed(true)}
                title={lang === "zh" ? "收起切换栏" : "Minimize switcher"}
                aria-label={lang === "zh" ? "收起切换栏" : "Minimize switcher"}
                className="ml-1 flex size-7 shrink-0 items-center justify-center rounded-[7px] text-[#F0F1F4]/55 transition-colors hover:bg-white/[0.08] hover:text-[#F0F1F4]"
              >
                <ChevronDownIcon className="size-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : null}
    </>
  );
}

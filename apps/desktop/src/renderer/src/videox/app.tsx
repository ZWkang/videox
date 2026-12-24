import {
  CheckIcon,
  CommandIcon,
  DownloadIcon,
  GlobeIcon,
  LibraryIcon,
  type LucideIcon,
  MoonIcon,
  SearchIcon,
  Settings2Icon,
  SunIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { UpdateCheckResult } from "../../../shared/videox-ipc";
import {
  getUiLocaleOptions,
  type SubtitleStyle,
  type UiLocale,
  type VideoXSnapshot,
} from "@snap/core";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Toaster,
  TooltipProvider,
} from "@snap/design";
import { IS_MAC } from "../lib/platform";
import { IconBtn } from "@snap/design/pages/videox/app/kit";
import { lookVars } from "../../../../../../packages/design/src/pages/videox/app/look";
import { cn } from "../../../../../../packages/design/src/lib/utils";
import { active as running, notice, poster, send } from "./common";
import { DownloadsView } from "./downloads";
import { I18nProvider, useI18n } from "./i18n";
import { LibraryView, SettingsView } from "./modules";
import { VideoTheaterView } from "./video-theater";

const LOCALE_BADGE: Record<UiLocale, string> = {
  "zh-CN": "简",
  "zh-TW": "繁",
  en: "EN",
  ja: "日",
};

type Module = "downloads" | "library" | "settings";

function Logo() {
  return (
    <span className="flex size-[22px] items-center justify-center rounded-(--r-sm) bg-(--accent) text-(--primary-fg)">
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
        <path d="M3 3.5h10v6H8.5L5.5 12v-2.5H3z" fill="currentColor" />
      </svg>
    </span>
  );
}

function isFileDrag(dataTransfer: DataTransfer | null): boolean {
  return Boolean(dataTransfer && Array.from(dataTransfer.types).includes("Files"));
}

function playVideo(id: string, position?: number, style?: SubtitleStyle, speed?: number) {
  void send({ type: "open", id });
  void window.videox.player
    .open({ taskId: id, position, playing: true, style, speed })
    .catch(notice);
}

export function VideoXDesktopApp() {
  const [data, setData] = useState<VideoXSnapshot>();

  useEffect(() => {
    const update = (s: VideoXSnapshot) =>
      setData((old) => (old && old.sequence > s.sequence ? old : s));
    const off = window.videox.onChange(update);
    const errors = window.videox.onError((msg) => notice(msg, "error"));
    void window.videox.snapshot().then(update).catch(notice);
    return () => {
      off();
      errors();
    };
  }, []);

  const mode = data?.settings.appearance ?? "dark";

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", mode === "dark");
    const vars = lookVars(mode) as Record<string, string>;
    for (const [k, v] of Object.entries(vars)) {
      if (k.startsWith("--")) root.style.setProperty(k, v);
    }
  }, [mode]);

  return (
    <I18nProvider preference={data?.settings.locale}>
      <VideoXDesktopShell data={data} mode={mode} />
    </I18nProvider>
  );
}

function VideoXDesktopShell({
  data,
  mode,
}: {
  data: VideoXSnapshot | undefined;
  mode: "dark" | "light";
}) {
  const { locale, preference, t } = useI18n();
  const localeOptions = getUiLocaleOptions(locale);
  const [module, setModule] = useState<Module>("downloads");
  const [theaterId, setTheaterId] = useState<string | null>(null);
  const [search, setSearch] = useState<string | null>(null);
  const searchOpenRef = useRef(false);
  searchOpenRef.current = search !== null;
  const [dragging, setDragging] = useState(false);
  const dragDepthRef = useRef(0);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void window.videox
        .checkUpdate()
        .then((res) => {
          if (res.status === "available") setUpdateInfo(res);
        })
        .catch(() => undefined);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch((cur) => (cur === null ? "" : null));
      } else if (e.key === "Escape") {
        if (searchOpenRef.current) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setSearch(null);
        }
        dragDepthRef.current = 0;
        setDragging(false);
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const clearDrag = () => {
      dragDepthRef.current = 0;
      setDragging(false);
    };
    window.addEventListener("dragend", clearDrag);
    window.addEventListener("drop", clearDrag);
    window.addEventListener("blur", clearDrag);
    window.addEventListener("pointerdown", clearDrag);
    window.addEventListener("pointermove", clearDrag);
    return () => {
      window.removeEventListener("dragend", clearDrag);
      window.removeEventListener("drop", clearDrag);
      window.removeEventListener("blur", clearDrag);
      window.removeEventListener("pointerdown", clearDrag);
      window.removeEventListener("pointermove", clearDrag);
    };
  }, [dragging]);

  if (!data) {
    return (
      <div
        style={lookVars("dark")}
        className="flex h-screen w-screen items-center justify-center bg-(--bg) text-[13px] text-(--fg)/55"
      >
        {t("app.initializing")}
      </div>
    );
  }

  const { tasks, settings } = data;
  const queue = tasks.filter(running);
  const library = tasks.filter((item) => item.meta && item.revision);
  const recent = library
    .filter((item) => item.opened)
    .toSorted((a, b) => (b.opened ?? 0) - (a.opened ?? 0))
    .slice(0, 4);
  const theaterTask = theaterId ? library.find((item) => item.id === theaterId) : undefined;

  const openTheater = (id: string) => {
    setTheaterId(id);
    void send({ type: "open", id });
  };

  const switchModule = (next: Module) => {
    setTheaterId(null);
    setModule(next);
  };

  const MODULES: readonly { id: Module; label: string; icon: LucideIcon; count?: number }[] = [
    {
      id: "downloads",
      label: t("app.nav.downloads"),
      icon: DownloadIcon,
      count: queue.length || undefined,
    },
    {
      id: "library",
      label: t("app.nav.library"),
      icon: LibraryIcon,
      count: library.length || undefined,
    },
  ];

  const searchItems = [
    ...MODULES.map((m) => ({
      id: `mod-${m.id}`,
      group: t("app.search.group.view"),
      label: m.label,
      run: () => switchModule(m.id),
    })),
    {
      id: "mod-settings",
      group: t("app.search.group.view"),
      label: t("app.nav.settings"),
      run: () => switchModule("settings"),
    },
    ...library.map((item) => ({
      id: `lib-${item.id}`,
      group: t("app.search.group.openVideo"),
      label: item.title,
      run: () => openTheater(item.id),
    })),
  ].filter((item) => !search || item.label.toLowerCase().includes(search.toLowerCase()));

  return (
    <TooltipProvider>
      <div
        style={lookVars(mode)}
        onDragEnter={(e) => {
          if (!isFileDrag(e.dataTransfer)) return;
          e.preventDefault();
          dragDepthRef.current += 1;
          setDragging(true);
        }}
        onDragOver={(e) => {
          if (!isFileDrag(e.dataTransfer)) return;
          e.preventDefault();
          if (!dragging) setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!dragging) return;
          dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
          if (dragDepthRef.current === 0 || !e.relatedTarget) {
            dragDepthRef.current = 0;
            setDragging(false);
          }
        }}
        onDrop={(e) => {
          dragDepthRef.current = 0;
          setDragging(false);
          if (!isFileDrag(e.dataTransfer)) return;
          e.preventDefault();
          const files = Array.from(e.dataTransfer.files);
          const paths = files.map((f) => window.videox.getPathForFile(f)).filter(Boolean);
          if (paths.length) {
            void send({ type: "importFiles", paths, taskId: theaterTask?.id });
          }
        }}
        className="relative flex h-screen w-screen flex-col overflow-hidden bg-(--bg) text-[13px] text-(--fg) select-none"
      >
        {/* Unified Desktop Titlebar */}
        <header className="flex h-[44px] shrink-0 items-center gap-3 border-b border-(--hair) bg-(--side) px-3 [-webkit-app-region:drag] [&_button]:[-webkit-app-region:no-drag]">
          <div
            className={cn(
              "flex w-[196px] shrink-0 items-center gap-2",
              IS_MAC ? "pl-[72px]" : "pl-1",
            )}
          >
            <Logo />
            <span className="text-[13.5px] font-semibold tracking-[-0.01em]">VideoX</span>
          </div>

          <p className="min-w-0 truncate text-[12.5px] text-(--fg)/55">
            {theaterTask
              ? theaterTask.title
              : (MODULES.find((m) => m.id === module)?.label ?? t("app.nav.settings"))}
          </p>

          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSearch("")}
              className="flex h-7 w-[210px] items-center gap-2 rounded-(--r) bg-(--well) px-2.5 text-[12px] text-(--fg)/45 transition-colors hover:text-(--fg)/75"
            >
              <SearchIcon className="size-3.5 shrink-0" />
              <span className="truncate">{t("app.search.trigger")}</span>
              <span className="ml-auto flex items-center gap-0.5 font-mono text-[10.5px] opacity-80">
                {IS_MAC ? (
                  <>
                    <CommandIcon className="size-2.5" />K
                  </>
                ) : (
                  "Ctrl K"
                )}
              </span>
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    title={t("settings.general.language")}
                    aria-label={t("settings.general.language")}
                    className="vx-press-icon flex h-7 items-center gap-1 rounded-(--r) px-2 text-(--fg)/70 transition-colors hover:bg-(--fg)/[0.06] hover:text-(--fg)"
                  >
                    <GlobeIcon className="size-3.5 shrink-0" strokeWidth={1.8} />
                    <span className="text-[11.5px] leading-none font-medium tracking-[0.02em]">
                      {LOCALE_BADGE[locale]}
                    </span>
                  </button>
                }
              />
              <DropdownMenuContent
                align="end"
                sideOffset={6}
                className="min-w-[144px] rounded-(--r-lg) bg-(--menu) p-1 text-[12px] text-(--fg) shadow-xl ring-1 ring-(--hair)"
              >
                {localeOptions.map((opt) => {
                  const selected = preference === opt.value;
                  return (
                    <DropdownMenuItem
                      key={opt.value}
                      onClick={() =>
                        void send({ type: "settings", settings: { locale: opt.value } })
                      }
                      className="flex items-center justify-between gap-3 rounded-(--r-sm) px-2.5 py-1.5 text-[12px] text-(--fg)/90 focus:bg-(--sel) focus:text-(--fg)"
                    >
                      <span>{opt.label}</span>
                      {selected ? (
                        <CheckIcon className="size-3.5 shrink-0 text-(--accent-text)" />
                      ) : null}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>

            <IconBtn
              label={mode === "dark" ? t("app.theme.toLight") : t("app.theme.toDark")}
              icon={mode === "dark" ? SunIcon : MoonIcon}
              onClick={() =>
                void send({
                  type: "settings",
                  settings: { appearance: mode === "dark" ? "light" : "dark" },
                })
              }
            />
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          {/* Left Navigation Sidebar */}
          <aside className="flex w-[204px] shrink-0 flex-col border-r border-(--hair) bg-(--side) px-2.5 pt-3 pb-2.5">
            <nav className="flex flex-col gap-0.5" aria-label={t("app.nav.ariaLabel")}>
              {MODULES.map((m) => {
                const Icon = m.icon;
                const active = !theaterTask && module === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => switchModule(m.id)}
                    className={cn(
                      "flex h-[32px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] transition-colors",
                      active
                        ? "bg-(--sel) font-medium text-(--fg)"
                        : "text-(--fg)/70 hover:bg-(--fg)/[0.05] hover:text-(--fg)",
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-4 shrink-0",
                        active ? "text-(--accent-text)" : "text-(--fg)/45",
                      )}
                      strokeWidth={1.8}
                    />
                    <span className="flex-1 truncate">{m.label}</span>
                    {m.count !== undefined ? (
                      <span className="text-[11px] text-(--fg)/40 tabular-nums">{m.count}</span>
                    ) : null}
                  </button>
                );
              })}
            </nav>

            {recent.length > 0 ? (
              <div className="mt-5">
                <p className="mb-1.5 px-2.5 text-[11px] font-medium text-(--fg)/40">
                  {t("app.nav.recent")}
                </p>
                <div className="flex flex-col gap-0.5">
                  {recent.map((p) => {
                    const isCurrent = p.id === theaterTask?.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => openTheater(p.id)}
                        className={cn(
                          "flex h-[36px] w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] transition-colors",
                          isCurrent
                            ? "bg-(--sel) font-medium text-(--fg)"
                            : "text-(--fg)/65 hover:bg-(--fg)/[0.04] hover:text-(--fg)",
                        )}
                      >
                        <img
                          src={poster(p.id)}
                          alt=""
                          loading="lazy"
                          draggable={false}
                          className="aspect-video w-9 shrink-0 rounded-[4px] bg-black object-cover"
                        />
                        <span className="truncate">{p.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="mt-auto flex flex-col gap-2 pt-3">
              {queue.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setModule("downloads")}
                  className="rounded-(--r) bg-(--well) px-2.5 py-2 text-left text-[11.5px] text-(--fg)/65 transition-colors hover:bg-(--fg)/[0.07] tabular-nums"
                >
                  <div className="flex items-center justify-between">
                    <span>{t("app.nav.runningCount", { count: queue.length })}</span>
                    <span className="text-(--accent-text)">
                      {Math.round(
                        queue.reduce((sum, task) => sum + task.progress, 0) / queue.length,
                      )}
                      %
                    </span>
                  </div>
                  <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-(--fg)/10">
                    <div
                      className="h-full rounded-full bg-(--accent) transition-[width] duration-200"
                      style={{
                        width: `${Math.round(queue.reduce((sum, task) => sum + task.progress, 0) / queue.length)}%`,
                      }}
                    />
                  </div>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => switchModule("settings")}
                className={cn(
                  "flex h-[32px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] transition-colors",
                  !theaterTask && module === "settings"
                    ? "bg-(--sel) font-medium text-(--fg)"
                    : "text-(--fg)/70 hover:bg-(--fg)/[0.05] hover:text-(--fg)",
                )}
              >
                <Settings2Icon
                  className={cn(
                    "size-4 shrink-0",
                    !theaterTask && module === "settings"
                      ? "text-(--accent-text)"
                      : "text-(--fg)/45",
                  )}
                  strokeWidth={1.8}
                />
                <span className="flex-1 truncate">{t("app.nav.settings")}</span>
                {updateInfo?.status === "available" ? (
                  <span
                    className="size-2 shrink-0 rounded-full bg-(--accent)"
                    title={t("settings.update.available", {
                      version: updateInfo.latestVersion ?? "",
                    })}
                  />
                ) : null}
              </button>
            </div>
          </aside>

          {/* Main Content Area */}
          <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
            {theaterTask ? (
              <VideoTheaterView
                key={theaterTask.id}
                task={theaterTask}
                settings={settings}
                presets={data.presets}
                capabilities={data.capabilities}
                onBack={() => setTheaterId(null)}
                onPopOut={playVideo}
              />
            ) : (
              <>
                {module === "downloads" ? (
                  <DownloadsView data={data} onPlay={playVideo} onSubtitles={openTheater} />
                ) : null}
                {module === "library" ? (
                  <LibraryView items={library} onPlay={playVideo} onSubtitles={openTheater} />
                ) : null}
                {module === "settings" ? (
                  <SettingsView
                    data={data}
                    initialUpdate={updateInfo}
                    onUpdateChecked={setUpdateInfo}
                  />
                ) : null}
              </>
            )}
          </main>
        </div>

        {/* Polished Command Search Modal */}
        {search !== null ? (
          <div
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 pt-[14vh] backdrop-blur-[2px]"
            onClick={() => setSearch(null)}
          >
            <div
              className="w-[460px] overflow-hidden rounded-(--r-lg) bg-(--menu) text-(--fg) shadow-[0_24px_64px_-12px_rgba(0,0,0,0.55),0_0_0_1px_var(--hair)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex h-11 items-center gap-2.5 border-b border-(--hair) px-3.5">
                <SearchIcon className="size-4 shrink-0 text-(--fg)/40" />
                <input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      searchItems[0]?.run();
                      setSearch(null);
                    }
                  }}
                  className="h-full flex-1 bg-transparent text-[13px] outline-none placeholder:text-(--fg)/35"
                  placeholder={t("app.search.placeholder")}
                />
                <button
                  type="button"
                  aria-label={t("app.search.close")}
                  onClick={() => setSearch(null)}
                  className="flex size-6 items-center justify-center rounded-(--r-sm) text-(--fg)/45 hover:bg-(--fg)/[0.06] hover:text-(--fg)"
                >
                  <XIcon className="size-3.5" />
                </button>
              </div>
              <div className="max-h-[46vh] overflow-y-auto p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {searchItems.length === 0 ? (
                  <p className="py-6 text-center text-[12px] text-(--fg)/40">
                    {t("app.search.empty")}
                  </p>
                ) : (
                  searchItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        item.run();
                        setSearch(null);
                      }}
                      className="flex h-8 w-full items-center justify-between gap-3 rounded-(--r) px-2.5 text-left text-[12.5px] transition-colors hover:bg-(--sel)"
                    >
                      <span className="truncate">{item.label}</span>
                      <span className="shrink-0 text-[11px] text-(--fg)/35">{item.group}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : null}

        {dragging ? (
          <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs">
            <div className="rounded-2xl bg-(--menu) px-8 py-6 text-center shadow-2xl ring-2 ring-(--accent)">
              <p className="text-[15px] font-medium text-(--fg)">{t("app.drop.title")}</p>
              <p className="mt-1 text-[12px] text-(--fg)/55">{t("app.drop.subtitle")}</p>
            </div>
          </div>
        ) : null}

        <Toaster theme={mode} position="bottom-right" closeButton />
      </div>
    </TooltipProvider>
  );
}

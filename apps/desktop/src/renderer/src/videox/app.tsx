import {
  CommandIcon,
  DownloadIcon,
  LibraryIcon,
  type LucideIcon,
  MoonIcon,
  SearchIcon,
  Settings2Icon,
  SunIcon,
  XIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { SubtitleStyle, VideoXSnapshot } from "@snap/core";
import { Toaster, TooltipProvider } from "@snap/design";
import { IconBtn } from "@snap/design/pages/videox/app/kit";
import { lookVars } from "../../../../../../packages/design/src/pages/videox/app/look";
import { cn } from "../../../../../../packages/design/src/lib/utils";
import { active as running, notice, poster, send } from "./common";
import { DownloadsView } from "./downloads";
import { LibraryView, SettingsView } from "./modules";
import { VideoTheaterView } from "./video-theater";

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

function playVideo(id: string, position?: number, style?: SubtitleStyle) {
  void send({ type: "open", id });
  void window.videox.player.open({ taskId: id, position, playing: true, style }).catch(notice);
}

export function VideoXDesktopApp() {
  const [data, setData] = useState<VideoXSnapshot>();
  const [module, setModule] = useState<Module>("downloads");
  const [theaterId, setTheaterId] = useState<string | null>(null);
  const [search, setSearch] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const update = (s: VideoXSnapshot) =>
      setData((old) => (old && old.sequence > s.sequence ? old : s));
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch((cur) => (cur === null ? "" : null));
      } else if (e.key === "Escape") {
        setSearch(null);
      }
    };
    window.addEventListener("keydown", key);
    const off = window.videox.onChange(update);
    const errors = window.videox.onError((msg) => notice(msg, "error"));
    void window.videox.snapshot().then(update).catch(notice);
    return () => {
      off();
      errors();
      window.removeEventListener("keydown", key);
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

  if (!data) {
    return (
      <div
        style={lookVars("dark")}
        className="flex h-screen w-screen items-center justify-center bg-(--bg) text-[13px] text-(--fg)/55"
      >
        正在初始化 VideoX…
      </div>
    );
  }

  const { tasks, settings } = data;
  const queue = tasks.filter(running);
  const library = tasks.filter((t) => t.meta && t.revision);
  const recent = library
    .filter((t) => t.opened)
    .toSorted((a, b) => (b.opened ?? 0) - (a.opened ?? 0))
    .slice(0, 4);
  const theaterTask = theaterId ? library.find((t) => t.id === theaterId) : undefined;

  const openTheater = (id: string) => {
    setTheaterId(id);
    void send({ type: "open", id });
  };

  const switchModule = (next: Module) => {
    setTheaterId(null);
    setModule(next);
  };

  const MODULES: readonly { id: Module; label: string; icon: LucideIcon; count?: number }[] = [
    { id: "downloads", label: "下载", icon: DownloadIcon, count: queue.length || undefined },
    { id: "library", label: "媒体库", icon: LibraryIcon, count: library.length || undefined },
  ];

  const searchItems = [
    ...MODULES.map((m) => ({
      id: `mod-${m.id}`,
      group: "界面",
      label: m.label,
      run: () => switchModule(m.id),
    })),
    { id: "mod-settings", group: "界面", label: "设置", run: () => switchModule("settings") },
    ...library.map((t) => ({
      id: `lib-${t.id}`,
      group: "打开视频",
      label: t.title,
      run: () => openTheater(t.id),
    })),
  ].filter((item) => !search || item.label.toLowerCase().includes(search.toLowerCase()));

  return (
    <TooltipProvider>
      <div
        style={lookVars(mode)}
        onDragOver={(e) => {
          e.preventDefault();
          if (!dragging) setDragging(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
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
          <div className="flex w-[196px] shrink-0 items-center gap-2 pl-[72px]">
            <Logo />
            <span className="text-[13.5px] font-semibold tracking-[-0.01em]">VideoX</span>
          </div>

          <p className="min-w-0 truncate text-[12.5px] text-(--fg)/55">
            {theaterTask
              ? theaterTask.title
              : (MODULES.find((m) => m.id === module)?.label ?? "设置")}
          </p>

          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSearch("")}
              className="flex h-[26px] w-[210px] items-center gap-2 rounded-(--r) bg-(--well) px-2.5 text-[12px] text-(--fg)/45 transition-colors hover:text-(--fg)/75"
            >
              <SearchIcon className="size-3.5 shrink-0" />
              <span className="truncate">搜索项目与功能</span>
              <span className="ml-auto flex items-center gap-0.5 font-mono text-[10.5px] opacity-80">
                <CommandIcon className="size-2.5" />K
              </span>
            </button>

            <IconBtn
              label={mode === "dark" ? "切换到浅色外观" : "切换到深色外观"}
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
            <nav className="flex flex-col gap-0.5" aria-label="主导航">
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
                <p className="mb-1.5 px-2.5 text-[11px] font-medium text-(--fg)/40">最近播放</p>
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
                    <span>{queue.length} 个任务进行中</span>
                    <span className="text-(--accent-text)">
                      {Math.round(queue.reduce((sum, t) => sum + t.progress, 0) / queue.length)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-(--fg)/10">
                    <div
                      className="h-full rounded-full bg-(--accent) transition-[width] duration-200"
                      style={{
                        width: `${Math.round(queue.reduce((sum, t) => sum + t.progress, 0) / queue.length)}%`,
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
                <span>设置</span>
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
                {module === "settings" ? <SettingsView data={data} /> : null}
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
                  placeholder="搜索视频项目或切换功能…"
                />
                <button
                  type="button"
                  aria-label="关闭搜索"
                  onClick={() => setSearch(null)}
                  className="flex size-6 items-center justify-center rounded-(--r-sm) text-(--fg)/45 hover:bg-(--fg)/[0.06] hover:text-(--fg)"
                >
                  <XIcon className="size-3.5" />
                </button>
              </div>
              <div className="max-h-[46vh] overflow-y-auto p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {searchItems.length === 0 ? (
                  <p className="py-6 text-center text-[12px] text-(--fg)/40">没有匹配结果</p>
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
              <p className="text-[15px] font-medium text-(--fg)">松开鼠标即可导入</p>
              <p className="mt-1 text-[12px] text-(--fg)/55">
                支持拖入视频（MP4 / MKV / MOV / WebM）或字幕（SRT / VTT）
              </p>
            </div>
          </div>
        ) : null}

        <Toaster theme={mode} position="bottom-right" closeButton />
      </div>
    </TooltipProvider>
  );
}

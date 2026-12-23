import {
  BookMarkedIcon,
  CommandIcon,
  DownloadIcon,
  LibraryIcon,
  type LucideIcon,
  Settings2Icon,
  SquarePenIcon,
} from "lucide-react";
import { useState } from "react";
import { cn } from "../../../lib/utils";
import { PROJECTS, photo } from "./data";
import { DownloadsModule } from "./downloads";
import { EditorModule } from "./editor";
import { type LookMode, lookVars } from "./look";
import { GlossaryModule, LibraryModule, SettingsModule } from "./modules";

type Module = "editor" | "downloads" | "library" | "glossary" | "settings";

const QUEUE = PROJECTS.filter((p) => p.state !== "done");
const DONE = PROJECTS.filter((p) => p.state === "done");

const MODULES: readonly { id: Module; label: string; icon: LucideIcon; count?: number }[] = [
  { id: "editor", label: "字幕编辑", icon: SquarePenIcon },
  { id: "downloads", label: "下载", icon: DownloadIcon, count: QUEUE.length },
  { id: "library", label: "媒体库", icon: LibraryIcon, count: DONE.length },
  { id: "glossary", label: "术语表", icon: BookMarkedIcon, count: 7 },
];

function Logo() {
  return (
    <span className="flex size-[22px] items-center justify-center rounded-(--r-sm) bg-(--accent) text-(--primary-fg)">
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
        <path d="M3 3.5h10v6H8.5L5.5 12v-2.5H3z" fill="currentColor" />
      </svg>
    </span>
  );
}

function ModuleView({
  module,
  projectId,
  openEditor,
}: {
  module: Module;
  projectId: string;
  openEditor: (id: string) => void;
}) {
  const project = PROJECTS.find((p) => p.id === projectId) ?? PROJECTS[0];
  return (
    <>
      {module === "editor" ? <EditorModule key={project.id} project={project} /> : null}
      {module === "downloads" ? (
        <DownloadsModule items={PROJECTS} onOpenEditor={openEditor} />
      ) : null}
      {module === "library" ? <LibraryModule items={DONE} onOpenEditor={openEditor} /> : null}
      {module === "glossary" ? <GlossaryModule /> : null}
      {module === "settings" ? <SettingsModule /> : null}
    </>
  );
}

export function VideoXApp({ mode }: { mode: LookMode }) {
  const [module, setModule] = useState<Module>("editor");
  const [projectId, setProjectId] = useState(PROJECTS[0].id);
  const project = PROJECTS.find((p) => p.id === projectId) ?? PROJECTS[0];
  const openEditor = (id: string) => {
    setProjectId(id);
    setModule("editor");
  };
  const recent = PROJECTS.filter((p) => p.state === "translating" || p.state === "done").slice(
    0,
    4,
  );

  return (
    <div
      style={lookVars(mode)}
      className="flex size-full flex-col overflow-hidden rounded-[12px] bg-(--bg) text-[13px] text-(--fg) shadow-[0_0_0_1px_var(--line),0_30px_80px_-20px_rgba(0,0,0,0.45)]"
    >
      <>
        <header className="flex h-[44px] shrink-0 items-center gap-3 border-b border-(--line) bg-(--side) px-3">
          <div className="flex w-[188px] items-center gap-2">
            <Logo />
            <span className="text-[13.5px] font-semibold tracking-[-0.01em]">VideoX</span>
          </div>
          <p className="truncate text-[12.5px] text-(--fg)/55">
            {module === "editor"
              ? project.title
              : (MODULES.find((m) => m.id === module)?.label ?? "设置")}
          </p>
          <button
            type="button"
            className="ml-auto flex h-[26px] w-[220px] items-center gap-2 rounded-(--r) bg-(--well) px-2.5 text-[12px] text-(--fg)/45 hover:text-(--fg)/70"
          >
            搜索项目、字幕和命令
            <span className="ml-auto flex items-center gap-0.5 text-[11px]">
              <CommandIcon className="size-3" />K
            </span>
          </button>
        </header>
        <div className="flex min-h-0 flex-1">
          <aside className="flex w-[200px] shrink-0 flex-col border-r border-(--line) bg-(--side) px-2 pt-2">
            {MODULES.map((m) => {
              const Icon = m.icon;
              const active = module === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModule(m.id)}
                  className={cn(
                    "flex h-[30px] w-full items-center gap-2.5 rounded-(--r) px-2.5 text-left text-[13px]",
                    active ? "bg-(--sel) text-(--fg)" : "text-(--fg)/70 hover:bg-(--fg)/[0.05]",
                  )}
                >
                  <Icon
                    className={cn("size-4", active ? "text-(--accent-text)" : "text-(--fg)/50")}
                    strokeWidth={1.8}
                  />
                  <span className="flex-1">{m.label}</span>
                  {m.count !== undefined ? (
                    <span className="text-[11.5px] text-(--fg)/40 tabular-nums">{m.count}</span>
                  ) : null}
                </button>
              );
            })}
            <p className="mt-5 mb-1 px-2.5 text-[11.5px] text-(--fg)/40">最近打开</p>
            {recent.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => openEditor(p.id)}
                className={cn(
                  "flex h-[32px] w-full items-center gap-2.5 rounded-(--r) px-2.5 text-left text-[12.5px]",
                  module === "editor" && p.id === projectId
                    ? "text-(--fg)"
                    : "text-(--fg)/65 hover:bg-(--fg)/[0.05]",
                )}
              >
                <img
                  src={photo(p.photo, 96)}
                  alt=""
                  className="aspect-video w-8 shrink-0 rounded-[3px] object-cover"
                />
                <span className="truncate">{p.title}</span>
              </button>
            ))}
            <div className="mt-auto pb-2">
              <div className="mb-2 rounded-(--r) bg-(--well) px-2.5 py-2 text-[11.5px] text-(--fg)/55 tabular-nums">
                <p>2 个任务进行中</p>
                <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-(--fg)/10">
                  <div className="h-full w-[54%] rounded-full bg-(--accent)" />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModule("settings")}
                className={cn(
                  "flex h-[30px] w-full items-center gap-2.5 rounded-(--r) px-2.5 text-left text-[13px]",
                  module === "settings"
                    ? "bg-(--sel) text-(--fg)"
                    : "text-(--fg)/70 hover:bg-(--fg)/[0.05]",
                )}
              >
                <Settings2Icon
                  className={cn(
                    "size-4",
                    module === "settings" ? "text-(--accent-text)" : "text-(--fg)/50",
                  )}
                  strokeWidth={1.8}
                />
                设置
              </button>
            </div>
          </aside>
          <div className="flex min-w-0 flex-1 flex-col">
            <ModuleView module={module} projectId={projectId} openEditor={openEditor} />
          </div>
        </div>
      </>
    </div>
  );
}

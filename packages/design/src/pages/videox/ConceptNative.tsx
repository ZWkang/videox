import {
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  DownloadIcon,
  FolderIcon,
  LanguagesIcon,
  ListIcon,
  LoaderIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  SearchIcon,
  SkipBackIcon,
  SkipForwardIcon,
  SquarePenIcon,
  TextQuoteIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Switch } from "../../components/ui/switch";
import { cn } from "../../lib/utils";
import { MediaFrameArtwork } from "./artwork";
import { CUES, STAGES, TASKS, type Task } from "./data";
import { TipButton } from "./ui";

type Filter = "all" | "active" | "done" | "error";
type SubMode = "双语" | "中文" | "原文";

const FILTERS: readonly { id: Filter; label: string; icon: typeof ListIcon }[] = [
  { id: "all", label: "全部下载", icon: ListIcon },
  { id: "active", label: "正在进行", icon: LoaderIcon },
  { id: "done", label: "已完成", icon: CircleCheckIcon },
  { id: "error", label: "需要处理", icon: CircleAlertIcon },
];

function matches(task: Task, filter: Filter) {
  return filter === "all" || task.state === filter;
}

function StatusCell({ task, selected }: { task: Task; selected: boolean }) {
  if (task.state === "error") {
    return <span className={selected ? "text-white" : "text-[#E5484D]"}>需要登录</span>;
  }
  if (task.state === "done") {
    return <span className={selected ? "text-white/85" : "text-[#6E6E73]"}>已完成</span>;
  }
  return (
    <div className="flex items-center gap-2">
      <div
        className={cn(
          "h-1 w-20 overflow-hidden rounded-full",
          selected ? "bg-white/30" : "bg-black/[0.08]",
        )}
      >
        <div
          className={cn("h-full rounded-full", selected ? "bg-white" : "bg-[#007AFF]")}
          style={{ width: `${task.progress}%` }}
        />
      </div>
      <span className="font-mono text-[11px] tabular-nums">{task.progress}%</span>
    </div>
  );
}

export function ConceptNative() {
  const [view, setView] = useState<"list" | "editor">("list");
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState(TASKS[0].id);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [cueIndex, setCueIndex] = useState(1);
  const [subMode, setSubMode] = useState<SubMode>("双语");
  const [playing, setPlaying] = useState(false);

  const selected = TASKS.find((t) => t.id === selectedId) ?? TASKS[0];
  const rows = TASKS.filter((t) => matches(t, filter));
  const cue = CUES[cueIndex] ?? CUES[0];

  return (
    <div className="relative flex h-full w-full overflow-hidden rounded-xl bg-white text-[13px] text-[#1D1D1F] shadow-[0_0_0_0.5px_rgba(0,0,0,0.25),0_24px_60px_-12px_rgba(0,0,0,0.3)]">
      {/* Source list sidebar */}
      <aside className="flex w-[216px] shrink-0 flex-col border-r border-black/[0.08] bg-[#F3F3F5]/95 px-2.5 pt-3.5">
        <div className="mb-5 flex gap-2 px-1.5" aria-hidden="true">
          <span className="size-3 rounded-full bg-[#FF5F57]" />
          <span className="size-3 rounded-full bg-[#FEBC2E]" />
          <span className="size-3 rounded-full bg-[#28C840]" />
        </div>

        <p className="mb-1 px-2 text-[11px] font-medium text-[#A1A1A6]">下载</p>
        {FILTERS.map((f) => {
          const Icon = f.icon;
          const active = view === "list" && filter === f.id;
          const count = TASKS.filter((t) => matches(t, f.id)).length;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFilter(f.id);
                setView("list");
              }}
              className={cn(
                "flex h-7 items-center gap-2 rounded-md px-2 text-left",
                active ? "bg-black/[0.07]" : "hover:bg-black/[0.035]",
              )}
            >
              <Icon
                className={cn("size-4", f.id === "error" ? "text-[#E5484D]" : "text-[#007AFF]")}
                strokeWidth={1.8}
              />
              <span className="flex-1">{f.label}</span>
              <span className="text-[11px] text-[#A1A1A6] tabular-nums">{count}</span>
            </button>
          );
        })}

        <p className="mt-5 mb-1 px-2 text-[11px] font-medium text-[#A1A1A6]">翻译</p>
        <button
          type="button"
          onClick={() => setView("editor")}
          className={cn(
            "flex h-7 items-center gap-2 rounded-md px-2 text-left",
            view === "editor" ? "bg-black/[0.07]" : "hover:bg-black/[0.035]",
          )}
        >
          <SquarePenIcon className="size-4 text-[#007AFF]" strokeWidth={1.8} />
          <span>字幕编辑器</span>
        </button>
        <button
          type="button"
          onClick={() => toast("术语表：12 个词条", { id: "native-glossary" })}
          className="flex h-7 items-center gap-2 rounded-md px-2 text-left hover:bg-black/[0.035]"
        >
          <TextQuoteIcon className="size-4 text-[#007AFF]" strokeWidth={1.8} />
          <span>术语表</span>
        </button>

        <p className="mt-5 mb-1 px-2 text-[11px] font-medium text-[#A1A1A6]">位置</p>
        <div className="flex h-7 items-center gap-2 px-2 text-[#6E6E73]">
          <FolderIcon className="size-4 text-[#007AFF]" strokeWidth={1.8} />
          <span>影片 / VideoX</span>
        </div>

        <div className="mt-auto mb-3 rounded-lg bg-black/[0.04] p-2.5 text-[11px] text-[#6E6E73]">
          <div className="mb-1.5 flex justify-between">
            <span>磁盘可用</span>
            <span className="tabular-nums">186 GB</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-black/[0.08]">
            <div className="h-full w-[62%] rounded-full bg-[#8E8E93]" />
          </div>
        </div>
      </aside>

      {view === "list" ? (
        <>
          {/* Main list */}
          <section className="flex min-w-0 flex-1 flex-col">
            <header className="flex h-[52px] shrink-0 items-center gap-3 border-b border-black/[0.08] px-4">
              <div className="min-w-0 flex-1">
                <h1 className="text-[13px] font-semibold">
                  {FILTERS.find((f) => f.id === filter)?.label}
                </h1>
                <p className="text-[11px] text-[#86868B]">{rows.length} 个项目 · 2 个正在进行</p>
              </div>
              <div className="flex h-7 w-48 items-center gap-1.5 rounded-md bg-black/[0.05] px-2 text-[#86868B]">
                <SearchIcon className="size-3.5" />
                <span className="text-[12px]">搜索</span>
              </div>
              <TipButton
                label="全部暂停"
                className="size-7 rounded-md text-[#6E6E73] hover:bg-black/[0.05]"
              >
                <PauseIcon className="size-4" strokeWidth={1.8} />
              </TipButton>
              <TipButton
                label="添加链接"
                onClick={() => setSheetOpen(true)}
                className="size-7 rounded-md text-[#6E6E73] hover:bg-black/[0.05]"
              >
                <PlusIcon className="size-[18px]" strokeWidth={1.8} />
              </TipButton>
            </header>

            <div className="grid grid-cols-[minmax(0,1fr)_72px_110px_130px] border-b border-black/[0.06] px-4 py-1.5 text-[11px] text-[#86868B]">
              <span>名称</span>
              <span>大小</span>
              <span>字幕</span>
              <span>状态</span>
            </div>

            <div className="flex-1 overflow-y-auto px-2 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {rows.map((task, i) => {
                const isSel = task.id === selectedId;
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => setSelectedId(task.id)}
                    onDoubleClick={() => {
                      setSelectedId(task.id);
                      setView("editor");
                    }}
                    className={cn(
                      "grid w-full grid-cols-[minmax(0,1fr)_72px_110px_130px] items-center rounded-md px-2 py-1.5 text-left",
                      isSel ? "bg-[#0A68E5] text-white" : i % 2 === 1 ? "bg-[#F7F7F9]" : "",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <MediaFrameArtwork
                        scene={task.scene}
                        compact
                        className="h-[30px] w-[54px] shrink-0 rounded-[4px]"
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{task.title}</span>
                        <span
                          className={cn(
                            "block truncate text-[11px]",
                            isSel ? "text-white/75" : "text-[#86868B]",
                          )}
                        >
                          {task.channel} · {task.quality} · {task.duration}
                        </span>
                      </span>
                    </span>
                    <span
                      className={cn("tabular-nums", isSel ? "text-white/85" : "text-[#6E6E73]")}
                    >
                      {task.size}
                    </span>
                    <span className={cn("truncate", isSel ? "text-white/85" : "text-[#6E6E73]")}>
                      {task.stage >= 3 || task.state === "done" ? "中英双语" : task.subSource}
                    </span>
                    <StatusCell task={task} selected={isSel} />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Inspector */}
          <aside className="flex w-[296px] shrink-0 flex-col border-l border-black/[0.08] bg-[#FAFAFC]">
            <div className="flex-1 overflow-y-auto p-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <MediaFrameArtwork
                scene={selected.scene}
                compact
                className="aspect-video w-full rounded-lg"
              />
              <h2 className="mt-3 text-[13px] leading-snug font-semibold">{selected.title}</h2>
              <p className="mt-0.5 text-[11px] text-[#86868B]">
                {selected.platform} · {selected.channel}
              </p>

              <dl className="mt-4 grid grid-cols-[72px_1fr] gap-y-1.5 text-[12px]">
                <dt className="text-[#86868B]">画质</dt>
                <dd>{selected.quality}</dd>
                <dt className="text-[#86868B]">时长</dt>
                <dd className="tabular-nums">{selected.duration}</dd>
                <dt className="text-[#86868B]">字幕来源</dt>
                <dd>{selected.subSource}</dd>
                <dt className="text-[#86868B]">状态</dt>
                <dd className={selected.state === "error" ? "text-[#E5484D]" : ""}>
                  {selected.meta}
                </dd>
              </dl>

              <p className="mt-5 mb-1.5 text-[11px] font-medium text-[#86868B]">处理进度</p>
              <ol className="rounded-lg border border-black/[0.08] bg-white">
                {STAGES.map((stage, idx) => {
                  const done = selected.stage > idx;
                  const current = selected.stage === idx && selected.state === "active";
                  const failed = selected.stage === idx && selected.state === "error";
                  return (
                    <li
                      key={stage}
                      className="flex h-8 items-center gap-2 border-b border-black/[0.06] px-2.5 last:border-b-0"
                    >
                      <span
                        className={cn(
                          "flex size-4 items-center justify-center rounded-full",
                          done
                            ? "bg-[#34C759] text-white"
                            : current
                              ? "bg-[#007AFF] text-white"
                              : failed
                                ? "bg-[#E5484D] text-white"
                                : "border border-black/15",
                        )}
                      >
                        {done ? <CheckIcon className="size-2.5" strokeWidth={3} /> : null}
                      </span>
                      <span className={cn("flex-1", !done && !current && "text-[#86868B]")}>
                        {stage}
                      </span>
                      {current ? (
                        <span className="text-[11px] text-[#007AFF] tabular-nums">
                          {selected.progress}%
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ol>

              <p className="mt-5 mb-1.5 text-[11px] font-medium text-[#86868B]">翻译</p>
              <div className="rounded-lg border border-black/[0.08] bg-white text-[12px]">
                <div className="flex h-9 items-center justify-between border-b border-black/[0.06] px-2.5">
                  <span>下载后自动翻译</span>
                  <Switch
                    size="sm"
                    checked={autoTranslate}
                    onCheckedChange={(v) => setAutoTranslate(Boolean(v))}
                    className="data-checked:bg-[#34C759]"
                  />
                </div>
                <div className="flex h-9 items-center justify-between border-b border-black/[0.06] px-2.5">
                  <span>目标语言</span>
                  <span className="flex items-center gap-1 text-[#6E6E73]">
                    简体中文 <ChevronDownIcon className="size-3" />
                  </span>
                </div>
                <div className="flex h-9 items-center justify-between px-2.5">
                  <span>翻译引擎</span>
                  <span className="flex items-center gap-1 text-[#6E6E73]">
                    DeepSeek <ChevronDownIcon className="size-3" />
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-2 border-t border-black/[0.08] p-3">
              <button
                type="button"
                onClick={() => setView("editor")}
                className="flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md bg-[#007AFF] text-[12px] font-medium text-white hover:bg-[#0A6FE8]"
              >
                <LanguagesIcon className="size-3.5" />
                打开字幕编辑器
              </button>
              <TipButton
                label="在访达中显示"
                side="top"
                className="h-7 w-8 rounded-md border border-black/[0.12] bg-white text-[#6E6E73] hover:bg-black/[0.03]"
              >
                <FolderIcon className="size-3.5" />
              </TipButton>
            </div>
          </aside>
        </>
      ) : (
        /* Subtitle editor */
        <section className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-[52px] shrink-0 items-center gap-3 border-b border-black/[0.08] px-4">
            <TipButton
              label="返回下载列表"
              onClick={() => setView("list")}
              className="size-7 rounded-md text-[#6E6E73] hover:bg-black/[0.05]"
            >
              <ChevronLeftIcon className="size-[18px]" />
            </TipButton>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-[13px] font-semibold">{selected.title}</h1>
              <p className="text-[11px] text-[#86868B]">英语 → 简体中文 · 208 句 · 已校对 36 句</p>
            </div>
            <div className="flex rounded-md bg-black/[0.06] p-0.5 text-[12px]">
              {(["双语", "中文", "原文"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSubMode(m)}
                  className={cn(
                    "h-6 rounded-[5px] px-3",
                    subMode === m
                      ? "bg-white font-medium shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
                      : "text-[#6E6E73]",
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                toast.success("已导出 MKV（内封中英字幕）", {
                  id: "native-export",
                  description: "影片 / VideoX",
                })
              }
              className="flex h-7 items-center gap-1.5 rounded-md bg-[#007AFF] px-3 text-[12px] font-medium text-white hover:bg-[#0A6FE8]"
            >
              <DownloadIcon className="size-3.5" />
              导出
            </button>
          </header>

          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <div className="flex min-h-0 flex-col gap-3 border-r border-black/[0.08] bg-[#F5F5F7] p-4">
              <div className="relative flex-1 overflow-hidden rounded-lg bg-black">
                <MediaFrameArtwork scene={selected.scene} className="absolute inset-0" />
                <div className="absolute inset-x-6 bottom-5 text-center">
                  {subMode !== "原文" ? (
                    <p className="text-[17px] font-medium text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.9)]">
                      {cue.zh}
                    </p>
                  ) : null}
                  {subMode !== "中文" ? (
                    <p
                      className={cn(
                        "mt-1 text-white/85 [text-shadow:0_1px_3px_rgba(0,0,0,0.9)]",
                        subMode === "原文" ? "text-[17px]" : "text-[12px]",
                      )}
                    >
                      {cue.en}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-lg bg-white px-3 py-2 shadow-[0_0_0_0.5px_rgba(0,0,0,0.12)]">
                <TipButton
                  label="上一句"
                  side="top"
                  onClick={() => setCueIndex((i) => Math.max(0, i - 1))}
                  className="size-7 rounded-md text-[#1D1D1F] hover:bg-black/[0.05]"
                >
                  <SkipBackIcon className="size-4 fill-current" />
                </TipButton>
                <TipButton
                  label={playing ? "暂停" : "播放"}
                  side="top"
                  onClick={() => setPlaying((p) => !p)}
                  className="size-8 rounded-full text-[#1D1D1F] hover:bg-black/[0.05]"
                >
                  {playing ? (
                    <PauseIcon className="size-5 fill-current" />
                  ) : (
                    <PlayIcon className="size-5 fill-current" />
                  )}
                </TipButton>
                <TipButton
                  label="下一句"
                  side="top"
                  onClick={() => setCueIndex((i) => Math.min(CUES.length - 1, i + 1))}
                  className="size-7 rounded-md text-[#1D1D1F] hover:bg-black/[0.05]"
                >
                  <SkipForwardIcon className="size-4 fill-current" />
                </TipButton>
                <span className="font-mono text-[11px] text-[#6E6E73] tabular-nums">
                  {cue.time}
                </span>
                <div className="relative h-1 flex-1 rounded-full bg-black/[0.1]">
                  <div className="absolute inset-y-0 left-0 w-[15%] rounded-full bg-[#007AFF]" />
                  <div className="absolute top-1/2 left-[15%] size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_0.5px_rgba(0,0,0,0.3),0_1px_3px_rgba(0,0,0,0.25)]" />
                </div>
                <span className="font-mono text-[11px] text-[#6E6E73] tabular-nums">
                  {selected.duration}
                </span>
              </div>
            </div>

            <div className="flex min-h-0 flex-col">
              <div className="grid grid-cols-[64px_minmax(0,1fr)] border-b border-black/[0.06] px-4 py-1.5 text-[11px] text-[#86868B]">
                <span>时间</span>
                <span>译文 / 原文</span>
              </div>
              <div className="flex-1 overflow-y-auto px-2 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {CUES.map((c, i) => {
                  const isSel = i === cueIndex;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCueIndex(i)}
                      className={cn(
                        "grid w-full grid-cols-[64px_minmax(0,1fr)] gap-0 rounded-md px-2 py-2 text-left",
                        isSel
                          ? "bg-[#0A68E5]/10 ring-1 ring-[#0A68E5]/40"
                          : i % 2 === 1
                            ? "bg-[#F7F7F9]"
                            : "",
                      )}
                    >
                      <span className="font-mono text-[11px] text-[#86868B] tabular-nums">
                        {c.time}
                      </span>
                      <span className="min-w-0">
                        <span className="block leading-snug">{c.zh}</span>
                        <span className="mt-0.5 block text-[12px] leading-snug text-[#86868B]">
                          {c.en}
                        </span>
                        {c.term ? (
                          <span className="mt-1 inline-block rounded bg-[#007AFF]/10 px-1.5 py-px text-[11px] text-[#0A68E5]">
                            术语 · {c.term}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* macOS sheet for new link */}
      {sheetOpen ? (
        <div className="absolute inset-0 z-10 flex justify-center bg-black/10">
          <div className="mt-[52px] h-fit w-[440px] rounded-b-xl bg-[#F6F6F8] p-5 shadow-[0_0_0_0.5px_rgba(0,0,0,0.2),0_18px_40px_rgba(0,0,0,0.25)]">
            <h3 className="text-[13px] font-semibold">添加视频链接</h3>
            <p className="mt-0.5 text-[11px] text-[#86868B]">
              支持 YouTube、Vimeo、Bilibili 等 1000+ 站点
            </p>
            <input
              autoFocus
              defaultValue="https://www.youtube.com/watch?v=fluid-interfaces"
              className="mt-3 h-7 w-full rounded-md border border-black/[0.15] bg-white px-2 text-[13px] outline-none focus:border-[#007AFF] focus:ring-3 focus:ring-[#007AFF]/25"
            />
            <div className="mt-3 grid grid-cols-[80px_1fr] items-center gap-y-2 text-[12px]">
              <span className="text-[#6E6E73]">画质</span>
              <span className="flex h-6 w-fit items-center gap-6 rounded-md border border-black/[0.12] bg-white px-2">
                最高（4K） <ChevronDownIcon className="size-3" />
              </span>
              <span className="text-[#6E6E73]">翻译</span>
              <label className="flex items-center gap-2">
                <Switch
                  size="sm"
                  checked={autoTranslate}
                  onCheckedChange={(v) => setAutoTranslate(Boolean(v))}
                  className="data-checked:bg-[#34C759]"
                />
                下载后生成中英双语字幕
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="h-6 rounded-md border border-black/[0.12] bg-white px-3 text-[12px]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  setSheetOpen(false);
                  toast.success("已加入下载", { id: "native-add" });
                }}
                className="h-6 rounded-md bg-[#007AFF] px-3 text-[12px] font-medium text-white"
              >
                下载
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

import {
  ArrowLeftIcon,
  ChevronDownIcon,
  DownloadIcon,
  PauseIcon,
  PlayIcon,
  Settings2Icon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { cn } from "../../lib/utils";
import { MediaFrameArtwork } from "./artwork";
import { CUES, TASKS, stageLabel, type Task } from "./data";
import { TipButton } from "./ui";

function Ring({ value }: { value: number }) {
  const r = 15;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 36 36" className="size-9 -rotate-90" aria-hidden="true">
      <circle
        cx="18"
        cy="18"
        r={r}
        fill="rgba(0,0,0,0.45)"
        stroke="rgba(255,255,255,0.25)"
        strokeWidth="3"
      />
      <circle
        cx="18"
        cy="18"
        r={r}
        fill="none"
        stroke="#3DDBB9"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - value / 100)}
      />
    </svg>
  );
}

function CardBadge({ task }: { task: Task }) {
  if (task.state === "error") {
    return (
      <span className="rounded-full bg-[#E5484D] px-2 py-0.5 text-[11px] font-medium text-white">
        需要登录
      </span>
    );
  }
  if (task.state === "done") {
    return (
      <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-[#0B7D6A]">
        中英双语
      </span>
    );
  }
  return (
    <span className="rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
      {stageLabel(task)}中
    </span>
  );
}

export function ConceptMint() {
  const [view, setView] = useState<"home" | "read">("home");
  const [selectedId, setSelectedId] = useState(TASKS[0].id);
  const [cueIndex, setCueIndex] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [bilingual, setBilingual] = useState(true);

  const selected = TASKS.find((t) => t.id === selectedId) ?? TASKS[0];
  const cue = CUES[cueIndex] ?? CUES[0];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-2xl bg-[#F7F9F8] text-[14px] text-[#0F1A17] shadow-[0_0_0_1px_rgba(15,26,23,0.08),0_24px_60px_-16px_rgba(15,26,23,0.25)]">
      <nav className="flex h-14 shrink-0 items-center gap-6 border-b border-[#0F1A17]/[0.06] bg-white px-5">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-lg bg-[#0E9F87] text-white">
            <PlayIcon className="size-3.5 fill-current" />
          </span>
          <span className="font-semibold">VideoX</span>
        </div>
        {(
          [
            { id: "home", label: "下载" },
            { id: "read", label: "字幕阅读" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setView(tab.id)}
            className={cn(
              "relative h-14 text-[14px]",
              view === tab.id
                ? "font-medium text-[#0F1A17]"
                : "text-[#8A9592] hover:text-[#0F1A17]",
            )}
          >
            {tab.label}
            {view === tab.id ? (
              <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#0E9F87]" />
            ) : null}
          </button>
        ))}
        <TipButton
          label="设置"
          className="ml-auto size-9 rounded-full text-[#55625E] hover:bg-[#0F1A17]/[0.05]"
        >
          <Settings2Icon className="size-[18px]" />
        </TipButton>
      </nav>

      {view === "home" ? (
        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <section className="mx-auto max-w-[720px] px-6 pt-10 pb-8 text-center">
            <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.01em]">
              粘贴链接，下载完自动出中英字幕
            </h1>
            <p className="mt-2 text-[14px] text-[#55625E]">
              YouTube、Vimeo、Bilibili 都能用，有原生字幕优先用原生字幕
            </p>
            <div className="mt-6 flex h-14 items-center gap-2 rounded-2xl bg-white pr-2 pl-5 shadow-[0_0_0_1px_rgba(15,26,23,0.08),0_8px_24px_-8px_rgba(15,26,23,0.12)] focus-within:shadow-[0_0_0_2px_#0E9F87,0_8px_24px_-8px_rgba(14,159,135,0.3)]">
              <input
                placeholder="https://"
                className="h-full flex-1 bg-transparent text-[15px] outline-none placeholder:text-[#B4BDBA]"
              />
              <button
                type="button"
                onClick={() => toast.success("开始下载，完成后自动翻译", { id: "mint-add" })}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-[#0E9F87] px-5 text-[14px] font-medium text-white hover:bg-[#0B8E78]"
              >
                <DownloadIcon className="size-4" />
                下载
              </button>
            </div>
            <div className="mt-3 flex items-center justify-center gap-2 text-[13px]">
              <span className="flex h-8 items-center gap-1 rounded-full bg-white px-3 text-[#55625E] shadow-[0_0_0_1px_rgba(15,26,23,0.08)]">
                翻译为 <b className="font-medium text-[#0F1A17]">简体中文</b>{" "}
                <ChevronDownIcon className="size-3.5" />
              </span>
              <button
                type="button"
                onClick={() => setBilingual((b) => !b)}
                className={cn(
                  "flex h-8 items-center rounded-full px-3",
                  bilingual
                    ? "bg-[#E3F5F0] font-medium text-[#0B7D6A]"
                    : "bg-white text-[#55625E] shadow-[0_0_0_1px_rgba(15,26,23,0.08)]",
                )}
              >
                {bilingual ? "双语字幕" : "仅中文字幕"}
              </button>
              <span className="flex h-8 items-center gap-1 rounded-full bg-white px-3 text-[#55625E] shadow-[0_0_0_1px_rgba(15,26,23,0.08)]">
                最高画质 <ChevronDownIcon className="size-3.5" />
              </span>
            </div>
          </section>

          <section className="px-6 pb-8">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-[15px] font-semibold">最近</h2>
              <span className="text-[12px] text-[#8A9592]">2 个进行中 · 2 个已完成</span>
            </div>
            <div className="grid grid-cols-3 gap-x-4 gap-y-5">
              {TASKS.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(task.id);
                    if (task.state !== "error") setView("read");
                    else toast.success("已读取 Chrome Cookies，重新下载", { id: "mint-retry" });
                  }}
                  className="group text-left"
                >
                  <div className="relative overflow-hidden rounded-xl">
                    <MediaFrameArtwork
                      scene={task.scene}
                      compact
                      className="aspect-video w-full transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <span className="absolute top-2 left-2">
                      <CardBadge task={task} />
                    </span>
                    <span className="absolute right-2 bottom-2 rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[11px] text-white tabular-nums">
                      {task.duration}
                    </span>
                    {task.state === "active" ? (
                      <span className="absolute top-2 right-2 flex items-center">
                        <Ring value={task.progress} />
                        <span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold text-white tabular-nums">
                          {task.progress}
                        </span>
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 line-clamp-2 text-[14px] leading-snug font-medium">
                    {task.title}
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 text-[12px]",
                      task.state === "error" ? "text-[#D93D42]" : "text-[#8A9592]",
                    )}
                  >
                    {task.state === "error"
                      ? "点击读取浏览器 Cookies 后重试"
                      : `${task.channel} · ${task.eta}`}
                  </p>
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="mx-auto max-w-[820px] px-6 py-6">
            <div className="mb-4 flex items-center gap-2">
              <TipButton
                label="返回"
                onClick={() => setView("home")}
                className="size-8 rounded-full text-[#55625E] hover:bg-[#0F1A17]/[0.05]"
              >
                <ArrowLeftIcon className="size-4" />
              </TipButton>
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-[16px] font-semibold">{selected.title}</h1>
                <p className="text-[12px] text-[#8A9592]">
                  {selected.channel} · {selected.subSource} → 简体中文
                </p>
              </div>
              <button
                type="button"
                onClick={() => toast.success("已导出双语 SRT 和 MKV", { id: "mint-export" })}
                className="flex h-9 items-center gap-1.5 rounded-full bg-[#0E9F87] px-4 text-[13px] font-medium text-white hover:bg-[#0B8E78]"
              >
                <DownloadIcon className="size-4" />
                导出
              </button>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-black">
              <MediaFrameArtwork scene={selected.scene} className="aspect-video w-full" />
              <div className="absolute inset-x-8 bottom-14 text-center">
                <p className="text-[18px] font-medium text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.8)]">
                  {cue.zh}
                </p>
                {bilingual ? (
                  <p className="mt-1 text-[13px] text-white/85 [text-shadow:0_1px_4px_rgba(0,0,0,0.8)]">
                    {cue.en}
                  </p>
                ) : null}
              </div>
              <div className="absolute inset-x-4 bottom-3 flex items-center gap-3 rounded-full bg-black/45 px-2 py-1.5 backdrop-blur-md">
                <TipButton
                  label={playing ? "暂停" : "播放"}
                  side="top"
                  onClick={() => setPlaying((p) => !p)}
                  className="size-7 rounded-full bg-white text-[#0F1A17]"
                >
                  {playing ? (
                    <PauseIcon className="size-3.5 fill-current" />
                  ) : (
                    <PlayIcon className="size-3.5 fill-current" />
                  )}
                </TipButton>
                <span className="font-mono text-[11px] text-white/85 tabular-nums">{cue.time}</span>
                <div className="h-1 flex-1 rounded-full bg-white/25">
                  <div className="h-full w-[15%] rounded-full bg-[#3DDBB9]" />
                </div>
                <span className="pr-2 font-mono text-[11px] text-white/85 tabular-nums">
                  {selected.duration}
                </span>
              </div>
            </div>

            <h2 className="mt-7 mb-2 text-[13px] font-medium text-[#8A9592]">
              双语字幕稿 · 点句子跳转，点译文可修改
            </h2>
            <div className="flex flex-col">
              {CUES.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCueIndex(i)}
                  className={cn(
                    "grid grid-cols-[64px_minmax(0,1fr)] gap-3 rounded-xl px-3 py-3 text-left",
                    i === cueIndex ? "bg-[#E3F5F0]" : "hover:bg-[#0F1A17]/[0.03]",
                  )}
                >
                  <span
                    className={cn(
                      "pt-0.5 font-mono text-[12px] tabular-nums",
                      i === cueIndex ? "text-[#0B7D6A]" : "text-[#B4BDBA]",
                    )}
                  >
                    {c.time.slice(0, 5)}
                  </span>
                  <span>
                    <span className="block text-[16px] leading-relaxed">{c.zh}</span>
                    {bilingual ? (
                      <span className="mt-0.5 block text-[13px] leading-relaxed text-[#8A9592]">
                        {c.en}
                      </span>
                    ) : null}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

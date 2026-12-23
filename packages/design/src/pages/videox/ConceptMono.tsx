import {
  ArrowRightIcon,
  DownloadIcon,
  KeyRoundIcon,
  LanguagesIcon,
  PauseIcon,
  PlayIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { cn } from "../../lib/utils";
import { MediaFrameArtwork } from "./artwork";
import { CUES, TASKS, stageLabel, type Task } from "./data";
import { TipButton } from "./ui";

const BLOCKS = 24;

function BlockBar({ task }: { task: Task }) {
  const filled = Math.round((task.progress / 100) * BLOCKS);
  return (
    <div className="flex gap-[2px]" aria-label={`进度 ${task.progress}%`}>
      {Array.from({ length: BLOCKS }, (_, i) => (
        <span
          key={i}
          className={cn(
            "h-3 w-[6px]",
            task.state === "error"
              ? "bg-[#FF4A1C]/25"
              : i < filled
                ? "bg-[#0A0A0A]"
                : "bg-[#0A0A0A]/10",
            task.state === "active" && i === filled - 1 && "bg-[#9BC400]",
          )}
        />
      ))}
    </div>
  );
}

function Seg<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div
      className="grid border border-[#0A0A0A]"
      style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}
    >
      {options.map((o, i) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={cn(
            "h-9 text-[13px]",
            i > 0 && "border-l border-[#0A0A0A]",
            value === o ? "bg-[#0A0A0A] text-[#F2F2EE]" : "hover:bg-[#0A0A0A]/[0.05]",
          )}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function ConceptMono() {
  const [view, setView] = useState<"queue" | "subs">("queue");
  const [quality, setQuality] = useState<"4K" | "1080p" | "仅音频">("4K");
  const [translate, setTranslate] = useState<"翻译" | "不翻译">("翻译");
  const [lang, setLang] = useState<"简中" | "繁中" | "日语">("简中");
  const [cueIndex, setCueIndex] = useState(1);
  const [playing, setPlaying] = useState(false);
  const cue = CUES[cueIndex] ?? CUES[0];
  const current = TASKS[0];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-md border border-[#0A0A0A] bg-[#F2F2EE] text-[14px] text-[#0A0A0A] shadow-[8px_8px_0_#0A0A0A]">
      {/* Top strip */}
      <div className="flex h-10 shrink-0 items-center bg-[#0A0A0A] pl-4 font-mono text-[12px] text-[#F2F2EE]">
        <span className="font-semibold">VIDEOX</span>
        <span className="ml-4 flex items-center gap-1.5 text-[#F2F2EE]/60">
          <span className="size-1.5 bg-[#D7FF3D]" />2 个任务 · ↓ 18.6 MB/s
        </span>
        <div className="ml-auto flex h-full">
          {(
            [
              { id: "queue", label: "队列" },
              { id: "subs", label: "字幕" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setView(t.id)}
              className={cn(
                "h-full border-l border-[#F2F2EE]/15 px-5",
                view === t.id ? "bg-[#D7FF3D] text-[#0A0A0A]" : "hover:bg-[#F2F2EE]/10",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {view === "queue" ? (
        <div className="grid min-h-0 flex-1 grid-cols-[300px_minmax(0,1fr)]">
          {/* Input column */}
          <div className="flex flex-col gap-5 border-r border-[#0A0A0A] p-5">
            <p className="font-mono text-[11px] text-[#6B6B66]">01 / 输入</p>
            <textarea
              rows={3}
              placeholder="粘贴一个或多个视频链接，每行一个"
              className="resize-none border border-[#0A0A0A] bg-white p-3 font-mono text-[12px] outline-none placeholder:text-[#6B6B66] focus:shadow-[3px_3px_0_#0A0A0A]"
            />
            <div className="flex flex-col gap-2">
              <span className="text-[12px] text-[#6B6B66]">画质</span>
              <Seg
                options={["4K", "1080p", "仅音频"] as const}
                value={quality}
                onChange={setQuality}
              />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-[12px] text-[#6B6B66]">下载后</span>
              <Seg
                options={["翻译", "不翻译"] as const}
                value={translate}
                onChange={setTranslate}
              />
            </div>
            {translate === "翻译" ? (
              <div className="flex flex-col gap-2">
                <span className="text-[12px] text-[#6B6B66]">译成</span>
                <Seg options={["简中", "繁中", "日语"] as const} value={lang} onChange={setLang} />
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => toast.success("已加入队列", { id: "mono-add" })}
              className="mt-auto flex h-14 items-center justify-between bg-[#0A0A0A] px-5 text-[15px] font-medium text-[#D7FF3D] hover:shadow-[4px_4px_0_#9BC400]"
            >
              下载{translate === "翻译" ? "并翻译" : ""}
              <ArrowRightIcon className="size-5" />
            </button>
          </div>

          {/* Queue column */}
          <div className="flex min-h-0 flex-col">
            <p className="border-b border-[#0A0A0A] px-5 py-3 font-mono text-[11px] text-[#6B6B66]">
              02 / 队列
            </p>
            <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {TASKS.map((task, i) => (
                <div
                  key={task.id}
                  className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-4 border-b border-[#0A0A0A]/20 px-5 py-3.5"
                >
                  <span className="font-mono text-[28px] leading-none font-light tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{task.title}</p>
                    <div className="mt-2 flex items-center gap-3">
                      <BlockBar task={task} />
                      <span
                        className={cn(
                          "font-mono text-[11px]",
                          task.state === "error" ? "text-[#E23A0E]" : "text-[#6B6B66]",
                        )}
                      >
                        {task.state === "error"
                          ? "403 需要登录"
                          : task.state === "done"
                            ? `完成 · ${task.eta}`
                            : `${stageLabel(task)} ${task.progress}% · ${task.eta}`}
                      </span>
                    </div>
                  </div>
                  {task.state === "error" ? (
                    <TipButton
                      label="读取 Chrome Cookies 后重试"
                      onClick={() => toast.success("已恢复下载", { id: "mono-retry" })}
                      className="size-9 border border-[#E23A0E] text-[#E23A0E] hover:bg-[#E23A0E] hover:text-white"
                    >
                      <KeyRoundIcon className="size-4" />
                    </TipButton>
                  ) : (
                    <TipButton
                      label="打开字幕"
                      onClick={() => setView("subs")}
                      className="size-9 border border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#D7FF3D]"
                    >
                      <LanguagesIcon className="size-4" />
                    </TipButton>
                  )}
                </div>
              ))}
            </div>

            {/* Live translation ticker */}
            <div className="flex shrink-0 items-center gap-4 bg-[#0A0A0A] px-5 py-3 font-mono text-[12px]">
              <span className="text-[#F2F2EE]/50">03 / 正在翻译 142/208</span>
              <span className="truncate text-[#D7FF3D]">▸ {(CUES[1] ?? CUES[0]).zh}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          <div className="flex flex-col bg-[#0A0A0A] p-5 text-[#F2F2EE]">
            <p className="font-mono text-[11px] text-[#F2F2EE]/50">{current.title}</p>
            <div className="relative mt-3 overflow-hidden">
              <MediaFrameArtwork scene={current.scene} className="aspect-video w-full" />
            </div>
            <div className="mt-4 min-h-[88px]">
              <p className="text-[18px] leading-snug font-medium">{cue.zh}</p>
              <p className="mt-1.5 text-[13px] text-[#F2F2EE]/60">{cue.en}</p>
            </div>
            <div className="mt-auto flex items-center gap-3 border-t border-[#F2F2EE]/15 pt-4">
              <TipButton
                label={playing ? "暂停" : "播放"}
                side="top"
                onClick={() => setPlaying((p) => !p)}
                className="size-10 bg-[#D7FF3D] text-[#0A0A0A]"
              >
                {playing ? (
                  <PauseIcon className="size-4 fill-current" />
                ) : (
                  <PlayIcon className="size-4 fill-current" />
                )}
              </TipButton>
              <div className="flex h-10 flex-1 items-end gap-[3px]">
                {CUES.map((c, i) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={`跳到 ${c.time}`}
                    onClick={() => setCueIndex(i)}
                    className={cn(
                      "flex-1",
                      i === cueIndex
                        ? "h-full bg-[#D7FF3D]"
                        : i < cueIndex
                          ? "h-1/2 bg-[#F2F2EE]/50"
                          : "h-1/2 bg-[#F2F2EE]/15",
                    )}
                  />
                ))}
              </div>
              <span className="font-mono text-[12px] tabular-nums">{cue.time}</span>
            </div>
          </div>

          <div className="flex min-h-0 flex-col">
            <div className="flex items-center border-b border-[#0A0A0A] px-5 py-3">
              <p className="font-mono text-[11px] text-[#6B6B66]">
                字幕 · EN → 简中 · {CUES.length} 句
              </p>
              <button
                type="button"
                onClick={() => toast.success("已导出 MKV + SRT", { id: "mono-export" })}
                className="ml-auto flex h-8 items-center gap-2 bg-[#0A0A0A] px-3 text-[12px] text-[#D7FF3D]"
              >
                <DownloadIcon className="size-3.5" />
                导出
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {CUES.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCueIndex(i)}
                  className={cn(
                    "grid w-full grid-cols-[44px_minmax(0,1fr)] gap-3 border-b border-[#0A0A0A]/20 px-5 py-3.5 text-left",
                    i === cueIndex ? "bg-[#D7FF3D]" : "hover:bg-[#0A0A0A]/[0.04]",
                  )}
                >
                  <span className="font-mono text-[12px] tabular-nums">
                    {String(i + 1).padStart(3, "0")}
                  </span>
                  <span>
                    <span className="block leading-snug font-medium">{c.zh}</span>
                    <span className="mt-1 block text-[12px] leading-snug text-[#0A0A0A]/60">
                      {c.en}
                    </span>
                    <span className="mt-1 block font-mono text-[11px] text-[#0A0A0A]/45">
                      {c.time} → {c.end}
                      {c.term ? ` · 术语 ${c.term}` : ""}
                    </span>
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

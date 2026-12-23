import {
  ArrowUpToLineIcon,
  ClipboardPasteIcon,
  KeyRoundIcon,
  LanguagesIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { cn } from "../../../lib/utils";
import type { Project } from "./data";
import {
  BatchBar,
  Btn,
  Check,
  Developing,
  Field,
  Group,
  IconBtn,
  NativeSelect,
  Toggle,
  Toolbar,
  useContextMenu,
} from "./kit";

const STATE_TEXT: Record<Project["state"], string> = {
  translating: "翻译中",
  downloading: "下载中",
  queued: "排队",
  login: "需要登录",
  done: "完成",
};

export function DownloadsModule({
  items,
  onOpenEditor,
}: {
  items: readonly Project[];
  onOpenEditor: (id: string) => void;
}) {
  const [selectedId, setSelectedId] = useState(items[0]?.id ?? "");
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [link, setLink] = useState("");
  const [quality, setQuality] = useState("最高（4K）");
  const [format, setFormat] = useState("MKV");
  const [audioOnly, setAudioOnly] = useState(false);
  const [subSource, setSubSource] = useState("原生字幕优先");
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [target, setTarget] = useState("简体中文");
  const menu = useContextMenu();

  const selected = items.find((p) => p.id === selectedId) ?? items[0];
  const ids = [...checked];

  const toggle = (id: string, on: boolean) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <Toolbar>
          <label className="flex h-[26px] flex-1 items-center gap-2 rounded-(--r) bg-(--well) px-2.5 shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.08)] focus-within:shadow-[0_0_0_2px_var(--accent-ring)]">
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="粘贴一个或多个视频链接，用空格或换行分隔"
              className="h-full flex-1 bg-transparent text-[12px] outline-none placeholder:text-(--fg)/35"
            />
            <IconBtn
              label="从剪贴板粘贴"
              icon={ClipboardPasteIcon}
              onClick={() => setLink("https://www.youtube.com/watch?v=pN7r2kQ")}
            />
          </label>
          <Btn
            primary
            onClick={() => {
              setLink("");
              toast.success("已加入下载队列", {
                id: "dl-add",
                description: `${quality}，${autoTranslate ? `下载后翻译成${target}` : "不翻译"}`,
              });
            }}
          >
            <PlusIcon className="size-3.5" /> 添加
          </Btn>
        </Toolbar>

        {checked.size > 0 ? (
          <BatchBar count={checked.size} onClear={() => setChecked(new Set())}>
            <Btn onClick={() => toast(`已暂停 ${ids.length} 个任务`, { id: "dl-b" })}>
              <PauseIcon className="size-3.5" /> 暂停
            </Btn>
            <Btn onClick={() => toast(`已继续 ${ids.length} 个任务`, { id: "dl-b" })}>
              <PlayIcon className="size-3.5" /> 继续
            </Btn>
            <Btn onClick={() => toast("已移到队列最前", { id: "dl-b" })}>
              <ArrowUpToLineIcon className="size-3.5" /> 优先下载
            </Btn>
            <Btn danger onClick={() => toast(`已删除 ${ids.length} 个任务`, { id: "dl-b" })}>
              <Trash2Icon className="size-3.5" /> 删除
            </Btn>
          </BatchBar>
        ) : null}

        <div className="grid shrink-0 grid-cols-[28px_minmax(0,1fr)_72px_96px_150px_100px] gap-3 border-b border-(--fg)/[0.06] px-3 py-1.5 text-[11px] text-(--fg)/40">
          <Check
            label="全选"
            checked={checked.size === items.length && items.length > 0}
            onChange={(on) => setChecked(on ? new Set(items.map((p) => p.id)) : new Set())}
          />
          <span>视频</span>
          <span>格式</span>
          <span>大小</span>
          <span>进度</span>
          <span>剩余</span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map((p, i) => {
            const sel = p.id === selected?.id;
            return (
              <div
                key={p.id}
                role="row"
                onClick={() => setSelectedId(p.id)}
                onDoubleClick={() =>
                  p.state === "translating" || p.state === "done" ? onOpenEditor(p.id) : undefined
                }
                onContextMenu={(e) => {
                  setSelectedId(p.id);
                  menu.open(e, [
                    { label: "打开字幕编辑器", shortcut: "↵", onSelect: () => onOpenEditor(p.id) },
                    { label: p.state === "downloading" ? "暂停" : "继续", shortcut: "⌘P" },
                    { label: "优先下载", shortcut: "⌘↑" },
                    { label: "", separator: true },
                    {
                      label: "复制视频链接",
                      shortcut: "⌘C",
                      onSelect: () => toast("已复制链接", { id: "dl-copy" }),
                    },
                    { label: "在访达中显示", shortcut: "⌘R" },
                    { label: "", separator: true },
                    { label: "删除任务", shortcut: "⌫", danger: true },
                  ]);
                }}
                className={cn(
                  "grid cursor-default grid-cols-[28px_minmax(0,1fr)_72px_96px_150px_100px] items-center gap-3 px-3 py-[7px] text-[12.5px]",
                  sel
                    ? "bg-(--sel)"
                    : checked.has(p.id)
                      ? "bg-(--sel-weak)"
                      : i % 2 === 1
                        ? "bg-(--fg)/[0.018]"
                        : "",
                )}
              >
                <Check
                  label={`选择 ${p.title}`}
                  checked={checked.has(p.id)}
                  onChange={(on) => toggle(p.id, on)}
                />
                <div className="flex min-w-0 items-center gap-2.5">
                  <Developing
                    project={p}
                    width={240}
                    className="h-[34px] w-[60px] shrink-0 rounded-(--r-sm)"
                  />
                  <div className="min-w-0">
                    <p className="truncate">{p.title}</p>
                    <p className="truncate text-[11px] text-(--fg)/40">
                      {p.site}，{p.channel}
                    </p>
                  </div>
                </div>
                <span className="text-[12px] text-(--fg)/60">
                  {p.quality} {p.format}
                </span>
                <span className="text-[12px] text-(--fg)/60 tabular-nums">{p.size}</span>
                <div className="flex items-center gap-2">
                  <div className="h-[5px] flex-1 overflow-hidden rounded-full bg-(--fg)/[0.08]">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        p.state === "done"
                          ? "bg-(--fg)/35"
                          : p.state === "login"
                            ? "bg-[var(--warn)]"
                            : "bg-(--accent)",
                      )}
                      style={{ width: `${p.state === "login" ? 100 : p.developed}%` }}
                    />
                  </div>
                  <span
                    className={cn(
                      "w-[52px] text-right text-[11px]",
                      p.state === "login"
                        ? "text-[var(--warn)]"
                        : p.state === "done"
                          ? "text-(--fg)/40"
                          : "text-(--accent-text)",
                    )}
                  >
                    {STATE_TEXT[p.state]}
                  </span>
                </div>
                <span className="text-[11.5px] text-(--fg)/45 tabular-nums">
                  {p.state === "downloading" ? `${p.speed}` : p.eta || p.added}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Inspector */}
      {selected ? (
        <aside className="flex w-[292px] shrink-0 flex-col border-l border-(--line) bg-(--panel)">
          <div className="flex h-[40px] shrink-0 items-center border-b border-(--line) bg-(--bar) px-3 text-[12px] font-semibold text-(--fg)/80">
            下载选项
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="border-b border-(--line) p-3">
              <Developing
                project={selected}
                width={640}
                className="aspect-video w-full rounded-(--r)"
              />
              <p className="mt-2.5 truncate text-[13px] font-semibold">{selected.title}</p>
              <p className="mt-0.5 truncate text-[11px] text-(--fg)/45">{selected.url}</p>
              {selected.state === "login" ? (
                <div className="mt-3 rounded-(--r) bg-(--warn)/10 p-2.5 text-[12px] leading-relaxed text-(--warn-text)">
                  网站要求登录后才能下载。可以读取你在 Chrome 里的登录信息，只在本机使用。
                  <Btn
                    primary
                    className="mt-2 w-full"
                    onClick={() =>
                      toast.success("已读取登录信息，重新开始下载", { id: "dl-retry" })
                    }
                  >
                    <KeyRoundIcon className="size-3.5" /> 用 Chrome 的登录信息重试
                  </Btn>
                </div>
              ) : null}
            </div>
            <Group title="视频">
              <Field label="画质">
                <NativeSelect
                  value={quality}
                  options={["最高（4K）", "1440p", "1080p", "720p"]}
                  onChange={setQuality}
                  className="flex-1"
                />
              </Field>
              <Field label="格式">
                <NativeSelect
                  value={format}
                  options={["MKV", "MP4", "WebM"]}
                  onChange={setFormat}
                  className="flex-1"
                />
              </Field>
              <Field label="只要音频">
                <Toggle checked={audioOnly} onChange={setAudioOnly} />
              </Field>
            </Group>
            <Group title="字幕">
              <Field label="字幕来源">
                <NativeSelect
                  value={subSource}
                  options={["原生字幕优先", "总是用 Whisper 转写", "网站自动字幕"]}
                  onChange={setSubSource}
                  className="flex-1"
                />
              </Field>
              <Field label="原视频语言">
                <NativeSelect
                  value="自动识别"
                  options={["自动识别", "英语", "日语", "德语"]}
                  className="flex-1"
                />
              </Field>
            </Group>
            <Group title="翻译">
              <Field label="下载后翻译">
                <Toggle checked={autoTranslate} onChange={setAutoTranslate} />
              </Field>
              <Field label="翻译成">
                <NativeSelect
                  value={target}
                  options={["简体中文", "繁体中文", "日语"]}
                  onChange={setTarget}
                  className="flex-1"
                />
              </Field>
              <Field label="引擎">
                <NativeSelect
                  value="DeepSeek V3"
                  options={["DeepSeek V3", "GPT-4o", "Claude Sonnet", "Ollama（本地）"]}
                  className="flex-1"
                />
              </Field>
            </Group>
            <Group title="保存">
              <Field label="位置">
                <span className="truncate text-[12px] text-(--fg)/70">影片 / VideoX</span>
              </Field>
              <Field label="文件名">
                <NativeSelect
                  value="频道 - 标题"
                  options={["频道 - 标题", "标题", "日期 - 标题"]}
                  className="flex-1"
                />
              </Field>
            </Group>
          </div>
          <div className="flex shrink-0 gap-2 border-t border-(--line) p-3">
            {selected.state === "translating" || selected.state === "done" ? (
              <Btn primary className="flex-1" onClick={() => onOpenEditor(selected.id)}>
                <LanguagesIcon className="size-3.5" /> 打开字幕编辑器
              </Btn>
            ) : (
              <Btn className="flex-1">
                {selected.state === "downloading" ? (
                  <>
                    <PauseIcon className="size-3.5" /> 暂停
                  </>
                ) : (
                  <>
                    <PlayIcon className="size-3.5" /> 开始
                  </>
                )}
              </Btn>
            )}
            <Btn danger onClick={() => toast("已删除任务", { id: "dl-del" })}>
              <Trash2Icon className="size-3.5" />
            </Btn>
          </div>
        </aside>
      ) : null}
      {menu.node}
    </div>
  );
}

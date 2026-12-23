import {
  ArrowLeftIcon,
  BookMarkedIcon,
  CheckIcon,
  ChevronDownIcon,
  CornerDownLeftIcon,
  DownloadIcon,
  FolderOpenIcon,
  KeyRoundIcon,
  LanguagesIcon,
  LibraryIcon,
  Link2Icon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RotateCwIcon,
  Settings2Icon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { type CSSProperties, type ReactNode, useState } from "react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/popover";
import { Switch } from "../../components/ui/switch";
import { cn } from "../../lib/utils";
import { MediaFrameArtwork } from "./artwork";
import { CUES, LIBRARY_EXTRA, STAGES, TASKS, type Task, stageLabel } from "./data";
import { TipButton } from "./ui";

export type GraphiteTheme = "dark" | "light";
type Section = "downloads" | "library" | "glossary" | "settings";

const THEMES: Record<GraphiteTheme, CSSProperties> = {
  dark: {
    "--bg": "#0E0F11",
    "--side": "#0A0B0D",
    "--field": "#16171A",
    "--raised": "rgba(255,255,255,0.06)",
    "--hover": "rgba(255,255,255,0.035)",
    "--line": "rgba(255,255,255,0.07)",
    "--line-strong": "rgba(255,255,255,0.12)",
    "--fg": "#E8E9EC",
    "--fg2": "#9A9CA5",
    "--fg3": "#6B6E78",
    "--accent": "#7CC4FF",
    "--accent-text": "#7CC4FF",
    "--accent-soft": "rgba(124,196,255,0.12)",
    "--accent-fg": "#0B1622",
    "--primary": "#E8E9EC",
    "--primary-hover": "#FFFFFF",
    "--primary-fg": "#0E0F11",
    "--danger": "#FF7A7A",
    "--danger-soft": "rgba(255,107,107,0.12)",
    "--ok": "#5BD69B",
    "--shadow": "0 30px 80px -20px rgba(0,0,0,0.9)",
  } as CSSProperties,
  light: {
    "--bg": "#FFFFFF",
    "--side": "#F4F5F7",
    "--field": "#F4F5F7",
    "--raised": "rgba(15,23,42,0.06)",
    "--hover": "rgba(15,23,42,0.035)",
    "--line": "rgba(15,23,42,0.08)",
    "--line-strong": "rgba(15,23,42,0.14)",
    "--fg": "#15171C",
    "--fg2": "#565C69",
    "--fg3": "#868C98",
    "--accent": "#3B9EF0",
    "--accent-text": "#1B6FBF",
    "--accent-soft": "rgba(59,158,240,0.11)",
    "--accent-fg": "#FFFFFF",
    "--primary": "#15171C",
    "--primary-hover": "#2A2D35",
    "--primary-fg": "#FFFFFF",
    "--danger": "#D93D42",
    "--danger-soft": "rgba(217,61,66,0.09)",
    "--ok": "#1F9D5C",
    "--shadow": "0 0 0 1px rgba(15,23,42,0.04), 0 24px 60px -18px rgba(15,23,42,0.28)",
  } as CSSProperties,
};

const NAV: readonly { id: Section; label: string; icon: typeof DownloadIcon; kbd: string }[] = [
  { id: "downloads", label: "下载", icon: DownloadIcon, kbd: "⌘1" },
  { id: "library", label: "媒体库", icon: LibraryIcon, kbd: "⌘2" },
  { id: "glossary", label: "术语表", icon: BookMarkedIcon, kbd: "⌘3" },
];

const QUEUE = TASKS.filter((t) => t.state !== "done");
const LIBRARY: readonly Task[] = [...TASKS.filter((t) => t.state === "done"), ...LIBRARY_EXTRA];
const STAGE_NOTES: readonly string[] = ["4K · 648 MB", "原生 .vtt · 208 句", "", "MKV 内封双语"];

const GLOSSARY: readonly { src: string; dst: string; note: string; hits: number }[] = [
  { src: "spring", dst: "弹簧曲线", note: "动效", hits: 14 },
  { src: "velocity", dst: "速度", note: "动效", hits: 9 },
  { src: "chrome", dst: "界面框架", note: "不要译成“镀铬”", hits: 6 },
  { src: "keyframe", dst: "关键帧", note: "剪辑", hits: 5 },
  { src: "tokenizer", dst: "分词器", note: "机器学习", hits: 31 },
];

const EXPORTS: readonly { id: string; title: string; desc: string }[] = [
  { id: "mkv", title: "MKV · 内封字幕", desc: "不重新编码，播放器里可切换中英" },
  { id: "srt", title: "SRT · 外挂字幕", desc: "双语字幕文件，可导入剪辑软件" },
  { id: "mp4", title: "MP4 · 硬字幕", desc: "字幕压进画面，适合手机分享" },
];

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-[var(--line-strong)] px-1 font-mono text-[10px] text-[var(--fg3)]">
      {children}
    </kbd>
  );
}

function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <p className="flex items-center justify-between px-2.5 pt-3 pb-1.5 text-[11px] text-[var(--fg3)]">
      <span>{children}</span>
      {right}
    </p>
  );
}

function ActionRow({
  icon: Icon,
  label,
  kbd,
  onClick,
  tone = "default",
}: {
  icon: typeof DownloadIcon;
  label: string;
  kbd?: string;
  onClick: () => void;
  tone?: "default" | "danger";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-9 w-full items-center gap-3 rounded-md px-2 text-left hover:bg-[var(--hover)]",
        tone === "danger" ? "text-[var(--danger)]" : "text-[var(--fg2)] hover:text-[var(--fg)]",
      )}
    >
      <Icon className="size-4" />
      <span className="flex-1">{label}</span>
      {kbd ? <Kbd>{kbd}</Kbd> : null}
    </button>
  );
}

function PrimaryButton({
  children,
  onClick,
  className,
}: {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-8 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-3 text-[12px] font-medium text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]",
        className,
      )}
    >
      {children}
    </button>
  );
}

function Pipeline({ task }: { task: Task }) {
  return (
    <ol>
      {STAGES.map((stage, idx) => {
        const done = task.stage > idx;
        const current = task.stage === idx && task.state === "active";
        const failed = task.stage === idx && task.state === "error";
        const note = failed
          ? "需要登录（403）"
          : current
            ? `${task.progress}% · ${task.eta}`
            : done
              ? STAGE_NOTES[idx] || "完成"
              : "等待";
        return (
          <li key={stage} className="relative flex gap-3 pb-3 last:pb-0">
            {idx < STAGES.length - 1 ? (
              <span
                className={cn(
                  "absolute top-4 bottom-0 left-[5px] w-px",
                  done ? "bg-[var(--accent)]/50" : "bg-[var(--line-strong)]",
                )}
              />
            ) : null}
            <span
              className={cn(
                "relative mt-1 size-[11px] shrink-0 rounded-full",
                done
                  ? "bg-[var(--accent)]"
                  : current
                    ? "bg-[var(--bg)] ring-2 ring-[var(--accent)]"
                    : failed
                      ? "bg-[var(--danger)]"
                      : "bg-[var(--bg)] ring-1 ring-[var(--line-strong)]",
              )}
            />
            <div className="flex flex-1 items-baseline justify-between gap-3">
              <span
                className={cn(
                  done || current ? "text-[var(--fg)]" : "text-[var(--fg3)]",
                  failed && "text-[var(--danger)]",
                )}
              >
                {stage}
              </span>
              <span className="font-mono text-[11px] text-[var(--fg3)]">{note}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function TaskRow({
  task,
  selected,
  onSelect,
  onOpen,
  trailing,
}: {
  task: Task;
  selected: boolean;
  onSelect: () => void;
  onOpen?: () => void;
  trailing: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      onDoubleClick={onOpen}
      className={cn(
        "relative flex h-12 w-full items-center gap-3 rounded-lg px-2.5 text-left",
        selected ? "bg-[var(--raised)]" : "hover:bg-[var(--hover)]",
      )}
    >
      {selected ? (
        <span className="absolute top-2.5 bottom-2.5 left-0 w-0.5 rounded-full bg-[var(--accent)]" />
      ) : null}
      <MediaFrameArtwork
        scene={task.scene}
        compact
        className="h-[26px] w-[46px] shrink-0 rounded"
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{task.title}</span>
        <span
          className={cn(
            "block truncate text-[11px]",
            task.state === "error" ? "text-[var(--danger)]" : "text-[var(--fg3)]",
          )}
        >
          {task.meta}
        </span>
      </span>
      {trailing}
      {selected ? <Kbd>↵</Kbd> : null}
    </button>
  );
}

function ResolveCard({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  const [quality, setQuality] = useState<"4K" | "1080p" | "仅音频">("4K");
  const [translate, setTranslate] = useState(true);
  return (
    <div className="mx-4 mt-3 rounded-xl border border-[var(--line-strong)] bg-[var(--field)] p-3">
      <div className="flex items-start gap-3">
        <MediaFrameArtwork scene="kyoto" compact className="h-[54px] w-24 shrink-0 rounded-md" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">
            Kyoto Timber Joinery — Mortise Joints Without Nails
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--fg3)]">
            Vimeo · 19:42 ·{" "}
            <span className="text-[var(--accent-text)]">没有原生字幕，将用 Whisper 本地转写</span>
          </p>
        </div>
        <TipButton
          label="取消（Esc）"
          onClick={onCancel}
          className="size-7 rounded-md text-[var(--fg3)] hover:bg-[var(--hover)] hover:text-[var(--fg)]"
        >
          <XIcon className="size-4" />
        </TipButton>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
        <div className="flex rounded-md border border-[var(--line)] p-0.5">
          {(["4K", "1080p", "仅音频"] as const).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setQuality(q)}
              className={cn(
                "h-6 rounded px-2.5",
                quality === q ? "bg-[var(--raised)] text-[var(--fg)]" : "text-[var(--fg3)]",
              )}
            >
              {q}
            </button>
          ))}
        </div>
        <label className="flex h-7 items-center gap-2 rounded-md border border-[var(--line)] px-2.5 text-[var(--fg2)]">
          下载后翻译
          <Switch
            size="sm"
            checked={translate}
            onCheckedChange={(v) => setTranslate(Boolean(v))}
            className="data-checked:bg-[var(--accent)]"
          />
        </label>
        {translate ? (
          <span className="flex h-7 items-center gap-1 rounded-md border border-[var(--line)] px-2.5 text-[var(--fg2)]">
            简体中文 · 双语 <ChevronDownIcon className="size-3" />
          </span>
        ) : null}
        <PrimaryButton onClick={onConfirm} className="ml-auto h-7">
          {translate ? "下载并翻译" : "仅下载"} <CornerDownLeftIcon className="size-3.5" />
        </PrimaryButton>
      </div>
    </div>
  );
}

function DownloadsSection({ onOpenEditor }: { onOpenEditor: (task: Task) => void }) {
  const [selectedId, setSelectedId] = useState(QUEUE[0]?.id ?? "");
  const selected = QUEUE.find((t) => t.id === selectedId) ?? QUEUE[0];
  const groups = [
    { label: "需要处理", items: QUEUE.filter((t) => t.state === "error") },
    { label: "进行中", items: QUEUE.filter((t) => t.state === "active") },
  ];
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-h-0 overflow-y-auto border-r border-[var(--line)] p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {groups.map((g) =>
          g.items.length > 0 ? (
            <div key={g.label}>
              <SectionLabel right={<span className="font-mono">{g.items.length}</span>}>
                {g.label}
              </SectionLabel>
              {g.items.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  selected={task.id === selected?.id}
                  onSelect={() => setSelectedId(task.id)}
                  trailing={
                    task.state === "active" ? (
                      <span className="font-mono text-[11px] text-[var(--accent-text)] tabular-nums">
                        {stageLabel(task)} {task.progress}%
                      </span>
                    ) : null
                  }
                />
              ))}
            </div>
          ) : null,
        )}
        <p className="px-2.5 pt-4 text-[11px] text-[var(--fg3)]">完成的视频会自动移到「媒体库」</p>
      </div>

      {selected ? (
        <div className="flex min-h-0 flex-col overflow-y-auto p-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex gap-3">
            <MediaFrameArtwork
              scene={selected.scene}
              compact
              className="h-[68px] w-[120px] shrink-0 rounded-md"
            />
            <div className="min-w-0">
              <h2 className="text-[14px] leading-snug font-medium">{selected.title}</h2>
              <p className="mt-1 font-mono text-[11px] text-[var(--fg3)]">
                {selected.platform} · {selected.duration}
              </p>
            </div>
          </div>

          <SectionLabel>进度</SectionLabel>
          <div className="px-2.5">
            <Pipeline task={selected} />
          </div>

          <SectionLabel>本任务设置</SectionLabel>
          <dl className="grid grid-cols-[80px_1fr] gap-y-1.5 px-2.5 text-[12px]">
            <dt className="text-[var(--fg3)]">画质</dt>
            <dd>{selected.quality}</dd>
            <dt className="text-[var(--fg3)]">字幕来源</dt>
            <dd>{selected.subSource}</dd>
            <dt className="text-[var(--fg3)]">翻译</dt>
            <dd>简体中文 · 双语 · DeepSeek</dd>
          </dl>

          <div className="mt-auto border-t border-[var(--line)] pt-3">
            {selected.state === "error" ? (
              <>
                <PrimaryButton
                  onClick={() =>
                    toast.success("已读取 Chrome Cookies，继续下载", { id: "g-retry" })
                  }
                  className="mb-1 w-full"
                >
                  <KeyRoundIcon className="size-3.5" /> 读取 Chrome Cookies 后重试
                </PrimaryButton>
                <ActionRow
                  icon={Trash2Icon}
                  label="移除任务"
                  kbd="⌘⌫"
                  tone="danger"
                  onClick={() => toast("已移除", { id: "g-del" })}
                />
              </>
            ) : (
              <>
                {selected.stage >= 2 ? (
                  <ActionRow
                    icon={LanguagesIcon}
                    label="边翻译边校对"
                    kbd="↵"
                    onClick={() => onOpenEditor(selected)}
                  />
                ) : null}
                <ActionRow
                  icon={PauseIcon}
                  label="暂停"
                  kbd="⌘P"
                  onClick={() => toast("已暂停", { id: "g-pause" })}
                />
                <ActionRow
                  icon={Trash2Icon}
                  label="取消下载"
                  kbd="⌘⌫"
                  tone="danger"
                  onClick={() => toast("已取消", { id: "g-cancel" })}
                />
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function LibrarySection({ onOpenEditor }: { onOpenEditor: (task: Task) => void }) {
  const [selectedId, setSelectedId] = useState(LIBRARY[0]?.id ?? "");
  const selected = LIBRARY.find((t) => t.id === selectedId) ?? LIBRARY[0];
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-h-0 overflow-y-auto border-r border-[var(--line)] p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <SectionLabel right={<span className="font-mono">{LIBRARY.length}</span>}>
          全部视频
        </SectionLabel>
        {LIBRARY.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            selected={task.id === selected?.id}
            onSelect={() => setSelectedId(task.id)}
            onOpen={() => onOpenEditor(task)}
            trailing={<span className="font-mono text-[11px] text-[var(--fg3)]">{task.eta}</span>}
          />
        ))}
      </div>
      {selected ? (
        <div className="flex min-h-0 flex-col overflow-y-auto p-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <MediaFrameArtwork scene={selected.scene} className="aspect-video w-full rounded-lg" />
          <h2 className="mt-4 text-[15px] leading-snug font-medium">{selected.title}</h2>
          <p className="mt-1 font-mono text-[11px] text-[var(--fg3)]">
            {selected.platform} · {selected.quality} · {selected.duration} · {selected.size}
          </p>

          <SectionLabel>字幕</SectionLabel>
          <div className="flex flex-wrap gap-1.5 px-2.5">
            {["英文原文", "简体中文", "中英双语"].map((track) => (
              <span
                key={track}
                className="flex h-6 items-center gap-1 rounded-md bg-[var(--accent-soft)] px-2 text-[12px] text-[var(--accent-text)]"
              >
                <CheckIcon className="size-3" />
                {track}
              </span>
            ))}
          </div>
          <p className="mt-2 px-2.5 text-[12px] text-[var(--fg3)]">
            {selected.subSource} · 已校对 36 / 208 句
          </p>

          <div className="mt-auto border-t border-[var(--line)] pt-3">
            <PrimaryButton onClick={() => onOpenEditor(selected)} className="mb-1 w-full">
              <LanguagesIcon className="size-3.5" /> 打开字幕编辑器
            </PrimaryButton>
            <ActionRow
              icon={FolderOpenIcon}
              label="在访达中显示"
              kbd="⌘R"
              onClick={() => toast("已在访达中显示", { id: "g-reveal" })}
            />
            <ActionRow
              icon={Trash2Icon}
              label="删除视频"
              kbd="⌘⌫"
              tone="danger"
              onClick={() => toast("已移到废纸篓", { id: "g-trash" })}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function GlossarySection() {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className="mx-auto max-w-[720px]">
        <h2 className="text-[15px] font-medium">术语表</h2>
        <p className="mt-1 text-[12px] text-[var(--fg3)]">翻译时固定这些词的译法，所有视频通用</p>
        <div className="mt-4 flex gap-2">
          <input
            placeholder="原文，如 color grading"
            className="h-8 flex-1 rounded-lg bg-[var(--field)] px-3 text-[13px] ring-1 ring-[var(--line)] outline-none focus:ring-[var(--accent)]"
          />
          <input
            placeholder="固定译法，如 调色"
            className="h-8 flex-1 rounded-lg bg-[var(--field)] px-3 text-[13px] ring-1 ring-[var(--line)] outline-none focus:ring-[var(--accent)]"
          />
          <PrimaryButton onClick={() => toast.success("已添加术语", { id: "g-term" })}>
            <PlusIcon className="size-3.5" /> 添加
          </PrimaryButton>
        </div>
        <div className="mt-4 rounded-lg border border-[var(--line)]">
          <div className="grid grid-cols-[1fr_1fr_1.2fr_56px_32px] gap-3 border-b border-[var(--line)] px-3 py-2 font-mono text-[11px] text-[var(--fg3)]">
            <span>原文</span>
            <span>译法</span>
            <span>备注</span>
            <span className="text-right">命中</span>
            <span />
          </div>
          {GLOSSARY.map((g) => (
            <div
              key={g.src}
              className="group grid grid-cols-[1fr_1fr_1.2fr_56px_32px] items-center gap-3 border-b border-[var(--line)] px-3 py-2 last:border-b-0"
            >
              <span className="font-mono text-[12px]">{g.src}</span>
              <span className="text-[var(--accent-text)]">{g.dst}</span>
              <span className="text-[12px] text-[var(--fg3)]">{g.note}</span>
              <span className="text-right font-mono text-[11px] text-[var(--fg3)] tabular-nums">
                {g.hits}
              </span>
              <TipButton
                label="删除"
                className="size-7 rounded-md text-[var(--fg3)] opacity-0 group-hover:opacity-100 hover:bg-[var(--hover)] hover:text-[var(--danger)]"
              >
                <Trash2Icon className="size-3.5" />
              </TipButton>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SettingRow({
  title,
  desc,
  children,
}: {
  title: string;
  desc?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-[var(--line)] py-3 last:border-b-0">
      <div>
        <p>{title}</p>
        {desc ? <p className="mt-0.5 text-[12px] text-[var(--fg3)]">{desc}</p> : null}
      </div>
      {children}
    </div>
  );
}

function Select({ value }: { value: string }) {
  return (
    <span className="flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-[var(--line-strong)] px-2.5 text-[12px] text-[var(--fg2)]">
      {value} <ChevronDownIcon className="size-3" />
    </span>
  );
}

function SettingsSection() {
  const [cookies, setCookies] = useState(true);
  const [native, setNative] = useState(true);
  const groups: readonly { title: string; rows: ReactNode }[] = [
    {
      title: "下载",
      rows: (
        <>
          <SettingRow title="保存位置" desc="/Users/alice/Movies/VideoX">
            <Select value="更改" />
          </SettingRow>
          <SettingRow title="默认画质">
            <Select value="最高（4K）" />
          </SettingRow>
          <SettingRow title="需要登录时读取浏览器 Cookies" desc="只在本机读取，不会上传">
            <Switch
              checked={cookies}
              onCheckedChange={(v) => setCookies(Boolean(v))}
              className="data-checked:bg-[var(--accent)]"
            />
          </SettingRow>
        </>
      ),
    },
    {
      title: "字幕识别",
      rows: (
        <>
          <SettingRow title="优先使用原生字幕" desc="视频自带人工字幕时直接用，速度最快">
            <Switch
              checked={native}
              onCheckedChange={(v) => setNative(Boolean(v))}
              className="data-checked:bg-[var(--accent)]"
            />
          </SettingRow>
          <SettingRow title="没有字幕时" desc="在本机用 Whisper 转写语音">
            <Select value="Large-v3 Turbo" />
          </SettingRow>
        </>
      ),
    },
    {
      title: "翻译",
      rows: (
        <>
          <SettingRow title="默认翻译成">
            <Select value="简体中文 · 双语" />
          </SettingRow>
          <SettingRow title="翻译引擎" desc="API Key 保存在系统钥匙串">
            <Select value="DeepSeek" />
          </SettingRow>
          <SettingRow title="译文风格">
            <Select value="自然口语" />
          </SettingRow>
        </>
      ),
    },
    {
      title: "导出",
      rows: (
        <SettingRow title="默认导出格式">
          <Select value="MKV · 内封字幕" />
        </SettingRow>
      ),
    },
  ];
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className="mx-auto max-w-[640px]">
        <h2 className="text-[15px] font-medium">设置</h2>
        {groups.map((g) => (
          <section key={g.title} className="mt-6">
            <p className="mb-1 text-[11px] text-[var(--fg3)]">{g.title}</p>
            <div className="rounded-lg border border-[var(--line)] px-4">{g.rows}</div>
          </section>
        ))}
      </div>
    </div>
  );
}

function Editor({ task, theme, onBack }: { task: Task; theme: GraphiteTheme; onBack: () => void }) {
  const [cueIndex, setCueIndex] = useState(1);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [reviewed, setReviewed] = useState<Record<string, boolean>>({ c1: true });
  const [exportId, setExportId] = useState("mkv");
  const [exportOpen, setExportOpen] = useState(false);
  const cue = CUES[cueIndex] ?? CUES[0];
  const zh = drafts[cue.id] ?? cue.zh;

  return (
    <>
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-[var(--line)] px-4">
        <TipButton
          label="返回（Esc）"
          onClick={onBack}
          className="size-8 rounded-lg text-[var(--fg2)] hover:bg-[var(--hover)] hover:text-[var(--fg)]"
        >
          <ArrowLeftIcon className="size-4" />
        </TipButton>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-medium">{task.title}</h1>
          <p className="font-mono text-[11px] text-[var(--fg3)]">
            EN → 简中 · 已校对 {Object.values(reviewed).filter(Boolean).length} / {CUES.length}
          </p>
        </div>
        <Popover open={exportOpen} onOpenChange={setExportOpen}>
          <PopoverTrigger
            render={
              <button
                type="button"
                className="flex h-8 items-center gap-2 rounded-lg bg-[var(--primary)] px-3 text-[12px] font-medium text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]"
              >
                <DownloadIcon className="size-3.5" /> 导出
              </button>
            }
          />
          <PopoverContent
            align="end"
            sideOffset={8}
            style={THEMES[theme]}
            className="w-72 rounded-xl border border-[var(--line-strong)] bg-[var(--bg)] p-2 text-[13px] text-[var(--fg)]"
          >
            {EXPORTS.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => setExportId(e.id)}
                className={cn(
                  "flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left",
                  exportId === e.id ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--hover)]",
                )}
              >
                <span className="flex-1">
                  <span className="block font-medium">{e.title}</span>
                  <span className="block text-[11px] text-[var(--fg3)]">{e.desc}</span>
                </span>
                {exportId === e.id ? (
                  <CheckIcon className="mt-0.5 size-3.5 text-[var(--accent-text)]" />
                ) : null}
              </button>
            ))}
            <PrimaryButton
              onClick={() => {
                setExportOpen(false);
                toast.success("导出完成", { id: "g-export", description: "影片 / VideoX" });
              }}
              className="mt-1 w-full"
            >
              导出到「影片 / VideoX」
            </PrimaryButton>
          </PopoverContent>
        </Popover>
      </div>

      <div className="grid shrink-0 grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-5 border-b border-[var(--line)] p-5">
        <div className="relative overflow-hidden rounded-lg">
          <MediaFrameArtwork scene={task.scene} className="aspect-video w-full" />
          <div className="absolute inset-x-4 bottom-3 text-center">
            <p className="text-[14px] font-medium text-white [text-shadow:0_1px_3px_#000]">{zh}</p>
            <p className="mt-0.5 text-[11px] text-white/80 [text-shadow:0_1px_3px_#000]">
              {cue.en}
            </p>
          </div>
        </div>
        <div className="flex min-w-0 flex-col">
          <div className="flex items-center justify-between font-mono text-[11px] text-[var(--fg3)]">
            <span>
              #{String(cueIndex + 1).padStart(3, "0")} · {cue.time} → {cue.end}
            </span>
            {cue.term ? <span className="text-[var(--accent-text)]">术语 {cue.term}</span> : null}
          </div>
          <p className="mt-2 text-[14px] leading-relaxed text-[var(--fg2)]">{cue.en}</p>
          <textarea
            value={zh}
            onChange={(e) => setDrafts((d) => ({ ...d, [cue.id]: e.target.value }))}
            rows={3}
            className="mt-3 w-full flex-1 resize-none rounded-lg bg-[var(--field)] p-3 text-[15px] leading-relaxed ring-1 ring-[var(--line)] outline-none focus:ring-[var(--accent)]"
          />
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setReviewed((r) => ({ ...r, [cue.id]: true }));
                setCueIndex((i) => Math.min(CUES.length - 1, i + 1));
              }}
              className="flex h-8 items-center gap-2 rounded-lg bg-[var(--accent-soft)] px-3 text-[12px] font-medium text-[var(--accent-text)] hover:ring-1 hover:ring-[var(--accent)]"
            >
              <CornerDownLeftIcon className="size-3.5" /> 确认，下一句
            </button>
            <TipButton
              label="重译这一句（⌘R）"
              onClick={() => toast("已结合上下文重译", { id: "g-retrans" })}
              className="size-8 rounded-lg text-[var(--fg2)] ring-1 ring-[var(--line)] hover:text-[var(--fg)]"
            >
              <RotateCwIcon className="size-3.5" />
            </TipButton>
            <TipButton
              label="播放这一句（空格）"
              className="size-8 rounded-lg text-[var(--fg2)] ring-1 ring-[var(--line)] hover:text-[var(--fg)]"
            >
              <PlayIcon className="size-3.5 fill-current" />
            </TipButton>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-[48px_72px_minmax(0,1fr)_minmax(0,1fr)_56px] gap-3 border-b border-[var(--line)] px-5 py-2 font-mono text-[11px] text-[var(--fg3)]">
        <span>#</span>
        <span>开始</span>
        <span>原文</span>
        <span>译文</span>
        <span>状态</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {CUES.map((c, i) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCueIndex(i)}
            className={cn(
              "grid w-full grid-cols-[48px_72px_minmax(0,1fr)_minmax(0,1fr)_56px] items-start gap-3 border-b border-[var(--line)] px-5 py-2.5 text-left",
              i === cueIndex ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--hover)]",
            )}
          >
            <span className="font-mono text-[11px] text-[var(--fg3)]">
              {String(i + 1).padStart(3, "0")}
            </span>
            <span className="font-mono text-[11px] text-[var(--fg2)] tabular-nums">{c.time}</span>
            <span className="truncate text-[var(--fg2)]">{c.en}</span>
            <span className="truncate">{drafts[c.id] ?? c.zh}</span>
            <span
              className={cn(
                "text-[11px]",
                reviewed[c.id] ? "text-[var(--ok)]" : "text-[var(--fg3)]",
              )}
            >
              {reviewed[c.id] ? "已校对" : "机翻"}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

const HINTS: Record<Section, readonly [string, string][]> = {
  downloads: [
    ["↑↓", "选择"],
    ["↵", "打开"],
    ["⌘L", "添加链接"],
  ],
  library: [
    ["↑↓", "选择"],
    ["↵", "字幕编辑器"],
    ["⌘E", "导出"],
  ],
  glossary: [["⌘N", "新术语"]],
  settings: [],
};

export function GraphiteApp({ theme }: { theme: GraphiteTheme }) {
  const [section, setSection] = useState<Section>("downloads");
  const [editorTask, setEditorTask] = useState<Task | null>(null);
  const [resolving, setResolving] = useState(false);
  const [link, setLink] = useState("");

  const openEditor = (task: Task) => setEditorTask(task);
  const queueBadge = QUEUE.length;

  return (
    <div
      style={THEMES[theme]}
      className="flex h-full w-full overflow-hidden rounded-xl border border-[var(--line-strong)] bg-[var(--bg)] text-[13px] text-[var(--fg)] shadow-[var(--shadow)]"
    >
      <aside className="flex w-[188px] shrink-0 flex-col border-r border-[var(--line)] bg-[var(--side)] p-2">
        <div className="mb-4 flex gap-1.5 px-2 pt-2.5" aria-hidden="true">
          <span className="size-3 rounded-full bg-[#FF5F57]" />
          <span className="size-3 rounded-full bg-[#FEBC2E]" />
          <span className="size-3 rounded-full bg-[#28C840]" />
        </div>
        {NAV.map((n) => {
          const Icon = n.icon;
          const active = section === n.id && !editorTask;
          const count =
            n.id === "downloads"
              ? queueBadge
              : n.id === "library"
                ? LIBRARY.length
                : GLOSSARY.length;
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                setSection(n.id);
                setEditorTask(null);
              }}
              className={cn(
                "group flex h-8 items-center gap-2.5 rounded-md px-2 text-left",
                active
                  ? "bg-[var(--raised)] text-[var(--fg)]"
                  : "text-[var(--fg2)] hover:bg-[var(--hover)] hover:text-[var(--fg)]",
              )}
            >
              <Icon className={cn("size-4", active && "text-[var(--accent-text)]")} />
              <span className="flex-1">{n.label}</span>
              <span className="font-mono text-[11px] text-[var(--fg3)] group-hover:hidden">
                {count}
              </span>
              <span className="hidden group-hover:inline">
                <Kbd>{n.kbd}</Kbd>
              </span>
            </button>
          );
        })}

        <div className="mt-auto">
          <div className="mb-2 rounded-md px-2 py-2 font-mono text-[11px] text-[var(--fg3)]">
            <p className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-[var(--ok)]" />2 个进行中
            </p>
            <p className="mt-1">↓ 18.6 MB/s</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSection("settings");
              setEditorTask(null);
            }}
            className={cn(
              "flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left",
              section === "settings" && !editorTask
                ? "bg-[var(--raised)] text-[var(--fg)]"
                : "text-[var(--fg2)] hover:bg-[var(--hover)] hover:text-[var(--fg)]",
            )}
          >
            <Settings2Icon
              className={cn(
                "size-4",
                section === "settings" && !editorTask && "text-[var(--accent-text)]",
              )}
            />
            <span className="flex-1">设置</span>
          </button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        {editorTask ? (
          <Editor task={editorTask} theme={theme} onBack={() => setEditorTask(null)} />
        ) : (
          <>
            <div className="shrink-0 border-b border-[var(--line)] pb-3">
              <div className="flex h-11 items-end gap-3 px-4">
                <div className="flex h-9 flex-1 items-center gap-2.5 rounded-lg bg-[var(--field)] px-3 ring-1 ring-[var(--line)] focus-within:ring-[var(--accent)]">
                  <Link2Icon className="size-4 text-[var(--fg3)]" />
                  <input
                    value={link}
                    onChange={(e) => {
                      setLink(e.target.value);
                      setResolving(e.target.value.trim().length > 0);
                    }}
                    onPaste={() => setResolving(true)}
                    placeholder="粘贴视频链接（YouTube、Vimeo、Bilibili…）"
                    className="h-full flex-1 bg-transparent outline-none placeholder:text-[var(--fg3)]"
                  />
                  {resolving ? null : (
                    <button
                      type="button"
                      onClick={() => {
                        setLink("https://vimeo.com/918273645/kyoto-joinery");
                        setResolving(true);
                      }}
                      className="text-[11px] text-[var(--accent-text)] hover:underline"
                    >
                      试一个示例
                    </button>
                  )}
                  <Kbd>⌘L</Kbd>
                </div>
              </div>
              {resolving ? (
                <ResolveCard
                  onCancel={() => {
                    setResolving(false);
                    setLink("");
                  }}
                  onConfirm={() => {
                    setResolving(false);
                    setLink("");
                    setSection("downloads");
                    toast.success("已加入下载", {
                      id: "g-add",
                      description: "完成后自动翻译成简体中文",
                    });
                  }}
                />
              ) : null}
            </div>

            {section === "downloads" ? <DownloadsSection onOpenEditor={openEditor} /> : null}
            {section === "library" ? <LibrarySection onOpenEditor={openEditor} /> : null}
            {section === "glossary" ? <GlossarySection /> : null}
            {section === "settings" ? <SettingsSection /> : null}

            <div className="flex h-8 shrink-0 items-center gap-3 border-t border-[var(--line)] px-4 font-mono text-[11px] text-[var(--fg3)]">
              <span>DeepSeek · 简体中文双语</span>
              <span className="ml-auto flex items-center gap-1.5">
                {HINTS[section].map(([k, label]) => (
                  <span key={k} className="flex items-center gap-1.5">
                    <Kbd>{k}</Kbd>
                    {label}
                  </span>
                ))}
              </span>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

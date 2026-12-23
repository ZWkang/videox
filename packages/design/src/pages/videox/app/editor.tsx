import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  FolderOpenIcon,
  MergeIcon,
  PauseIcon,
  PlayIcon,
  Redo2Icon,
  ReplaceIcon,
  RotateCwIcon,
  ScissorsIcon,
  SkipBackIcon,
  SkipForwardIcon,
  Trash2Icon,
  Undo2Icon,
  Volume2Icon,
} from "lucide-react";
import { type CSSProperties, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { cn } from "../../../lib/utils";
import { CUES, type Cue, type Project } from "./data";
import { Waveform } from "./waveform";
import {
  BatchBar,
  Btn,
  CAPTION_FONTS,
  type CaptionFont,
  Check,
  Developing,
  Field,
  Group,
  IconBtn,
  KeyValue,
  NativeSelect,
  Radio,
  Range,
  Seg,
  Toggle,
  Toolbar,
  useContextMenu,
} from "./kit";

type InspectorTab = "样式" | "翻译" | "文件" | "导出";
type Display = "双语" | "仅中文" | "仅原文";
type Backdrop = "无" | "阴影" | "底条";

const COLORS = ["#FFFFFF", "#FFE89A", "#BDE3FF"] as const;

function toSec(t: string) {
  const [m = "0", s = "0"] = t.split(":");
  return Number(m) * 60 + Number(s);
}

function cps(cue: Cue) {
  const dur = Math.max(0.1, toSec(cue.end) - toSec(cue.start));
  return Math.round((cue.zh || cue.en).length / dur);
}

const STATUS_LABEL: Record<Cue["status"], string> = {
  reviewed: "已校对",
  machine: "机翻",
  writing: "翻译中",
  pending: "等待",
};
const STATUS_TONE: Record<Cue["status"], string> = {
  reviewed: "text-[var(--ok)]",
  machine: "text-(--fg)/45",
  writing: "text-(--accent-text)",
  pending: "text-(--fg)/30",
};

function useWriting(text: string, active: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = window.setTimeout(() => setN((v) => (v > text.length + 20 ? 0 : v + 1)), 110);
    return () => window.clearTimeout(id);
  }, [active, n, text.length]);
  return active ? text.slice(0, Math.min(n, text.length)) : text;
}

export function EditorModule({ project }: { project: Project }) {
  const [cues, setCues] = useState<Cue[]>(() =>
    project.state === "done"
      ? CUES.map((c) => ({ ...c, zh: c.zh || "（已翻译）", status: "machine" }))
      : [...CUES],
  );
  const [current, setCurrent] = useState(5);
  const [checked, setChecked] = useState<ReadonlySet<number>>(new Set());
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(80);
  const [tab, setTab] = useState<InspectorTab>("样式");

  // style
  const [display, setDisplay] = useState<Display>("双语");
  const [zhFirst, setZhFirst] = useState(true);
  const [font, setFont] = useState<CaptionFont>("宋体");
  const [size, setSize] = useState(26);
  const [color, setColor] = useState<string>(COLORS[0]);
  const [backdrop, setBackdrop] = useState<Backdrop>("阴影");
  const [margin, setMargin] = useState(6);
  const [enScale, setEnScale] = useState(55);
  const [enOpacity, setEnOpacity] = useState(85);

  // translate
  const [engine, setEngine] = useState("DeepSeek V3");
  const [target, setTarget] = useState("简体中文");
  const [tone, setTone] = useState<"自然口语" | "忠实原文" | "简洁">("自然口语");
  const [useGlossary, setUseGlossary] = useState(true);
  const [context, setContext] = useState(25);
  const [maxChars, setMaxChars] = useState(22);

  // export
  const [exportFormat, setExportFormat] = useState<string>("MKV");
  const [tracks, setTracks] = useState({ bi: true, zh: true, en: false });
  const [exportQuality, setExportQuality] = useState("原画质");

  const menu = useContextMenu();
  const writingCue = cues.find((c) => c.status === "writing");
  const written = useWriting(writingCue?.zh ?? "", Boolean(writingCue));
  const zhOf = (c: Cue) => (c.status === "writing" ? written : c.zh);

  const cue = cues[current] ?? cues[0];
  const reviewed = cues.filter((c) => c.status === "reviewed").length;
  const totalDone = project.cues ? project.reviewed : 0;

  const captionStyle = useMemo<CSSProperties>(
    () => ({
      fontFamily: CAPTION_FONTS[font],
      color,
      fontSize: `${size}px`,
      textShadow:
        backdrop === "阴影" ? "0 1px 3px rgba(0,0,0,0.9), 0 0 1px rgba(0,0,0,0.9)" : "none",
    }),
    [font, color, size, backdrop],
  );

  const toggleCheck = (id: number, on: boolean) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const markReviewed = (ids: readonly number[]) => {
    setCues((prev) =>
      prev.map((c) => (ids.includes(c.id) && c.zh ? { ...c, status: "reviewed" } : c)),
    );
    toast.success(`已标记 ${ids.length} 句为已校对`, { id: "ed-review" });
  };
  const retranslate = (ids: readonly number[]) =>
    toast(`正在重译 ${ids.length} 句`, {
      id: "ed-retrans",
      description: `${engine}，参考前后 ${context} 句`,
    });
  const remove = (ids: readonly number[]) => {
    setCues((prev) => prev.filter((c) => !ids.includes(c.id)));
    setChecked(new Set());
    toast(`已删除 ${ids.length} 句`, { id: "ed-del" });
  };
  const commitEdit = (id: number) => {
    setCues((prev) => prev.map((c) => (c.id === id ? { ...c, zh: draft, status: "reviewed" } : c)));
    setEditing(null);
  };

  const rowMenu = (c: Cue, index: number) => [
    {
      label: "编辑译文",
      shortcut: "↵",
      onSelect: () => {
        setEditing(c.id);
        setDraft(c.zh);
        setCurrent(index);
      },
    },
    { label: "重新翻译这一句", shortcut: "⌘R", onSelect: () => retranslate([c.id]) },
    { label: "标记为已校对", shortcut: "⌘↵", onSelect: () => markReviewed([c.id]) },
    { label: "", separator: true },
    {
      label: "在播放头处拆分",
      shortcut: "⌘K",
      onSelect: () => toast("已拆分为两句", { id: "ed-split" }),
    },
    { label: "与下一句合并", shortcut: "⌘J", onSelect: () => toast("已合并", { id: "ed-merge" }) },
    { label: "", separator: true },
    { label: "复制原文", onSelect: () => toast("已复制原文", { id: "ed-copy" }) },
    { label: "复制译文", onSelect: () => toast("已复制译文", { id: "ed-copy" }) },
    { label: "", separator: true },
    { label: "删除这一句", shortcut: "⌫", danger: true, onSelect: () => remove([c.id]) },
  ];

  const ids = [...checked];

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      {/* Left: viewer, timeline, grid */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Toolbar>
          <div className="mr-3 min-w-0">
            <p className="truncate text-[13px] font-semibold">{project.title}</p>
          </div>
          <IconBtn label="撤销（⌘Z）" icon={Undo2Icon} />
          <IconBtn label="重做（⇧⌘Z）" icon={Redo2Icon} />
          <span className="mx-1 h-4 w-px bg-(--fg)/10" />
          <IconBtn label="查找和替换（⌘F）" icon={ReplaceIcon} text="查找替换" />
          <IconBtn label="在播放头处拆分（⌘K）" icon={ScissorsIcon} text="拆分" />
          <IconBtn label="与下一句合并（⌘J）" icon={MergeIcon} text="合并" />
          <span className="ml-auto text-[11px] text-(--fg)/45 tabular-nums">
            {project.state === "translating"
              ? `正在翻译 142 / ${project.cues} 句，已校对 ${totalDone + reviewed - 3} 句`
              : `${project.cues} 句，已校对 ${project.reviewed} 句`}
          </span>
          <Btn className="ml-2" onClick={() => retranslate(cues.map((c) => c.id))}>
            <RotateCwIcon className="size-3.5" /> 全部重译
          </Btn>
        </Toolbar>

        {/* Viewer */}
        <div className="relative min-h-0 flex-[1.05] bg-black">
          <Developing
            project={{ ...project, developed: 100 }}
            width={1600}
            className="absolute inset-0"
          />
          {display !== "仅原文" || cue ? (
            <div
              className="absolute inset-x-0 flex flex-col items-center px-10 text-center"
              style={{ bottom: `${margin}%`, flexDirection: zhFirst ? "column" : "column-reverse" }}
            >
              {display !== "仅原文" ? (
                <p
                  style={captionStyle}
                  className={cn(
                    "leading-snug",
                    backdrop === "底条" && "rounded-(--r-sm) bg-black/60 px-2 py-0.5",
                  )}
                >
                  {cue ? zhOf(cue) : ""}
                </p>
              ) : null}
              {display !== "仅中文" ? (
                <p
                  className={cn(
                    "my-1 text-white",
                    backdrop === "底条" && "rounded-(--r-sm) bg-black/60 px-2 py-0.5",
                    backdrop === "阴影" && "[text-shadow:0_1px_3px_rgba(0,0,0,0.9)]",
                  )}
                  style={{
                    fontSize: `${Math.round((size * enScale) / 100)}px`,
                    opacity: enOpacity / 100,
                  }}
                >
                  {cue?.en}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Transport + waveform with cue regions */}
        <div className="shrink-0 border-y border-(--line) bg-(--bar) px-3 pt-1.5 pb-2">
          <div className="flex items-center gap-1">
            <IconBtn
              label="上一句（↑）"
              icon={SkipBackIcon}
              onClick={() => setCurrent((i) => Math.max(0, i - 1))}
            />
            <IconBtn
              label={playing ? "暂停（空格）" : "播放（空格）"}
              icon={playing ? PauseIcon : PlayIcon}
              onClick={() => setPlaying((p) => !p)}
            />
            <IconBtn
              label="下一句（↓）"
              icon={SkipForwardIcon}
              onClick={() => setCurrent((i) => Math.min(cues.length - 1, i + 1))}
            />
            <span className="ml-2 text-[12.5px] tabular-nums">{cue?.start}</span>
            <span className="text-[12px] text-(--fg)/35 tabular-nums">
              &nbsp;/ {project.duration}.00
            </span>
            <div className="ml-auto flex w-[140px] items-center gap-2 text-(--fg)/50">
              <Volume2Icon className="size-3.5 shrink-0" />
              <Range label="音量" value={volume} min={0} max={100} onChange={setVolume} />
            </div>
          </div>
          <div className="mt-1.5 overflow-hidden px-1">
            <Waveform cues={cues} current={current} onSeek={setCurrent} />
          </div>
        </div>

        {/* Grid */}
        <div className="flex min-h-0 flex-1 flex-col bg-(--bg)">
          {checked.size > 0 ? (
            <BatchBar count={checked.size} onClear={() => setChecked(new Set())}>
              <Btn onClick={() => retranslate(ids)}>
                <RotateCwIcon className="size-3.5" /> 重译
              </Btn>
              <Btn onClick={() => markReviewed(ids)}>
                <CheckIcon className="size-3.5" /> 标记已校对
              </Btn>
              <Btn onClick={() => toast("已合并", { id: "ed-merge" })}>
                <MergeIcon className="size-3.5" /> 合并
              </Btn>
              <Btn onClick={() => toast("已复制", { id: "ed-copy" })}>
                <CopyIcon className="size-3.5" /> 复制
              </Btn>
              <Btn danger onClick={() => remove(ids)}>
                <Trash2Icon className="size-3.5" /> 删除
              </Btn>
            </BatchBar>
          ) : null}
          <div className="grid shrink-0 grid-cols-[28px_40px_80px_80px_minmax(0,1fr)_minmax(0,1fr)_40px_52px] gap-3 border-b border-(--fg)/[0.06] px-3 py-1.5 text-[11px] text-(--fg)/40">
            <Check
              label="全选"
              checked={checked.size === cues.length && cues.length > 0}
              onChange={(on) => setChecked(on ? new Set(cues.map((c) => c.id)) : new Set())}
            />
            <span>#</span>
            <span>开始</span>
            <span>结束</span>
            <span>原文</span>
            <span>译文</span>
            <span className="text-right">字/秒</span>
            <span>状态</span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {cues.map((c, i) => {
              const fast = cps(c) > 9 && c.zh;
              return (
                <div
                  key={c.id}
                  role="row"
                  onClick={() => setCurrent(i)}
                  onDoubleClick={() => {
                    setEditing(c.id);
                    setDraft(c.zh);
                  }}
                  onContextMenu={(e) => {
                    setCurrent(i);
                    menu.open(e, rowMenu(c, i));
                  }}
                  className={cn(
                    "grid cursor-default grid-cols-[28px_40px_80px_80px_minmax(0,1fr)_minmax(0,1fr)_40px_52px] items-center gap-3 px-3 py-[6px] text-[12.5px]",
                    i === current
                      ? "bg-(--sel)"
                      : checked.has(c.id)
                        ? "bg-(--sel-weak)"
                        : i % 2 === 1
                          ? "bg-(--fg)/[0.018]"
                          : "",
                  )}
                >
                  <Check
                    label={`选择第 ${c.id} 句`}
                    checked={checked.has(c.id)}
                    onChange={(on) => toggleCheck(c.id, on)}
                  />
                  <span className="text-[11.5px] text-(--fg)/35 tabular-nums">{c.id}</span>
                  <span className="text-[11.5px] text-(--fg)/55 tabular-nums">{c.start}</span>
                  <span className="text-[11.5px] text-(--fg)/55 tabular-nums">{c.end}</span>
                  <span
                    className={cn(
                      "truncate",
                      c.status === "pending" ? "text-(--fg)/45" : "text-(--fg)/65",
                    )}
                  >
                    {c.en}
                  </span>
                  {editing === c.id ? (
                    <input
                      autoFocus
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={() => commitEdit(c.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitEdit(c.id);
                        if (e.key === "Escape") setEditing(null);
                      }}
                      className="h-[22px] min-w-0 rounded-(--r-sm) bg-(--field) px-1.5 text-[12.5px] outline-none ring-1 ring-(--accent)"
                    />
                  ) : (
                    <span className="truncate">
                      {zhOf(c)}
                      {c.status === "writing" ? (
                        <span className="ml-px inline-block h-3 w-px translate-y-[2px] bg-(--accent)" />
                      ) : null}
                    </span>
                  )}
                  <span
                    className={cn(
                      "text-right text-[11.5px] tabular-nums",
                      fast ? "text-[var(--warn)]" : "text-(--fg)/35",
                    )}
                  >
                    {c.zh ? cps(c) : "—"}
                  </span>
                  <span className={cn("text-[11px]", STATUS_TONE[c.status])}>
                    {STATUS_LABEL[c.status]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Inspector */}
      <aside className="flex w-[292px] shrink-0 flex-col border-l border-(--line) bg-(--panel)">
        <div className="flex h-[40px] shrink-0 items-center border-b border-(--line) bg-(--bar) px-3">
          <Seg
            full
            value={tab}
            options={["样式", "翻译", "文件", "导出"] as const}
            onChange={setTab}
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tab === "样式" ? (
            <>
              <Group title="显示">
                <Field label="字幕">
                  <Seg
                    value={display}
                    options={["双语", "仅中文", "仅原文"] as const}
                    onChange={setDisplay}
                  />
                </Field>
                <Field label="中文在上">
                  <Toggle checked={zhFirst} onChange={setZhFirst} />
                </Field>
              </Group>
              <Group title="中文字体">
                <Field label="字体">
                  <NativeSelect
                    value={font}
                    options={Object.keys(CAPTION_FONTS)}
                    onChange={(v) => setFont(v as CaptionFont)}
                    className="flex-1"
                  />
                </Field>
                <Field label="字号" hint={`${size}`}>
                  <Range value={size} min={16} max={40} onChange={setSize} />
                </Field>
                <Field label="颜色">
                  <div className="flex gap-1.5">
                    {COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`颜色 ${c}`}
                        onClick={() => setColor(c)}
                        className={cn(
                          "size-5 rounded-full ring-offset-2 ring-offset-(--panel)",
                          color === c ? "ring-2 ring-(--accent)" : "ring-1 ring-(--fg)/20",
                        )}
                        style={{ background: c }}
                      />
                    ))}
                  </div>
                </Field>
              </Group>
              <Group title="英文字幕">
                <Field label="字号" hint={`${enScale}%`}>
                  <Range label="英文字号" value={enScale} min={40} max={90} onChange={setEnScale} />
                </Field>
                <Field label="透明度" hint={`${enOpacity}%`}>
                  <Range
                    label="英文透明度"
                    value={enOpacity}
                    min={40}
                    max={100}
                    onChange={setEnOpacity}
                  />
                </Field>
              </Group>
              <Group title="位置与背景">
                <Field label="背景">
                  <Seg
                    value={backdrop}
                    options={["无", "阴影", "底条"] as const}
                    onChange={setBackdrop}
                  />
                </Field>
                <Field label="底边距" hint={`${margin}%`}>
                  <Range label="底边距" value={margin} min={2} max={20} onChange={setMargin} />
                </Field>
              </Group>
              <Group title="预设">
                <div className="flex gap-1.5">
                  <NativeSelect
                    value="默认（宋体 26）"
                    options={["默认（宋体 26）", "纪录片", "教程"]}
                    className="flex-1"
                  />
                  <Btn onClick={() => toast.success("已保存为新预设", { id: "ed-preset" })}>
                    存为预设
                  </Btn>
                </div>
              </Group>
              <p className="px-3 py-3 text-[11px] leading-relaxed text-(--fg)/35">
                样式会同时用于导出的 ASS 字幕和硬字幕视频。
              </p>
            </>
          ) : null}

          {tab === "翻译" ? (
            <>
              <Group title="引擎">
                <Field label="翻译引擎">
                  <NativeSelect
                    value={engine}
                    options={["DeepSeek V3", "GPT-4o", "Claude Sonnet", "Ollama（本地）"]}
                    onChange={setEngine}
                    className="flex-1"
                  />
                </Field>
                <Field label="翻译成">
                  <NativeSelect
                    value={target}
                    options={["简体中文", "繁体中文", "日语", "韩语"]}
                    onChange={setTarget}
                    className="flex-1"
                  />
                </Field>
                <Field label="风格">
                  <Seg
                    value={tone}
                    options={["自然口语", "忠实原文", "简洁"] as const}
                    onChange={setTone}
                  />
                </Field>
              </Group>
              <Group title="质量">
                <Field label="使用术语表" hint="7 条">
                  <Toggle checked={useGlossary} onChange={setUseGlossary} />
                </Field>
                <Field label="参考上下文" hint={`${context} 句`}>
                  <Range value={context} min={5} max={50} onChange={setContext} />
                </Field>
                <Field label="单行上限" hint={`${maxChars} 字`}>
                  <Range value={maxChars} min={12} max={32} onChange={setMaxChars} />
                </Field>
              </Group>
              <div className="px-3 py-3">
                <Btn
                  className="w-full"
                  onClick={() =>
                    retranslate(cues.filter((c) => c.status !== "reviewed").map((c) => c.id))
                  }
                >
                  <RotateCwIcon className="size-3.5" /> 重译所有未校对的句子
                </Btn>
                <p className="mt-2 text-[11px] leading-relaxed text-(--fg)/35">
                  已校对的句子不会被覆盖。
                </p>
              </div>
            </>
          ) : null}

          {tab === "文件" ? (
            <>
              <Group title="视频">
                <KeyValue
                  rows={[
                    ["文件名", `${project.title}.${project.format.toLowerCase()}`],
                    ["分辨率", project.resolution],
                    ["帧率", `${project.fps} fps`],
                    ["编码", project.codec],
                    ["时长", project.duration],
                    ["大小", project.size],
                  ]}
                />
              </Group>
              <Group title="来源">
                <KeyValue
                  rows={[
                    ["网站", project.site],
                    ["频道", project.channel],
                    ["链接", project.url],
                    ["添加于", project.added],
                  ]}
                />
              </Group>
              <Group title="字幕轨">
                <ul className="flex flex-col gap-1.5 text-[12px]">
                  {[
                    ["英文", project.subSource],
                    ["简体中文", "VideoX 翻译"],
                    ["中英双语", "VideoX 生成"],
                  ].map(([name, from]) => (
                    <li
                      key={name}
                      className="flex items-center justify-between rounded-(--r) bg-(--well) px-2 py-1.5"
                    >
                      <span>{name}</span>
                      <span className="text-[11px] text-(--fg)/40">{from}</span>
                    </li>
                  ))}
                </ul>
              </Group>
              <div className="px-3 py-3">
                <Btn
                  className="w-full"
                  onClick={() => toast("已在访达中显示", { id: "ed-reveal" })}
                >
                  <FolderOpenIcon className="size-3.5" /> 在访达中显示
                </Btn>
              </div>
            </>
          ) : null}

          {tab === "导出" ? (
            <>
              <Group title="格式">
                <div className="flex flex-col gap-1" role="radiogroup">
                  {(
                    [
                      ["MKV", "内封字幕，不重新编码，速度最快"],
                      ["MP4 硬字幕", "字幕压进画面，任何播放器都能看"],
                      ["SRT 字幕文件", "只导出字幕，可导入剪辑软件"],
                      ["ASS 字幕文件", "只导出字幕，保留字体和样式"],
                    ] as const
                  ).map(([f, hint]) => (
                    <Radio
                      key={f}
                      checked={exportFormat === f}
                      onSelect={() => setExportFormat(f)}
                      hint={hint}
                    >
                      {f}
                    </Radio>
                  ))}
                </div>
              </Group>
              <Group title="字幕轨">
                {(
                  [
                    ["bi", "中英双语"],
                    ["zh", "简体中文"],
                    ["en", "英文原文"],
                  ] as const
                ).map(([k, label]) => (
                  <label key={k} className="flex items-center gap-2 py-1 text-[12px]">
                    <Check
                      checked={tracks[k]}
                      onChange={(on) => setTracks((t) => ({ ...t, [k]: on }))}
                      label={label}
                    />
                    {label}
                  </label>
                ))}
              </Group>
              <Group title="视频">
                <Field label="画质">
                  <NativeSelect
                    value={exportQuality}
                    options={["原画质", "1080p", "720p"]}
                    onChange={setExportQuality}
                    className="flex-1"
                  />
                </Field>
                <Field label="保存到">
                  <span className="truncate text-[12px] text-(--fg)/70">影片 / VideoX</span>
                </Field>
              </Group>
              <div className="px-3 py-3">
                <Btn
                  primary
                  className="w-full"
                  onClick={() =>
                    toast.success("导出完成", {
                      id: "ed-export",
                      description: `${project.title}，${exportFormat}`,
                    })
                  }
                >
                  <DownloadIcon className="size-3.5" /> 导出
                </Btn>
              </div>
            </>
          ) : null}
        </div>
      </aside>
      {menu.node}
    </div>
  );
}

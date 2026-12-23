import { LayoutGridIcon, ListIcon, PlusIcon, SearchIcon, Trash2Icon } from "lucide-react";
import { type MouseEvent, useState } from "react";
import { toast } from "sonner";
import { cn } from "../../../lib/utils";
import { type Project, TERMS, type Term, photo } from "./data";
import {
  BatchBar,
  Btn,
  Check,
  Field,
  Group,
  IconBtn,
  NativeSelect,
  Seg,
  Toggle,
  Toolbar,
  useContextMenu,
} from "./kit";

function SearchField({
  placeholder,
  value,
  onChange,
}: {
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex h-[26px] w-[220px] items-center gap-2 rounded-(--r) bg-(--well) px-2.5 text-(--fg)/40 shadow-[inset_0_0_0_0.5px_rgba(255,255,255,0.08)] focus-within:shadow-[0_0_0_2px_var(--accent-ring)]">
      <SearchIcon className="size-3.5" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-full flex-1 bg-transparent text-[12px] text-(--fg) outline-none placeholder:text-(--fg)/35"
      />
    </label>
  );
}

/* Library */

type LibFilter = "全部" | "已校对" | "未校对";

export function LibraryModule({
  items,
  onOpenEditor,
}: {
  items: readonly Project[];
  onOpenEditor: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<LibFilter>("全部");
  const [sort, setSort] = useState("最近添加");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [selectedId, setSelectedId] = useState(items[0]?.id ?? "");
  const menu = useContextMenu();

  const shown = items.filter((p) => {
    if (query && !p.title.toLowerCase().includes(query.toLowerCase())) return false;
    if (filter === "已校对") return p.reviewed === p.cues;
    if (filter === "未校对") return p.reviewed < p.cues;
    return true;
  });

  const openMenu = (e: MouseEvent, p: Project) => {
    setSelectedId(p.id);
    menu.open(e, [
      { label: "打开字幕编辑器", shortcut: "↵", onSelect: () => onOpenEditor(p.id) },
      { label: "播放", shortcut: "空格" },
      { label: "导出…", shortcut: "⌘E" },
      { label: "", separator: true },
      { label: "在访达中显示", shortcut: "⌘R" },
      { label: "复制原视频链接" },
      { label: "", separator: true },
      {
        label: "移到废纸篓",
        shortcut: "⌘⌫",
        danger: true,
        onSelect: () => toast("已移到废纸篓", { id: "lib-del" }),
      },
    ]);
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <Toolbar>
        <SearchField placeholder="搜索标题" value={query} onChange={setQuery} />
        <div className="ml-2 w-[200px]">
          <Seg
            value={filter}
            options={["全部", "已校对", "未校对"] as const}
            onChange={setFilter}
          />
        </div>
        <span className="ml-auto text-[11px] text-(--fg)/40">{shown.length} 个视频</span>
        <NativeSelect
          value={sort}
          options={["最近添加", "标题", "时长", "文件大小"]}
          onChange={setSort}
          className="ml-2 w-[96px]"
        />
        <IconBtn
          label="网格"
          icon={LayoutGridIcon}
          active={view === "grid"}
          onClick={() => setView("grid")}
        />
        <IconBtn
          label="列表"
          icon={ListIcon}
          active={view === "list"}
          onClick={() => setView("list")}
        />
      </Toolbar>
      <div className="min-h-0 flex-1 overflow-y-auto p-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {view === "grid" ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-x-4 gap-y-5">
            {shown.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                onDoubleClick={() => onOpenEditor(p.id)}
                onContextMenu={(e) => openMenu(e, p)}
                className="text-left outline-none"
              >
                <div
                  className={cn(
                    "rounded-(--r) p-[2px]",
                    p.id === selectedId ? "bg-(--accent-strong)" : "",
                  )}
                >
                  <div className="relative overflow-hidden rounded-(--r-sm)">
                    <img
                      src={photo(p.photo, 480)}
                      alt=""
                      className="aspect-video w-full object-cover"
                    />
                    <span className="absolute right-1.5 bottom-1.5 rounded-(--r-sm) bg-black/70 px-1 text-[10.5px] text-[#ffffffe6] tabular-nums">
                      {p.duration}
                    </span>
                  </div>
                </div>
                <p
                  className={cn(
                    "mt-1.5 truncate text-[12.5px]",
                    p.id === selectedId ? "text-(--fg)" : "text-(--fg)/85",
                  )}
                >
                  {p.title}
                </p>
                <p className="mt-0.5 text-[11px] text-(--fg)/40 tabular-nums">
                  {p.reviewed === p.cues ? "已校对" : `已校对 ${p.reviewed} / ${p.cues} 句`}
                </p>
              </button>
            ))}
            <button
              type="button"
              onClick={() => toast("去「下载」粘贴视频链接", { id: "lib-add" })}
              className="flex aspect-video flex-col items-center justify-center gap-1.5 rounded-(--r) text-(--fg)/45 shadow-[inset_0_0_0_1px_var(--hair)] hover:bg-(--fg)/[0.03] hover:text-(--fg)/70"
            >
              <PlusIcon className="size-5" strokeWidth={1.6} />
              <span className="text-[12px]">添加视频</span>
            </button>
          </div>
        ) : (
          <div className="rounded-(--r) border border-(--fg)/[0.06]">
            {shown.map((p, i) => (
              <div
                key={p.id}
                role="row"
                onClick={() => setSelectedId(p.id)}
                onDoubleClick={() => onOpenEditor(p.id)}
                onContextMenu={(e) => openMenu(e, p)}
                className={cn(
                  "grid cursor-default grid-cols-[64px_minmax(0,1fr)_80px_90px_120px] items-center gap-3 px-3 py-1.5 text-[12.5px]",
                  p.id === selectedId ? "bg-(--sel)" : i % 2 === 1 ? "bg-(--fg)/[0.018]" : "",
                )}
              >
                <img
                  src={photo(p.photo, 160)}
                  alt=""
                  className="aspect-video w-16 rounded-(--r-sm) object-cover"
                />
                <span className="truncate">{p.title}</span>
                <span className="text-(--fg)/55 tabular-nums">{p.duration}</span>
                <span className="text-(--fg)/55 tabular-nums">{p.size}</span>
                <span className="text-[11.5px] text-(--fg)/45 tabular-nums">
                  {p.reviewed === p.cues ? "已校对" : `${p.reviewed} / ${p.cues} 句`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      {menu.node}
    </div>
  );
}

/* Glossary */

export function GlossaryModule() {
  const [terms, setTerms] = useState<Term[]>([...TERMS]);
  const [query, setQuery] = useState("");
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [src, setSrc] = useState("");
  const [dst, setDst] = useState("");
  const shown = terms.filter((t) => !query || t.src.includes(query) || t.dst.includes(query));

  const add = () => {
    if (!src.trim() || !dst.trim()) return;
    setTerms((prev) => [
      { id: `n${Date.now()}`, src: src.trim(), dst: dst.trim(), note: "", scope: "全局", hits: 0 },
      ...prev,
    ]);
    setSrc("");
    setDst("");
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <Toolbar>
        <SearchField placeholder="搜索术语" value={query} onChange={setQuery} />
        <span className="ml-auto text-[11px] text-(--fg)/40">翻译时会固定这些词的译法</span>
      </Toolbar>
      {checked.size > 0 ? (
        <BatchBar count={checked.size} onClear={() => setChecked(new Set())}>
          <Btn
            danger
            onClick={() => {
              setTerms((prev) => prev.filter((t) => !checked.has(t.id)));
              setChecked(new Set());
            }}
          >
            <Trash2Icon className="size-3.5" /> 删除
          </Btn>
        </BatchBar>
      ) : null}
      <div className="grid shrink-0 grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_100px_56px] items-center gap-3 border-b border-(--fg)/[0.06] px-3 py-1.5 text-[11px] text-(--fg)/40">
        <Check
          label="全选"
          checked={checked.size === shown.length && shown.length > 0}
          onChange={(on) => setChecked(on ? new Set(shown.map((t) => t.id)) : new Set())}
        />
        <span>原文</span>
        <span>固定译法</span>
        <span>备注</span>
        <span>范围</span>
        <span className="text-right">命中</span>
      </div>
      <div className="grid shrink-0 grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_100px_56px] items-center gap-3 border-b border-(--fg)/[0.06] bg-(--fg)/[0.02] px-3 py-1.5">
        <PlusIcon className="size-3.5 text-(--fg)/40" />
        <input
          value={src}
          onChange={(e) => setSrc(e.target.value)}
          placeholder="新术语原文"
          className="h-[22px] rounded-(--r-sm) bg-(--well) px-1.5 text-[12.5px] outline-none focus:ring-1 focus:ring-(--accent)"
        />
        <input
          value={dst}
          onChange={(e) => setDst(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="译法，回车添加"
          className="h-[22px] rounded-(--r-sm) bg-(--well) px-1.5 text-[12.5px] outline-none focus:ring-1 focus:ring-(--accent)"
        />
        <span />
        <span />
        <span />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {shown.map((t, i) => (
          <div
            key={t.id}
            className={cn(
              "grid grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_100px_56px] items-center gap-3 px-3 py-[7px] text-[12.5px]",
              checked.has(t.id) ? "bg-(--sel-weak)" : i % 2 === 1 ? "bg-(--fg)/[0.018]" : "",
            )}
          >
            <Check
              label={`选择 ${t.src}`}
              checked={checked.has(t.id)}
              onChange={(on) =>
                setChecked((prev) => {
                  const next = new Set(prev);
                  if (on) next.add(t.id);
                  else next.delete(t.id);
                  return next;
                })
              }
            />
            <span className="truncate">{t.src}</span>
            <span className="truncate text-(--accent-text)">{t.dst}</span>
            <span className="truncate text-(--fg)/45">{t.note}</span>
            <NativeSelect
              value={t.scope}
              options={["全局", "当前项目"]}
              onChange={(v) =>
                setTerms((prev) =>
                  prev.map((x) => (x.id === t.id ? { ...x, scope: v as Term["scope"] } : x)),
                )
              }
            />
            <span className="text-right text-(--fg)/45 tabular-nums">{t.hits}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* Settings */

type SettingsTab = "通用" | "下载" | "字幕识别" | "翻译引擎" | "导出" | "快捷键";
const SETTINGS_TABS: readonly SettingsTab[] = [
  "通用",
  "下载",
  "字幕识别",
  "翻译引擎",
  "导出",
  "快捷键",
];

export function SettingsModule() {
  const [tab, setTab] = useState<SettingsTab>("翻译引擎");
  const [cookies, setCookies] = useState(true);
  const [native, setNative] = useState(true);
  const [notify, setNotify] = useState(true);
  const [parallel, setParallel] = useState("3");

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <nav className="w-[180px] shrink-0 border-r border-(--line) bg-(--panel) p-2">
        {SETTINGS_TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              "flex h-[26px] w-full items-center rounded-(--r) px-2.5 text-left text-[12.5px]",
              tab === t ? "bg-(--sel-strong) text-(--fg)" : "text-(--fg)/75 hover:bg-(--fg)/[0.05]",
            )}
          >
            {t}
          </button>
        ))}
      </nav>
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="max-w-[560px]">
          {tab === "通用" ? (
            <>
              <Group title="外观">
                <Field label="主题">
                  <NativeSelect
                    value="跟随系统"
                    options={["跟随系统", "浅色", "深色"]}
                    className="w-40"
                  />
                </Field>
                <Field label="界面语言">
                  <NativeSelect
                    value="简体中文"
                    options={["简体中文", "English"]}
                    className="w-40"
                  />
                </Field>
              </Group>
              <Group title="通知">
                <Field label="完成时通知">
                  <Toggle checked={notify} onChange={setNotify} />
                </Field>
              </Group>
            </>
          ) : null}
          {tab === "下载" ? (
            <>
              <Group title="默认">
                <Field label="保存位置">
                  <span className="text-[12px] text-(--fg)/70">/Users/alice/Movies/VideoX</span>
                  <Btn className="ml-auto">更改…</Btn>
                </Field>
                <Field label="画质">
                  <NativeSelect
                    value="最高（4K）"
                    options={["最高（4K）", "1080p", "720p"]}
                    className="w-40"
                  />
                </Field>
                <Field label="同时下载">
                  <NativeSelect
                    value={parallel}
                    options={["1", "2", "3", "5"]}
                    onChange={setParallel}
                    className="w-20"
                  />
                </Field>
              </Group>
              <Group title="登录">
                <Field label="读取 Cookies">
                  <Toggle checked={cookies} onChange={setCookies} />
                </Field>
                <Field label="浏览器">
                  <NativeSelect
                    value="Chrome"
                    options={["Chrome", "Safari", "Arc", "Firefox"]}
                    className="w-40"
                  />
                </Field>
                <p className="pt-1 text-[11px] text-(--fg)/35">
                  只在网站要求登录时读取，不会上传。
                </p>
              </Group>
            </>
          ) : null}
          {tab === "字幕识别" ? (
            <Group title="字幕来源">
              <Field label="原生优先">
                <Toggle checked={native} onChange={setNative} />
              </Field>
              <Field label="Whisper 模型">
                <NativeSelect
                  value="Large-v3 Turbo"
                  options={["Large-v3 Turbo", "Medium", "Small"]}
                  className="w-48"
                />
              </Field>
              <Field label="运行在">
                <NativeSelect
                  value="本机（Apple 芯片加速）"
                  options={["本机（Apple 芯片加速）", "OpenAI API"]}
                  className="w-48"
                />
              </Field>
            </Group>
          ) : null}
          {tab === "翻译引擎" ? (
            <>
              <Group title="默认引擎">
                <Field label="引擎">
                  <NativeSelect
                    value="DeepSeek V3"
                    options={["DeepSeek V3", "GPT-4o", "Claude Sonnet", "Ollama（本地）"]}
                    className="w-48"
                  />
                </Field>
                <Field label="API Key">
                  <input
                    type="password"
                    placeholder="sk-..."
                    className="h-[24px] w-48 rounded-(--r) border border-(--fg)/[0.1] bg-(--field) px-2 text-[12px] outline-none focus:border-(--accent)"
                  />
                  <Btn onClick={() => toast.success("连接正常，延迟 310 毫秒", { id: "set-test" })}>
                    测试
                  </Btn>
                </Field>
                <p className="pt-1 text-[11px] text-(--fg)/35">API Key 保存在 macOS 钥匙串中。</p>
              </Group>
              <Group title="默认翻译">
                <Field label="翻译成">
                  <NativeSelect
                    value="简体中文"
                    options={["简体中文", "繁体中文", "日语"]}
                    className="w-48"
                  />
                </Field>
                <Field label="风格">
                  <NativeSelect
                    value="自然口语"
                    options={["自然口语", "忠实原文", "简洁"]}
                    className="w-48"
                  />
                </Field>
                <Field label="每批句数">
                  <NativeSelect value="25" options={["10", "25", "50"]} className="w-20" />
                </Field>
              </Group>
            </>
          ) : null}
          {tab === "导出" ? (
            <Group title="默认导出">
              <Field label="格式">
                <NativeSelect
                  value="MKV（内封字幕）"
                  options={["MKV（内封字幕）", "MP4（硬字幕）", "仅 SRT", "仅 ASS"]}
                  className="w-48"
                />
              </Field>
              <Field label="字幕轨">
                <NativeSelect
                  value="中英双语 + 中文"
                  options={["中英双语 + 中文", "仅中英双语", "全部"]}
                  className="w-48"
                />
              </Field>
            </Group>
          ) : null}
          {tab === "快捷键" ? (
            <Group title="字幕编辑器">
              {[
                ["播放 / 暂停", "空格"],
                ["上一句 / 下一句", "↑ ↓"],
                ["编辑译文", "↵"],
                ["标记已校对", "⌘↵"],
                ["重译这一句", "⌘R"],
                ["拆分 / 合并", "⌘K / ⌘J"],
                ["导出", "⌘E"],
              ].map(([k = "", v]) => (
                <Field key={k} label={k}>
                  <kbd className="rounded-(--r-sm) bg-(--fg)/[0.08] px-1.5 py-0.5 text-[11px] text-(--fg)/70">
                    {v}
                  </kbd>
                </Field>
              ))}
            </Group>
          ) : null}
        </div>
      </div>
    </div>
  );
}

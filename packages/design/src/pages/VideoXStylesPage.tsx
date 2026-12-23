import {
  BookOpenIcon,
  CaptionsIcon,
  CaptionsOffIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  FolderOpenIcon,
  FolderUpIcon,
  KeyRoundIcon,
  LanguagesIcon,
  Link2Icon,
  PackageIcon,
  PanelRightIcon,
  PauseIcon,
  PlayIcon,
  SkipBackIcon,
  SkipForwardIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
  Volume2Icon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ReactElement, useEffect, useState } from "react";
import { toast } from "sonner";
import { SPRING_SNAPPY, TRANSITION_FAST } from "../components/motion/presets";
import { Tooltip, TooltipContent, TooltipTrigger } from "../components/ui/tooltip";
import { cn } from "../lib/utils";
import type { DesignPageProps } from "./index";

type StyleKey = "liquid-glass" | "manuscript" | "tactile-deck";
type SubMode = "bilingual" | "zh" | "off";

interface SubtitleCue {
  id: string;
  time: string;
  end: string;
  en: string;
  zh: string;
  term?: string;
}

interface MediaTask {
  id: string;
  title: string;
  source: string;
  quality: string;
  duration: string;
  stage: number; // 0 download, 1 sub/asr, 2 translate, 3 mux, 4 done
  progress: number;
  status: "running" | "done" | "auth";
  detail: string;
  scene: "fjord" | "kyoto" | "tokyo";
}

const CUES: readonly [SubtitleCue, ...SubtitleCue[]] = [
  {
    id: "c1",
    time: "04:04.2",
    end: "04:08.0",
    en: "In winter, the sun barely rises above the mountains.",
    zh: "冬日里，太阳几乎不曾越过群山。",
  },
  {
    id: "c2",
    time: "04:08.1",
    end: "04:12.3",
    en: "For a few hours, the fjord turns the color of warm honey.",
    zh: "短短几个小时，峡湾被染成温暖的蜂蜜色。",
    term: "峡湾",
  },
  {
    id: "c3",
    time: "04:12.4",
    end: "04:16.9",
    en: "Nothing here is rushed — not the tide, not the cold.",
    zh: "这里的一切都不慌不忙，潮水如此，寒冷亦然。",
  },
  {
    id: "c4",
    time: "04:17.1",
    end: "04:21.4",
    en: "And when the light leaves, it leaves slowly, reluctant to go.",
    zh: "而当光线离去，它也走得很慢，仿佛舍不得告别。",
  },
];

const INITIAL_TASKS: readonly MediaTask[] = [
  {
    id: "t1",
    title: "Nordic Winter Light — Lofoten 4K Documentary",
    source: "YouTube",
    quality: "4K",
    duration: "16:40",
    stage: 2,
    progress: 68,
    status: "running",
    detail: "142 / 208 句 · 剩余 18s",
    scene: "fjord",
  },
  {
    id: "t2",
    title: "Kyoto Pour-Over & Woodcraft: Quiet Architecture",
    source: "Vimeo",
    quality: "1080p",
    duration: "24:18",
    stage: 4,
    progress: 100,
    status: "done",
    detail: "双语字幕已封装 (.mkv + .srt)",
    scene: "kyoto",
  },
  {
    id: "t3",
    title: "Midnight Rain in Shinjuku — Cinema Color Study",
    source: "YouTube",
    quality: "4K HDR",
    duration: "11:05",
    stage: 0,
    progress: 0,
    status: "auth",
    detail: "HTTP 403 · 需读取浏览器 Cookies",
    scene: "tokyo",
  },
];

const STYLE_META: readonly [
  {
    key: StyleKey;
    code: string;
    name: string;
    subtitle: string;
    swatch: string;
    refApps: string;
    diffNote: string;
  },
  ...{
    key: StyleKey;
    code: string;
    name: string;
    subtitle: string;
    swatch: string;
    refApps: string;
    diffNote: string;
  }[],
] = [
  {
    key: "liquid-glass",
    code: "01",
    name: "液态暗房",
    subtitle: "Liquid Glass · 无侧栏悬浮浮窗",
    swatch: "#D9B779",
    refApps: "IINA · Screen Studio · macOS Liquid Glass",
    diffNote:
      "无侧栏 · 顶部居中磨砂胶囊岛 · 视频铺满窗口 · 侧边半透明抽屉校对字幕 · 香槟金辉光滑动进度点",
  },
  {
    key: "manuscript",
    code: "02",
    name: "暖纸手稿",
    subtitle: "Paper Manuscript · 杂志剧本跨页",
    swatch: "#2B6252",
    refApps: "Craft · Things 3 · Criterion 画册",
    diffNote:
      "浅米白纸面 · 去硬框线全靠柔和阴影 · 非对称画册双栏 · 英文无衬线 × 中文衬线剧本排印 · 深松针绿点缀",
  },
  {
    key: "tactile-deck",
    code: "03",
    name: "实体器材台",
    subtitle: "Tactile Deck · 工业便携剪辑机",
    swatch: "#EA4C23",
    refApps: "Teenage Engineering OP-1 · Braun · 参考监视器",
    diffNote:
      "哑光银铝机身 · 内凹 2.39:1 OLED 监视器（字幕落进下黑边绝不压画面）· 实体微凸图标键帽 · 磁带仓队列与 LED 点",
  },
];

function IconTip({
  label,
  trigger,
}: {
  label: string;
  trigger: ReactElement<Record<string, unknown>>;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={trigger} />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Layered atmospheric documentary still with real depth silhouettes, reflections,
 * window light shafts, and subtle micro film-grain (never flat CSS blobs).
 */
function CinemaFrame({
  scene,
  className,
}: {
  scene: "fjord" | "kyoto" | "tokyo";
  className?: string;
}) {
  const grainId = `film-grain-${scene}`;
  return (
    <svg
      viewBox="0 0 960 540"
      preserveAspectRatio="xMidYMid slice"
      className={cn("size-full block select-none", className)}
      aria-hidden="true"
    >
      <defs>
        <filter id={grainId}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="2"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="linear" slope="0.065" />
          </feComponentTransfer>
        </filter>
        {scene === "fjord" ? (
          <>
            <linearGradient id="fj-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#162032" />
              <stop offset="42%" stopColor="#35425A" />
              <stop offset="62%" stopColor="#B88766" />
              <stop offset="68%" stopColor="#F0C794" />
              <stop offset="70%" stopColor="#2A2C3B" />
              <stop offset="100%" stopColor="#0E121A" />
            </linearGradient>
            <radialGradient id="fj-sun" cx="63%" cy="62%" r="32%">
              <stop offset="0%" stopColor="#FFF0CA" stopOpacity="0.92" />
              <stop offset="35%" stopColor="#E6A96E" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#E6A96E" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="fj-water" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6D5A59" stopOpacity="0.7" />
              <stop offset="32%" stopColor="#242C3D" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#0C1018" />
            </linearGradient>
          </>
        ) : scene === "kyoto" ? (
          <>
            <linearGradient id="ky-wall" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2F261F" />
              <stop offset="55%" stopColor="#1E1813" />
              <stop offset="100%" stopColor="#120E0B" />
            </linearGradient>
            <linearGradient id="ky-beam" x1="0" y1="0" x2="0.8" y2="1">
              <stop offset="0%" stopColor="#FBE5BA" stopOpacity="0.68" />
              <stop offset="55%" stopColor="#DFAF6D" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#DFAF6D" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="ky-lamp" cx="28%" cy="34%" r="44%">
              <stop offset="0%" stopColor="#FFE8BE" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#FFE8BE" stopOpacity="0" />
            </radialGradient>
          </>
        ) : (
          <>
            <linearGradient id="tk-night" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#090D18" />
              <stop offset="55%" stopColor="#121829" />
              <stop offset="100%" stopColor="#07090F" />
            </linearGradient>
            <radialGradient id="tk-amber" cx="24%" cy="38%" r="34%">
              <stop offset="0%" stopColor="#F59B56" stopOpacity="0.62" />
              <stop offset="50%" stopColor="#D96838" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#D96838" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="tk-cyan" cx="76%" cy="34%" r="36%">
              <stop offset="0%" stopColor="#5EC4D8" stopOpacity="0.52" />
              <stop offset="55%" stopColor="#2A6E8C" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#2A6E8C" stopOpacity="0" />
            </radialGradient>
          </>
        )}
      </defs>

      {scene === "fjord" ? (
        <g>
          <rect width="960" height="540" fill="url(#fj-sky)" />
          <rect width="960" height="540" fill="url(#fj-sun)" />
          {/* Distant mountain ridge */}
          <path
            d="M0 345 L110 245 L215 292 L355 188 L495 278 L615 232 L760 288 L885 215 L960 260 L960 368 L0 368 Z"
            fill="#272D3D"
            opacity="0.72"
          />
          {/* Closer dark fjord massif */}
          <path
            d="M0 368 L95 298 L240 340 L390 258 L540 342 L685 308 L830 264 L960 318 L960 374 L0 374 Z"
            fill="#151923"
          />
          {/* Mirror water & shimmer reflection */}
          <rect x="0" y="366" width="960" height="174" fill="url(#fj-water)" />
          <g opacity="0.45">
            <ellipse cx="604" cy="384" rx="115" ry="4" fill="#F4CA96" />
            <ellipse cx="604" cy="402" rx="76" ry="3" fill="#E6AD74" opacity="0.7" />
            <ellipse cx="604" cy="422" rx="44" ry="2.2" fill="#E6AD74" opacity="0.5" />
            <ellipse cx="604" cy="444" rx="26" ry="1.6" fill="#E6AD74" opacity="0.35" />
          </g>
          {/* Wooden pier & warm cabin lantern on left bank */}
          <path d="M0 398 L215 398 L228 408 L0 408 Z" fill="#0B0E14" />
          <rect x="78" y="346" width="66" height="52" fill="#12141B" />
          <polygon points="70,348 111,322 152,348" fill="#0E1016" />
          <rect x="98" y="362" width="16" height="18" rx="1" fill="#F6C97E" />
          <ellipse cx="106" cy="422" rx="18" ry="6" fill="#F6C97E" opacity="0.24" />
        </g>
      ) : scene === "kyoto" ? (
        <g>
          <rect width="960" height="540" fill="url(#ky-wall)" />
          {/* Sunlit Shoji Window Grid */}
          <rect x="82" y="48" width="290" height="310" fill="#F6E6C6" opacity="0.88" />
          <g stroke="#2B211A" strokeWidth="6" opacity="0.85">
            <line x1="154" y1="48" x2="154" y2="358" />
            <line x1="226" y1="48" x2="226" y2="358" />
            <line x1="298" y1="48" x2="298" y2="358" />
            <line x1="82" y1="125" x2="372" y2="125" />
            <line x1="82" y1="202" x2="372" y2="202" />
            <line x1="82" y1="279" x2="372" y2="279" />
          </g>
          {/* Diagonal warm afternoon sun shaft */}
          <polygon points="82,48 372,48 790,540 310,540" fill="url(#ky-beam)" />
          <rect width="960" height="540" fill="url(#ky-lamp)" />
          {/* Cedar counter & artisanal ceramic carafe silhouette */}
          <rect x="0" y="376" width="960" height="164" fill="#1C1510" />
          <rect x="0" y="376" width="960" height="5" fill="#463628" opacity="0.7" />
          <path d="M598 376 L612 318 L662 318 L676 376 Z" fill="#130E0B" />
          <ellipse cx="637" cy="318" rx="25" ry="4" fill="#594635" />
          {/* Delicate rising steam wisps */}
          <path
            d="M628 308 C620 282 642 268 634 242 M644 306 C654 282 636 264 646 236"
            stroke="#FBE7C6"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
            opacity="0.32"
          />
          {/* Framed cedar shelf beam */}
          <rect x="460" y="138" width="440" height="10" fill="#140F0C" opacity="0.85" />
        </g>
      ) : (
        <g>
          <rect width="960" height="540" fill="url(#tk-night)" />
          <rect width="960" height="540" fill="url(#tk-amber)" />
          <rect width="960" height="540" fill="url(#tk-cyan)" />
          {/* Narrow nocturnal alley architecture perspective */}
          <polygon points="0,0 320,120 320,380 0,540" fill="#0B0E17" opacity="0.88" />
          <polygon points="960,0 640,120 640,380 960,540" fill="#0A0E16" opacity="0.9" />
          {/* Soft out-of-focus neon sign bokeh */}
          <rect x="216" y="110" width="44" height="118" rx="6" fill="#F2934E" opacity="0.65" />
          <rect x="706" y="96" width="38" height="132" rx="6" fill="#5CC5DC" opacity="0.58" />
          <circle cx="430" cy="248" r="24" fill="#F5B278" opacity="0.38" />
          <circle cx="540" cy="236" r="16" fill="#6FD2E8" opacity="0.32" />
          <circle cx="486" cy="272" r="10" fill="#FFFFFF" opacity="0.5" />
          {/* Wet asphalt shimmer reflections */}
          <rect x="218" y="395" width="42" height="110" rx="18" fill="#F2934E" opacity="0.18" />
          <rect x="704" y="395" width="36" height="110" rx="18" fill="#5CC5DC" opacity="0.16" />
          {/* Diagonal fine rain streaks */}
          <g stroke="#CBD5E1" strokeWidth="1" opacity="0.16">
            <line x1="140" y1="20" x2="112" y2="140" />
            <line x1="290" y1="60" x2="262" y2="180" />
            <line x1="460" y1="15" x2="432" y2="135" />
            <line x1="620" y1="45" x2="592" y2="165" />
            <line x1="790" y1="25" x2="762" y2="145" />
            <line x1="360" y1="220" x2="332" y2="340" />
            <line x1="560" y1="210" x2="532" y2="330" />
          </g>
        </g>
      )}

      {/* Subtle cinema vignette + micro film grain */}
      <rect
        width="960"
        height="540"
        fill="none"
        style={{
          background: "radial-gradient(ellipse at 50% 45%, transparent 52%, rgba(0,0,0,0.48) 100%)",
        }}
      />
      <rect width="960" height="540" filter={`url(#${grainId})`} opacity="0.85" />
    </svg>
  );
}

function handleExport(formatLabel: string) {
  toast.success(`已加入导出队列 · ${formatLabel}`);
}

export function VideoXStylesPage(_props: DesignPageProps) {
  const [styleKey, setStyleKey] = useState<StyleKey>("liquid-glass");
  const [subMode, setSubMode] = useState<SubMode>("bilingual");
  const [activeCueIdx, setActiveCueIdx] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [tasks, setTasks] = useState<MediaTask[]>([...INITIAL_TASKS]);

  // Independent per-concept interactive chrome state
  const [glassTab, setGlassTab] = useState<"studio" | "queue">("studio");
  const [glassDrawerOpen, setGlassDrawerOpen] = useState(true);
  const [paperTab, setPaperTab] = useState<"studio" | "queue">("studio");

  const activeCue = CUES[activeCueIdx] ?? CUES[0];
  const currentMeta = STYLE_META.find((m) => m.key === styleKey) ?? STYLE_META[0];

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setActiveCueIdx((prev) => (prev + 1) % CUES.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [playing]);

  const handleFixCookies = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status: "running",
              stage: 0,
              progress: 24,
              detail: "已导入 Chrome Cookies · 12.4 MB/s",
            }
          : t,
      ),
    );
    toast.success("已读取 Chrome 登录态并恢复下载");
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Quiet Concept Switcher Header */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-medium tracking-tight">
              VideoX · 三套独立桌面客户端视觉方向
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              三套在窗口骨架、材质光影、交互形态上完全不同，全部保持图标优先，拍板后再统一切换{" "}
              <code className="font-mono text-xs">shadcn/ui</code> 令牌落地。
            </p>
          </div>
        </div>

        {/* 3 Distinct Direction Selector Tabs */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {STYLE_META.map((item) => {
            const active = item.key === styleKey;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setStyleKey(item.key)}
                className={cn(
                  "relative flex flex-col gap-1 rounded-xl border p-3.5 text-left transition-colors",
                  active
                    ? "border-foreground/30 bg-card shadow-[var(--shadow-card)]"
                    : "border-border bg-secondary/40 text-muted-foreground hover:bg-secondary/80 hover:text-foreground",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <span
                      className="size-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.swatch }}
                    />
                    <span>
                      {item.code} · {item.name}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {item.refApps.split(" · ")[0]}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground">{item.subtitle}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-secondary/60 px-3.5 py-2 text-xs text-muted-foreground">
          <span>
            <strong className="font-medium text-foreground">骨架差异：</strong>
            {currentMeta.diffNote}
          </span>
          <span className="font-mono text-[11px]">参考：{currentMeta.refApps}</span>
        </div>
      </div>

      {/* Full-Scale Desktop Window Stage (Zero squished 3-column thumbnails!) */}
      <AnimatePresence mode="wait" initial={false}>
        {styleKey === "liquid-glass" ? (
          <motion.div
            key="liquid-glass"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={TRANSITION_FAST}
            className="relative overflow-hidden rounded-[26px] p-5 sm:p-7"
            style={{
              background:
                "radial-gradient(ellipse 75% 65% at 72% 18%, rgba(226,178,132,0.42), transparent 65%), radial-gradient(ellipse 70% 70% at 18% 82%, rgba(74,120,168,0.42), transparent 68%), linear-gradient(150deg, #101622 0%, #19202D 52%, #0D1016 100%)",
            }}
          >
            {/* CONCEPT 1: Floating Borderless Liquid Glass Utility (NO sidebar!) */}
            <div
              className="relative mx-auto flex min-h-[580px] flex-col overflow-hidden rounded-[22px] text-[#F2F2F4]"
              style={{
                background: "rgba(18, 19, 23, 0.72)",
                backdropFilter: "blur(36px) saturate(1.65)",
                boxShadow:
                  "0 0 0 0.5px rgba(255,255,255,0.16), inset 0 1px 0 rgba(255,255,255,0.18), 0 32px 72px -18px rgba(0,0,0,0.72)",
              }}
            >
              {/* Floating Top Capsule Island Chrome */}
              <div className="relative z-20 flex items-center justify-between gap-3 px-5 py-3.5">
                <div className="flex items-center gap-2 shrink-0">
                  <span className="size-3 rounded-full bg-[#FF5F57]/90" />
                  <span className="size-3 rounded-full bg-[#FEBC2E]/90" />
                  <span className="size-3 rounded-full bg-[#28C840]/90" />
                </div>

                {/* Centered Floating Translucent Capsule Island */}
                <div
                  className="flex max-w-[600px] flex-1 items-center gap-1.5 rounded-full px-2 py-1.5"
                  style={{
                    background: "rgba(255, 255, 255, 0.06)",
                    boxShadow:
                      "inset 0 1px 0 rgba(255,255,255,0.12), 0 0 0 0.5px rgba(255,255,255,0.09)",
                  }}
                >
                  <IconTip
                    label="双语翻译视图"
                    trigger={
                      <button
                        type="button"
                        onClick={() => setGlassTab("studio")}
                        aria-label="双语翻译视图"
                        className={cn(
                          "flex size-7 items-center justify-center rounded-full transition-colors",
                          glassTab === "studio"
                            ? "bg-[#D9B779]/20 text-[#E5C98E]"
                            : "text-white/55 hover:text-white",
                        )}
                      >
                        <LanguagesIcon className="size-3.5" strokeWidth={1.75} />
                      </button>
                    }
                  />
                  <IconTip
                    label="下载队列"
                    trigger={
                      <button
                        type="button"
                        onClick={() => setGlassTab("queue")}
                        aria-label="下载队列"
                        className={cn(
                          "flex size-7 items-center justify-center rounded-full transition-colors",
                          glassTab === "queue"
                            ? "bg-[#D9B779]/20 text-[#E5C98E]"
                            : "text-white/55 hover:text-white",
                        )}
                      >
                        <DownloadIcon className="size-3.5" strokeWidth={1.75} />
                      </button>
                    }
                  />
                  <span className="h-4 w-px bg-white/10" />
                  <div className="flex min-w-0 flex-1 items-center gap-2 px-1.5">
                    <Link2Icon className="size-3.5 shrink-0 text-white/40" strokeWidth={1.75} />
                    <span className="truncate text-xs text-white/75">
                      youtube.com/watch?v=nordic-winter-light-4k
                    </span>
                  </div>
                  <IconTip
                    label="下载后自动译为简体中文"
                    trigger={
                      <button
                        type="button"
                        onClick={() => setAutoTranslate((v) => !v)}
                        aria-label="切换自动翻译"
                        className={cn(
                          "flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition-colors",
                          autoTranslate
                            ? "bg-[#D9B779]/18 text-[#E8CD96]"
                            : "bg-white/5 text-white/40",
                        )}
                      >
                        <LanguagesIcon className="size-3" strokeWidth={1.75} />
                        <span>中</span>
                      </button>
                    }
                  />
                  <IconTip
                    label="解析并开始下载"
                    trigger={
                      <button
                        type="button"
                        onClick={() => toast.success("已解析 4K 流与原生英文字幕，开始下载")}
                        aria-label="开始下载"
                        className="flex size-7 items-center justify-center rounded-full bg-[#E3C68A] text-[#15120C] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] transition-transform active:scale-95"
                      >
                        <DownloadIcon className="size-3.5" strokeWidth={2} />
                      </button>
                    }
                  />
                </div>

                {/* Right Minimal Icon Pair */}
                <div className="flex items-center gap-1 shrink-0">
                  <IconTip
                    label="导入本地视频直译"
                    trigger={
                      <button
                        type="button"
                        onClick={() => toast.info("选择本地视频后将直接跳过下载进入识别翻译")}
                        aria-label="导入本地视频"
                        className="flex size-8 items-center justify-center rounded-full text-white/55 transition-colors hover:bg-white/8 hover:text-white"
                      >
                        <FolderUpIcon className="size-4" strokeWidth={1.65} />
                      </button>
                    }
                  />
                  {glassTab === "studio" ? (
                    <IconTip
                      label={glassDrawerOpen ? "收起字幕抽屉" : "展开字幕抽屉"}
                      trigger={
                        <button
                          type="button"
                          onClick={() => setGlassDrawerOpen((v) => !v)}
                          aria-label="切换字幕抽屉"
                          className={cn(
                            "flex size-8 items-center justify-center rounded-full transition-colors",
                            glassDrawerOpen
                              ? "bg-white/12 text-white"
                              : "text-white/55 hover:bg-white/8 hover:text-white",
                          )}
                        >
                          <PanelRightIcon className="size-4" strokeWidth={1.65} />
                        </button>
                      }
                    />
                  ) : (
                    <IconTip
                      label="引擎与术语表设置"
                      trigger={
                        <button
                          type="button"
                          aria-label="设置"
                          className="flex size-8 items-center justify-center rounded-full text-white/55 transition-colors hover:bg-white/8 hover:text-white"
                        >
                          <SlidersHorizontalIcon className="size-4" strokeWidth={1.65} />
                        </button>
                      }
                    />
                  )}
                </div>
              </div>

              {glassTab === "studio" ? (
                /* Full-bleed Cinema Viewport + Floating Translucent Drawer */
                <div className="relative flex flex-1 flex-col overflow-hidden px-4 pb-4">
                  <div className="relative flex-1 overflow-hidden rounded-[16px] bg-black shadow-[0_16px_40px_-14px_rgba(0,0,0,0.8)]">
                    <CinemaFrame scene="fjord" className="min-h-[420px]" />

                    {/* Soft Cinema Bottom Vignette */}
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(to top, rgba(6,8,12,0.78) 0%, rgba(6,8,12,0.12) 38%, rgba(6,8,12,0.22) 100%)",
                      }}
                    />

                    {/* Borderless Apple TV+ Style Bilingual Subtitles */}
                    {subMode !== "off" ? (
                      <div
                        className={cn(
                          "pointer-events-none absolute bottom-20 left-0 right-0 flex flex-col items-center gap-1 px-8 text-center transition-all",
                          glassDrawerOpen && "lg:pr-[336px]",
                        )}
                      >
                        <div
                          className="text-[20px] font-semibold tracking-tight text-white leading-snug"
                          style={{
                            textShadow: "0 2px 6px rgba(0,0,0,0.85), 0 0 22px rgba(0,0,0,0.55)",
                          }}
                        >
                          {activeCue.zh}
                        </div>
                        {subMode === "bilingual" ? (
                          <div
                            className="text-[13.5px] font-medium text-white/78 leading-snug"
                            style={{
                              textShadow: "0 1px 4px rgba(0,0,0,0.85)",
                            }}
                          >
                            {activeCue.en}
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {/* Floating Minimal Glass Playback Capsule */}
                    <div
                      className={cn(
                        "absolute bottom-4 left-4 right-4 z-10 flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2 transition-all",
                        glassDrawerOpen && "lg:right-[336px]",
                      )}
                      style={{
                        background: "rgba(22, 24, 30, 0.56)",
                        backdropFilter: "blur(24px) saturate(1.5)",
                        boxShadow:
                          "0 0 0 0.5px rgba(255,255,255,0.12), inset 0 1px 0 rgba(255,255,255,0.12)",
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPlaying((p) => !p)}
                          aria-label={playing ? "暂停" : "播放"}
                          className="flex size-8 items-center justify-center rounded-full bg-[#E3C68A] text-[#15120C] transition-transform active:scale-95"
                        >
                          {playing ? (
                            <PauseIcon className="size-3.5 fill-current" />
                          ) : (
                            <PlayIcon className="size-3.5 fill-current translate-x-[1px]" />
                          )}
                        </button>
                        <span className="font-mono text-xs tabular-nums text-white/75">
                          {activeCue.time} <span className="text-white/35">/ 16:40</span>
                        </span>
                      </div>

                      {/* Scrubber with Champagne-Gold Glowing Bead */}
                      <div className="relative hidden h-1 flex-1 rounded-full bg-white/15 sm:block">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${((activeCueIdx + 1) / CUES.length) * 100}%`,
                            background: "linear-gradient(90deg, rgba(217,183,121,0.45), #E5C98E)",
                          }}
                        />
                        <span
                          className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F2DCAA] transition-all duration-300"
                          style={{
                            left: `${((activeCueIdx + 1) / CUES.length) * 100}%`,
                            boxShadow: "0 0 10px #D9B779",
                          }}
                        />
                      </div>

                      <div className="flex items-center gap-1">
                        <IconTip
                          label="双语字幕"
                          trigger={
                            <button
                              type="button"
                              onClick={() => setSubMode("bilingual")}
                              aria-label="双语字幕"
                              className={cn(
                                "flex h-7 items-center rounded-lg px-2 text-xs font-medium",
                                subMode === "bilingual"
                                  ? "bg-[#D9B779]/20 text-[#E8CD96]"
                                  : "text-white/55 hover:text-white",
                              )}
                            >
                              双语
                            </button>
                          }
                        />
                        <IconTip
                          label="仅中文"
                          trigger={
                            <button
                              type="button"
                              onClick={() => setSubMode("zh")}
                              aria-label="仅中文"
                              className={cn(
                                "flex h-7 items-center rounded-lg px-2 text-xs font-medium",
                                subMode === "zh"
                                  ? "bg-[#D9B779]/20 text-[#E8CD96]"
                                  : "text-white/55 hover:text-white",
                              )}
                            >
                              中
                            </button>
                          }
                        />
                        <IconTip
                          label="隐藏字幕"
                          trigger={
                            <button
                              type="button"
                              onClick={() => setSubMode("off")}
                              aria-label="隐藏字幕"
                              className={cn(
                                "flex size-7 items-center justify-center rounded-lg",
                                subMode === "off"
                                  ? "bg-[#D9B779]/20 text-[#E8CD96]"
                                  : "text-white/55 hover:text-white",
                              )}
                            >
                              <CaptionsOffIcon className="size-3.5" strokeWidth={1.75} />
                            </button>
                          }
                        />
                        <span className="mx-0.5 h-4 w-px bg-white/10" />
                        <IconTip
                          label="导出无损内嵌软字幕 (.mkv)"
                          trigger={
                            <button
                              type="button"
                              onClick={() => handleExport("无损双语软字幕 .mkv")}
                              aria-label="导出视频"
                              className="flex size-7 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/18"
                            >
                              <DownloadIcon className="size-3.5" strokeWidth={1.75} />
                            </button>
                          }
                        />
                      </div>
                    </div>

                    {/* Floating Translucent Right Subtitle Drawer */}
                    <AnimatePresence>
                      {glassDrawerOpen ? (
                        <motion.aside
                          initial={{ opacity: 0, x: 16 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 16 }}
                          transition={TRANSITION_FAST}
                          className="hidden lg:flex absolute top-3 right-3 bottom-3 w-[312px] flex-col gap-2 rounded-2xl p-3"
                          style={{
                            background: "rgba(18, 20, 25, 0.72)",
                            backdropFilter: "blur(28px) saturate(1.6)",
                            boxShadow:
                              "0 0 0 0.5px rgba(255,255,255,0.12), inset 0 1px 0 rgba(255,255,255,0.1)",
                          }}
                        >
                          <div className="flex items-center justify-between px-1.5 py-1">
                            <span className="text-xs font-medium text-white/65">
                              双语字幕 · 实时联动
                            </span>
                            <button
                              type="button"
                              onClick={() => handleExport("双语 SRT + MKV")}
                              className="flex h-6 items-center gap-1 rounded-md bg-[#E3C68A] px-2 text-[11px] font-semibold text-[#15120C]"
                            >
                              <DownloadIcon className="size-3" strokeWidth={2} />
                              <span>导出</span>
                            </button>
                          </div>
                          <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            {CUES.map((c, idx) => {
                              const isCur = idx === activeCueIdx;
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => setActiveCueIdx(idx)}
                                  className="rounded-xl p-2.5 text-left transition-colors"
                                  style={{
                                    background: isCur
                                      ? "rgba(217, 183, 121, 0.14)"
                                      : "rgba(255, 255, 255, 0.035)",
                                    boxShadow: isCur
                                      ? "inset 0 0 0 0.5px rgba(217,183,121,0.36)"
                                      : "none",
                                  }}
                                >
                                  <div className="flex items-center justify-between">
                                    <span
                                      className={cn(
                                        "font-mono text-[11px] tabular-nums",
                                        isCur ? "text-[#E8CD96]" : "text-white/35",
                                      )}
                                    >
                                      {c.time}
                                    </span>
                                    {c.term ? (
                                      <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] text-white/60">
                                        {c.term}
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="mt-1 text-[13px] font-medium leading-snug text-white/95">
                                    {c.zh}
                                  </div>
                                  <div className="mt-0.5 text-[11.5px] leading-snug text-white/50">
                                    {c.en}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </motion.aside>
                      ) : null}
                    </AnimatePresence>
                  </div>
                </div>
              ) : (
                /* Borderless Floating Queue Strips + Glowing Bead 4-Stage Wire */
                <div className="flex flex-1 flex-col gap-2 px-5 pb-6 pt-1">
                  {tasks.map((t) => {
                    const beadPos =
                      t.status === "done" ? 100 : t.status === "auth" ? 0 : t.progress;
                    return (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-4 rounded-[14px] px-4 py-3 transition-colors hover:bg-white/[0.06]"
                        style={{
                          background: "rgba(255, 255, 255, 0.035)",
                          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.05)",
                        }}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3.5">
                          <div className="relative h-11 w-20 shrink-0 overflow-hidden rounded-lg">
                            <CinemaFrame scene={t.scene} />
                            <span className="absolute right-1 bottom-1 rounded bg-black/65 px-1 font-mono text-[10px] tabular-nums text-white/90">
                              {t.duration}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-white/95">
                              {t.title}
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 text-xs">
                              <span className="font-mono text-white/40">{t.quality}</span>
                              <span
                                style={{
                                  color:
                                    t.status === "done"
                                      ? "#7FBF9A"
                                      : t.status === "auth"
                                        ? "#E5A960"
                                        : "rgba(255,255,255,0.58)",
                                }}
                              >
                                {t.detail}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Signature 1px Wire + Glowing Champagne-Gold Bead */}
                        <div className="relative hidden w-[176px] shrink-0 items-center justify-between sm:flex">
                          <div className="absolute right-3 left-3 top-1/2 h-px -translate-y-1/2 bg-white/12" />
                          {t.status !== "auth" ? (
                            <div
                              className="absolute left-3 top-1/2 h-px -translate-y-1/2"
                              style={{
                                width: `calc((100% - 24px) * ${beadPos / 100})`,
                                background:
                                  "linear-gradient(90deg, rgba(217,183,121,0.3), #E5C98E)",
                              }}
                            />
                          ) : null}
                          {t.status === "running" ? (
                            <span
                              className="absolute top-1/2 z-10 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#F5DEAA]"
                              style={{
                                left: `calc(12px + (100% - 24px) * ${beadPos / 100})`,
                                boxShadow: "0 0 8px #D9B779",
                              }}
                            />
                          ) : null}
                          {[
                            { Icon: DownloadIcon, tip: "下载" },
                            { Icon: CaptionsIcon, tip: "提字幕" },
                            { Icon: LanguagesIcon, tip: "翻译" },
                            { Icon: PackageIcon, tip: "封装" },
                          ].map(({ Icon, tip }, idx) => {
                            const done = t.stage > idx;
                            const cur = t.stage === idx && t.status === "running";
                            return (
                              <IconTip
                                key={tip}
                                label={tip}
                                trigger={
                                  <span
                                    className="relative z-10 flex size-6 items-center justify-center rounded-full bg-[#191B20]"
                                    style={{
                                      color: done
                                        ? "#7FBF9A"
                                        : cur
                                          ? "#E5C98E"
                                          : t.status === "auth" && idx === 0
                                            ? "#E5A960"
                                            : "rgba(255,255,255,0.32)",
                                    }}
                                  >
                                    <Icon className="size-3" strokeWidth={1.75} />
                                  </span>
                                }
                              />
                            );
                          })}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {t.status === "done" ? (
                            <button
                              type="button"
                              onClick={() => setGlassTab("studio")}
                              className="flex h-8 items-center gap-1.5 rounded-full bg-[#E3C68A] px-3 text-xs font-semibold text-[#15120C]"
                            >
                              <LanguagesIcon className="size-3.5" strokeWidth={2} />
                              <span>翻译台</span>
                            </button>
                          ) : t.status === "auth" ? (
                            <button
                              type="button"
                              onClick={() => handleFixCookies(t.id)}
                              className="flex h-8 items-center gap-1.5 rounded-full bg-[#E5A960]/16 px-3 text-xs font-medium text-[#E5A960]"
                            >
                              <KeyRoundIcon className="size-3.5" strokeWidth={1.75} />
                              <span>Cookies</span>
                            </button>
                          ) : (
                            <span className="w-10 text-right font-mono text-xs tabular-nums text-[#E5C98E]">
                              {t.progress}%
                            </span>
                          )}
                          <IconTip
                            label="移出队列"
                            trigger={
                              <button
                                type="button"
                                aria-label="移出队列"
                                className="flex size-8 items-center justify-center rounded-full text-white/40 hover:bg-white/8 hover:text-white"
                              >
                                <Trash2Icon className="size-3.5" strokeWidth={1.75} />
                              </button>
                            }
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        ) : styleKey === "manuscript" ? (
          <motion.div
            key="manuscript"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={TRANSITION_FAST}
            className="rounded-[26px] p-5 sm:p-7"
            style={{
              background: "linear-gradient(160deg, #ECE8E0 0%, #E4DFD6 100%)",
            }}
          >
            {/* CONCEPT 2: Warm Paper Editorial Manuscript (Things 3 / Craft / Criterion) */}
            <div
              className="mx-auto flex min-h-[580px] flex-col overflow-hidden rounded-[20px] bg-[#F5F3EE] text-[#1C1B19]"
              style={{
                boxShadow: "0 1px 2px rgba(28,25,20,0.05), 0 24px 60px -18px rgba(28,25,20,0.22)",
              }}
            >
              {/* Quiet Single-Line Paper Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full bg-[#D9D4CB]" />
                    <span className="size-2.5 rounded-full bg-[#D9D4CB]" />
                    <span className="size-2.5 rounded-full bg-[#D9D4CB]" />
                  </div>
                  <span
                    className="text-[15px] font-semibold tracking-tight text-[#1C1B19]"
                    style={{ fontFamily: '"New York", Georgia, "Songti SC", serif' }}
                  >
                    VideoX
                  </span>
                  <div className="flex items-center gap-0.5 rounded-[10px] bg-[#EAE6DE] p-0.5">
                    <IconTip
                      label="双语手稿校对台"
                      trigger={
                        <button
                          type="button"
                          onClick={() => setPaperTab("studio")}
                          aria-label="双语手稿校对台"
                          className={cn(
                            "flex h-7 items-center gap-1.5 rounded-[8px] px-2.5 text-xs font-medium transition-all",
                            paperTab === "studio"
                              ? "bg-white text-[#1C1B19] shadow-[0_1px_2px_rgba(28,25,20,0.08)]"
                              : "text-[#7A756C] hover:text-[#1C1B19]",
                          )}
                        >
                          <BookOpenIcon className="size-3.5" strokeWidth={1.7} />
                          <span>手稿台</span>
                        </button>
                      }
                    />
                    <IconTip
                      label="下载队列"
                      trigger={
                        <button
                          type="button"
                          onClick={() => setPaperTab("queue")}
                          aria-label="下载队列"
                          className={cn(
                            "flex h-7 items-center gap-1.5 rounded-[8px] px-2.5 text-xs font-medium transition-all",
                            paperTab === "queue"
                              ? "bg-white text-[#1C1B19] shadow-[0_1px_2px_rgba(28,25,20,0.08)]"
                              : "text-[#7A756C] hover:text-[#1C1B19]",
                          )}
                        >
                          <DownloadIcon className="size-3.5" strokeWidth={1.7} />
                          <span>队列</span>
                        </button>
                      }
                    />
                  </div>
                </div>

                {/* Understated Recessed Link Slot + Single Pine-Green Primary Action */}
                <div className="flex items-center gap-2">
                  <div className="hidden h-8 w-[240px] items-center gap-2 rounded-[10px] bg-[#EAE6DE] px-2.5 sm:flex">
                    <Link2Icon className="size-3.5 text-[#9C968C]" strokeWidth={1.7} />
                    <span className="truncate text-xs text-[#6B6862]">粘贴视频链接直接解析…</span>
                  </div>
                  <IconTip
                    label="导入本地视频"
                    trigger={
                      <button
                        type="button"
                        onClick={() => toast.info("已选择本地视频直接翻译")}
                        aria-label="导入本地视频"
                        className="flex size-8 items-center justify-center rounded-[10px] bg-white text-[#57534E] shadow-[0_1px_2px_rgba(28,25,20,0.07)] hover:text-[#1C1B19]"
                      >
                        <FolderUpIcon className="size-4" strokeWidth={1.65} />
                      </button>
                    }
                  />
                  <button
                    type="button"
                    onClick={() => handleExport("双语手稿字幕 (.srt + .mkv)")}
                    className="flex h-8 items-center gap-1.5 rounded-[10px] bg-[#2B6252] px-3 text-xs font-medium text-white shadow-[0_2px_8px_rgba(43,98,82,0.28)] transition-opacity hover:opacity-92"
                  >
                    <DownloadIcon className="size-3.5" strokeWidth={1.8} />
                    <span>导出</span>
                  </button>
                </div>
              </div>

              {/* Single Pure-White Elevated Editorial Sheet (ZERO hard borders!) */}
              <div className="flex-1 px-5 pb-5">
                <div
                  className="h-full min-h-[490px] rounded-[16px] bg-white p-6"
                  style={{
                    boxShadow:
                      "0 1px 2px rgba(28,25,20,0.04), 0 10px 30px -10px rgba(28,25,20,0.10)",
                  }}
                >
                  {paperTab === "studio" ? (
                    <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
                      {/* Left 55%: Framed Book-Plate Film Still + Minimal Controls */}
                      <div className="flex flex-col gap-4 lg:col-span-7">
                        <div className="relative aspect-video overflow-hidden rounded-[14px] shadow-[0_12px_28px_-10px_rgba(28,25,20,0.28)]">
                          <CinemaFrame scene="kyoto" />
                          {subMode !== "off" ? (
                            <div
                              className="absolute bottom-4 left-1/2 max-w-[90%] -translate-x-1/2 rounded-[10px] px-4 py-2 text-center"
                              style={{
                                background: "rgba(18, 16, 14, 0.48)",
                                backdropFilter: "blur(20px) saturate(1.4)",
                              }}
                            >
                              <div
                                className="text-[16px] font-medium leading-snug text-white"
                                style={{ fontFamily: '"New York", Georgia, "Songti SC", serif' }}
                              >
                                {activeCue.zh}
                              </div>
                              {subMode === "bilingual" ? (
                                <div className="mt-0.5 text-xs leading-snug text-white/75">
                                  {activeCue.en}
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                        </div>

                        {/* Whisper-quiet Icon-Only Transport Row */}
                        <div className="flex items-center justify-between gap-3 px-0.5">
                          <div className="flex items-center gap-1.5">
                            <IconTip
                              label="上一句"
                              trigger={
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveCueIdx((i) => (i - 1 + CUES.length) % CUES.length)
                                  }
                                  aria-label="上一句"
                                  className="flex size-8 items-center justify-center rounded-full text-[#7A756C] hover:bg-[#F4F1EB] hover:text-[#1C1B19]"
                                >
                                  <SkipBackIcon className="size-3.5" strokeWidth={1.75} />
                                </button>
                              }
                            />
                            <button
                              type="button"
                              onClick={() => setPlaying((p) => !p)}
                              aria-label={playing ? "暂停" : "播放"}
                              className="flex size-9 items-center justify-center rounded-full bg-[#2B6252] text-white shadow-[0_4px_12px_-2px_rgba(43,98,82,0.4)] transition-transform active:scale-95"
                            >
                              {playing ? (
                                <PauseIcon className="size-3.5 fill-current" />
                              ) : (
                                <PlayIcon className="size-3.5 fill-current translate-x-[1px]" />
                              )}
                            </button>
                            <IconTip
                              label="下一句"
                              trigger={
                                <button
                                  type="button"
                                  onClick={() => setActiveCueIdx((i) => (i + 1) % CUES.length)}
                                  aria-label="下一句"
                                  className="flex size-8 items-center justify-center rounded-full text-[#7A756C] hover:bg-[#F4F1EB] hover:text-[#1C1B19]"
                                >
                                  <SkipForwardIcon className="size-3.5" strokeWidth={1.75} />
                                </button>
                              }
                            />
                            <span className="ml-2 font-mono text-xs tabular-nums text-[#8F897F]">
                              {activeCue.time} / 24:18
                            </span>
                          </div>

                          <div className="flex items-center gap-1 rounded-[10px] bg-[#F2EFE9] p-0.5 text-xs">
                            {(["bilingual", "zh", "off"] as const).map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setSubMode(m)}
                                className={cn(
                                  "h-7 rounded-[8px] px-2.5 font-medium transition-all",
                                  subMode === m
                                    ? "bg-white text-[#2B6252] shadow-[0_1px_2px_rgba(28,25,20,0.08)]"
                                    : "text-[#7A756C]",
                                )}
                              >
                                {m === "bilingual" ? "双语" : m === "zh" ? "仅中" : "隐藏"}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Quiet Background Download Status Strip */}
                        <div className="mt-auto flex items-center justify-between gap-3 rounded-xl bg-[#F7F5F0] px-3.5 py-2.5">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="relative flex size-8 shrink-0 items-center justify-center">
                              <svg className="size-8 -rotate-90" viewBox="0 0 36 36">
                                <circle
                                  cx="18"
                                  cy="18"
                                  r="14"
                                  fill="none"
                                  stroke="#E4DFD6"
                                  strokeWidth="2.5"
                                />
                                <circle
                                  cx="18"
                                  cy="18"
                                  r="14"
                                  fill="none"
                                  stroke="#2B6252"
                                  strokeWidth="2.5"
                                  strokeDasharray="88"
                                  strokeDashoffset="28"
                                  strokeLinecap="round"
                                />
                              </svg>
                              <span className="absolute font-mono text-[9px] font-semibold text-[#2B6252]">
                                68
                              </span>
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-medium text-[#1C1B19]">
                                Nordic Winter Light — 翻译中
                              </div>
                              <div className="text-[11px] text-[#8F897F]">
                                142 / 208 句 · 自动内嵌软字幕
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPaperTab("queue")}
                            className="shrink-0 text-xs font-medium text-[#2B6252] hover:underline"
                          >
                            查看队列
                          </button>
                        </div>
                      </div>

                      {/* Right 45%: Borderless Screenplay Bilingual Proofreading (Sans EN × Serif ZH) */}
                      <div className="flex flex-col gap-1 lg:col-span-5">
                        <div className="mb-2 flex items-center justify-between px-3">
                          <span className="text-xs font-medium text-[#8F897F]">
                            剧本双语对照 · 点按跳帧
                          </span>
                          <span className="font-mono text-[11px] text-[#A8A298]">EN → 简中</span>
                        </div>
                        {CUES.map((c, idx) => {
                          const active = idx === activeCueIdx;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setActiveCueIdx(idx)}
                              className={cn(
                                "relative flex flex-col gap-1 rounded-xl px-3.5 py-3 text-left transition-colors",
                                active ? "bg-[#F6F4EE]" : "hover:bg-[#FAF9F6]",
                              )}
                            >
                              {active ? (
                                <motion.span
                                  layoutId="paper-active-bar"
                                  transition={SPRING_SNAPPY}
                                  className="absolute top-3 bottom-3 left-0 w-[2.5px] rounded-full bg-[#2B6252]"
                                />
                              ) : null}
                              <span
                                className={cn(
                                  "font-mono text-[11px] tabular-nums",
                                  active ? "font-semibold text-[#2B6252]" : "text-[#ACA69C]",
                                )}
                              >
                                {c.time}
                              </span>
                              <span className="text-xs leading-relaxed text-[#7A756C]">{c.en}</span>
                              <span
                                className="text-[15px] leading-relaxed text-[#1C1B19]"
                                style={{ fontFamily: '"New York", Georgia, "Songti SC", serif' }}
                              >
                                {c.zh}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    /* Airy Borderless Paper Queue */
                    <div className="flex flex-col gap-2">
                      {tasks.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-4 rounded-xl px-4 py-3.5 transition-colors hover:bg-[#F7F5F0]"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-4">
                            <div className="h-12 w-20 shrink-0 overflow-hidden rounded-lg shadow-sm">
                              <CinemaFrame scene={t.scene} />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium text-[#1C1B19]">
                                {t.title}
                              </div>
                              <div className="mt-1 flex items-center gap-2.5 text-xs text-[#7A756C]">
                                <span className="font-mono text-[#A8A298]">
                                  {t.quality} · {t.duration}
                                </span>
                                <span
                                  style={{
                                    color:
                                      t.status === "done"
                                        ? "#2B6252"
                                        : t.status === "auth"
                                          ? "#B87D2F"
                                          : "#6B6862",
                                  }}
                                >
                                  {t.detail}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {t.status === "done" ? (
                              <button
                                type="button"
                                onClick={() => setPaperTab("studio")}
                                className="flex h-8 items-center gap-1.5 rounded-[10px] bg-[#2B6252] px-3 text-xs font-medium text-white"
                              >
                                <BookOpenIcon className="size-3.5" strokeWidth={1.75} />
                                <span>审校</span>
                              </button>
                            ) : t.status === "auth" ? (
                              <button
                                type="button"
                                onClick={() => handleFixCookies(t.id)}
                                className="flex h-8 items-center gap-1.5 rounded-[10px] bg-[#FAF4EA] px-3 text-xs font-medium text-[#B87D2F]"
                              >
                                <KeyRoundIcon className="size-3.5" strokeWidth={1.75} />
                                <span>Cookies</span>
                              </button>
                            ) : (
                              <span className="font-mono text-xs font-medium tabular-nums text-[#2B6252]">
                                {t.progress}%
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="tactile-deck"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={TRANSITION_FAST}
            className="rounded-[26px] p-5 sm:p-7"
            style={{
              background: "linear-gradient(155deg, #D9DCE2 0%, #CFD3DA 100%)",
            }}
          >
            {/* CONCEPT 3: Tactile Aluminum Hardware Instrument (TE OP-1 / Braun / OLED Monitor) */}
            <div
              className="mx-auto flex flex-col gap-4 overflow-hidden rounded-[16px] bg-[#E6E8EC] p-4 sm:p-5 text-[#171A1F]"
              style={{
                boxShadow:
                  "inset 0 1px 0 rgba(255,255,255,0.92), 0 0 0 1px rgba(24,28,34,0.12), 0 28px 60px -18px rgba(20,24,32,0.34)",
              }}
            >
              {/* Engraved Hardware Top Bezel */}
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-[#B9BFC9]" />
                  <span className="size-2.5 rounded-full bg-[#B9BFC9]" />
                  <span className="size-2.5 rounded-full bg-[#B9BFC9]" />
                  <span className="ml-2 font-mono text-[11px] font-semibold tracking-[0.14em] text-[#4A505C]">
                    VIDEOX // MK-I
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-[#5B6270]">
                  <span>{activeCue.time}</span>
                  <span>1080P</span>
                  <span>14.8 MB/S</span>
                </div>
              </div>

              {/* Upper Recessed Matte-Black OLED 2.39:1 Reference Monitor */}
              <div
                className="overflow-hidden rounded-[10px] bg-[#07080A]"
                style={{
                  boxShadow: "inset 0 2px 6px rgba(0,0,0,0.85), 0 1px 0 rgba(255,255,255,0.85)",
                }}
              >
                <div className="w-full overflow-hidden" style={{ aspectRatio: "2.39 / 1" }}>
                  <CinemaFrame scene="tokyo" />
                </div>
                {/* Dedicated Letterbox Subtitle Band — NEVER overlaps a single video pixel */}
                <div className="flex min-h-[76px] flex-col items-center justify-center gap-0.5 bg-[#050608] px-6 py-3 text-center">
                  {subMode !== "off" ? (
                    <>
                      <div className="text-[16px] font-medium tracking-tight text-[#F3EFE6]">
                        {activeCue.zh}
                      </div>
                      {subMode === "bilingual" ? (
                        <div className="text-xs text-[#8A919E]">{activeCue.en}</div>
                      ) : null}
                    </>
                  ) : (
                    <span className="font-mono text-[11px] tracking-wider text-[#4C525E]">
                      SUBTITLES MUTED
                    </span>
                  )}
                </div>
              </div>

              {/* Middle Signature Tactile Machined Keycap Control Deck */}
              <div className="flex flex-wrap items-center gap-2 rounded-[10px] bg-[#DCDFE5] p-2 shadow-[inset_0_1px_2px_rgba(24,28,34,0.12)]">
                {/* Dark LCD Link Slot */}
                <div className="flex h-10 min-w-[200px] flex-1 items-center gap-2 rounded-[7px] bg-[#14171C] px-3 font-mono text-xs text-[#D5DBE6] shadow-[inset_0_2px_4px_rgba(0,0,0,0.5)]">
                  <Link2Icon className="size-3.5 shrink-0 text-[#6F7785]" strokeWidth={1.75} />
                  <span className="truncate">youtu.be/shinjuku-midnight-4k</span>
                </div>

                {/* Single Unmistakable Signal-Orange Physical Download Trigger Keycap */}
                <IconTip
                  label="解析并开始下载"
                  trigger={
                    <button
                      type="button"
                      onClick={() => toast.success("已加入下载与自动翻译队列")}
                      aria-label="解析并下载"
                      className="flex h-10 w-12 items-center justify-center rounded-[7px] bg-[#EA4C23] text-white transition-transform active:translate-y-[1px]"
                      style={{
                        boxShadow:
                          "inset 0 1px 0 rgba(255,255,255,0.35), 0 2px 0 #B63615, 0 3px 8px rgba(234,76,35,0.28)",
                      }}
                    >
                      <DownloadIcon className="size-4" strokeWidth={2.2} />
                    </button>
                  }
                />

                {/* Tactile Machined Aluminum Keycaps with Physical LED Dots */}
                <IconTip
                  label={autoTranslate ? "自动翻译：已开启 (EN→中)" : "自动翻译：已关闭"}
                  trigger={
                    <button
                      type="button"
                      onClick={() => setAutoTranslate((v) => !v)}
                      aria-label="切换自动翻译"
                      className="relative flex h-10 items-center gap-1.5 rounded-[7px] bg-[#F3F4F6] px-3 text-xs font-medium text-[#1A1D23] transition-transform active:translate-y-[1px]"
                      style={{
                        boxShadow:
                          "inset 0 1px 0 #FFFFFF, 0 2px 0 #BFC4CE, 0 3px 4px rgba(20,24,32,0.08)",
                      }}
                    >
                      <span
                        className="size-1.5 rounded-full"
                        style={{
                          backgroundColor: autoTranslate ? "#EA4C23" : "#A1A7B3",
                          boxShadow: autoTranslate ? "0 0 6px #EA4C23" : "none",
                        }}
                      />
                      <LanguagesIcon className="size-3.5" strokeWidth={1.85} />
                      <span className="font-mono text-[11px]">ZH</span>
                    </button>
                  }
                />

                {[
                  {
                    icon: playing ? PauseIcon : PlayIcon,
                    tip: playing ? "暂停预览" : "播放预览",
                    onClick: () => setPlaying((p) => !p),
                  },
                  {
                    icon: subMode === "off" ? CaptionsOffIcon : CaptionsIcon,
                    tip: "切换双语 / 仅中 / 隐藏字幕",
                    onClick: () =>
                      setSubMode((m) =>
                        m === "bilingual" ? "zh" : m === "zh" ? "off" : "bilingual",
                      ),
                  },
                  {
                    icon: Volume2Icon,
                    tip: "原声 / 中文配音音轨",
                    onClick: () => toast.info("音轨切换：原声 EN / 中文配音预览"),
                  },
                  {
                    icon: FolderUpIcon,
                    tip: "导入本地视频翻译",
                    onClick: () => toast.info("导入本地视频直接进入转写翻译"),
                  },
                  {
                    icon: PackageIcon,
                    tip: "导出 SRT / 软字幕 / 硬字幕",
                    onClick: () => handleExport("2.39:1 双语字幕 + MKV"),
                  },
                ].map(({ icon: Icon, tip, onClick }) => (
                  <IconTip
                    key={tip}
                    label={tip}
                    trigger={
                      <button
                        type="button"
                        onClick={onClick}
                        aria-label={tip}
                        className="flex size-10 items-center justify-center rounded-[7px] bg-[#F3F4F6] text-[#22262E] transition-transform active:translate-y-[1px]"
                        style={{
                          boxShadow:
                            "inset 0 1px 0 #FFFFFF, 0 2px 0 #BFC4CE, 0 3px 4px rgba(20,24,32,0.08)",
                        }}
                      >
                        <Icon className="size-4" strokeWidth={1.8} />
                      </button>
                    }
                  />
                ))}
              </div>

              {/* Lower Cassette-Bay Media Queue Strips */}
              <div className="flex flex-col gap-1.5">
                {tasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 rounded-[9px] bg-[#F2F3F6] px-3 py-2.5 shadow-[inset_0_1px_0_#FFFFFF,0_1px_0_rgba(24,28,34,0.1)]"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="h-9 w-16 shrink-0 overflow-hidden rounded-[5px] bg-black">
                        <CinemaFrame scene={t.scene} />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-medium text-[#171A1F]">
                          {t.title}
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] tabular-nums text-[#676E7B]">
                          <span>{t.quality}</span>
                          <span>·</span>
                          <span>{t.duration}</span>
                          <span>·</span>
                          <span
                            style={{
                              color:
                                t.status === "done"
                                  ? "#1B8A5A"
                                  : t.status === "auth"
                                    ? "#C25E0C"
                                    : "#4A505C",
                            }}
                          >
                            {t.detail}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 4 Hardware Micro-LED Stage Dots */}
                    <div className="hidden items-center gap-2.5 sm:flex">
                      {[
                        { Icon: DownloadIcon, tip: "下载" },
                        { Icon: CaptionsIcon, tip: "提字幕" },
                        { Icon: LanguagesIcon, tip: "翻译" },
                        { Icon: PackageIcon, tip: "封装" },
                      ].map(({ Icon, tip }, idx) => {
                        const done = t.stage > idx;
                        const active = t.stage === idx && t.status === "running";
                        const err = t.status === "auth" && idx === 0;
                        return (
                          <IconTip
                            key={tip}
                            label={tip}
                            trigger={
                              <span className="flex flex-col items-center gap-1">
                                <span
                                  className="size-1.5 rounded-full"
                                  style={{
                                    backgroundColor: done
                                      ? "#1B8A5A"
                                      : active || err
                                        ? "#EA4C23"
                                        : "#C5CBD4",
                                    boxShadow: active ? "0 0 5px #EA4C23" : "none",
                                  }}
                                />
                                <Icon className="size-3 text-[#4E5562]" strokeWidth={1.8} />
                              </span>
                            }
                          />
                        );
                      })}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {t.status === "auth" ? (
                        <button
                          type="button"
                          onClick={() => handleFixCookies(t.id)}
                          className="flex h-7 items-center gap-1 rounded-[5px] bg-[#EA4C23]/12 px-2 font-mono text-[11px] font-semibold text-[#C83D18]"
                        >
                          <KeyRoundIcon className="size-3" strokeWidth={2} />
                          <span>COOKIES</span>
                        </button>
                      ) : t.status === "done" ? (
                        <>
                          <IconTip
                            label="复制双语字幕"
                            trigger={
                              <button
                                type="button"
                                onClick={() => toast.success("已复制双语 SRT 字幕")}
                                aria-label="复制字幕"
                                className="flex size-7 items-center justify-center rounded-[5px] bg-[#E6E8EC] text-[#353B46] hover:bg-[#DCE0E7]"
                              >
                                <CopyIcon className="size-3.5" strokeWidth={1.8} />
                              </button>
                            }
                          />
                          <IconTip
                            label="在访达中显示"
                            trigger={
                              <button
                                type="button"
                                onClick={() => toast.info("定位 ~/Movies/VideoX")}
                                aria-label="打开目录"
                                className="flex size-7 items-center justify-center rounded-[5px] bg-[#E6E8EC] text-[#353B46] hover:bg-[#DCE0E7]"
                              >
                                <FolderOpenIcon className="size-3.5" strokeWidth={1.8} />
                              </button>
                            }
                          />
                          <span className="flex size-7 items-center justify-center rounded-[5px] bg-[#1B8A5A]/12 text-[#1B8A5A]">
                            <CheckIcon className="size-3.5" strokeWidth={2.2} />
                          </span>
                        </>
                      ) : (
                        <span className="w-10 text-right font-mono text-xs font-semibold tabular-nums text-[#EA4C23]">
                          {t.progress}%
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

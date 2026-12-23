import { LayersIcon } from "lucide-react";
import { type ComponentType, useState } from "react";
import { cn } from "../lib/utils";
import type { DesignPageProps } from "./index";
import { GraphiteApp } from "./videox/GraphiteApp";
import { ConceptMint } from "./videox/ConceptMint";
import { ConceptMono } from "./videox/ConceptMono";
import { ConceptNative } from "./videox/ConceptNative";

interface Concept {
  id: string;
  name: string;
  hint: string;
  swatches: readonly string[];
  backdrop: string;
  component: ComponentType;
}

function GraphiteDark() {
  return <GraphiteApp theme="dark" />;
}

const CONCEPTS: readonly [Concept, ...Concept[]] = [
  {
    id: "native",
    name: "A · 原生浅色",
    hint: "访达式侧栏 + 列表 + 右侧检查器，系统蓝",
    swatches: ["#FFFFFF", "#F3F3F5", "#007AFF"],
    backdrop: "bg-[linear-gradient(160deg,#C9D3E0,#E6E1DA)]",
    component: ConceptNative,
  },
  {
    id: "graphite",
    name: "B · 石墨冰蓝",
    hint: "命令栏 + 分组列表 + 快捷键，键盘优先",
    swatches: ["#0E0F11", "#1B1C20", "#7CC4FF"],
    backdrop: "bg-[#050506]",
    component: GraphiteDark,
  },
  {
    id: "mint",
    name: "C · 薄荷清新",
    hint: "大输入框 + 封面网格 + 阅读式双语字幕稿",
    swatches: ["#FFFFFF", "#E3F5F0", "#0E9F87"],
    backdrop: "bg-[#DDE5E2]",
    component: ConceptMint,
  },
  {
    id: "mono",
    name: "D · 黑白荧光",
    hint: "网格分栏 + 块状进度 + 荧光黄绿，高对比",
    swatches: ["#F2F2EE", "#0A0A0A", "#D7FF3D"],
    backdrop: "bg-[#D8D8D2]",
    component: ConceptMono,
  },
];

export function VideoXRedesignPage({ onExitFullBleed }: DesignPageProps) {
  const [activeId, setActiveId] = useState(CONCEPTS[0].id);
  const active = CONCEPTS.find((c) => c.id === activeId) ?? CONCEPTS[0];
  const Active = active.component;

  return (
    <div className="flex h-screen flex-col bg-[#18181A] text-[#EDEDED]">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-white/[0.08] px-4">
        <span className="mr-3 text-[13px] font-medium">VideoX 重新设计 · 4 套方案</span>
        {CONCEPTS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setActiveId(c.id)}
            className={cn(
              "flex h-9 items-center gap-2 rounded-lg px-3 text-left transition-colors",
              c.id === activeId ? "bg-white/[0.1]" : "hover:bg-white/[0.05]",
            )}
          >
            <span className="flex -space-x-1">
              {c.swatches.map((s) => (
                <span
                  key={s}
                  className="size-3.5 rounded-full ring-1 ring-black/40"
                  style={{ background: s }}
                />
              ))}
            </span>
            <span className="text-[13px]">{c.name}</span>
          </button>
        ))}
        <span className="ml-3 hidden truncate text-[12px] text-white/45 xl:block">
          {active.hint}
        </span>
        {onExitFullBleed ? (
          <button
            type="button"
            onClick={onExitFullBleed}
            className="ml-auto flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] text-white/60 hover:bg-white/[0.06] hover:text-white"
          >
            <LayersIcon className="size-3.5" />
            组件库
          </button>
        ) : null}
      </header>
      <main className={cn("min-h-0 flex-1 p-6", active.backdrop)}>
        <div className="mx-auto h-full max-w-[1280px]">
          <Active key={active.id} />
        </div>
      </main>
    </div>
  );
}

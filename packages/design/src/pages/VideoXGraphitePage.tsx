import { LayersIcon, MoonIcon, SunIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "../lib/utils";
import type { DesignPageProps } from "./index";
import { GraphiteApp, type GraphiteTheme } from "./videox/GraphiteApp";

export function VideoXGraphitePage({ onExitFullBleed }: DesignPageProps) {
  const [theme, setTheme] = useState<GraphiteTheme>("light");
  const dark = theme === "dark";

  return (
    <div
      className={cn(
        "flex h-screen flex-col",
        dark ? "bg-[#050506] text-[#EDEDED]" : "bg-[#E4E7EC] text-[#15171C]",
      )}
    >
      <header
        className={cn(
          "flex h-12 shrink-0 items-center gap-3 border-b px-4 text-[13px]",
          dark ? "border-white/[0.08]" : "border-black/[0.08]",
        )}
      >
        <span className="font-medium">VideoX · 石墨冰蓝</span>
        <span className={dark ? "text-white/45" : "text-black/45"}>
          侧栏三个板块 + 顶部添加链接 + 列表 / 详情
        </span>
        <div
          className={cn(
            "ml-auto flex rounded-lg p-0.5",
            dark ? "bg-white/[0.06]" : "bg-black/[0.06]",
          )}
        >
          {(
            [
              { id: "light", label: "浅色", icon: SunIcon },
              { id: "dark", label: "深色", icon: MoonIcon },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                className={cn(
                  "flex h-7 items-center gap-1.5 rounded-md px-3",
                  theme === t.id
                    ? dark
                      ? "bg-white/[0.12]"
                      : "bg-white shadow-xs"
                    : "opacity-60 hover:opacity-100",
                )}
              >
                <Icon className="size-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
        {onExitFullBleed ? (
          <button
            type="button"
            onClick={onExitFullBleed}
            className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 opacity-60 hover:opacity-100"
          >
            <LayersIcon className="size-3.5" />
            组件库
          </button>
        ) : null}
      </header>
      <main className="min-h-0 flex-1 p-6">
        <div className="mx-auto h-full max-w-[1280px]">
          <GraphiteApp theme={theme} />
        </div>
      </main>
    </div>
  );
}

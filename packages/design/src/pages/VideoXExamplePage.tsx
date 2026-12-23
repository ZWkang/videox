import { LayersIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "../lib/utils";
import type { DesignPageProps } from "./index";
import { VideoXApp } from "./videox/app/app";
import type { LookMode } from "./videox/app/look";

const VERSIONS: readonly [
  { id: LookMode; name: string; hint: string },
  ...{ id: LookMode; name: string; hint: string }[],
] = [
  { id: "dark", name: "方案 A · 深色", hint: "石墨灰 + 冰蓝" },
  { id: "light", name: "方案 A · 浅色", hint: "白底 + 冰蓝" },
];

export function VideoXExamplePage({ onExitFullBleed }: DesignPageProps) {
  const [id, setId] = useState(VERSIONS[0].id);
  const version = VERSIONS.find((v) => v.id === id) ?? VERSIONS[0];

  return (
    <div
      className={cn(
        "flex h-screen flex-col",
        version.id === "dark" ? "bg-[#0B0B0C]" : "bg-[#C9CBD1]",
      )}
    >
      <div className="flex h-11 shrink-0 items-center gap-1 bg-[#0B0B0C] px-4">
        {VERSIONS.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => setId(v.id)}
            className={cn(
              "h-7 rounded-md px-3 text-[12.5px]",
              v.id === id ? "bg-white/[0.14] text-white" : "text-white/55 hover:text-white/85",
            )}
          >
            {v.name}
          </button>
        ))}
        <span className="ml-3 truncate text-[12px] text-white/45">{version.hint}</span>
        {onExitFullBleed ? (
          <button
            type="button"
            onClick={onExitFullBleed}
            className="ml-auto flex h-7 shrink-0 items-center gap-1.5 px-2 text-[12px] text-white/50 hover:text-white"
          >
            <LayersIcon className="size-3.5" />
            组件库
          </button>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 p-5">
        <VideoXApp mode={version.id} />
      </div>
    </div>
  );
}

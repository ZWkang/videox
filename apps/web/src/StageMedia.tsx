import { useEffect, useRef } from "react";
import type { ShotId } from "./copy";

export type StageMediaId = ShotId | "pip";

interface StageLayerDef {
  readonly id: StageMediaId;
  readonly kind: "video" | "image";
  readonly src: string;
  readonly poster?: string;
}

const STAGE_LAYERS: readonly StageLayerDef[] = [
  {
    id: "theater",
    kind: "video",
    src: "./media/hero-theater.mp4",
    poster: "./media/hero-theater.png",
  },
  {
    id: "downloads",
    kind: "video",
    src: "./media/demo-download.mp4",
    poster: "./media/demo-download.png",
  },
  {
    id: "pip",
    kind: "video",
    src: "./media/demo-pip.mp4",
    poster: "./media/demo-pip.png",
  },
  {
    id: "library",
    kind: "image",
    src: "./screenshots/library.png",
  },
];

/**
 * Pre-mounted, fixed-aspect-ratio (16:10) GPU crossfade stage.
 * Prevents height jumps (1920x800 vs 1600x1000) and eliminates blank/white decode flashes on tab switch.
 */
export function StageMedia({
  shot,
  alt,
  className = "",
}: {
  readonly shot: StageMediaId;
  readonly alt: string;
  readonly className?: string;
}) {
  const videoRefs = useRef<Partial<Record<StageMediaId, HTMLVideoElement | null>>>({});

  useEffect(() => {
    for (const layer of STAGE_LAYERS) {
      if (layer.kind !== "video") continue;
      const el = videoRefs.current[layer.id];
      if (!el) continue;
      if (layer.id === shot) {
        void el.play().catch(() => undefined);
      } else {
        el.pause();
      }
    }
  }, [shot]);

  return (
    <div
      className={`relative aspect-[16/10] w-full overflow-hidden bg-[#0D0F14] select-none ${className}`}
    >
      {STAGE_LAYERS.map((layer) => {
        const active = layer.id === shot;
        return (
          <div
            key={layer.id}
            aria-hidden={!active}
            className={`absolute inset-0 flex items-center justify-center bg-[#0D0F14] transition-[opacity,transform] duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[opacity,transform] ${
              active
                ? "z-10 scale-100 opacity-100"
                : "pointer-events-none z-0 scale-[0.992] opacity-0"
            }`}
          >
            {layer.kind === "video" ? (
              <video
                ref={(el) => {
                  videoRefs.current[layer.id] = el;
                }}
                src={layer.src}
                poster={layer.poster}
                preload="auto"
                autoPlay={active}
                loop
                muted
                playsInline
                aria-label={active ? alt : undefined}
                className="max-h-full w-full object-contain"
              />
            ) : (
              <img
                src={layer.src}
                alt={active ? alt : ""}
                decoding="async"
                className="h-full w-full object-cover"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

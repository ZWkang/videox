import type { SubtitleCue, SubtitleStyle } from "@snap/core";
import { CAPTION_FONTS, type CaptionFont } from "@snap/design/pages/videox/app/kit";
import { type CSSProperties, type RefObject, useEffect, useState } from "react";
import { cn } from "../../../../../../packages/design/src/lib/utils";

const REF_WIDTH = 720;
const REF_HEIGHT = 405;

export interface AdaptiveSubtitleMetrics {
  scale: number;
  zhFontSize: number;
  enFontSize: number;
  paddingX: number;
}

export function computeAdaptiveSubtitleMetrics(
  containerWidth: number,
  containerHeight: number,
  style: Pick<SubtitleStyle, "size" | "enScale">,
): AdaptiveSubtitleMetrics {
  const valid =
    Number.isFinite(containerWidth) &&
    Number.isFinite(containerHeight) &&
    containerWidth > 0 &&
    containerHeight > 0;
  const rawScale = valid ? Math.min(containerWidth / REF_WIDTH, containerHeight / REF_HEIGHT) : 1;
  const scale = Math.min(2.2, Math.max(0.48, rawScale));
  const zhFontSize = Math.max(11, Math.round(style.size * scale));
  const enFontSize = Math.max(9, Math.round((style.size * style.enScale * scale) / 100));
  const paddingX = valid ? Math.max(12, Math.min(80, Math.round(containerWidth * 0.055))) : 40;
  return { scale, zhFontSize, enFontSize, paddingX };
}

export function resolveCaptionFontFamily(font: string): string {
  if (font in CAPTION_FONTS) return CAPTION_FONTS[font as CaptionFont];
  const matched = (Object.keys(CAPTION_FONTS) as CaptionFont[]).find((key) =>
    CAPTION_FONTS[key].includes(font),
  );
  return matched ? CAPTION_FONTS[matched] : font || CAPTION_FONTS["宋体"];
}

export function useContainerSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ width: REF_WIDTH, height: REF_HEIGHT });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize((prev) =>
          Math.abs(prev.width - rect.width) < 1 && Math.abs(prev.height - rect.height) < 1
            ? prev
            : { width: rect.width, height: rect.height },
        );
      }
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return size;
}

export function SubtitleOverlay({
  cue,
  style,
  containerWidth,
  containerHeight,
  bottomOffsetPx = 0,
}: {
  cue?: SubtitleCue;
  style: SubtitleStyle;
  containerWidth: number;
  containerHeight: number;
  bottomOffsetPx?: number;
}) {
  if (!cue) return null;

  const metrics = computeAdaptiveSubtitleMetrics(containerWidth, containerHeight, style);
  const zhStyle: CSSProperties = {
    fontFamily: resolveCaptionFontFamily(style.font),
    color: style.color,
    fontSize: `${metrics.zhFontSize}px`,
    textShadow:
      style.backdrop === "阴影" ? "0 1px 4px rgba(0,0,0,0.92), 0 0 1px rgba(0,0,0,0.9)" : "none",
  };

  return (
    <div
      className="pointer-events-none absolute inset-x-0 flex flex-col items-center text-center transition-[bottom] duration-150"
      style={{
        bottom:
          bottomOffsetPx > 0
            ? `calc(${style.margin}% + ${bottomOffsetPx}px)`
            : `${style.margin}%`,
        paddingLeft: `${metrics.paddingX}px`,
        paddingRight: `${metrics.paddingX}px`,
        flexDirection: style.zhFirst ? "column" : "column-reverse",
      }}
    >
      {style.display !== "仅原文" && cue.zh ? (
        <p
          style={zhStyle}
          className={cn(
            "max-w-full leading-snug break-words",
            style.backdrop === "底条" &&
              "rounded-[4px] bg-black/65 px-2.5 py-0.5 backdrop-blur-xs",
          )}
        >
          {cue.zh}
        </p>
      ) : null}
      {style.display !== "仅中文" && cue.en ? (
        <p
          className={cn(
            "my-1 max-w-full break-words text-white",
            style.backdrop === "底条" &&
              "rounded-[4px] bg-black/65 px-2.5 py-0.5 backdrop-blur-xs",
            style.backdrop === "阴影" && "[text-shadow:0_1px_4px_rgba(0,0,0,0.92)]",
          )}
          style={{
            fontSize: `${metrics.enFontSize}px`,
            opacity: style.enOpacity / 100,
          }}
        >
          {cue.en}
        </p>
      ) : null}
    </div>
  );
}

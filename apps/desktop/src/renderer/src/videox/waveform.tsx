import { useId, useMemo } from "react";
import type { SubtitleCue as Cue } from "@snap/core";
import { cn } from "../../../../../../packages/design/src/lib/utils";
function wavePath(env: readonly number[]) {
  const w = 1000;
  const mid = 50;
  const top = env.map(
    (a, i) => `${((i / (env.length - 1)) * w).toFixed(1)},${(mid - a * 44).toFixed(1)}`,
  );
  const bottom = env
    .map((a, i) => `${((i / (env.length - 1)) * w).toFixed(1)},${(mid + a * 44).toFixed(1)}`)
    .toReversed();
  return `M${top.join("L")}L${bottom.join("L")}Z`;
}

export function Waveform({
  cues,
  current,
  onSeek,
  duration,
  position,
  peaks,
}: {
  cues: Cue[];
  current: number;
  onSeek: (time: number) => void;
  duration: number;
  position: number;
  peaks: number[];
}) {
  const clipId = useId();
  const d = useMemo(() => (peaks.length ? wavePath(peaks) : ""), [peaks]);
  const pct = (sec: number) => Math.min(100, (sec / duration) * 100);
  const head = pct(position);
  return (
    <div className="relative overflow-hidden select-none">
      <div className="relative h-[16px]">
        {Array.from({ length: 10 }, (_, i) => {
          const sec = Math.floor((duration * i) / 10);
          return (
            <span
              key={i}
              className="absolute bottom-0 border-l border-(--track) pl-1 text-[10px] text-(--fg)/45 tabular-nums"
              style={{ left: i * 10 + "%" }}
            >
              {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")}
            </span>
          );
        })}
      </div>
      <div className="relative h-[48px] overflow-hidden rounded-(--r-sm) bg-(--well)">
        <input
          type="range"
          aria-label="播放进度"
          min={0}
          max={duration}
          step="any"
          value={position}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="absolute inset-0 z-10 size-full cursor-pointer opacity-0"
        />
        {/* Only the selected cue gets a soft tint band; others stay borderless */}
        {cues.map((c, i) => {
          const left = pct(c.start);
          const width = pct(c.end) - left;
          const isCurrent = i === current;
          return (
            <button
              key={c.id}
              type="button"
              aria-label={`跳到第 ${c.id} 句`}
              onClick={() => onSeek(c.start)}
              className={cn(
                "absolute inset-y-0 transition-colors outline-none",
                isCurrent ? "bg-(--sel)" : "hover:bg-(--fg)/[0.04]",
              )}
              style={{ left: `${left}%`, width: `${width}%` }}
            />
          );
        })}

        <svg
          viewBox="0 0 1000 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 size-full"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={`${clipId}-played`}>
              <rect x="0" y="0" width={head * 10} height="100" />
            </clipPath>
            <clipPath id={`${clipId}-rest`}>
              <rect x={head * 10} y="0" width={1000 - head * 10} height="100" />
            </clipPath>
          </defs>
          <line
            x1="0"
            y1="50"
            x2="1000"
            y2="50"
            stroke="var(--track)"
            strokeOpacity="0.45"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
          <path d={d} fill="var(--wave)" clipPath={`url(#${clipId}-rest)`} />
          <path d={d} fill="var(--wave-played)" clipPath={`url(#${clipId}-played)`} />
        </svg>

        {/* Playhead */}
        <span
          className="pointer-events-none absolute inset-y-0 w-px bg-(--playhead)"
          style={{ left: `${head}%` }}
        />
      </div>

      {/* Slim cue-status strip underneath — separated from waveform so nothing collides */}
      <div className="relative mt-[5px] h-[4px] overflow-hidden">
        {cues.map((c, i) => {
          const left = pct(c.start);
          const width = Math.max(0.4, pct(c.end) - left - 0.15);
          const isCurrent = i === current;
          return (
            <button
              key={c.id}
              type="button"
              aria-label={`第 ${c.id} 句`}
              onClick={() => onSeek(c.start)}
              className={cn(
                "absolute inset-y-0 rounded-full transition-colors",
                isCurrent
                  ? "bg-(--accent-strong)"
                  : c.status === "reviewed"
                    ? "bg-(--ok)/75"
                    : c.status === "writing"
                      ? "bg-(--accent)/65"
                      : c.status === "machine"
                        ? "bg-(--fg)/20 hover:bg-(--fg)/35"
                        : "bg-(--fg)/[0.08] hover:bg-(--fg)/20",
              )}
              style={{ left: `${left}%`, width: `${width}%` }}
            />
          );
        })}
      </div>

      {/* Playhead top marker */}
      <span
        className="pointer-events-none absolute top-[11px] size-0 -translate-x-1/2 border-x-[4px] border-t-[5px] border-x-transparent border-t-(--playhead)"
        style={{ left: `${head}%` }}
      />
    </div>
  );
}

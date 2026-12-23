import { useId, useMemo } from "react";
import { cn } from "../../../lib/utils";
import type { Cue } from "./data";

const WINDOW_START = 11 * 60 + 30; // 11:30
const WINDOW_END = 12 * 60 + 50; // 12:50
const SPAN = WINDOW_END - WINDOW_START;
const SAMPLES = 520;

function toSec(t: string) {
  const [m = "0", s = "0"] = t.split(":");
  return Number(m) * 60 + Number(s);
}

const pct = (sec: number) => ((sec - WINDOW_START) / SPAN) * 100;

function noise(i: number) {
  const v = Math.sin(i * 12.9898) * 43758.5453;
  return v - Math.floor(v);
}

/** Speech-shaped amplitudes: loud inside subtitle ranges, near-silent in the gaps. */
function buildEnvelope(cues: readonly Cue[]) {
  const ranges = cues.map((c) => [toSec(c.start), toSec(c.end)] as const);
  return Array.from({ length: SAMPLES }, (_, i) => {
    const t = WINDOW_START + (i / (SAMPLES - 1)) * SPAN;
    const range = ranges.find(([a, b]) => t >= a && t <= b);
    if (!range) return 0.025 + noise(i) * 0.03;
    const [a, b] = range;
    const edge = Math.min(1, (t - a) / 0.35, (b - t) / 0.35);
    const syllable = Math.abs(Math.sin(t * 7.3 + a)) * (0.65 + 0.35 * Math.sin(t * 1.7));
    return Math.max(0.05, edge * (0.16 + 0.62 * syllable + noise(i) * 0.18));
  });
}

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

const TICKS = Array.from({ length: SPAN / 5 + 1 }, (_, i) => WINDOW_START + i * 5);

const formatTick = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

export function Waveform({
  cues,
  current,
  onSeek,
}: {
  cues: readonly Cue[];
  current: number;
  onSeek: (index: number) => void;
}) {
  const clipId = useId();
  const env = useMemo(() => buildEnvelope(cues), [cues]);
  const d = useMemo(() => wavePath(env), [env]);
  const cue = cues[current];
  const head = cue ? pct(toSec(cue.start) + 1.2) : 0;

  return (
    <div className="relative select-none">
      {/* Quiet time ruler */}
      <div className="relative h-[16px]">
        {TICKS.map((t) => (
          <span key={t} className="absolute bottom-0" style={{ left: `${pct(t)}%` }}>
            <span
              className={cn(
                "block w-px",
                t % 10 === 0 ? "h-[5px] bg-(--fg)/20" : "h-[3px] bg-(--fg)/12",
              )}
            />
            {t % 10 === 0 ? (
              <span className="absolute bottom-[5px] left-1 text-[10px] whitespace-nowrap text-(--fg)/35 tabular-nums">
                {formatTick(t)}
              </span>
            ) : null}
          </span>
        ))}
      </div>

      {/* Uncluttered audio waveform + subtle current-cue highlight */}
      <div className="relative h-[48px] overflow-hidden rounded-(--r-sm) bg-(--well)">
        {/* Only the selected cue gets a soft tint band; others stay borderless */}
        {cues.map((c, i) => {
          const left = pct(toSec(c.start));
          const width = pct(toSec(c.end)) - left;
          const isCurrent = i === current;
          return (
            <button
              key={c.id}
              type="button"
              aria-label={`跳到第 ${c.id} 句`}
              onClick={() => onSeek(i)}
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
          const left = pct(toSec(c.start));
          const width = Math.max(0.4, pct(toSec(c.end)) - left - 0.15);
          const isCurrent = i === current;
          return (
            <button
              key={c.id}
              type="button"
              aria-label={`第 ${c.id} 句`}
              onClick={() => onSeek(i)}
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

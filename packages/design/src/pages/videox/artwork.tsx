import { cn } from "../../lib/utils";

export type SceneId = "keynote" | "braun" | "tokenizer" | "kyoto" | "blender";

/**
 * Cinema-grade procedural frame artwork — realistic Keynote / Film / Technical / Craft frames
 * instead of cartoonish flat triangle boxes.
 */
export function MediaFrameArtwork({
  scene,
  compact = false,
  className,
}: {
  scene: SceneId;
  compact?: boolean;
  className?: string;
}) {
  if (scene === "keynote") {
    return (
      <div className={cn("relative overflow-hidden select-none bg-[#0D0E12]", className)}>
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 75% 65% at 50% 34%, rgba(235,176,84,0.22) 0%, rgba(42,46,64,0.36) 44%, rgba(11,12,16,0.96) 100%)",
          }}
        />
        {/* Subtle studio architecture grid & horizon light */}
        <div
          className="absolute inset-x-0 bottom-0 h-[36%]"
          style={{
            background:
              "linear-gradient(180deg, rgba(255,220,165,0.06) 0%, rgba(10,11,14,0.92) 38%)",
            borderTop: "1px solid rgba(255,228,184,0.12)",
          }}
        />
        {/* Minimalist Keynote stage graphic: spring physics curve + Bezier handles */}
        <svg viewBox="0 0 640 360" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="vx-curve-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F5E6CC" stopOpacity="0.25" />
              <stop offset="48%" stopColor="#F0B556" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#FFF4E0" stopOpacity="0.4" />
            </linearGradient>
            <radialGradient id="vx-stage-glow" cx="50%" cy="42%" r="36%">
              <stop offset="0%" stopColor="#F0B556" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#F0B556" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="640" height="360" fill="url(#vx-stage-glow)" />
          {/* Precision studio rule lines */}
          <line x1="72" y1="84" x2="568" y2="84" stroke="rgba(255,244,224,0.06)" />
          <line x1="72" y1="154" x2="568" y2="154" stroke="rgba(255,244,224,0.08)" />
          <line x1="72" y1="224" x2="568" y2="224" stroke="rgba(255,244,224,0.06)" />
          <line x1="184" y1="54" x2="184" y2="246" stroke="rgba(255,244,224,0.05)" />
          <line x1="320" y1="54" x2="320" y2="246" stroke="rgba(255,244,224,0.07)" />
          <line x1="456" y1="54" x2="456" y2="246" stroke="rgba(255,244,224,0.05)" />

          {/* Damped harmonic spring wave */}
          <path
            d="M 88 216 C 148 216, 170 76, 226 106 C 266 128, 286 184, 332 146 C 368 118, 392 166, 434 149 C 470 136, 504 156, 554 152"
            fill="none"
            stroke="url(#vx-curve-stroke)"
            strokeWidth={compact ? 3 : 2.5}
            strokeLinecap="round"
          />
          {/* Tangent control line */}
          <line
            x1="158"
            y1="106"
            x2="288"
            y2="106"
            stroke="rgba(240,181,86,0.45)"
            strokeDasharray="4 4"
          />
          <circle cx="226" cy="106" r="5" fill="#F0B556" />
          <circle cx="226" cy="106" r="12" fill="none" stroke="rgba(240,181,86,0.32)" />
          <circle cx="332" cy="146" r="3.5" fill="#F6EFE2" fillOpacity="0.85" />
          <circle cx="434" cy="149" r="3" fill="#F6EFE2" fillOpacity="0.55" />
        </svg>

        {!compact && (
          <div className="pointer-events-none absolute top-4 left-5 flex items-center gap-3 font-mono text-[10px] tracking-wide text-[#E8DFCE]/55">
            <span>SPRING( ζ = 0.72, ω = 18.4 )</span>
            <span className="opacity-40">·</span>
            <span>60 FPS · 4K HDR</span>
          </div>
        )}
      </div>
    );
  }

  if (scene === "braun") {
    return (
      <div className={cn("relative overflow-hidden select-none bg-[#1B1917]", className)}>
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 28% 30%, rgba(236,225,206,0.16) 0%, rgba(26,24,22,0.96) 72%)",
          }}
        />
        <svg viewBox="0 0 640 360" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {/* Dieter Rams inspired Braun TP1 / T3 speaker perforations & dial */}
          <rect x="116" y="66" width="408" height="228" rx="14" fill="#EAE5DC" fillOpacity="0.92" />
          <rect x="130" y="80" width="236" height="200" rx="6" fill="#D8D2C6" />
          {/* Speaker dot matrix */}
          {[0, 1, 2, 3, 4, 5, 6].map((row) =>
            [0, 1, 2, 3, 4, 5, 6, 7, 8].map((col) => (
              <circle
                key={`${row}-${col}`}
                cx={152 + col * 24}
                cy={102 + row * 26}
                r="3.2"
                fill="#292623"
                fillOpacity="0.72"
              />
            )),
          )}
          {/* Precision tuner dial */}
          <circle cx="444" cy="156" r="46" fill="#23211F" />
          <circle cx="444" cy="156" r="34" fill="#322F2C" />
          <line
            x1="444"
            y1="156"
            x2="466"
            y2="132"
            stroke="#E5A03D"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Hardware toggle pills */}
          <rect x="394" y="230" width="38" height="14" rx="3" fill="#292623" />
          <rect x="442" y="230" width="38" height="14" rx="3" fill="#D95338" />
        </svg>
      </div>
    );
  }

  if (scene === "tokenizer") {
    return (
      <div className={cn("relative overflow-hidden select-none bg-[#0D1016]", className)}>
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 80% 70% at 72% 28%, rgba(86,158,236,0.18) 0%, rgba(13,16,22,0.98) 70%)",
          }}
        />
        <svg viewBox="0 0 640 360" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {/* Clean token block diagram */}
          <rect
            x="64"
            y="88"
            width="118"
            height="44"
            rx="8"
            fill="rgba(229,160,61,0.18)"
            stroke="rgba(229,160,61,0.5)"
          />
          <rect
            x="194"
            y="88"
            width="96"
            height="44"
            rx="8"
            fill="rgba(104,174,242,0.16)"
            stroke="rgba(104,174,242,0.45)"
          />
          <rect
            x="302"
            y="88"
            width="144"
            height="44"
            rx="8"
            fill="rgba(74,194,136,0.16)"
            stroke="rgba(74,194,136,0.45)"
          />
          <rect
            x="458"
            y="88"
            width="112"
            height="44"
            rx="8"
            fill="rgba(255,255,255,0.06)"
            stroke="rgba(255,255,255,0.18)"
          />
          {/* Attention connection arcs */}
          <path
            d="M 123 132 C 123 210, 374 210, 374 132"
            fill="none"
            stroke="rgba(229,160,61,0.45)"
            strokeWidth="2"
          />
          <path
            d="M 242 132 C 242 192, 514 192, 514 132"
            fill="none"
            stroke="rgba(104,174,242,0.4)"
            strokeWidth="2"
          />
          <rect
            x="64"
            y="232"
            width="506"
            height="48"
            rx="8"
            fill="rgba(255,255,255,0.035)"
            stroke="rgba(255,255,255,0.08)"
          />
          <rect x="82" y="250" width="148" height="12" rx="3" fill="rgba(255,255,255,0.22)" />
          <rect x="244" y="250" width="92" height="12" rx="3" fill="rgba(229,160,61,0.5)" />
          <rect x="350" y="250" width="180" height="12" rx="3" fill="rgba(255,255,255,0.12)" />
        </svg>
      </div>
    );
  }

  if (scene === "kyoto") {
    return (
      <div className={cn("relative overflow-hidden select-none bg-[#1B140E]", className)}>
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(135deg, rgba(168,112,62,0.34) 0%, rgba(38,26,18,0.92) 55%, rgba(16,12,9,0.98) 100%)",
          }}
        />
        <svg viewBox="0 0 640 360" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {/* Architectural shoji timber grid + sunlit shadow beam */}
          <polygon points="0,0 380,0 240,360 0,360" fill="rgba(246,204,142,0.09)" />
          <rect
            x="110"
            y="54"
            width="420"
            height="252"
            fill="none"
            stroke="rgba(240,210,168,0.24)"
            strokeWidth="3"
          />
          <line
            x1="250"
            y1="54"
            x2="250"
            y2="306"
            stroke="rgba(240,210,168,0.2)"
            strokeWidth="2.5"
          />
          <line
            x1="390"
            y1="54"
            x2="390"
            y2="306"
            stroke="rgba(240,210,168,0.2)"
            strokeWidth="2.5"
          />
          <line
            x1="110"
            y1="138"
            x2="530"
            y2="138"
            stroke="rgba(240,210,168,0.18)"
            strokeWidth="2"
          />
          <line
            x1="110"
            y1="222"
            x2="530"
            y2="222"
            stroke="rgba(240,210,168,0.18)"
            strokeWidth="2"
          />
          {/* Mortise joinery silhouette */}
          <path
            d="M 250 138 L 320 138 L 320 172 L 352 172 L 352 138 L 390 138 L 390 222 L 250 222 Z"
            fill="rgba(229,160,61,0.22)"
            stroke="rgba(244,210,158,0.45)"
            strokeWidth="2"
          />
        </svg>
      </div>
    );
  }

  return (
    <div className={cn("relative overflow-hidden select-none bg-[#121114]", className)}>
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 60% 44%, rgba(232,126,64,0.26) 0%, rgba(20,18,24,0.96) 68%)",
        }}
      />
      <svg viewBox="0 0 640 360" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <circle
          cx="348"
          cy="176"
          r="88"
          fill="none"
          stroke="rgba(242,188,128,0.34)"
          strokeWidth="1.5"
        />
        <ellipse
          cx="348"
          cy="176"
          rx="140"
          ry="44"
          fill="none"
          stroke="rgba(242,188,128,0.24)"
          strokeWidth="1.5"
        />
        <circle
          cx="348"
          cy="176"
          r="36"
          fill="rgba(232,146,72,0.28)"
          stroke="rgba(255,222,180,0.45)"
        />
      </svg>
    </div>
  );
}

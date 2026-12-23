export interface BoundsRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type PlayerBoundsMode = "standard" | "pip";

const STANDARD_MIN_W = 640;
const STANDARD_MAX_W = 1120;
const STANDARD_MIN_H = 420;
const STANDARD_MAX_H = 740;

const PIP_DEFAULT_W = 420;
const PIP_MIN_W = 280;
const PIP_MAX_W = 560;
const PIP_MIN_H = 168;
const PIP_MAX_H = 380;
const PIP_MARGIN = 24;

export function normalizeAspectRatio(width?: number, height?: number): number {
  if (!width || !height || !Number.isFinite(width) || !Number.isFinite(height) || height <= 0) {
    return 16 / 9;
  }
  const ratio = width / height;
  if (!Number.isFinite(ratio) || ratio <= 0) return 16 / 9;
  return Math.min(2.6, Math.max(0.45, ratio));
}

export function clampBoundsToWorkArea(bounds: BoundsRect, workArea: BoundsRect): BoundsRect {
  const width = Math.max(200, Math.min(Math.round(bounds.width), workArea.width));
  const height = Math.max(140, Math.min(Math.round(bounds.height), workArea.height));
  const minX = workArea.x;
  const maxX = workArea.x + Math.max(0, workArea.width - width);
  const minY = workArea.y;
  const maxY = workArea.y + Math.max(0, workArea.height - height);
  const x = Math.min(maxX, Math.max(minX, Math.round(bounds.x)));
  const y = Math.min(maxY, Math.max(minY, Math.round(bounds.y)));
  return { x, y, width, height };
}

export function computePlayerBounds(
  mode: PlayerBoundsMode,
  workArea: BoundsRect,
  aspectRatio: number,
): BoundsRect {
  const ratio = Math.min(2.6, Math.max(0.45, Number.isFinite(aspectRatio) ? aspectRatio : 16 / 9));

  if (mode === "pip") {
    const maxW = Math.min(PIP_MAX_W, Math.max(PIP_MIN_W, Math.round(workArea.width * 0.36)));
    const maxH = Math.min(PIP_MAX_H, Math.max(PIP_MIN_H, Math.round(workArea.height * 0.42)));
    let width = Math.min(maxW, Math.max(PIP_MIN_W, PIP_DEFAULT_W));
    let height = Math.round(width / ratio);
    if (height > maxH) {
      height = maxH;
      width = Math.round(height * ratio);
    }
    if (height < PIP_MIN_H) {
      height = PIP_MIN_H;
      width = Math.min(maxW, Math.max(PIP_MIN_W, Math.round(height * ratio)));
    }
    return clampBoundsToWorkArea(
      {
        x: workArea.x + workArea.width - width - PIP_MARGIN,
        y: workArea.y + workArea.height - height - PIP_MARGIN,
        width,
        height,
      },
      workArea,
    );
  }

  const maxW = Math.min(
    STANDARD_MAX_W,
    Math.max(STANDARD_MIN_W, Math.round(workArea.width * 0.72)),
  );
  const maxH = Math.min(
    STANDARD_MAX_H,
    Math.max(STANDARD_MIN_H, Math.round(workArea.height * 0.76)),
  );
  let width = maxW;
  let height = Math.round(width / ratio);
  if (height > maxH) {
    height = maxH;
    width = Math.round(height * ratio);
  }
  width = Math.min(maxW, Math.max(STANDARD_MIN_W, width));
  height = Math.min(maxH, Math.max(STANDARD_MIN_H, height));

  return clampBoundsToWorkArea(
    {
      x: workArea.x + Math.round((workArea.width - width) / 2),
      y: workArea.y + Math.round((workArea.height - height) / 2),
      width,
      height,
    },
    workArea,
  );
}

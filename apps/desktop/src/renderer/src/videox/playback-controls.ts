export const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2, 3] as const;

export function nextPlaybackSpeed(current: number): number {
  const idx = PLAYBACK_SPEEDS.indexOf(current as (typeof PLAYBACK_SPEEDS)[number]);
  return PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length] ?? 1;
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 100;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function resolveMuteToggle(
  volume: number,
  muted: boolean,
  lastVolume: number,
): { volume: number; muted: boolean; lastVolume: number } {
  const clamped = clampVolume(volume);
  const fallback = clampVolume(lastVolume);
  if (muted || clamped <= 0) {
    const restored = clamped > 0 ? clamped : fallback > 0 ? fallback : 100;
    return { volume: restored, muted: false, lastVolume: restored };
  }
  return { volume: clamped, muted: true, lastVolume: clamped };
}

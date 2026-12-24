import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clampVolume,
  nextPlaybackSpeed,
  PLAYBACK_SPEEDS,
  resolveMuteToggle,
} from "./playback-controls";

test("PLAYBACK_SPEEDS includes 3x and cycles back to 0.75x", () => {
  assert.deepEqual(PLAYBACK_SPEEDS, [0.75, 1, 1.25, 1.5, 2, 3]);
  assert.equal(nextPlaybackSpeed(2), 3);
  assert.equal(nextPlaybackSpeed(3), 0.75);
  assert.equal(nextPlaybackSpeed(99), 0.75);
});

test("clampVolume clamps and rounds finite values and falls back on NaN", () => {
  assert.equal(clampVolume(-10), 0);
  assert.equal(clampVolume(64.6), 65);
  assert.equal(clampVolume(140), 100);
  assert.equal(clampVolume(Number.NaN), 100);
});

test("resolveMuteToggle preserves and restores volume even after dragging slider to 0", () => {
  const mutedFrom75 = resolveMuteToggle(75, false, 100);
  assert.deepEqual(mutedFrom75, { volume: 75, muted: true, lastVolume: 75 });

  const unmuted = resolveMuteToggle(mutedFrom75.volume, mutedFrom75.muted, mutedFrom75.lastVolume);
  assert.deepEqual(unmuted, { volume: 75, muted: false, lastVolume: 75 });

  const restoredFromZero = resolveMuteToggle(0, true, 60);
  assert.deepEqual(restoredFromZero, { volume: 60, muted: false, lastVolume: 60 });

  const restoredWithoutHistory = resolveMuteToggle(0, true, 0);
  assert.deepEqual(restoredWithoutHistory, { volume: 100, muted: false, lastVolume: 100 });
});

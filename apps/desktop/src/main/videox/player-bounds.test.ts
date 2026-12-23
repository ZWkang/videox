import assert from "node:assert/strict";
import { test } from "node:test";
import { clampBoundsToWorkArea, computePlayerBounds, normalizeAspectRatio } from "./player-bounds";

const WORK_AREA = { x: 0, y: 25, width: 1440, height: 875 };

test("normalizeAspectRatio clamps extreme ratios and falls back to 16:9", () => {
  assert.equal(normalizeAspectRatio(1920, 1080), 16 / 9);
  assert.equal(normalizeAspectRatio(undefined, 1080), 16 / 9);
  assert.equal(normalizeAspectRatio(100, 0), 16 / 9);
  assert.equal(normalizeAspectRatio(100, 1000), 0.45);
  assert.equal(normalizeAspectRatio(5000, 1000), 2.6);
});

test("computePlayerBounds centers standard player inside workArea", () => {
  const b = computePlayerBounds("standard", WORK_AREA, 16 / 9);
  assert.ok(b.width >= 640 && b.width <= 1120);
  assert.ok(b.height >= 420 && b.height <= 740);
  assert.ok(b.x >= WORK_AREA.x && b.x + b.width <= WORK_AREA.x + WORK_AREA.width);
  assert.ok(b.y >= WORK_AREA.y && b.y + b.height <= WORK_AREA.y + WORK_AREA.height);
});

test("computePlayerBounds anchors PiP player to bottom-right within workArea", () => {
  const b = computePlayerBounds("pip", WORK_AREA, 16 / 9);
  assert.ok(b.width >= 280 && b.width <= 560);
  assert.ok(b.height >= 168 && b.height <= 380);
  assert.equal(b.x + b.width, WORK_AREA.x + WORK_AREA.width - 24);
  assert.equal(b.y + b.height, WORK_AREA.y + WORK_AREA.height - 24);
});

test("clampBoundsToWorkArea keeps offscreen or oversized windows inside display workArea", () => {
  const clamped = clampBoundsToWorkArea({ x: 2000, y: -50, width: 2000, height: 1200 }, WORK_AREA);
  assert.deepEqual(clamped, {
    x: WORK_AREA.x,
    y: WORK_AREA.y,
    width: WORK_AREA.width,
    height: WORK_AREA.height,
  });
});

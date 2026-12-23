import assert from "node:assert/strict";
import { test } from "node:test";
import { computeAdaptiveSubtitleMetrics, resolveCaptionFontFamily } from "./subtitle-overlay";

test("computeAdaptiveSubtitleMetrics scales proportionally and clamps extremes", () => {
  const base = computeAdaptiveSubtitleMetrics(720, 405, { size: 26, enScale: 55 });
  assert.equal(base.scale, 1);
  assert.equal(base.zhFontSize, 26);
  assert.equal(base.enFontSize, 14);

  const pip = computeAdaptiveSubtitleMetrics(320, 180, { size: 26, enScale: 55 });
  assert.ok(pip.scale >= 0.48 && pip.scale < 0.6);
  assert.ok(pip.zhFontSize >= 11 && pip.zhFontSize < base.zhFontSize);
  assert.ok(pip.enFontSize >= 9 && pip.enFontSize < base.enFontSize);

  const fullscreen = computeAdaptiveSubtitleMetrics(2560, 1440, { size: 26, enScale: 55 });
  assert.equal(fullscreen.scale, 2.2);
  assert.equal(fullscreen.zhFontSize, Math.round(26 * 2.2));
});

test("computeAdaptiveSubtitleMetrics falls back safely on invalid dimensions", () => {
  const fallback = computeAdaptiveSubtitleMetrics(0, Number.NaN, { size: 24, enScale: 50 });
  assert.equal(fallback.scale, 1);
  assert.equal(fallback.zhFontSize, 24);
  assert.equal(fallback.enFontSize, 12);
});

test("resolveCaptionFontFamily maps preset labels and raw font names", () => {
  assert.ok(resolveCaptionFontFamily("宋体").includes("Songti SC"));
  assert.ok(resolveCaptionFontFamily("PingFang SC").includes("PingFang SC"));
  assert.equal(resolveCaptionFontFamily("CustomFont"), "CustomFont");
});

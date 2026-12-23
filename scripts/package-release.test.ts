import { describe, expect, test } from "bun:test";
import { buildReleaseArtifactName, normalizeReleaseVersion } from "./package-release";

describe("package-release helpers", () => {
  test("normalizes semver tags and strips leading v", () => {
    expect(normalizeReleaseVersion("v0.2.0")).toBe("0.2.0");
    expect(normalizeReleaseVersion("V1.4.2-beta.1")).toBe("1.4.2-beta.1");
    expect(normalizeReleaseVersion("0.3.1")).toBe("0.3.1");
    expect(normalizeReleaseVersion("invalid-tag")).toMatch(/^\d+\.\d+\.\d+/);
  });

  test("formats platform artifact names consistently", () => {
    expect(
      buildReleaseArtifactName({
        version: "0.2.0",
        platform: "darwin",
        arch: "arm64",
        ext: "dmg",
      }),
    ).toBe("VideoX-0.2.0-macos-arm64.dmg");
    expect(
      buildReleaseArtifactName({
        version: "0.2.0",
        platform: "darwin",
        arch: "arm64",
        ext: "zip",
      }),
    ).toBe("VideoX-0.2.0-macos-arm64.zip");
    expect(
      buildReleaseArtifactName({
        version: "0.2.0",
        platform: "win32",
        arch: "x64",
        ext: "zip",
      }),
    ).toBe("VideoX-0.2.0-windows-x64.zip");
  });
});

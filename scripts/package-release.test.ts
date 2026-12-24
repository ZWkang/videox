import { describe, expect, test } from "bun:test";
import {
  buildNsisInstallerScript,
  buildReleaseArtifactName,
  normalizeReleaseVersion,
  toWindowsViProductVersion,
} from "./package-release";
import { renderVideoXIco } from "./videox-icon";

describe("package-release helpers", () => {
  test("normalizes semver tags and strips leading v", () => {
    expect(normalizeReleaseVersion("v0.2.0")).toBe("0.2.0");
    expect(normalizeReleaseVersion("V1.4.2-beta.1")).toBe("1.4.2-beta.1");
    expect(normalizeReleaseVersion("0.3.1")).toBe("0.3.1");
    expect(normalizeReleaseVersion("invalid-tag")).toMatch(/^\d+\.\d+\.\d+/);
  });

  test("formats platform artifact names consistently (including Windows setup.exe and zip)", () => {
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
        ext: "exe",
      }),
    ).toBe("VideoX-0.2.0-windows-x64-setup.exe");
    expect(
      buildReleaseArtifactName({
        version: "0.2.0",
        platform: "win32",
        arch: "x64",
        ext: "zip",
      }),
    ).toBe("VideoX-0.2.0-windows-x64.zip");
  });

  test("builds valid 4-part Windows VIProductVersion and NSIS installer script", () => {
    expect(toWindowsViProductVersion("v0.1.0")).toBe("0.1.0.0");
    expect(toWindowsViProductVersion("1.4.2-beta.1")).toBe("1.4.2.0");

    const script = buildNsisInstallerScript({
      version: "0.1.0",
      sourceDir: "C:\\build\\VideoX-win32-x64",
      outputExePath: "C:\\build\\release\\VideoX-0.1.0-windows-x64-setup.exe",
      iconPath: "C:\\build\\VideoX-win32-x64\\VideoX.ico",
      estimatedSizeKb: 409_600,
    });

    expect(script.startsWith("\uFEFFUnicode True")).toBe(true);
    expect(script).toContain('OutFile "C:\\build\\release\\VideoX-0.1.0-windows-x64-setup.exe"');
    expect(script).toContain('InstallDir "$LOCALAPPDATA\\Programs\\VideoX"');
    expect(script).toContain('CreateShortcut "$DESKTOP\\VideoX.lnk"');
    expect(script).toContain('VIProductVersion "0.1.0.0"');
  });

  test("generates valid multi-resolution Windows ICO header with DIB + 256px PNG frames", () => {
    const ico = renderVideoXIco();
    expect(ico.readUInt16LE(0)).toBe(0); // reserved
    expect(ico.readUInt16LE(2)).toBe(1); // type = ICO
    expect(ico.readUInt16LE(4)).toBe(4); // 16, 32, 48, 256
    expect(ico[6]).toBe(16);
    expect(ico[6 + 16]).toBe(32);
    expect(ico[6 + 32]).toBe(48);
    expect(ico[6 + 48]).toBe(0); // 256 encoded as 0 in ICONDIRENTRY
  });
});

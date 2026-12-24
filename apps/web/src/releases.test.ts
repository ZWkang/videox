import { describe, expect, test } from "bun:test";
import {
  classifyAsset,
  detectVisitorPlatform,
  formatBytes,
  pickPrimaryAsset,
  type ReleaseAsset,
} from "./releases";

describe("web download release helpers", () => {
  test("detects visitor OS from userAgent", () => {
    expect(detectVisitorPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)")).toBe("macos");
    expect(detectVisitorPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("windows");
    expect(detectVisitorPlatform("Mozilla/5.0 (X11; Linux x86_64)")).toBe("other");
  });

  test("classifies and picks the best asset per platform", () => {
    const assets: ReleaseAsset[] = [
      {
        name: "VideoX-0.1.0-macos-arm64.zip",
        url: "https://example.com/mac.zip",
        size: 80_000_000,
        ...classifyAsset("VideoX-0.1.0-macos-arm64.zip"),
      },
      {
        name: "VideoX-0.1.0-macos-arm64.dmg",
        url: "https://example.com/mac.dmg",
        size: 82_000_000,
        ...classifyAsset("VideoX-0.1.0-macos-arm64.dmg"),
      },
      {
        name: "VideoX-0.1.0-windows-x64.zip",
        url: "https://example.com/win.zip",
        size: 90_000_000,
        ...classifyAsset("VideoX-0.1.0-windows-x64.zip"),
      },
      {
        name: "VideoX-0.1.0-windows-x64-setup.exe",
        url: "https://example.com/win-setup.exe",
        size: 75_000_000,
        ...classifyAsset("VideoX-0.1.0-windows-x64-setup.exe"),
      },
    ];

    expect(pickPrimaryAsset(assets, "macos")?.name).toBe("VideoX-0.1.0-macos-arm64.dmg");
    expect(pickPrimaryAsset(assets, "windows")?.name).toBe("VideoX-0.1.0-windows-x64-setup.exe");
    expect(
      pickPrimaryAsset(
        assets.filter((a) => a.format !== "exe"),
        "windows",
      )?.name,
    ).toBe("VideoX-0.1.0-windows-x64.zip");
    expect(formatBytes(85_983_232)).toBe("82.0 MB");
  });
});

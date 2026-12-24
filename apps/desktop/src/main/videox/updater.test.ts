import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  checkForVideoXUpdate,
  compareSemver,
  isAllowedExternalUrl,
  pickReleaseAsset,
} from "./updater";

async function mockReleaseFetch(): Promise<Response> {
  return new Response(
    JSON.stringify({
      tag_name: "v0.2.0",
      name: "VideoX v0.2.0",
      body: "- Added remote update check",
      html_url: "https://github.com/ZWkang/videox/releases/tag/v0.2.0",
      published_at: "2026-12-24T00:00:00Z",
      assets: [
        {
          name: "VideoX-0.2.0-macos-arm64.dmg",
          browser_download_url: "https://example.com/VideoX-0.2.0-macos-arm64.dmg",
          size: 85_000_000,
        },
      ],
    }),
    { status: 200 },
  );
}

async function mockNotFoundFetch(): Promise<Response> {
  return new Response(null, { status: 404 });
}

describe("videox remote updater", () => {
  it("compares semver strings accurately", () => {
    assert.equal(compareSemver("0.1.0", "0.2.0"), -1);
    assert.equal(compareSemver("v0.2.0", "0.2.0"), 0);
    assert.equal(compareSemver("0.2.1", "0.2.0"), 1);
    assert.equal(compareSemver("1.0.0", "0.9.9"), 1);
  });

  it("picks matching platform and arch release asset", () => {
    const assets = [
      {
        name: "VideoX-0.2.0-macos-arm64.zip",
        browser_download_url: "https://example.com/mac-arm64.zip",
        size: 100,
      },
      {
        name: "VideoX-0.2.0-macos-arm64.dmg",
        browser_download_url: "https://example.com/mac-arm64.dmg",
        size: 110,
      },
      {
        name: "VideoX-0.2.0-windows-x64.zip",
        browser_download_url: "https://example.com/win-x64.zip",
        size: 120,
      },
      {
        name: "VideoX-0.2.0-windows-x64-setup.exe",
        browser_download_url: "https://example.com/win-x64-setup.exe",
        size: 95,
      },
    ];

    assert.equal(pickReleaseAsset(assets, "darwin", "arm64")?.name, "VideoX-0.2.0-macos-arm64.dmg");
    assert.equal(
      pickReleaseAsset(assets, "win32", "x64")?.name,
      "VideoX-0.2.0-windows-x64-setup.exe",
    );
    assert.equal(
      pickReleaseAsset(
        assets.filter((a) => !a.name.endsWith(".exe")),
        "win32",
        "x64",
      )?.name,
      "VideoX-0.2.0-windows-x64.zip",
    );
  });

  it("detects newer GitHub release and handles 404 gracefully", async () => {
    const result = await checkForVideoXUpdate({
      currentVersion: "0.1.0",
      platform: "darwin",
      arch: "arm64",
      fetchImpl: mockReleaseFetch,
    });
    assert.equal(result.status, "available");
    assert.equal(result.latestVersion, "0.2.0");
    assert.equal(result.downloadUrl, "https://example.com/VideoX-0.2.0-macos-arm64.dmg");

    const emptyResult = await checkForVideoXUpdate({
      currentVersion: "0.1.0",
      platform: "darwin",
      arch: "arm64",
      fetchImpl: mockNotFoundFetch,
    });
    assert.equal(emptyResult.status, "up-to-date");
  });

  it("only allows https external URLs", () => {
    assert.equal(isAllowedExternalUrl("https://github.com/ZWkang/videox/releases"), true);
    assert.equal(isAllowedExternalUrl("http://example.com"), false);
    assert.equal(isAllowedExternalUrl("file:///etc/passwd"), false);
    assert.equal(isAllowedExternalUrl("javascript:alert(1)"), false);
  });
});

import type { UpdateCheckResult } from "../../shared/videox-ipc";

export const DEFAULT_GITHUB_REPO = "ZWkang/videox";
export const DEFAULT_DOWNLOAD_PAGE_URL = "https://zwkang.github.io/videox/";

interface GitHubReleaseAsset {
  readonly name: string;
  readonly browser_download_url: string;
  readonly size: number;
}

interface GitHubReleasePayload {
  readonly tag_name?: string;
  readonly name?: string;
  readonly body?: string;
  readonly html_url?: string;
  readonly published_at?: string;
  readonly draft?: boolean;
  readonly prerelease?: boolean;
  readonly assets?: readonly GitHubReleaseAsset[];
}

function parseSemverCore(raw: string): readonly [number, number, number] | null {
  const cleaned = raw.trim().replace(/^v/i, "");
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(cleaned);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/**
 * Compares two semver strings by major.minor.patch.
 * Returns -1 if current < latest, 0 if equal, 1 if current > latest.
 */
export function compareSemver(current: string, latest: string): -1 | 0 | 1 {
  const a = parseSemverCore(current);
  const b = parseSemverCore(latest);
  if (!a || !b) return 0;
  for (let i = 0; i < 3; i += 1) {
    if (a[i]! < b[i]!) return -1;
    if (a[i]! > b[i]!) return 1;
  }
  return 0;
}

export function pickReleaseAsset(
  assets: readonly GitHubReleaseAsset[],
  platform: NodeJS.Platform,
  arch: string,
): GitHubReleaseAsset | null {
  if (assets.length === 0) return null;
  const lowerArch = arch.toLowerCase();

  if (platform === "darwin") {
    const macAssets = assets.filter((a) => /mac|darwin|osx/i.test(a.name));
    const pool = macAssets.length > 0 ? macAssets : assets;
    const archMatched = pool.filter((a) => a.name.toLowerCase().includes(lowerArch));
    const candidates = archMatched.length > 0 ? archMatched : pool;
    return (
      candidates.find((a) => a.name.toLowerCase().endsWith(".dmg")) ??
      candidates.find((a) => a.name.toLowerCase().endsWith(".zip")) ??
      null
    );
  }

  if (platform === "win32") {
    const winAssets = assets.filter((a) => /win|windows/i.test(a.name));
    const pool = winAssets.length > 0 ? winAssets : assets;
    const archMatched = pool.filter((a) => a.name.toLowerCase().includes(lowerArch));
    const candidates = archMatched.length > 0 ? archMatched : pool;
    return (
      candidates.find((a) => a.name.toLowerCase().endsWith(".exe")) ??
      candidates.find((a) => a.name.toLowerCase().endsWith(".zip")) ??
      null
    );
  }

  return null;
}

export function isAllowedExternalUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function checkForVideoXUpdate(options: {
  readonly currentVersion: string;
  readonly repo?: string;
  readonly platform?: NodeJS.Platform;
  readonly arch?: string;
  readonly fetchImpl?: (url: string, init?: RequestInit) => Promise<Response>;
}): Promise<UpdateCheckResult> {
  const repo = options.repo ?? DEFAULT_GITHUB_REPO;
  const platform = options.platform ?? process.platform;
  const arch = options.arch ?? process.arch;
  const fetchFn = options.fetchImpl ?? fetch;
  const currentVersion = options.currentVersion.replace(/^v/i, "") || "0.1.0";
  const fallbackReleaseUrl = `https://github.com/${repo}/releases`;
  const checkedAt = Date.now();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetchFn(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": `VideoX/${currentVersion}`,
      },
      signal: controller.signal,
    });

    if (res.status === 404) {
      return {
        status: "up-to-date",
        currentVersion,
        latestVersion: currentVersion,
        releaseName: null,
        releaseNotes: null,
        publishedAt: null,
        releaseUrl: fallbackReleaseUrl,
        downloadUrl: DEFAULT_DOWNLOAD_PAGE_URL,
        assetName: null,
        assetSize: null,
        checkedAt,
      };
    }

    if (!res.ok) {
      return {
        status: "error",
        currentVersion,
        latestVersion: null,
        releaseName: null,
        releaseNotes: null,
        publishedAt: null,
        releaseUrl: fallbackReleaseUrl,
        downloadUrl: null,
        assetName: null,
        assetSize: null,
        checkedAt,
        error: `HTTP ${res.status}`,
      };
    }

    const payload = (await res.json()) as GitHubReleasePayload;
    const rawTag = payload.tag_name?.trim() ?? "";
    const latestVersion = rawTag.replace(/^v/i, "");
    if (!latestVersion) {
      return {
        status: "up-to-date",
        currentVersion,
        latestVersion: currentVersion,
        releaseName: null,
        releaseNotes: null,
        publishedAt: null,
        releaseUrl: payload.html_url || fallbackReleaseUrl,
        downloadUrl: DEFAULT_DOWNLOAD_PAGE_URL,
        assetName: null,
        assetSize: null,
        checkedAt,
      };
    }

    const asset = pickReleaseAsset(payload.assets ?? [], platform, arch);
    const hasNewer = compareSemver(currentVersion, latestVersion) < 0;

    return {
      status: hasNewer ? "available" : "up-to-date",
      currentVersion,
      latestVersion,
      releaseName: payload.name?.trim() || rawTag,
      releaseNotes: payload.body?.trim() || null,
      publishedAt: payload.published_at ?? null,
      releaseUrl: payload.html_url || fallbackReleaseUrl,
      downloadUrl: asset?.browser_download_url ?? payload.html_url ?? DEFAULT_DOWNLOAD_PAGE_URL,
      assetName: asset?.name ?? null,
      assetSize: typeof asset?.size === "number" ? asset.size : null,
      checkedAt,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      status: "error",
      currentVersion,
      latestVersion: null,
      releaseName: null,
      releaseNotes: null,
      publishedAt: null,
      releaseUrl: fallbackReleaseUrl,
      downloadUrl: null,
      assetName: null,
      assetSize: null,
      checkedAt,
      error: message,
    };
  } finally {
    clearTimeout(timeout);
  }
}

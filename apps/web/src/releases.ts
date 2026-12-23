export const GITHUB_REPO = "ZWkang/videox";
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO}`;
export const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases`;

export type VisitorPlatform = "macos" | "windows" | "other";

export interface ReleaseAsset {
  readonly name: string;
  readonly url: string;
  readonly size: number;
  readonly platform: VisitorPlatform;
  readonly format: "dmg" | "zip" | "exe" | "other";
}

export interface LatestReleaseInfo {
  readonly version: string;
  readonly name: string;
  readonly notes: string;
  readonly publishedAt: string | null;
  readonly releaseUrl: string;
  readonly assets: readonly ReleaseAsset[];
}

export function detectVisitorPlatform(userAgent: string): VisitorPlatform {
  if (/macintosh|mac os x/i.test(userAgent)) return "macos";
  if (/windows/i.test(userAgent)) return "windows";
  return "other";
}

export function classifyAsset(name: string): Pick<ReleaseAsset, "platform" | "format"> {
  const lower = name.toLowerCase();
  const platform: VisitorPlatform = /mac|darwin|osx/.test(lower)
    ? "macos"
    : /win|windows/.test(lower)
      ? "windows"
      : "other";
  const format: ReleaseAsset["format"] = lower.endsWith(".dmg")
    ? "dmg"
    : lower.endsWith(".zip")
      ? "zip"
      : lower.endsWith(".exe")
        ? "exe"
        : "other";
  return { platform, format };
}

export function pickPrimaryAsset(
  assets: readonly ReleaseAsset[],
  platform: VisitorPlatform,
): ReleaseAsset | null {
  if (platform === "macos") {
    return (
      assets.find((a) => a.platform === "macos" && a.format === "dmg") ??
      assets.find((a) => a.platform === "macos" && a.format === "zip") ??
      null
    );
  }
  if (platform === "windows") {
    return (
      assets.find((a) => a.platform === "windows" && a.format === "exe") ??
      assets.find((a) => a.platform === "windows" && a.format === "zip") ??
      null
    );
  }
  return (
    assets.find((a) => a.platform === "macos" && a.format === "dmg") ??
    assets.find((a) => a.format === "zip") ??
    null
  );
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface RawGitHubRelease {
  readonly tag_name?: string;
  readonly name?: string;
  readonly body?: string;
  readonly html_url?: string;
  readonly published_at?: string;
  readonly assets?: readonly {
    readonly name: string;
    readonly browser_download_url: string;
    readonly size: number;
  }[];
}

export async function fetchLatestRelease(
  fetchImpl: typeof fetch = fetch,
): Promise<LatestReleaseInfo | null> {
  const res = await fetchImpl(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as RawGitHubRelease;
  const tag = data.tag_name?.trim();
  if (!tag) return null;

  const assets: ReleaseAsset[] = (data.assets ?? [])
    .filter((a) => !/sha256/i.test(a.name))
    .map((a) => ({
      name: a.name,
      url: a.browser_download_url,
      size: a.size,
      ...classifyAsset(a.name),
    }));

  return {
    version: tag.replace(/^v/i, ""),
    name: data.name?.trim() || tag,
    notes: data.body?.trim() || "",
    publishedAt: data.published_at ?? null,
    releaseUrl: data.html_url || GITHUB_RELEASES_URL,
    assets,
  };
}

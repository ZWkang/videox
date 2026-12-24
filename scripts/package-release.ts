import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const REPO_ROOT = resolve(import.meta.dirname, "..");
const DESKTOP_DIR = join(REPO_ROOT, "apps", "desktop");
const DIST_DIR = join(DESKTOP_DIR, "dist");
const RELEASE_DIR = join(DIST_DIR, "release");
const PRODUCT_NAME = "VideoX";

export function normalizeReleaseVersion(raw: string | undefined): string {
  const trimmed = raw?.trim().replace(/^v/i, "") ?? "";
  if (trimmed && /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const pkg = JSON.parse(readFileSync(join(DESKTOP_DIR, "package.json"), "utf8")) as {
      version?: string;
    };
    if (pkg.version && pkg.version !== "0.0.0") {
      return pkg.version;
    }
  } catch {
    // Fallback below
  }
  return "0.1.0";
}

export function buildReleaseArtifactName(options: {
  readonly version: string;
  readonly platform: "darwin" | "win32";
  readonly arch: string;
  readonly ext: "dmg" | "zip";
}): string {
  const osLabel = options.platform === "darwin" ? "macos" : "windows";
  return `${PRODUCT_NAME}-${options.version}-${osLabel}-${options.arch}.${options.ext}`;
}

async function sha256File(filePath: string): Promise<string> {
  const data = await readFile(filePath);
  return createHash("sha256").update(data).digest("hex");
}

async function packageMacRelease(version: string, arch: string): Promise<string[]> {
  const sourceApp = join(DIST_DIR, `${PRODUCT_NAME}.app`);
  if (!existsSync(sourceApp)) {
    throw new Error(
      `macOS app bundle not found at ${sourceApp}. Run \`bun run desktop:app\` first.`,
    );
  }

  await mkdir(RELEASE_DIR, { recursive: true });
  const zipPath = join(
    RELEASE_DIR,
    buildReleaseArtifactName({ version, platform: "darwin", arch, ext: "zip" }),
  );
  const dmgPath = join(
    RELEASE_DIR,
    buildReleaseArtifactName({ version, platform: "darwin", arch, ext: "dmg" }),
  );

  const stageDir = await mkdtemp(join(tmpdir(), "videox-release-mac-"));
  try {
    const stagedApp = join(stageDir, `${PRODUCT_NAME}.app`);
    // Copy with native cp -R to preserve Electron Framework symlinks
    await execFileAsync("/bin/cp", ["-R", sourceApp, stagedApp]);

    // Create .zip archive
    await rm(zipPath, { force: true });
    await execFileAsync("/usr/bin/ditto", [
      "-c",
      "-k",
      "--sequesterRsrc",
      "--keepParent",
      stagedApp,
      zipPath,
    ]);

    // Create drag-to-Applications .dmg
    const dmgStage = join(stageDir, "dmg-root");
    await mkdir(dmgStage, { recursive: true });
    await execFileAsync("/bin/cp", ["-R", stagedApp, join(dmgStage, `${PRODUCT_NAME}.app`)]);
    await symlink("/Applications", join(dmgStage, "Applications"));

    await rm(dmgPath, { force: true });
    await execFileAsync("/usr/bin/hdiutil", [
      "create",
      "-volname",
      PRODUCT_NAME,
      "-srcfolder",
      dmgStage,
      "-ov",
      "-format",
      "UDZO",
      dmgPath,
    ]);

    return [dmgPath, zipPath];
  } finally {
    await rm(stageDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function packageWindowsRelease(version: string, arch: string): Promise<string[]> {
  const sourceDir = join(DIST_DIR, `${PRODUCT_NAME}-win32-${arch}`);
  if (!existsSync(sourceDir)) {
    throw new Error(
      `Windows portable directory not found at ${sourceDir}. Run \`bun run desktop:win\` first.`,
    );
  }

  await mkdir(RELEASE_DIR, { recursive: true });
  const zipPath = join(
    RELEASE_DIR,
    buildReleaseArtifactName({ version, platform: "win32", arch, ext: "zip" }),
  );
  await rm(zipPath, { force: true });

  await execFileAsync(
    "pwsh",
    [
      "-NoProfile",
      "-Command",
      `Compress-Archive -Path '${sourceDir.replace(/'/g, "''")}\\*' -DestinationPath '${zipPath.replace(/'/g, "''")}' -Force`,
    ],
    { maxBuffer: 16 * 1024 * 1024 },
  );

  return [zipPath];
}

async function main(): Promise<void> {
  const version = normalizeReleaseVersion(process.env.VIDEOX_RELEASE_VERSION);
  const arch = process.arch;

  let artifacts: string[];
  if (process.platform === "darwin") {
    artifacts = await packageMacRelease(version, arch);
  } else if (process.platform === "win32") {
    artifacts = await packageWindowsRelease(version, arch);
  } else {
    throw new Error(`Unsupported release platform: ${process.platform}`);
  }

  const lines: string[] = [];
  for (const filePath of artifacts) {
    const hash = await sha256File(filePath);
    lines.push(`${hash}  ${basename(filePath)}`);
  }
  const checksumPath = join(RELEASE_DIR, `SHA256SUMS-${process.platform}-${arch}.txt`);
  await writeFile(checksumPath, `${lines.join("\n")}\n`, "utf8");

  console.log(`[release] Packaged VideoX v${version} (${process.platform}/${arch}):`);
  for (const filePath of [...artifacts, checksumPath]) {
    console.log(`  - ${filePath}`);
  }
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[release] Failed: ${message}`);
    process.exit(1);
  });
}

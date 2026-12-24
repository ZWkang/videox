import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { chmod, copyFile, cp, mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { renderVideoXIconPng } from "./videox-icon";

export { renderVideoXIconPng };

const execFileAsync = promisify(execFile);

const REPO_ROOT = resolve(import.meta.dirname, "..");
const DESKTOP_DIR = join(REPO_ROOT, "apps", "desktop");
const DESKTOP_OUT_DIR = join(DESKTOP_DIR, "out");
const DESKTOP_HELPER_BINARY = join(DESKTOP_DIR, "resources", "bin", "videox-helper");
const DIST_DIR = join(DESKTOP_DIR, "dist");

export const BUNDLE_ID = "com.videox.desktop";
export const APP_NAME = "VideoX";
const PACKAGE_NAME = "videox";
const TARGET_APP_DIR = join(DIST_DIR, `${APP_NAME}.app`);
const LEGACY_SNAP_APP_DIR = join(DIST_DIR, "snap.app");

function resolveAppVersion(): string {
  const envVer = process.env.VIDEOX_RELEASE_VERSION?.trim().replace(/^v/i, "");
  if (envVer) return envVer;
  try {
    const pkg = JSON.parse(readFileSync(join(DESKTOP_DIR, "package.json"), "utf8")) as {
      version?: string;
    };
    if (pkg.version && pkg.version !== "0.0.0") return pkg.version;
  } catch {
    // Fallback to default version
  }
  return "0.1.0";
}

const APP_VERSION = resolveAppVersion();
export const VIDEOX_URL_SCHEME = "videox";
export const PREFERRED_LOCAL_CERT_NAME = "VideoX Local Dev";

export interface MacBundleUrlType {
  readonly CFBundleTypeRole: "Viewer";
  readonly CFBundleURLName: string;
  readonly CFBundleURLSchemes: readonly string[];
}

export function buildVideoXBundleUrlTypes(
  bundleId: string = BUNDLE_ID,
): readonly MacBundleUrlType[] {
  return [
    {
      CFBundleTypeRole: "Viewer",
      CFBundleURLName: bundleId,
      CFBundleURLSchemes: [VIDEOX_URL_SCHEME],
    },
  ];
}

export interface CodeSigningIdentity {
  readonly sha1: string;
  readonly name: string;
  readonly flags: string | null;
}

export interface ResolvedCodeSigningIdentity {
  readonly signArg: string;
  readonly label: string;
  readonly isAdHoc: boolean;
  readonly source: "env" | "keychain-valid" | "keychain-local-untrusted" | "adhoc";
}

const IDENTITY_LINE_PATTERN = /^\s*\d+\)\s+([0-9A-Fa-f]{40})\s+"([^"]+)"(?:\s+\(([^)]+)\))?\s*$/;

export function parseCodeSigningIdentities(output: string): readonly CodeSigningIdentity[] {
  const bySha1 = new Map<string, CodeSigningIdentity>();
  for (const rawLine of output.split(/\r?\n/)) {
    const match = IDENTITY_LINE_PATTERN.exec(rawLine);
    if (!match) continue;
    const sha1 = match[1]?.toUpperCase();
    const name = match[2];
    const flags = match[3]?.trim() ?? null;
    if (!sha1 || !name) continue;
    const existing = bySha1.get(sha1);
    if (!existing || (existing.flags !== null && flags === null)) {
      bySha1.set(sha1, { sha1, name, flags });
    }
  }
  return [...bySha1.values()];
}

function isUsableLocalIdentity(identity: CodeSigningIdentity): boolean {
  if (!identity.flags) return true;
  const upper = identity.flags.toUpperCase();
  return !upper.includes("REVOKED") && !upper.includes("EXPIRED");
}

export function selectCodeSigningIdentity(options: {
  readonly envIdentity?: string | null;
  readonly validIdentities: readonly CodeSigningIdentity[];
  readonly allIdentities?: readonly CodeSigningIdentity[];
}): ResolvedCodeSigningIdentity {
  const envIdentity = options.envIdentity?.trim();
  const validIdentities = options.validIdentities;
  const allIdentities = options.allIdentities ?? validIdentities;

  if (envIdentity) {
    if (envIdentity === "-") {
      return { signArg: "-", label: "ad-hoc (-)", isAdHoc: true, source: "env" };
    }
    const envLower = envIdentity.toLowerCase();
    const usableAll = allIdentities.filter(isUsableLocalIdentity);
    const matched =
      validIdentities.find(
        (id) => id.sha1.toLowerCase() === envLower || id.name.toLowerCase() === envLower,
      ) ??
      usableAll.find(
        (id) => id.sha1.toLowerCase() === envLower || id.name.toLowerCase() === envLower,
      );
    if (matched) {
      return {
        signArg: matched.sha1,
        label: `${matched.name} (${matched.sha1.slice(0, 8)})`,
        isAdHoc: false,
        source: "env",
      };
    }
    return { signArg: envIdentity, label: envIdentity, isAdHoc: false, source: "env" };
  }

  const preferredLower = PREFERRED_LOCAL_CERT_NAME.toLowerCase();
  const preferredValid =
    validIdentities.find((id) => id.name.toLowerCase() === preferredLower) ??
    validIdentities.find((id) => id.name.startsWith("Apple Development:")) ??
    validIdentities.find((id) => id.name.startsWith("Developer ID Application:")) ??
    validIdentities.find((id) => id.name.toLowerCase().includes("videox"));

  if (preferredValid) {
    return {
      signArg: preferredValid.sha1,
      label: `${preferredValid.name} (${preferredValid.sha1.slice(0, 8)})`,
      isAdHoc: false,
      source: "keychain-valid",
    };
  }

  const preferredLocalUntrusted = allIdentities.find(
    (id) => id.name.toLowerCase() === preferredLower && isUsableLocalIdentity(id),
  );
  if (preferredLocalUntrusted) {
    return {
      signArg: preferredLocalUntrusted.sha1,
      label: `${preferredLocalUntrusted.name} (${preferredLocalUntrusted.sha1.slice(0, 8)})`,
      isAdHoc: false,
      source: "keychain-local-untrusted",
    };
  }

  return { signArg: "-", label: "ad-hoc (-)", isAdHoc: true, source: "adhoc" };
}

async function queryKeychainIdentities(
  validOnly: boolean,
): Promise<readonly CodeSigningIdentity[]> {
  try {
    const args = validOnly
      ? ["find-identity", "-v", "-p", "codesigning"]
      : ["find-identity", "-p", "codesigning"];
    const { stdout } = await execFileAsync("/usr/bin/security", args);
    return parseCodeSigningIdentities(stdout);
  } catch {
    return [];
  }
}

async function resolveCodeSigningIdentity(): Promise<ResolvedCodeSigningIdentity> {
  const [validIdentities, allIdentities] = await Promise.all([
    queryKeychainIdentities(true),
    queryKeychainIdentities(false),
  ]);
  return selectCodeSigningIdentity({
    envIdentity: process.env.VIDEOX_CODESIGN_IDENTITY ?? process.env.SNAP_CODESIGN_IDENTITY,
    validIdentities,
    allIdentities,
  });
}

const ICONSET_ENTRIES: readonly { readonly fileName: string; readonly size: number }[] = [
  { fileName: "icon_16x16.png", size: 16 },
  { fileName: "icon_16x16@2x.png", size: 32 },
  { fileName: "icon_32x32.png", size: 32 },
  { fileName: "icon_32x32@2x.png", size: 64 },
  { fileName: "icon_128x128.png", size: 128 },
  { fileName: "icon_128x128@2x.png", size: 256 },
  { fileName: "icon_256x256.png", size: 256 },
  { fileName: "icon_256x256@2x.png", size: 512 },
  { fileName: "icon_512x512.png", size: 512 },
  { fileName: "icon_512x512@2x.png", size: 1024 },
] as const;

async function generateIcns(outputIcnsPath: string): Promise<void> {
  const workDir = await mkdtemp(join(tmpdir(), "videox-icns-"));
  const iconsetDir = join(workDir, `${APP_NAME}.iconset`);
  try {
    await mkdir(iconsetDir, { recursive: true });
    const cache = new Map<number, Buffer>();
    for (const entry of ICONSET_ENTRIES) {
      let png = cache.get(entry.size);
      if (!png) {
        png = renderVideoXIconPng(entry.size);
        cache.set(entry.size, png);
      }
      await writeFile(join(iconsetDir, entry.fileName), png);
    }
    await execFileAsync("/usr/bin/iconutil", ["-c", "icns", iconsetDir, "-o", outputIcnsPath]);
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function setPlistValue(
  plistPath: string,
  key: string,
  type: "string" | "bool",
  value: string,
): Promise<void> {
  await execFileAsync("/usr/bin/plutil", ["-replace", key, `-${type}`, value, plistPath]);
}

async function removePlistKeyIfPresent(plistPath: string, key: string): Promise<void> {
  await execFileAsync("/usr/bin/plutil", ["-remove", key, plistPath]).catch(() => undefined);
}

export async function applyVideoXUrlTypesToPlist(
  plistPath: string,
  bundleId: string = BUNDLE_ID,
): Promise<void> {
  await execFileAsync("/usr/bin/plutil", [
    "-replace",
    "CFBundleURLTypes",
    "-json",
    JSON.stringify(buildVideoXBundleUrlTypes(bundleId)),
    plistPath,
  ]);
}

function resolveElectronPackageDir(): string {
  try {
    const req = createRequire(join(DESKTOP_DIR, "package.json"));
    return dirname(req.resolve("electron/package.json"));
  } catch {
    return join(DESKTOP_DIR, "node_modules", "electron");
  }
}

async function ensureMacElectronApp(): Promise<string> {
  const electronPkgDir = resolveElectronPackageDir();
  const electronAppPath = join(electronPkgDir, "dist", "Electron.app");
  if (!existsSync(electronAppPath)) {
    const installScript = join(electronPkgDir, "install.js");
    if (existsSync(installScript)) {
      console.log(`[package-mac] Electron.app missing; downloading via ${installScript}...`);
      await execFileAsync(process.execPath, [installScript], {
        cwd: electronPkgDir,
        env: {
          ...process.env,
          ELECTRON_INSTALL_PLATFORM: "darwin",
          ELECTRON_INSTALL_ARCH: process.arch,
        },
        maxBuffer: 16 * 1024 * 1024,
      });
    }
  }
  if (!existsSync(electronAppPath)) {
    throw new Error(`Electron.app not found at ${electronAppPath}`);
  }
  return electronAppPath;
}

async function main(): Promise<void> {
  if (process.platform !== "darwin") {
    throw new Error("scripts/package-mac-app.ts only supports macOS.");
  }
  const sourceElectronApp = await ensureMacElectronApp();
  if (!existsSync(join(DESKTOP_OUT_DIR, "main", "index.js"))) {
    throw new Error("Built desktop output not found. Run `bun run desktop:build` first.");
  }
  const hasNativeHelper = existsSync(DESKTOP_HELPER_BINARY);

  await mkdir(DIST_DIR, { recursive: true });
  const stagedAppDir = `${TARGET_APP_DIR}.tmp-${process.pid}`;
  await rm(stagedAppDir, { recursive: true, force: true });

  try {
    // Use native `cp -R` to preserve macOS Framework symlinks cleanly
    await execFileAsync("/bin/cp", ["-R", sourceElectronApp, stagedAppDir]);

    const contentsDir = join(stagedAppDir, "Contents");
    const macOsDir = join(contentsDir, "MacOS");
    const helpersDir = join(contentsDir, "Helpers");
    const resourcesDir = join(contentsDir, "Resources");
    const appResourcesDir = join(resourcesDir, "app");

    await rename(join(macOsDir, "Electron"), join(macOsDir, APP_NAME));
    await rm(join(resourcesDir, "default_app.asar"), { force: true });
    await rm(join(resourcesDir, "electron.icns"), { force: true });

    let targetHelperBinary: string | null = null;
    if (hasNativeHelper) {
      await mkdir(helpersDir, { recursive: true });
      targetHelperBinary = join(helpersDir, "videox-helper");
      await copyFile(DESKTOP_HELPER_BINARY, targetHelperBinary);
      await chmod(targetHelperBinary, 0o755);
    }

    await mkdir(appResourcesDir, { recursive: true });
    await cp(DESKTOP_OUT_DIR, join(appResourcesDir, "out"), { recursive: true });

    const packagedManifest = {
      name: PACKAGE_NAME,
      productName: APP_NAME,
      version: APP_VERSION,
      private: true,
      type: "module",
      main: "./out/main/index.js",
    };
    await writeFile(
      join(appResourcesDir, "package.json"),
      `${JSON.stringify(packagedManifest, null, 2)}\n`,
      "utf8",
    );

    await generateIcns(join(resourcesDir, `${APP_NAME}.icns`));

    const infoPlistPath = join(contentsDir, "Info.plist");
    await removePlistKeyIfPresent(infoPlistPath, "ElectronAsarIntegrity");
    await removePlistKeyIfPresent(infoPlistPath, "NSScreenCaptureUsageDescription");
    await setPlistValue(infoPlistPath, "CFBundleName", "string", APP_NAME);
    await setPlistValue(infoPlistPath, "CFBundleDisplayName", "string", APP_NAME);
    await setPlistValue(infoPlistPath, "CFBundleExecutable", "string", APP_NAME);
    await setPlistValue(infoPlistPath, "CFBundleIdentifier", "string", BUNDLE_ID);
    await setPlistValue(infoPlistPath, "CFBundleShortVersionString", "string", APP_VERSION);
    await setPlistValue(infoPlistPath, "CFBundleVersion", "string", APP_VERSION);
    await setPlistValue(infoPlistPath, "CFBundleIconFile", "string", APP_NAME);
    await setPlistValue(
      infoPlistPath,
      "LSApplicationCategoryType",
      "string",
      "public.app-category.video",
    );
    await setPlistValue(
      infoPlistPath,
      "NSMicrophoneUsageDescription",
      "string",
      "VideoX 仅在本地音视频播放与离线字幕处理时访问音频。所有数据仅保存在本机。",
    );
    await setPlistValue(infoPlistPath, "ApplePersistenceIgnoreState", "bool", "true");
    await applyVideoXUrlTypesToPlist(infoPlistPath, BUNDLE_ID);

    const signing = await resolveCodeSigningIdentity();

    await execFileAsync("/usr/bin/codesign", [
      "--force",
      "--deep",
      "--sign",
      signing.signArg,
      stagedAppDir,
    ]);
    if (targetHelperBinary) {
      await execFileAsync("/usr/bin/codesign", [
        "--force",
        "--sign",
        signing.signArg,
        "--identifier",
        `${BUNDLE_ID}.helper`,
        targetHelperBinary,
      ]);
    }
    await execFileAsync("/usr/bin/codesign", [
      "--force",
      "--sign",
      signing.signArg,
      "--identifier",
      BUNDLE_ID,
      stagedAppDir,
    ]);
    await execFileAsync("/usr/bin/codesign", ["--verify", "--deep", "--strict", stagedAppDir]);

    await rm(LEGACY_SNAP_APP_DIR, { recursive: true, force: true });
    await rm(TARGET_APP_DIR, { recursive: true, force: true });
    await rename(stagedAppDir, TARGET_APP_DIR);

    console.log(`Built standalone macOS app: ${TARGET_APP_DIR}`);
    if (signing.isAdHoc) {
      console.log(
        `[codesign] Signed with ad-hoc identity ("-"). macOS TCC permissions reset on rebuild; create a local Code Signing certificate named "${PREFERRED_LOCAL_CERT_NAME}" in Keychain Access (or set VIDEOX_CODESIGN_IDENTITY) to persist permissions across rebuilds.`,
      );
    } else {
      const trustNote =
        signing.source === "keychain-local-untrusted"
          ? " (local self-signed cert; mark 'Always Trust' for Code Signing in Keychain Access if desired)"
          : "";
      console.log(
        `[codesign] Signed with stable identity: ${signing.label}${trustNote} — macOS TCC permissions persist across rebuilds.`,
      );
    }
  } catch (error) {
    await rm(stagedAppDir, { recursive: true, force: true }).catch(() => undefined);
    throw error;
  }
}

if (import.meta.main) {
  await main();
}

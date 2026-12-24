import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { promisify } from "node:util";
import { renderVideoXIco } from "./videox-icon";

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
  readonly ext: "dmg" | "zip" | "exe";
}): string {
  const osLabel = options.platform === "darwin" ? "macos" : "windows";
  if (options.platform === "win32" && options.ext === "exe") {
    return `${PRODUCT_NAME}-${options.version}-${osLabel}-${options.arch}-setup.exe`;
  }
  return `${PRODUCT_NAME}-${options.version}-${osLabel}-${options.arch}.${options.ext}`;
}

export function toWindowsViProductVersion(version: string): string {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(version.trim().replace(/^v/i, ""));
  if (!match) return "0.1.0.0";
  const parts = [match[1], match[2], match[3], "0"].map((part) =>
    String(Math.min(65535, Math.max(0, Number(part) || 0))),
  );
  return parts.join(".");
}

function escapeNsisLiteral(value: string): string {
  return value.replace(/\$/g, "$$$$").replace(/"/g, '$\\"');
}

export function buildNsisInstallerScript(options: {
  readonly productName?: string;
  readonly version: string;
  readonly sourceDir: string;
  readonly outputExePath: string;
  readonly iconPath: string;
  readonly estimatedSizeKb: number;
}): string {
  const productName = options.productName ?? PRODUCT_NAME;
  const viVersion = toWindowsViProductVersion(options.version);
  const safeProduct = escapeNsisLiteral(productName);
  const safeVersion = escapeNsisLiteral(options.version);
  const safeSourceDir = escapeNsisLiteral(options.sourceDir);
  const safeOutputExe = escapeNsisLiteral(options.outputExePath);
  const safeIconPath = escapeNsisLiteral(options.iconPath);
  const sizeKb = Math.max(1, Math.round(options.estimatedSizeKb));
  const uninstallRegKey = `Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${safeProduct}`;

  const lines = [
    "Unicode True",
    '!include "MUI2.nsh"',
    "",
    `Name "${safeProduct}"`,
    `OutFile "${safeOutputExe}"`,
    `InstallDir "$LOCALAPPDATA\\Programs\\${safeProduct}"`,
    `InstallDirRegKey HKCU "Software\\${safeProduct}" "InstallDir"`,
    "RequestExecutionLevel user",
    "CRCCheck on",
    "SetCompressor /SOLID lzma",
    "SetCompressorDictSize 32",
    "",
    "!define MUI_ABORTWARNING",
    `!define MUI_ICON "${safeIconPath}"`,
    `!define MUI_UNICON "${safeIconPath}"`,
    `!define MUI_FINISHPAGE_RUN "$INSTDIR\\${safeProduct}.exe"`,
    "",
    "!insertmacro MUI_PAGE_DIRECTORY",
    "!insertmacro MUI_PAGE_INSTFILES",
    "!insertmacro MUI_PAGE_FINISH",
    "",
    "!insertmacro MUI_UNPAGE_CONFIRM",
    "!insertmacro MUI_UNPAGE_INSTFILES",
    "",
    '!insertmacro MUI_LANGUAGE "SimpChinese"',
    '!insertmacro MUI_LANGUAGE "English"',
    "",
    `VIProductVersion "${viVersion}"`,
    `VIAddVersionKey /LANG=\${LANG_ENGLISH} "ProductName" "${safeProduct}"`,
    `VIAddVersionKey /LANG=\${LANG_ENGLISH} "CompanyName" "${safeProduct}"`,
    `VIAddVersionKey /LANG=\${LANG_ENGLISH} "FileDescription" "${safeProduct} Setup"`,
    `VIAddVersionKey /LANG=\${LANG_ENGLISH} "FileVersion" "${safeVersion}"`,
    `VIAddVersionKey /LANG=\${LANG_ENGLISH} "ProductVersion" "${safeVersion}"`,
    `VIAddVersionKey /LANG=\${LANG_ENGLISH} "LegalCopyright" "Copyright (c) 2026 ${safeProduct}"`,
    "",
    'Section "Install" SecInstall',
    `  nsExec::Exec '"$SYSDIR\\taskkill.exe" /F /IM "${safeProduct}.exe"'`,
    "  Pop $0",
    '  SetOutPath "$INSTDIR"',
    `  File /r "${safeSourceDir}\\*.*"`,
    `  WriteRegStr HKCU "Software\\${safeProduct}" "InstallDir" "$INSTDIR"`,
    `  WriteUninstaller "$INSTDIR\\Uninstall ${safeProduct}.exe"`,
    `  CreateShortcut "$SMPROGRAMS\\${safeProduct}.lnk" "$INSTDIR\\${safeProduct}.exe" "" "$INSTDIR\\${safeProduct}.ico" 0`,
    `  CreateShortcut "$DESKTOP\\${safeProduct}.lnk" "$INSTDIR\\${safeProduct}.exe" "" "$INSTDIR\\${safeProduct}.ico" 0`,
    `  WriteRegStr HKCU "${uninstallRegKey}" "DisplayName" "${safeProduct}"`,
    `  WriteRegStr HKCU "${uninstallRegKey}" "DisplayVersion" "${safeVersion}"`,
    `  WriteRegStr HKCU "${uninstallRegKey}" "Publisher" "${safeProduct}"`,
    `  WriteRegStr HKCU "${uninstallRegKey}" "InstallLocation" "$INSTDIR"`,
    `  WriteRegStr HKCU "${uninstallRegKey}" "DisplayIcon" "$INSTDIR\\${safeProduct}.ico"`,
    `  WriteRegStr HKCU "${uninstallRegKey}" "UninstallString" "$\\"$INSTDIR\\Uninstall ${safeProduct}.exe$\\""`,
    `  WriteRegDWORD HKCU "${uninstallRegKey}" "NoModify" 1`,
    `  WriteRegDWORD HKCU "${uninstallRegKey}" "NoRepair" 1`,
    `  WriteRegDWORD HKCU "${uninstallRegKey}" "EstimatedSize" ${sizeKb}`,
    "SectionEnd",
    "",
    'Section "Uninstall"',
    `  nsExec::Exec '"$SYSDIR\\taskkill.exe" /F /IM "${safeProduct}.exe"'`,
    "  Pop $0",
    `  Delete "$DESKTOP\\${safeProduct}.lnk"`,
    `  Delete "$SMPROGRAMS\\${safeProduct}.lnk"`,
    '  RMDir /r "$INSTDIR"',
    `  DeleteRegKey HKCU "${uninstallRegKey}"`,
    `  DeleteRegKey HKCU "Software\\${safeProduct}"`,
    "SectionEnd",
    "",
  ];

  // UTF-8 BOM ensures NSIS Unicode mode parses paths and strings unambiguously
  return `\uFEFF${lines.join("\r\n")}`;
}

async function computeDirectorySizeKb(dirPath: string): Promise<number> {
  let totalBytes = 0;
  const entries = await readdir(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name);
    if (entry.isDirectory()) {
      totalBytes += (await computeDirectorySizeKb(fullPath)) * 1024;
    } else if (entry.isFile()) {
      const info = await stat(fullPath);
      totalBytes += info.size;
    }
  }
  return Math.max(1, Math.ceil(totalBytes / 1024));
}

async function resolveMakensisBinary(): Promise<string> {
  const candidates = [
    process.env.MAKENSIS_PATH?.trim(),
    "C:\\Program Files (x86)\\NSIS\\makensis.exe",
    "C:\\Program Files\\NSIS\\makensis.exe",
  ].filter((item): item is string => Boolean(item));

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  try {
    const { stdout } = await execFileAsync("where.exe", ["makensis.exe"]);
    const first = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0 && existsSync(line));
    if (first) return first;
  } catch {
    // Fall through to descriptive error
  }

  throw new Error(
    "NSIS compiler (makensis.exe) not found. Install NSIS (e.g. `choco install nsis -y`) or set MAKENSIS_PATH.",
  );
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
  const exePath = join(
    RELEASE_DIR,
    buildReleaseArtifactName({ version, platform: "win32", arch, ext: "exe" }),
  );
  const zipPath = join(
    RELEASE_DIR,
    buildReleaseArtifactName({ version, platform: "win32", arch, ext: "zip" }),
  );

  // Ensure VideoX.ico exists in sourceDir so shortcuts and installer share the brand icon
  const iconPath = join(sourceDir, `${PRODUCT_NAME}.ico`);
  if (!existsSync(iconPath)) {
    await writeFile(iconPath, renderVideoXIco());
  }

  // 1. Build NSIS setup.exe installer
  await rm(exePath, { force: true });
  const makensis = await resolveMakensisBinary();
  const estimatedSizeKb = await computeDirectorySizeKb(sourceDir);
  const stageDir = await mkdtemp(join(tmpdir(), "videox-release-win-"));
  try {
    const nsiPath = join(stageDir, "installer.nsi");
    const script = buildNsisInstallerScript({
      productName: PRODUCT_NAME,
      version,
      sourceDir,
      outputExePath: exePath,
      iconPath,
      estimatedSizeKb,
    });
    await writeFile(nsiPath, script, "utf8");
    await execFileAsync(makensis, ["/V2", nsiPath], {
      maxBuffer: 16 * 1024 * 1024,
    });
  } finally {
    await rm(stageDir, { recursive: true, force: true }).catch(() => undefined);
  }

  // 2. Build portable .zip archive alongside setup.exe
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

  return [exePath, zipPath];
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

import { access, constants, realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, dirname, join, posix, resolve, win32 } from "node:path";
import type { BinaryCapabilities, BinaryName } from "@snap/core";
import { run } from "./process";

const DEFAULT_WIN_PATHEXT = [".exe", ".cmd", ".bat", ".com"] as const;
const SPAWNABLE_WIN_EXTS = new Set<string>(DEFAULT_WIN_PATHEXT);

function getEnvValue(
  env: NodeJS.ProcessEnv,
  key: string,
  platform: NodeJS.Platform,
): string | undefined {
  if (platform !== "win32") return env[key];
  const lower = key.toLowerCase();
  for (const [k, v] of Object.entries(env)) {
    if (k.toLowerCase() === lower && v !== undefined) return v;
  }
  return undefined;
}

function normalizeComparablePath(filePath: string, platform: NodeJS.Platform): string {
  if (platform !== "win32") return posix.resolve(filePath);
  const stripped = filePath.replace(/^\\\\\?\\(?=[a-zA-Z]:[\\/])/, "");
  return win32.resolve(stripped).toLowerCase();
}

export function candidateFileNames(
  name: string,
  platform: NodeJS.Platform = process.platform,
  pathext: string | undefined = process.env.PATHEXT,
): string[] {
  if (platform !== "win32") return [name];
  if (/\.[a-z0-9]+$/i.test(name)) return [name];
  const parsed = (pathext ?? "")
    .split(";")
    .map((ext) => ext.trim().toLowerCase())
    .filter((ext) => SPAWNABLE_WIN_EXTS.has(ext));
  const ordered = [".exe", ...parsed.filter((ext) => ext !== ".exe"), ...DEFAULT_WIN_PATHEXT];
  const uniqueExts = [...new Set(ordered)];
  return [...uniqueExts.map((ext) => `${name}${ext}`), name];
}

export function jsRuntimeFileNames(
  runtime: "deno" | "node" | "bun",
  platform: NodeJS.Platform = process.platform,
  pathext: string | undefined = process.env.PATHEXT,
): string[] {
  const names = candidateFileNames(runtime, platform, pathext);
  return platform === "win32" ? names.filter((n) => /\.(?:exe|cmd|bat|com)$/i.test(n)) : names;
}

export function buildSearchDirs(options: {
  readonly platform?: NodeJS.Platform;
  readonly env?: NodeJS.ProcessEnv;
  readonly packaged?: boolean;
  readonly resourcesPath?: string;
  readonly homeDir?: string;
}): string[] {
  const platform = options.platform ?? process.platform;
  const env = options.env ?? process.env;
  const home = options.homeDir ?? homedir();
  const pathLib = platform === "win32" ? win32 : posix;
  const pathSep = platform === "win32" ? ";" : delimiter;
  const rawPath = getEnvValue(env, "PATH", platform) ?? "";
  const envPathEntries = rawPath
    .split(pathSep)
    .map((entry) => {
      const trimmed = entry.trim();
      return platform === "win32" && trimmed.startsWith('"') && trimmed.endsWith('"')
        ? trimmed.slice(1, -1).trim()
        : trimmed;
    })
    .filter((entry) => entry.length > 0 && pathLib.isAbsolute(entry));

  const extraDirs: string[] = [];
  if (options.packaged && options.resourcesPath) {
    extraDirs.push(pathLib.join(options.resourcesPath, "bin"));
  }

  if (platform === "win32") {
    const localAppData =
      getEnvValue(env, "LOCALAPPDATA", platform) ?? pathLib.join(home, "AppData", "Local");
    const programData = getEnvValue(env, "ProgramData", platform) ?? "C:\\ProgramData";
    extraDirs.push(
      ...envPathEntries,
      pathLib.join(localAppData, "Microsoft", "WinGet", "Links"),
      pathLib.join(home, "scoop", "shims"),
      pathLib.join(programData, "chocolatey", "bin"),
      pathLib.join(home, ".bun", "bin"),
      pathLib.join(home, ".local", "bin"),
    );
  } else {
    extraDirs.push(
      ...envPathEntries,
      "/opt/homebrew/bin",
      "/usr/local/bin",
      "/opt/anaconda3/bin",
      pathLib.join(home, ".bun", "bin"),
      pathLib.join(home, ".local", "bin"),
    );
  }

  const seen = new Set<string>();
  const uniqueDirs: string[] = [];
  for (const dir of extraDirs) {
    const normalized = pathLib.normalize(dir);
    const key =
      platform === "win32"
        ? normalized.replace(/[\\/]+$/, "").toLowerCase()
        : normalized.replace(/\/+$/, "") || "/";
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueDirs.push(normalized);
  }
  return uniqueDirs;
}

export interface ProbeBinariesOptions {
  readonly env?: NodeJS.ProcessEnv;
  readonly resourcesPath?: string;
  readonly homeDir?: string;
  readonly cwd?: string;
  readonly arch?: string;
  readonly runCommand?: typeof run;
}

async function isExecutableFile(filePath: string, platform: NodeJS.Platform): Promise<boolean> {
  const info = await stat(filePath);
  if (!info.isFile()) return false;
  await access(filePath, platform === "win32" ? constants.F_OK : constants.X_OK);
  return true;
}

export async function probeBinaries(
  packaged: boolean,
  appPath: string,
  signal?: AbortSignal,
  overrides?: ProbeBinariesOptions,
): Promise<BinaryCapabilities> {
  const platform = process.platform;
  const arch = overrides?.arch ?? process.arch;
  const env = overrides?.env ?? process.env;
  const resourcesPath = overrides?.resourcesPath ?? process.resourcesPath;
  const homeDir = overrides?.homeDir ?? homedir();
  const cwd = overrides?.cwd ?? process.cwd();
  const runCommand = overrides?.runCommand ?? run;
  const pathext = getEnvValue(env, "PATHEXT", platform);
  const dirs = buildSearchDirs({
    platform,
    env,
    packaged,
    resourcesPath,
    homeDir,
  });

  const realCwd = packaged ? await realpath(cwd).catch(() => resolve(cwd)) : undefined;
  const realResourcesBin =
    packaged && resourcesPath
      ? await realpath(join(resourcesPath, "bin")).catch(() => undefined)
      : undefined;

  async function isCwdDevBinary(candidate: string): Promise<boolean> {
    if (!packaged || !realCwd) return false;
    const realCwdKey = normalizeComparablePath(realCwd, platform);
    const realResourcesBinKey = realResourcesBin
      ? normalizeComparablePath(realResourcesBin, platform)
      : undefined;
    const candidateDirKey = normalizeComparablePath(await realpath(dirname(candidate)), platform);
    const targetDirKey = normalizeComparablePath(dirname(await realpath(candidate)), platform);
    if (
      realResourcesBinKey &&
      (candidateDirKey === realResourcesBinKey || targetDirKey === realResourcesBinKey)
    ) {
      return false;
    }
    return candidateDirKey === realCwdKey || targetDirKey === realCwdKey;
  }

  async function findJsRuntime(): Promise<string | undefined> {
    for (const rt of ["deno", "node", "bun"] as const) {
      const fileNames = jsRuntimeFileNames(rt, platform, pathext);
      for (const dir of dirs) {
        for (const fileName of fileNames) {
          const candidate = join(dir, fileName);
          try {
            if (!(await isExecutableFile(candidate, platform))) continue;
            if (await isCwdDevBinary(candidate)) continue;
            return `${rt}:${candidate}`;
          } catch {
            // try next
          }
        }
      }
    }
    return undefined;
  }

  async function probe(name: BinaryName): Promise<BinaryCapabilities[BinaryName]> {
    const errors: string[] = [];
    const asr = name === "mlx_whisper" || name === "whisper";
    const fileNames = candidateFileNames(name, platform, pathext);
    for (const dir of dirs) {
      for (const fileName of fileNames) {
        const path = join(dir, fileName);
        try {
          if (!(await isExecutableFile(path, platform))) continue;
          if (await isCwdDevBinary(path)) continue;
          const version = (
            await runCommand(
              path,
              [asr ? "--help" : name === "yt-dlp" ? "--version" : "-version"],
              { signal },
            )
          )
            .trim()
            .split(/\r?\n/)[0];
          if (!version) throw new Error("未返回版本或帮助信息");
          return {
            path,
            version: asr ? "CLI 可用" : version,
            arc:
              name === "yt-dlp"
                ? /\barc\b/i.test(
                    (await runCommand(path, ["--ignore-config", "--help"], { signal }))
                      .split("--cookies-from-browser BROWSER")[1]
                      ?.split("Optionally")[0] ?? "",
                  )
                : undefined,
            libass: name === "ffmpeg" ? await supportsAss(path, runCommand, signal) : undefined,
            jsRuntime: name === "yt-dlp" ? await findJsRuntime() : undefined,
          };
        } catch (e) {
          signal?.throwIfAborted();
          if ((e as NodeJS.ErrnoException).code !== "ENOENT") errors.push(String(e));
        }
      }
    }
    return { error: errors.join("\n") || "未安装" };
  }
  const [ffmpeg, ffprobe, yt, mlx, whisper] = await Promise.all([
    probe("ffmpeg"),
    probe("ffprobe"),
    probe("yt-dlp"),
    probe("mlx_whisper"),
    probe("whisper"),
  ]);
  if (ffmpeg.path && !ffmpeg.libass && platform === "darwin" && arch === "arm64") {
    const path = join(appPath, "node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg");
    try {
      if (await supportsAss(path, runCommand, signal)) ffmpeg.burnPath = path;
      else ffmpeg.error = "MP4 烧录需要 libass";
    } catch (e) {
      signal?.throwIfAborted();
      ffmpeg.error = "MP4 烧录不可用 " + String(e);
    }
  }
  return { ffmpeg, ffprobe, "yt-dlp": yt, mlx_whisper: mlx, whisper };
}
async function supportsAss(path: string, runCommand: typeof run, signal?: AbortSignal) {
  return /\sass\s+V->V/.test(await runCommand(path, ["-hide_banner", "-filters"], { signal }));
}
export function binary(caps: BinaryCapabilities, name: BinaryName) {
  const cap = caps[name];
  if (!cap.path) throw new Error(name + " " + cap.error);
  return cap.path;
}

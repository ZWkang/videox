import { access, constants, realpath } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, join, posix, resolve, win32 } from "node:path";
import type { BinaryCapabilities, BinaryName } from "@snap/core";
import { run } from "./process";

const DEFAULT_WIN_PATHEXT = [".exe", ".cmd", ".bat", ".com"] as const;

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
    .filter((ext) => ext.startsWith(".") && ext.length > 1);
  const ordered = [".exe", ...parsed.filter((ext) => ext !== ".exe"), ...DEFAULT_WIN_PATHEXT];
  const uniqueExts = [...new Set(ordered)];
  return [...uniqueExts.map((ext) => `${name}${ext}`), name];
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
  const envPathEntries = (env.PATH ?? env.Path ?? "")
    .split(pathSep)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0 && pathLib.isAbsolute(entry));

  const extraDirs: string[] = [];
  if (options.packaged && options.resourcesPath) {
    extraDirs.push(pathLib.join(options.resourcesPath, "bin"));
  }

  if (platform === "win32") {
    const localAppData = env.LOCALAPPDATA ?? pathLib.join(home, "AppData", "Local");
    const programData = env.ProgramData ?? "C:\\ProgramData";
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

  return [...new Set(extraDirs)];
}

export async function probeBinaries(
  packaged: boolean,
  appPath: string,
  signal?: AbortSignal,
): Promise<BinaryCapabilities> {
  const platform = process.platform;
  const isWin = platform === "win32";
  const accessMode = isWin ? constants.F_OK : constants.X_OK;
  const dirs = buildSearchDirs({
    platform,
    env: process.env,
    packaged,
    resourcesPath: process.resourcesPath,
    homeDir: homedir(),
  });

  async function isCwdDevBinary(candidate: string, fileName: string): Promise<boolean> {
    if (!packaged) return false;
    const cwdTarget = resolve(process.cwd(), fileName);
    const resolvedCandidate = await realpath(candidate);
    return isWin
      ? cwdTarget.toLowerCase() === resolvedCandidate.toLowerCase()
      : cwdTarget === resolvedCandidate;
  }

  async function findJsRuntime(): Promise<string | undefined> {
    for (const rt of ["deno", "node", "bun"] as const) {
      const fileNames = candidateFileNames(rt, platform);
      for (const dir of dirs) {
        for (const fileName of fileNames) {
          const candidate = join(dir, fileName);
          try {
            await access(candidate, accessMode);
            if (await isCwdDevBinary(candidate, fileName)) continue;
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
    const fileNames = candidateFileNames(name, platform);
    for (const dir of dirs) {
      for (const fileName of fileNames) {
        const path = join(dir, fileName);
        try {
          await access(path, accessMode);
          if (await isCwdDevBinary(path, fileName)) continue;
          const version = (
            await run(path, [asr ? "--help" : name === "yt-dlp" ? "--version" : "-version"], {
              signal,
            })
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
                    (await run(path, ["--ignore-config", "--help"], { signal }))
                      .split("--cookies-from-browser BROWSER")[1]
                      ?.split("Optionally")[0] ?? "",
                  )
                : undefined,
            libass: name === "ffmpeg" ? await supportsAss(path, signal) : undefined,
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
  if (ffmpeg.path && !ffmpeg.libass && platform === "darwin" && process.arch === "arm64") {
    const path = join(appPath, "node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg");
    try {
      if (await supportsAss(path, signal)) ffmpeg.burnPath = path;
      else ffmpeg.error = "MP4 烧录需要 libass";
    } catch (e) {
      signal?.throwIfAborted();
      ffmpeg.error = "MP4 烧录不可用 " + String(e);
    }
  }
  return { ffmpeg, ffprobe, "yt-dlp": yt, mlx_whisper: mlx, whisper };
}
async function supportsAss(path: string, signal?: AbortSignal) {
  return /\sass\s+V->V/.test(await run(path, ["-hide_banner", "-filters"], { signal }));
}
export function binary(caps: BinaryCapabilities, name: BinaryName) {
  const cap = caps[name];
  if (!cap.path) throw new Error(name + " " + cap.error);
  return cap.path;
}

import { access, constants, realpath } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, isAbsolute, join, resolve } from "node:path";
import type { BinaryCapabilities, BinaryName } from "@snap/core";
import { run } from "./process";

export async function probeBinaries(
  packaged: boolean,
  appPath: string,
  signal?: AbortSignal,
): Promise<BinaryCapabilities> {
  const dirs = [
    ...new Set([
      ...(process.env.PATH ?? "").split(delimiter).filter(isAbsolute),
      "/opt/homebrew/bin",
      "/usr/local/bin",
      "/opt/anaconda3/bin",
      join(homedir(), ".bun/bin"),
      join(homedir(), ".local/bin"),
    ]),
  ];
  async function findJsRuntime(): Promise<string | undefined> {
    for (const rt of ["deno", "node", "bun"] as const) {
      for (const dir of dirs) {
        const candidate = join(dir, rt);
        try {
          await access(candidate, constants.X_OK);
          if (packaged && resolve(process.cwd(), rt) === (await realpath(candidate))) continue;
          return `${rt}:${candidate}`;
        } catch {
          // try next
        }
      }
    }
    return undefined;
  }
  async function probe(name: BinaryName): Promise<BinaryCapabilities[BinaryName]> {
    const errors: string[] = [];
    const asr = name === "mlx_whisper" || name === "whisper";
    for (const dir of dirs) {
      const path = join(dir, name);
      try {
        await access(path, constants.X_OK);
        if (packaged && resolve(process.cwd(), name) === (await realpath(path))) continue;
        const version = (
          await run(path, [asr ? "--help" : name === "yt-dlp" ? "--version" : "-version"], {
            signal,
          })
        )
          .trim()
          .split("\n")[0];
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
    return { error: errors.join("\n") || "未安装" };
  }
  const [ffmpeg, ffprobe, yt, mlx, whisper] = await Promise.all([
    probe("ffmpeg"),
    probe("ffprobe"),
    probe("yt-dlp"),
    probe("mlx_whisper"),
    probe("whisper"),
  ]);
  if (ffmpeg.path && !ffmpeg.libass && process.platform === "darwin" && process.arch === "arm64") {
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

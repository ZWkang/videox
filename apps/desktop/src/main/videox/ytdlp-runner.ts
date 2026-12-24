import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, posix, resolve, win32 } from "node:path";
import {
  DEFAULT_TARGET_LANG,
  isTranslationSourceLang,
  isTranslationTargetLang,
  parseSubtitles,
  type BinaryCapabilities,
  type DownloadOptions,
  type ProbeResult,
  type TranslationSourceLang,
  type TranslationTargetLang,
  type VideoFormatOption,
  type VideoTask,
} from "@snap/core";
import { binary } from "./binary-resolver";
import { run } from "./process";

export function options(o: DownloadOptions): DownloadOptions {
  const { quality, format, cookies, browser, autoTranslate, asr, sourceLang, targetLang } = o;
  const proxy = typeof o.proxy === "string" ? o.proxy.trim() : "";
  if (
    !["best", "2160", "1440", "1080", "720", "480", "360"].includes(quality) ||
    !["mp4", "mkv"].includes(format) ||
    !["chrome", "safari", "firefox", "arc"].includes(browser) ||
    !["off", "whisper", "mlx_whisper"].includes(asr) ||
    typeof cookies !== "boolean" ||
    typeof autoTranslate !== "boolean" ||
    (sourceLang !== undefined && !isTranslationSourceLang(sourceLang)) ||
    (targetLang !== undefined && !isTranslationTargetLang(targetLang))
  )
    throw new Error("下载参数无效");
  if (proxy) {
    let parsed: URL;
    try {
      parsed = new URL(proxy);
    } catch {
      throw new Error("代理地址格式无效，请填写如 http://127.0.0.1:7890");
    }
    if (!["http:", "https:", "socks5:", "socks5h:"].includes(parsed.protocol)) {
      throw new Error("代理仅支持 http / https / socks5 协议");
    }
  }
  return {
    quality,
    format,
    cookies,
    browser,
    autoTranslate,
    asr,
    ...(proxy ? { proxy } : {}),
    ...(sourceLang !== undefined ? { sourceLang } : {}),
    ...(targetLang !== undefined ? { targetLang } : {}),
  };
}

function siteArgs(url: string): string[] {
  if (/(?:^|\.)bilibili\.com|^b23\.tv/i.test(new URL(url).hostname)) {
    return ["--referer", "https://www.bilibili.com/"];
  }
  return [];
}
const SUB_PREFS = [
  "en-orig",
  "en",
  "en-US",
  "en-GB",
  "ja-orig",
  "ja",
  "zh-Hans",
  "zh-CN",
  "zh-Hant",
  "zh-TW",
  "zh",
  "ko-orig",
  "ko",
  "fr-orig",
  "fr",
  "de-orig",
  "de",
  "es-orig",
  "es",
  "ru-orig",
  "ru",
  "pt-orig",
  "pt",
  "ar-orig",
  "ar",
] as const;

function sourceLangPrefs(sourceLang?: TranslationSourceLang): string[] {
  if (!sourceLang || sourceLang === "auto") return [...SUB_PREFS];
  if (sourceLang === "zh-CN") return ["zh-Hans", "zh-CN", "zh", "zh-Hant", "zh-TW", ...SUB_PREFS];
  if (sourceLang === "zh-TW") return ["zh-Hant", "zh-TW", "zh", "zh-Hans", "zh-CN", ...SUB_PREFS];
  return [`${sourceLang}-orig`, sourceLang, ...SUB_PREFS];
}

function pickLang(map?: Record<string, unknown>, sourceLang?: TranslationSourceLang) {
  if (!map || typeof map !== "object") return undefined;
  const keys = Object.keys(map).filter((k) => !/danmaku/i.test(k));
  for (const pref of sourceLangPrefs(sourceLang)) {
    const hit = keys.find((k) => k.toLowerCase() === pref.toLowerCase());
    if (hit) return hit;
  }
  return keys.find((k) =>
    /^(en|ja|zh|ko|fr|de|es|ru|pt|ar)(-[A-Z]{2}|-orig|-Hans|-Hant)?$/i.test(k),
  );
}

export function pickSubTrack(
  info: {
    subtitles?: Record<string, unknown>;
    automatic_captions?: Record<string, unknown>;
  },
  sourceLang?: TranslationSourceLang,
): { flag: "--write-subs" | "--write-auto-subs"; lang: string } | undefined {
  const native = pickLang(info.subtitles, sourceLang);
  if (native) return { flag: "--write-subs", lang: native };
  const auto = pickLang(info.automatic_captions, sourceLang);
  if (auto) return { flag: "--write-auto-subs", lang: auto };
  return undefined;
}

const QUALITY_TIERS: readonly {
  quality: DownloadOptions["quality"];
  minHeight: number;
  label: string;
}[] = [
  { quality: "2160", minHeight: 2000, label: "4K · 2160p" },
  { quality: "1440", minHeight: 1300, label: "2K · 1440p" },
  { quality: "1080", minHeight: 1000, label: "1080p 高清" },
  { quality: "720", minHeight: 680, label: "720p 标清" },
  { quality: "480", minHeight: 440, label: "480p 流畅" },
  { quality: "360", minHeight: 320, label: "360p 极速" },
];

interface RawFormat {
  vcodec?: string;
  acodec?: string;
  height?: number;
  fps?: number;
  filesize?: number;
  filesize_approx?: number;
}

function buildFormatOptions(rawFormats: unknown): VideoFormatOption[] {
  if (!Array.isArray(rawFormats)) return [];
  const list = rawFormats as RawFormat[];
  const bestAudioSize = list
    .filter((f) => f.vcodec === "none" && f.acodec && f.acodec !== "none")
    .reduce((max, f) => Math.max(max, f.filesize ?? f.filesize_approx ?? 0), 0);

  const videos = list.filter(
    (f) => f.vcodec && f.vcodec !== "none" && typeof f.height === "number" && f.height > 0,
  );
  const out: VideoFormatOption[] = [];
  for (const tier of QUALITY_TIERS) {
    const matched = videos.filter((f) => {
      const h = f.height ?? 0;
      const upper = Number(tier.quality) + 120;
      return h >= tier.minHeight && h <= upper;
    });
    if (!matched.length) continue;
    const best = matched.reduce((a, b) => ((b.fps ?? 0) > (a.fps ?? 0) ? b : a));
    const vSize = best.filesize ?? best.filesize_approx ?? 0;
    const hasAudio = best.acodec && best.acodec !== "none";
    const total = vSize > 0 ? vSize + (hasAudio ? 0 : bestAudioSize) : undefined;
    const fpsTag = best.fps && best.fps > 35 ? ` ${Math.round(best.fps)}fps` : "";
    out.push({
      quality: tier.quality,
      label: `${tier.label}${fpsTag}`,
      height: best.height ?? Number(tier.quality),
      fps: best.fps,
      sizeBytes: total,
    });
  }
  return out;
}

function validHttpUrl(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const trimmed = v.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : undefined;
}

export function pickThumbnails(info: { thumbnail?: unknown; thumbnails?: unknown }): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (v: unknown) => {
    const url = validHttpUrl(v);
    if (!url || seen.has(url)) return;
    seen.add(url);
    out.push(url);
  };
  push(info.thumbnail);
  if (Array.isArray(info.thumbnails)) {
    for (let i = info.thumbnails.length - 1; i >= 0; i--) {
      const entry = info.thumbnails[i] as { url?: unknown } | undefined;
      push(entry?.url);
      if (out.length >= 4) break;
    }
  }
  return out;
}

export function pickThumbnail(info: {
  thumbnail?: unknown;
  thumbnails?: unknown;
}): string | undefined {
  return pickThumbnails(info)[0];
}

const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024;

function detectImageMime(contentType: string | null, bytes: Buffer): string | undefined {
  const normalized = contentType?.split(";")[0]?.trim().toLowerCase();
  if (normalized?.startsWith("image/") && normalized !== "image/svg+xml") return normalized;
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return "image/jpeg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  )
    return "image/png";
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  )
    return "image/webp";
  if (bytes.length >= 6 && /^GIF8[79]a$/.test(bytes.subarray(0, 6).toString("ascii")))
    return "image/gif";
  return undefined;
}

export function extForImageMime(mime: string): string {
  switch (mime) {
    case "image/png":
      return ".png";
    case "image/webp":
      return ".webp";
    case "image/gif":
      return ".gif";
    default:
      return ".jpg";
  }
}

const THUMBNAIL_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function originReferer(pageUrl?: string): string | undefined {
  if (!pageUrl) return undefined;
  try {
    const parsed = new URL(pageUrl);
    if (!/^https?:$/i.test(parsed.protocol)) return undefined;
    return `${parsed.origin}/`;
  } catch {
    return undefined;
  }
}

async function fetchSingleThumbnail(
  url: string,
  signal: AbortSignal,
  fetcher: (input: string, init?: RequestInit) => Promise<Response>,
  referer?: string,
): Promise<{ bytes: Buffer; mime: string } | "forbidden" | undefined> {
  try {
    const headers: Record<string, string> = {
      Accept: "image/jpeg,image/webp,image/png,image/gif,*/*;q=0.8",
      "User-Agent": THUMBNAIL_UA,
      ...(referer ? { Referer: referer } : {}),
    };
    const res = await fetcher(url, {
      signal,
      ...(referer ? {} : { referrerPolicy: "no-referrer" }),
      headers,
    });
    if (res.status === 403 && !referer) return "forbidden";
    if (!res.ok) return undefined;
    const len = Number(res.headers.get("content-length"));
    if (Number.isFinite(len) && len > MAX_THUMBNAIL_BYTES) return undefined;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (!bytes.length || bytes.length > MAX_THUMBNAIL_BYTES) return undefined;
    const mime = detectImageMime(res.headers.get("content-type"), bytes);
    if (!mime) return undefined;
    return { bytes, mime };
  } catch {
    return undefined;
  }
}

export async function fetchThumbnail(
  url: string,
  signal?: AbortSignal,
  fetcher: (input: string, init?: RequestInit) => Promise<Response> = (input, init) =>
    fetch(input, init),
  pageUrl?: string,
): Promise<{ bytes: Buffer; mime: string } | undefined> {
  if (!/^https?:\/\//i.test(url)) return undefined;
  const timeout = AbortSignal.timeout(5_000);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const first = await fetchSingleThumbnail(url, combined, fetcher);
  if (first && first !== "forbidden") return first;
  if (first === "forbidden") {
    const referer = originReferer(pageUrl);
    if (referer) {
      const retry = await fetchSingleThumbnail(url, combined, fetcher, referer);
      if (retry && retry !== "forbidden") return retry;
    }
  }
  return undefined;
}

export async function fetchFirstThumbnail(
  urls: readonly string[],
  signal?: AbortSignal,
  fetcher: (input: string, init?: RequestInit) => Promise<Response> = (input, init) =>
    fetch(input, init),
  pageUrl?: string,
): Promise<{ bytes: Buffer; mime: string } | undefined> {
  for (const url of urls) {
    if (signal?.aborted) return undefined;
    const thumb = await fetchThumbnail(url, signal, fetcher, pageUrl);
    if (thumb) return thumb;
  }
  return undefined;
}

export async function probeUrl(
  url: string,
  rawOptions: DownloadOptions,
  caps: BinaryCapabilities,
  signal: AbortSignal,
): Promise<ProbeResult & { thumbnails?: string[] }> {
  const yt = binary(caps, "yt-dlp");
  const { browser, cookies, proxy, sourceLang } = options(rawOptions);
  if (cookies && browser === "arc" && !caps["yt-dlp"].arc)
    throw new Error("当前 yt-dlp 不支持 Arc 登录，请选择其他浏览器");
  const args = [
    "--ignore-config",
    "--no-update",
    "--no-playlist",
    ...(proxy ? ["--proxy", proxy] : []),
    ...siteArgs(url),
    ...(caps["yt-dlp"].jsRuntime ? ["--js-runtimes", caps["yt-dlp"].jsRuntime] : []),
    ...(cookies ? ["--cookies-from-browser", browser] : []),
    "--dump-single-json",
    "--",
    url,
  ];
  const info = JSON.parse(await run(yt, args, { signal }));
  if (typeof info.title !== "string" || !info.title) throw new Error("yt-dlp 未返回视频标题");
  const sub = pickSubTrack(info, sourceLang);
  const formats = buildFormatOptions(info.formats);
  const thumbnails = pickThumbnails(info);
  return {
    url,
    title: info.title,
    channel: typeof info.uploader === "string" ? info.uploader : info.channel,
    duration: typeof info.duration === "number" ? info.duration : undefined,
    thumbnail: thumbnails[0],
    thumbnails,
    subLang: sub?.lang,
    subNative: sub ? sub.flag === "--write-subs" : undefined,
    formats: formats.length ? formats : [{ quality: "best", label: "最佳画质", height: 0 }],
  };
}

function stripWinExtendedPrefix(filePath: string, platform: NodeJS.Platform): string {
  return platform === "win32" ? filePath.replace(/^\\\\\?\\(?=[a-zA-Z]:[\\/])/, "") : filePath;
}

export function isSamePath(
  a: string,
  b: string,
  platform: NodeJS.Platform = process.platform,
): boolean {
  const pathLib = platform === "win32" ? win32 : posix;
  const na = pathLib.resolve(stripWinExtendedPrefix(a, platform));
  const nb = pathLib.resolve(stripWinExtendedPrefix(b, platform));
  return platform === "win32" ? na.toLowerCase() === nb.toLowerCase() : na === nb;
}

export function isOutputInTaskDir(
  line: string,
  taskDir: string,
  platform: NodeJS.Platform = process.platform,
): boolean {
  const trimmed = line.trim();
  if (!trimmed || !taskDir) return false;
  const pathLib = platform === "win32" ? win32 : posix;
  const cleanDir = stripWinExtendedPrefix(taskDir, platform);
  const cleanLine = stripWinExtendedPrefix(trimmed, platform);
  if (!pathLib.isAbsolute(cleanDir) || !pathLib.isAbsolute(cleanLine)) {
    return false;
  }
  const normDir = pathLib.normalize(cleanDir);
  const normLine = pathLib.normalize(cleanLine);
  const rel = pathLib.relative(normDir, normLine);
  if (!rel || rel === "." || rel === ".." || pathLib.isAbsolute(rel)) {
    return false;
  }
  return !rel.includes(pathLib.sep) && !rel.includes("/") && !rel.includes("\\");
}

export async function resolveSafeTaskDir(taskDir: string): Promise<string> {
  const normalized = resolve(taskDir);
  const info = await lstat(normalized);
  if (info.isSymbolicLink() || !info.isDirectory()) {
    throw new Error("下载目录已被重定向");
  }
  const [realTaskDir, realParentDir] = await Promise.all([
    realpath(normalized),
    realpath(dirname(normalized)),
  ]);
  if (!isSamePath(dirname(realTaskDir), realParentDir)) {
    throw new Error("下载目录已被重定向");
  }
  return realTaskDir;
}

export async function resolveSafeFileInDir(filePath: string, dirPath: string): Promise<string> {
  const normalizedFile = resolve(filePath);
  const normalizedDir = resolve(dirPath);
  const info = await lstat(normalizedFile);
  if (info.isSymbolicLink() || !info.isFile()) {
    throw new Error("文件路径无效");
  }
  const [realFile, realDir] = await Promise.all([
    realpath(normalizedFile),
    realpath(normalizedDir),
  ]);
  if (!isSamePath(dirname(realFile), realDir)) {
    throw new Error("文件路径无效");
  }
  return realFile;
}

export function parseProgress(line: string) {
  const [prefix, pct, speed, eta, total] = line.split("|").map((s) => s.trim());
  if (prefix !== "vx" || !pct) return;
  const progress = Number.parseFloat(pct);
  if (Number.isFinite(progress)) return { progress, speed, eta, total };
}
export async function download(
  task: VideoTask,
  caps: BinaryCapabilities,
  signal: AbortSignal,
  update: (patch: Partial<VideoTask>) => void,
  onThumbnail?: (url: string) => void,
) {
  const yt = binary(caps, "yt-dlp"),
    ffmpeg = binary(caps, "ffmpeg");
  const { quality, format, browser, cookies, proxy } = options(task.options);
  if (cookies && browser === "arc" && !caps["yt-dlp"].arc)
    throw new Error("当前 yt-dlp 不支持 Arc 登录，请选择其他浏览器");
  const common = [
    "--ignore-config",
    "--no-update",
    "--no-playlist",
    "--ffmpeg-location",
    ffmpeg,
    ...(proxy ? ["--proxy", proxy] : []),
    ...siteArgs(task.url),
    ...(caps["yt-dlp"].jsRuntime ? ["--js-runtimes", caps["yt-dlp"].jsRuntime] : []),
    ...(cookies ? ["--cookies-from-browser", browser] : []),
  ];
  const info = JSON.parse(
    await run(yt, [...common, "--dump-single-json", "--", task.url], { signal }),
  );
  if (typeof info.title !== "string" || !info.title) throw new Error("yt-dlp 未返回视频标题");
  update({ title: info.title });
  const thumb = pickThumbnail(info);
  if (thumb) onThumbnail?.(thumb);
  await mkdir(task.dir, { recursive: true });
  const realTaskDir = await resolveSafeTaskDir(task.dir);
  const subTrack = pickSubTrack(info, task.options.sourceLang);
  const subArgs = subTrack
    ? [subTrack.flag, "--sub-langs", subTrack.lang, "--sub-format", "vtt/srt"]
    : [];
  const filter = quality === "best" ? "" : "[height<=?" + quality + "]";
  let output = "",
    last = 0;
  const pathLib = process.platform === "win32" ? win32 : posix;
  const candidateLines: string[] = [];
  await run(
    yt,
    [
      ...common,
      ...subArgs,
      "--newline",
      "--progress",
      "--progress-template",
      "download:vx|%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s|%(progress._total_bytes_str)s",
      "--print",
      "after_move:filepath",
      "--no-simulate",
      "-f",
      "bv*" + filter + "+ba/b" + filter,
      "-S",
      "vcodec:h264,acodec:aac",
      "--merge-output-format",
      format,
      "--remux-video",
      format,
      "-P",
      task.dir,
      "-o",
      "source.%(ext)s",
      "--",
      task.url,
    ],
    {
      signal,
      line: (line) => {
        const p = parseProgress(line);
        if (p) {
          if (Date.now() - last >= 250 || p.progress === 100) {
            last = Date.now();
            update(p);
          }
        } else {
          const trimmed = line.trim();
          if (!trimmed) return;
          if (isOutputInTaskDir(trimmed, task.dir) || isOutputInTaskDir(trimmed, realTaskDir)) {
            output = trimmed;
          } else {
            const clean = stripWinExtendedPrefix(trimmed, process.platform);
            if (pathLib.isAbsolute(clean)) {
              candidateLines.push(clean);
              if (candidateLines.length > 32) candidateLines.shift();
            }
          }
        }
      },
    },
  );
  if (output) {
    try {
      return await resolveSafeFileInDir(output, realTaskDir);
    } catch {
      throw new Error("yt-dlp 未返回任务目录中的视频");
    }
  }
  for (let i = candidateLines.length - 1; i >= 0; i--) {
    const clean = candidateLines[i]!;
    if (/\.(?:vtt|srt|part|ytdl|json)$/i.test(clean)) continue;
    try {
      return await resolveSafeFileInDir(clean, realTaskDir);
    } catch {
      // try previous candidate
    }
  }
  throw new Error("yt-dlp 未返回任务目录中的视频");
}
export async function readSubs(file: string) {
  const cues = parseSubtitles(await readFile(file, "utf8"));
  if (!cues.length) throw new Error("未解析出有效字幕 " + file);
  return cues;
}
export async function subtitles(
  task: VideoTask,
  file: string,
  caps: BinaryCapabilities,
  signal: AbortSignal,
  targetLang: TranslationTargetLang = DEFAULT_TARGET_LANG,
) {
  const names = task.url ? await readdir(task.dir) : [];
  const native = names
    .filter((n) => /^source\.(en|ja|zh|ko|fr|de|es|ru|pt|ar)[\w.-]*\.(vtt|srt)$/i.test(n))
    .toSorted((a, b) => a.length - b.length);
  const langOrder = ["en", "ja", "zh", "ko", "fr", "de", "es", "ru", "pt", "ar"];
  if (task.options.sourceLang && task.options.sourceLang !== "auto") {
    const base = task.options.sourceLang.split("-")[0]!;
    const idx = langOrder.indexOf(base);
    if (idx > 0) {
      langOrder.splice(idx, 1);
      langOrder.unshift(base);
    }
  }
  for (const lang of langOrder) {
    const name = native.find((n) => n.toLowerCase().startsWith("source." + lang));
    if (name) {
      let path: string;
      try {
        const safeDir = task.url ? await resolveSafeTaskDir(task.dir) : await realpath(task.dir);
        path = await resolveSafeFileInDir(join(task.dir, name), safeDir);
      } catch {
        throw new Error("字幕路径无效");
      }
      const cues = await readSubs(path);
      if (lang === "zh" && targetLang === "zh-CN")
        for (const c of cues) {
          c.zh = c.en;
          c.en = "";
        }
      return cues;
    }
  }
  const engine = task.options.asr;
  if (engine === "off") return [];
  const bin = binary(caps, engine);
  const help = await run(bin, ["--help"], { signal });
  const dir = await mkdtemp(join(tmpdir(), "videox-asr-"));
  try {
    const flag = help.includes("--output_dir") ? "_" : "-";
    await run(bin, [file, "--output" + flag + "dir", dir, "--output" + flag + "format", "srt"], {
      signal,
    });
    const name = (await readdir(dir)).find((n) => n.endsWith(".srt"));
    if (!name) throw new Error(engine + " 未生成 SRT 字幕");
    return await readSubs(join(dir, name));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

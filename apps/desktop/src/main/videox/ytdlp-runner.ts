import { mkdir, mkdtemp, readFile, readdir, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  parseSubtitles,
  type BinaryCapabilities,
  type DownloadOptions,
  type ProbeResult,
  type VideoFormatOption,
  type VideoTask,
} from "@snap/core";
import { binary } from "./binary-resolver";
import { run } from "./process";

export function options(o: DownloadOptions): DownloadOptions {
  const { quality, format, cookies, browser, autoTranslate, asr } = o;
  const proxy = typeof o.proxy === "string" ? o.proxy.trim() : "";
  if (
    !["best", "2160", "1440", "1080", "720", "480", "360"].includes(quality) ||
    !["mp4", "mkv"].includes(format) ||
    !["chrome", "safari", "firefox", "arc"].includes(browser) ||
    !["off", "whisper", "mlx_whisper"].includes(asr) ||
    typeof cookies !== "boolean" ||
    typeof autoTranslate !== "boolean"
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
  return { quality, format, cookies, browser, autoTranslate, asr, ...(proxy ? { proxy } : {}) };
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
] as const;

function pickLang(map?: Record<string, unknown>) {
  if (!map || typeof map !== "object") return undefined;
  const keys = Object.keys(map).filter((k) => !/danmaku/i.test(k));
  for (const pref of SUB_PREFS) {
    const hit = keys.find((k) => k.toLowerCase() === pref.toLowerCase());
    if (hit) return hit;
  }
  return keys.find((k) => /^(en|ja|zh)(-[A-Z]{2}|-orig|-Hans|-Hant)?$/i.test(k));
}

export function pickSubTrack(info: {
  subtitles?: Record<string, unknown>;
  automatic_captions?: Record<string, unknown>;
}): { flag: "--write-subs" | "--write-auto-subs"; lang: string } | undefined {
  const native = pickLang(info.subtitles);
  if (native) return { flag: "--write-subs", lang: native };
  const auto = pickLang(info.automatic_captions);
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

export async function probeUrl(
  url: string,
  rawOptions: DownloadOptions,
  caps: BinaryCapabilities,
  signal: AbortSignal,
): Promise<ProbeResult> {
  const yt = binary(caps, "yt-dlp");
  const { browser, cookies, proxy } = options(rawOptions);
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
  const sub = pickSubTrack(info);
  const formats = buildFormatOptions(info.formats);
  return {
    url,
    title: info.title,
    channel: typeof info.uploader === "string" ? info.uploader : info.channel,
    duration: typeof info.duration === "number" ? info.duration : undefined,
    thumbnail: typeof info.thumbnail === "string" ? info.thumbnail : undefined,
    subLang: sub?.lang,
    subNative: sub ? sub.flag === "--write-subs" : undefined,
    formats: formats.length ? formats : [{ quality: "best", label: "最佳画质", height: 0 }],
  };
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
  await mkdir(task.dir, { recursive: true });
  if ((await realpath(task.dir)) !== task.dir) throw new Error("下载目录已被重定向");
  const subTrack = pickSubTrack(info);
  const subArgs = subTrack
    ? [subTrack.flag, "--sub-langs", subTrack.lang, "--sub-format", "vtt/srt"]
    : [];
  const filter = quality === "best" ? "" : "[height<=?" + quality + "]";
  let output = "",
    last = 0;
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
        } else if (line.startsWith(task.dir + "/")) output = line;
      },
    },
  );
  if (!output || dirname(await realpath(output)) !== (await realpath(task.dir)))
    throw new Error("yt-dlp 未返回任务目录中的视频");
  return realpath(output);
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
) {
  const names = task.url ? await readdir(task.dir) : [];
  const native = names
    .filter((n) => /^source\.(en|ja|zh)[\w.-]*\.(vtt|srt)$/i.test(n))
    .toSorted((a, b) => a.length - b.length);
  for (const lang of ["en", "ja", "zh"]) {
    const name = native.find((n) => n.startsWith("source." + lang));
    if (name) {
      const path = await realpath(join(task.dir, name));
      if (dirname(path) !== (await realpath(task.dir))) throw new Error("字幕路径无效");
      const cues = await readSubs(path);
      if (lang === "zh")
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

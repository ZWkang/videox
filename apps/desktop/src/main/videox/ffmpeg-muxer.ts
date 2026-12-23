import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  clipCues,
  serializeAss,
  serializeMarkdown,
  serializeSrt,
  type BinaryCapabilities,
  type ExportOptions,
  type SubtitleCue,
  type VideoMetadata,
  type VideoSummary,
} from "@snap/core";
import { binary } from "./binary-resolver";
import { run } from "./process";
import { atomic } from "./store";

export async function probeVideo(
  file: string,
  caps: BinaryCapabilities,
  signal?: AbortSignal,
): Promise<VideoMetadata> {
  const { streams, format } = JSON.parse(
    await run(
      binary(caps, "ffprobe"),
      ["-v", "error", "-show_streams", "-show_format", "-of", "json", file],
      { signal },
    ),
  );
  const v = streams?.find(
    (s: { codec_type: string; disposition?: { attached_pic: number } }) =>
      s.codec_type === "video" && !s.disposition?.attached_pic,
  );
  if (!v || !(Number(format.duration) > 0) || !(Number(format.size) > 0) || !v.width || !v.height)
    throw new Error("未找到有效视频流或时长");
  const [a, b] = v.avg_frame_rate.split("/");
  return {
    width: v.width,
    height: v.height,
    fps: Number(b) ? Number(a) / Number(b) : 0,
    duration: Number(format.duration),
    size: Number(format.size),
    codec: v.codec_name,
    audio: streams.some((s: { codec_type: string }) => s.codec_type === "audio"),
  };
}
export async function waveform(
  file: string,
  meta: VideoMetadata,
  caps: BinaryCapabilities,
  signal: AbortSignal,
) {
  if (!meta.audio) return [];
  const peaks = Array<number>(400).fill(0);
  let sample = 0;
  await run(
    binary(caps, "ffmpeg"),
    ["-nostdin", "-v", "error", "-i", file, "-vn", "-ac", "1", "-ar", "8000", "-f", "u8", "pipe:1"],
    {
      signal,
      chunk: (data) => {
        for (const byte of data) {
          const i = Math.min(399, Math.floor((sample++ * 400) / (8000 * meta.duration)));
          peaks[i] = Math.max(peaks[i]!, Math.abs(byte - 128));
        }
      },
    },
  );
  if (!sample) throw new Error("FFmpeg 未返回音频数据");
  const peak = Math.max(1, ...peaks);
  return peaks.map((p) => p / peak);
}
export async function extractPoster(
  file: string,
  dest: string,
  duration: number,
  caps: BinaryCapabilities,
  signal?: AbortSignal,
) {
  await mkdir(dirname(dest), { recursive: true });
  const seek = Math.max(0, Math.min(3, duration * 0.15)).toFixed(2);
  await atomic(dest, async (temp) => {
    await run(
      binary(caps, "ffmpeg"),
      [
        "-nostdin",
        "-v",
        "error",
        "-ss",
        seek,
        "-i",
        file,
        "-frames:v",
        "1",
        "-vf",
        "scale=640:-2",
        "-q:v",
        "3",
        "-f",
        "image2",
        temp,
      ],
      { signal },
    );
  });
  return dest;
}
export async function exportVideo(
  file: string,
  target: string,
  cues: SubtitleCue[],
  { format, style, clipStart, clipEnd }: ExportOptions,
  caps: BinaryCapabilities,
  signal: AbortSignal,
  meta?: { title: string; summary?: VideoSummary },
) {
  signal.throwIfAborted();
  const hasClip =
    typeof clipStart === "number" &&
    typeof clipEnd === "number" &&
    Number.isFinite(clipStart) &&
    Number.isFinite(clipEnd) &&
    clipEnd > clipStart + 0.1;
  const activeCues = hasClip ? clipCues(cues, clipStart, clipEnd) : cues;
  if (format === "md") {
    const md = serializeMarkdown(meta?.title || "VideoX", activeCues, meta?.summary);
    await atomic(target, (temp) => writeFile(temp, md, "utf8"));
    return;
  }
  const srt = serializeSrt(activeCues, style);
  if (!srt) throw new Error("当前语言或片段范围没有可导出的字幕");
  const ass = serializeAss(activeCues, style);
  await atomic(target, async (temp) => {
    if (format === "srt" || format === "ass") return writeFile(temp, format === "srt" ? srt : ass);
    const cwd = await mkdtemp(join(tmpdir(), "videox-"));
    try {
      await writeFile(join(cwd, "captions.ass"), ass);
      let bin = binary(caps, "ffmpeg");
      const clipArgs = hasClip
        ? ["-ss", clipStart.toFixed(3), "-t", (clipEnd - clipStart).toFixed(3)]
        : [];
      const args = ["-nostdin", "-v", "error", ...clipArgs, "-i", file];
      if (format === "mkv") {
        await writeFile(join(cwd, "captions.srt"), srt);
        args.push(
          "-i",
          "captions.ass",
          "-i",
          "captions.srt",
          "-map",
          "0:V:0",
          "-map",
          "0:a?",
          "-map",
          "1:s",
          "-map",
          "2:s",
          "-c",
          "copy",
          "-disposition:s:0",
          "default",
          "-disposition:s:1",
          "0",
          "-f",
          "matroska",
        );
      } else if (format === "mp4") {
        if (!caps.ffmpeg.libass) {
          if (!caps.ffmpeg.burnPath) throw new Error("MP4 烧录需要支持 libass 的 FFmpeg");
          bin = caps.ffmpeg.burnPath;
        }
        args.push(
          "-map",
          "0:V:0",
          "-map",
          "0:a?",
          "-vf",
          "ass=captions.ass,pad=ceil(iw/2)*2:ceil(ih/2)*2",
          "-c:v",
          "libx264",
          "-pix_fmt",
          "yuv420p",
          "-c:a",
          "aac",
          "-movflags",
          "+faststart",
          "-f",
          "mp4",
        );
      } else throw new Error("导出格式无效");
      await run(bin, [...args, temp], { cwd, signal });
      await probeVideo(temp, caps, signal);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
}

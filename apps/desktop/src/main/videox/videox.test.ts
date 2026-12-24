import assert from "node:assert/strict";
import {
  chmod,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { afterEach, test } from "node:test";
import type { BinaryCapabilities, VideoTask } from "@snap/core";
import { endpoint } from "./llm-translator";
import { run } from "./process";
import { atomic, Store, validId } from "./store";
import {
  download,
  extForImageMime,
  fetchFirstThumbnail,
  fetchThumbnail,
  isOutputInTaskDir,
  isSamePath,
  options,
  parseProgress,
  pickSubTrack,
  pickThumbnail,
  pickThumbnails,
  readSubs,
  resolveSafeFileInDir,
  resolveSafeTaskDir,
} from "./ytdlp-runner";

const dirs: string[] = [];
async function directory() {
  const path = await mkdtemp(join(tmpdir(), "vx-test-"));
  dirs.push(path);
  return path;
}
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});
function unavailable(): never {
  throw new Error("钥匙串不可用");
}
const vault = {
  isEncryptionAvailable: () => false,
  encryptString: unavailable,
  decryptString: unavailable,
};
test("concurrent changes serialize and unavailable encryption cannot save plaintext", async () => {
  const dir = await directory(),
    store = new Store(dir, vault);
  await store.init(dir);
  const updates = Array.from({ length: 8 }, () =>
    store.update((d) => {
      d.settings.batchSize++;
    }),
  );
  await Promise.all(updates);
  const before = await readFile(join(dir, "state.json"), "utf8");
  assert.equal(JSON.parse(before).settings.batchSize, 33);
  assert.throws(() => store.setKey(store.state, "example"), /不可用/);
  assert.equal(await readFile(join(dir, "state.json"), "utf8"), before);
  assert.equal(store.state.settings.hasApiKey, false);
  assert.throws(() => store.cues("../escape"));
  assert.equal(validId("a/b"), false);
});
test("corrupt data is backed up and an interrupted write preserves the destination", async () => {
  const dir = await directory(),
    path = join(dir, "state.json");
  await writeFile(path, "{broken");
  await assert.rejects(new Store(dir, vault).init(dir), /bak/);
  const bak = (await readdir(dir)).find((n) => n.endsWith(".bak"));
  assert.ok(bak);
  assert.equal(await readFile(join(dir, bak), "utf8"), "{broken");
  await assert.rejects(
    atomic(path, async (temp) => {
      await writeFile(temp, "partial");
      throw new Error("interrupted");
    }),
    /interrupted/,
  );
  assert.equal(await readFile(path, "utf8"), "{broken");
  assert.equal((await readdir(dir)).length, 2);
});
test("reject invalid options, insecure endpoints and malformed subtitles", async () => {
  const dir = await directory(),
    store = new Store(dir, vault);
  await store.init(dir);
  assert.throws(() => options({ ...store.state.settings, format: "../mp4" as "mp4" }));
  assert.throws(() => endpoint("http://example.com"));
  assert.equal(endpoint("http://127.0.0.1:11434/v1/"), "http://127.0.0.1:11434/v1");
  const path = join(dir, "broken.vtt");
  await writeFile(path, "WEBVTT");
  await assert.rejects(readSubs(path), /有效字幕/);
});
test("progress only accepts the yt-dlp template", () => {
  assert.deepEqual(parseProgress("vx| 21.3%| 2.5MiB/s|00:30| 100MiB"), {
    progress: 21.3,
    speed: "2.5MiB/s",
    eta: "00:30",
    total: "100MiB",
  });
  assert.equal(parseProgress("[download] 12%"), undefined);
});
test("runner reports nonzero exits, launch failures, pre-abort, and flushes all lines", async () => {
  await assert.rejects(
    run(process.execPath, ["-e", "console.error('child failure');process.exit(3)"]),
    /child failure/,
  );
  await assert.rejects(run(join(await directory(), "missing"), []), { code: "ENOENT" });
  await assert.rejects(
    async () => run(process.execPath, [], { signal: AbortSignal.abort() }),
    /abort/i,
  );
  const lines: string[] = [];
  await run(
    process.execPath,
    ["-e", "process.stdout.write('first\\r\\nsecond\\nfinal-without-newline')"],
    { line: (entry) => lines.push(entry) },
  );
  assert.deepEqual(lines, ["first", "second", "final-without-newline"]);
});

test("pickThumbnail falls back to thumbnails list and rejects non-http URLs", () => {
  assert.equal(
    pickThumbnail({ thumbnail: "http://i0.hdslb.com/bfs/archive/demo.jpg" }),
    "http://i0.hdslb.com/bfs/archive/demo.jpg",
  );
  assert.equal(
    pickThumbnail({
      thumbnail: "file:///etc/passwd",
      thumbnails: [
        { url: "https://cdn.example.com/small.jpg" },
        { url: "https://cdn.example.com/large.webp" },
      ],
    }),
    "https://cdn.example.com/large.webp",
  );
  assert.equal(pickThumbnail({ thumbnail: "javascript:alert(1)", thumbnails: [] }), undefined);
});

test("fetchThumbnail enforces no-referrer, image validation, and graceful fallback", async () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  let capturedInit: RequestInit | undefined;
  const ok = await fetchThumbnail(
    "http://i0.hdslb.com/cover.jpg",
    undefined,
    async (_url, init) => {
      capturedInit = init;
      return new Response(jpeg, {
        status: 200,
        headers: { "content-type": "application/octet-stream" },
      });
    },
  );
  assert.equal(capturedInit?.referrerPolicy, "no-referrer");
  assert.equal(ok?.mime, "image/jpeg");
  assert.equal(extForImageMime(ok!.mime), ".jpg");
  assert.equal(extForImageMime("image/webp"), ".webp");

  const html = await fetchThumbnail(
    "https://example.com/blocked",
    undefined,
    async () =>
      new Response("<html>403</html>", { status: 200, headers: { "content-type": "text/html" } }),
  );
  assert.equal(html, undefined);

  const svg = await fetchThumbnail(
    "https://example.com/x.svg",
    undefined,
    async () =>
      new Response("<svg/>", { status: 200, headers: { "content-type": "image/svg+xml" } }),
  );
  assert.equal(svg, undefined);

  const failed = await fetchThumbnail("https://example.com/err", undefined, async () => {
    throw new Error("network down");
  });
  assert.equal(failed, undefined);
});

test("fetchThumbnail retries 403 with origin referer and fetchFirstThumbnail falls back across candidates", async () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const calls: { url: string; referer?: string; referrerPolicy?: string }[] = [];
  const retried = await fetchThumbnail(
    "https://cdn.example.com/cover.jpg",
    undefined,
    async (url, init) => {
      const headers = new Headers(init?.headers);
      calls.push({
        url,
        referer: headers.get("referer") ?? undefined,
        referrerPolicy: init?.referrerPolicy,
      });
      if (!headers.get("referer")) return new Response("forbidden", { status: 403 });
      return new Response(jpeg, { status: 200, headers: { "content-type": "image/jpeg" } });
    },
    "https://www.douyin.com/video/123456",
  );
  assert.equal(retried?.mime, "image/jpeg");
  assert.equal(calls.length, 2);
  assert.equal(calls[0]?.referrerPolicy, "no-referrer");
  assert.equal(calls[1]?.referer, "https://www.douyin.com/");

  const urls = pickThumbnails({
    thumbnail: "https://cdn.example.com/broken.jpg",
    thumbnails: [
      { url: "https://cdn.example.com/fallback.jpg" },
      { url: "https://cdn.example.com/broken.jpg" },
    ],
  });
  assert.deepEqual(urls, [
    "https://cdn.example.com/broken.jpg",
    "https://cdn.example.com/fallback.jpg",
  ]);
  const fallback = await fetchFirstThumbnail(urls, undefined, async (url) => {
    if (url.includes("broken")) return new Response("not found", { status: 404 });
    return new Response(jpeg, { status: 200, headers: { "content-type": "image/jpeg" } });
  });
  assert.equal(fallback?.mime, "image/jpeg");
});

test("store backfills default translation languages and validates download language options", async () => {
  const dir = await directory();
  await writeFile(
    join(dir, "state.json"),
    JSON.stringify({
      tasks: [],
      terms: [],
      settings: {
        appearance: "dark",
        downloadDir: dir,
        quality: "1080",
        format: "mp4",
        cookies: false,
        browser: "chrome",
        asr: "off",
        autoTranslate: false,
        exportFormat: "mkv",
        provider: "DeepSeek",
        model: "deepseek-chat",
        baseUrl: "https://api.deepseek.com/v1",
        hasApiKey: false,
        keyPreview: "",
        batchSize: 25,
      },
    }),
  );
  const store = new Store(dir, vault);
  await store.init(dir);
  assert.equal(store.state.settings.sourceLang, "auto");
  assert.equal(store.state.settings.targetLang, "zh-CN");

  const valid = options({
    ...store.state.settings,
    sourceLang: "ja",
    targetLang: "en",
  });
  assert.equal(valid.sourceLang, "ja");
  assert.equal(valid.targetLang, "en");
  assert.throws(() => options({ ...store.state.settings, targetLang: "auto" as unknown as "en" }));
  assert.deepEqual(pickSubTrack({ subtitles: { en: [], ko: [] } }, "ko"), {
    flag: "--write-subs",
    lang: "ko",
  });
});

test("isOutputInTaskDir and isSamePath handle Windows backslashes, drive casing, extended paths, and block traversal", () => {
  const winDir = "C:\\Users\\alice\\Downloads\\VideoX\\12345678-1234-1234-1234-1234567890ab";
  assert.equal(isOutputInTaskDir(`${winDir}\\source.mp4`, winDir, "win32"), true);
  assert.equal(
    isOutputInTaskDir(
      "c:\\Users\\alice\\Downloads\\VideoX\\12345678-1234-1234-1234-1234567890ab\\source.mkv",
      winDir,
      "win32",
    ),
    true,
  );
  assert.equal(
    isOutputInTaskDir(
      "c:/Users/alice/Downloads/VideoX/12345678-1234-1234-1234-1234567890ab/source.mp4",
      winDir,
      "win32",
    ),
    true,
  );
  assert.equal(isOutputInTaskDir(`\\\\?\\${winDir}\\source.mp4`, winDir, "win32"), true);
  assert.equal(isOutputInTaskDir(`${winDir}\\..source.mp4`, winDir, "win32"), true);
  assert.equal(isOutputInTaskDir(`${winDir}-evil\\source.mp4`, winDir, "win32"), false);
  assert.equal(isOutputInTaskDir(`${winDir}\\nested\\source.mp4`, winDir, "win32"), false);
  assert.equal(isOutputInTaskDir(`${winDir}\\..\\escape.mp4`, winDir, "win32"), false);
  assert.equal(isOutputInTaskDir("source.mp4", winDir, "win32"), false);
  assert.equal(isOutputInTaskDir("C:source.mp4", winDir, "win32"), false);
  assert.equal(isSamePath(winDir, winDir.toLowerCase(), "win32"), true);
  assert.equal(isSamePath(`\\\\?\\${winDir}`, winDir, "win32"), true);

  const macDir = "/Users/alice/Downloads/VideoX/12345678-1234-1234-1234-1234567890ab";
  assert.equal(isOutputInTaskDir(`${macDir}/source.mp4`, macDir, "darwin"), true);
  assert.equal(isOutputInTaskDir(`${macDir}-evil/source.mp4`, macDir, "darwin"), false);
  assert.equal(isOutputInTaskDir(`${macDir}/../escape.mp4`, macDir, "darwin"), false);
  assert.equal(isOutputInTaskDir("source.mp4", macDir, "darwin"), false);
  assert.equal(isSamePath(macDir, `${macDir}/`, "darwin"), true);
});

test("resolveSafeTaskDir and resolveSafeFileInDir allow parent symlinks while blocking symlink escapes", async () => {
  const root = await directory();
  const realDownloads = join(root, "real-downloads");
  const linkDownloads = join(root, "link-downloads");
  const taskId = "12345678-1234-1234-1234-1234567890ab";
  const realTaskDir = join(realDownloads, "VideoX", taskId);
  const linkTaskDir = join(linkDownloads, "VideoX", taskId);
  const outsideDir = join(root, "outside");

  await mkdir(realTaskDir, { recursive: true });
  await mkdir(join(realTaskDir, "nested"), { recursive: true });
  await mkdir(outsideDir, { recursive: true });
  await symlink(realDownloads, linkDownloads, process.platform === "win32" ? "junction" : "dir");

  const realVideo = join(realTaskDir, "source.mp4");
  const linkVideo = join(linkTaskDir, "source.mp4");
  const nestedVideo = join(realTaskDir, "nested", "source.mp4");
  const outsideVideo = join(outsideDir, "secret.mp4");
  await writeFile(realVideo, "mp4-bytes", "utf8");
  await writeFile(nestedVideo, "nested-bytes", "utf8");
  await writeFile(outsideVideo, "outside-bytes", "utf8");

  // Parent directory symlink (and Windows 8.3 short paths in tmpdir) must be accepted
  const canonicalTaskDir = await realpath(realTaskDir);
  const canonicalVideo = await realpath(realVideo);
  assert.equal(isSamePath(await resolveSafeTaskDir(linkTaskDir), canonicalTaskDir), true);
  assert.equal(
    isSamePath(await resolveSafeFileInDir(linkVideo, linkTaskDir), canonicalVideo),
    true,
  );
  assert.equal(
    isSamePath(await resolveSafeFileInDir(realVideo, linkTaskDir), canonicalVideo),
    true,
  );

  if (process.platform === "win32") {
    const lowerDriveDir = linkTaskDir[0]!.toLowerCase() + linkTaskDir.slice(1);
    const upperDriveFile = linkVideo[0]!.toUpperCase() + linkVideo.slice(1);
    assert.equal(isSamePath(await resolveSafeTaskDir(lowerDriveDir), canonicalTaskDir), true);
    assert.equal(
      isSamePath(await resolveSafeFileInDir(upperDriveFile, lowerDriveDir), canonicalVideo),
      true,
    );
  }

  // Task dir itself replaced by a symlink/junction (with or without trailing slash) must be rejected
  const redirectedTaskDir = join(realDownloads, "VideoX", "redirected-task");
  await symlink(outsideDir, redirectedTaskDir, process.platform === "win32" ? "junction" : "dir");
  await assert.rejects(() => resolveSafeTaskDir(redirectedTaskDir), /重定向/);
  await assert.rejects(() => resolveSafeTaskDir(`${redirectedTaskDir}${sep}`), /重定向/);

  // Traversal, nested paths, and directory targets must be rejected
  await assert.rejects(
    () =>
      resolveSafeFileInDir(
        join(realTaskDir, "..", "..", "..", "outside", "secret.mp4"),
        realTaskDir,
      ),
    /路径无效/,
  );
  await assert.rejects(() => resolveSafeFileInDir(nestedVideo, realTaskDir), /路径无效/);
  await assert.rejects(() => resolveSafeFileInDir(realTaskDir, realTaskDir), /路径无效/);

  // File symlink escaping task dir must be rejected (skip only if unprivileged Windows forbids file symlinks)
  const escapedLink = join(realTaskDir, "escaped.mp4");
  let createdFileSymlink = false;
  try {
    await symlink(outsideVideo, escapedLink, "file");
    createdFileSymlink = true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "EPERM") throw err;
  }
  if (createdFileSymlink) {
    await assert.rejects(() => resolveSafeFileInDir(escapedLink, realTaskDir), /路径无效/);
  }
});

test("download accepts parent-symlinked task dir with canonical yt-dlp output and rejects redirected task dir", async () => {
  const root = await directory();
  const binDir = join(root, "bin");
  const realDownloads = join(root, "real-downloads");
  const linkDownloads = join(root, "link-downloads");
  const outsideDir = join(root, "outside");
  const taskId = "12345678-1234-1234-1234-1234567890ab";

  await Promise.all([
    mkdir(binDir, { recursive: true }),
    mkdir(realDownloads, { recursive: true }),
    mkdir(outsideDir, { recursive: true }),
  ]);
  await symlink(realDownloads, linkDownloads, process.platform === "win32" ? "junction" : "dir");

  const fakeScriptPath = join(binDir, "fake-ytdlp.mjs");
  await writeFile(
    fakeScriptPath,
    `
    import { realpathSync, writeFileSync } from "node:fs";
    import { join } from "node:path";
    const args = process.argv.slice(2);
    if (args.includes("--dump-single-json")) {
      console.log(JSON.stringify({ title: "Cross Platform Demo" }));
      process.exit(0);
    }
    const pIdx = args.indexOf("-P");
    const targetDir = pIdx >= 0 ? args[pIdx + 1] : "";
    const outFile = join(realpathSync(targetDir), "source.mp4");
    writeFileSync(outFile, "fake-mp4-data");
    console.log("vx| 100.0%| 10MiB/s|00:00| 1MiB");
    console.log(outFile);
    `,
    "utf8",
  );

  let fakeYtDlp: string;
  if (process.platform === "win32") {
    fakeYtDlp = join(binDir, "yt-dlp.cmd");
    await writeFile(fakeYtDlp, `@echo off\r\n"${process.execPath}" "%~dp0fake-ytdlp.mjs" %*\r\n`);
  } else {
    fakeYtDlp = join(binDir, "yt-dlp");
    await writeFile(
      fakeYtDlp,
      `#!/bin/sh\nexec "${process.execPath}" "$(dirname "$0")/fake-ytdlp.mjs" "$@"\n`,
      "utf8",
    );
    await chmod(fakeYtDlp, 0o755);
  }

  const caps: BinaryCapabilities = {
    ffmpeg: { path: process.execPath, version: "7.1", libass: true },
    ffprobe: { path: process.execPath, version: "7.1" },
    "yt-dlp": { path: fakeYtDlp, version: "2026.03.17", arc: false },
    mlx_whisper: { error: "未安装" },
    whisper: { error: "未安装" },
  };

  const baseTask: VideoTask = {
    id: taskId,
    url: "https://example.com/watch?v=abc&t=12",
    title: "Pending",
    dir: join(linkDownloads, "VideoX", taskId),
    options: {
      quality: "1080",
      format: "mp4",
      cookies: false,
      browser: "chrome",
      autoTranslate: false,
      asr: "off",
    },
    state: "downloading",
    progress: 0,
    count: 0,
    reviewed: 0,
    revision: 0,
  };

  const patches: Partial<VideoTask>[] = [];
  const downloaded = await download(baseTask, caps, new AbortController().signal, (p) =>
    patches.push(p),
  );
  const expectedFile = await realpath(join(realDownloads, "VideoX", taskId, "source.mp4"));
  assert.equal(isSamePath(downloaded, expectedFile), true);
  assert.ok(patches.some((p) => p.title === "Cross Platform Demo"));
  assert.ok(patches.some((p) => p.progress === 100));

  // Redirected task dir itself must fail before invoking download
  const redirectedDir = join(realDownloads, "VideoX", "redirected-download");
  await symlink(outsideDir, redirectedDir, process.platform === "win32" ? "junction" : "dir");
  await assert.rejects(
    () =>
      download({ ...baseTask, dir: redirectedDir }, caps, new AbortController().signal, () => {}),
    /重定向/,
  );
});

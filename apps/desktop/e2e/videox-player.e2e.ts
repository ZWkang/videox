import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { access, mkdir, mkdtemp, realpath, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterAll, beforeAll, describe, test } from "bun:test";

interface CdpTarget {
  id: string;
  type: string;
  title: string;
  url: string;
  webSocketDebuggerUrl?: string;
}

class CdpClient {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (err: Error) => void }
  >();

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data)) as {
        id?: number;
        result?: unknown;
        error?: { message?: string };
      };
      if (msg.id === undefined) return;
      const entry = this.pending.get(msg.id);
      if (!entry) return;
      this.pending.delete(msg.id);
      if (msg.error) entry.reject(new Error(msg.error.message ?? "CDP error"));
      else entry.resolve(msg.result);
    });
  }

  static connect(wsUrl: string): Promise<CdpClient> {
    return new Promise((resolveConnect, rejectConnect) => {
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => {
        ws.close();
        rejectConnect(new Error(`CDP connect timeout: ${wsUrl}`));
      }, 8000);
      ws.addEventListener(
        "open",
        () => {
          clearTimeout(timer);
          resolveConnect(new CdpClient(ws));
        },
        { once: true },
      );
      ws.addEventListener(
        "error",
        () => {
          clearTimeout(timer);
          rejectConnect(new Error(`CDP websocket error: ${wsUrl}`));
        },
        { once: true },
      );
    });
  }

  send<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolveReq, rejectReq) => {
      this.pending.set(id, {
        resolve: resolveReq as (value: unknown) => void,
        reject: rejectReq,
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate<T>(expression: string): Promise<T> {
    const res = await this.send<{
      result?: { value?: T };
      exceptionDetails?: { text?: string; exception?: { description?: string } };
    }>("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ??
          res.exceptionDetails.text ??
          "Runtime.evaluate failed",
      );
    }
    return res.result?.value as T;
  }

  close() {
    this.ws.close();
  }
}

async function getFreePort(): Promise<number> {
  return new Promise((resolvePort, rejectPort) => {
    const server = createServer();
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        server.close();
        rejectPort(new Error("Failed to allocate port"));
        return;
      }
      const { port } = addr;
      server.close(() => resolvePort(port));
    });
    server.on("error", rejectPort);
  });
}

async function waitFor<T>(
  fn: () => Promise<T | null | undefined | false>,
  timeoutMs = 15000,
  label = "condition",
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (err) {
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${label}${lastError ? `: ${String(lastError)}` : ""}`);
}

async function listTargets(port: number): Promise<CdpTarget[]> {
  const res = await fetch(`http://127.0.0.1:${port}/json/list`);
  if (!res.ok) throw new Error(`CDP /json/list HTTP ${res.status}`);
  return (await res.json()) as CdpTarget[];
}

async function generateSampleMp4(dest: string): Promise<void> {
  await new Promise<void>((resolveRun, rejectRun) => {
    const proc = spawn(
      "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "testsrc=duration=4:size=640x360:rate=24",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:duration=4",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-shortest",
        dest,
      ],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    let stderr = "";
    proc.stderr?.on("data", (chunk) => {
      stderr += String(chunk);
    });
    proc.on("error", rejectRun);
    proc.on("exit", (code) => {
      if (code === 0) resolveRun();
      else rejectRun(new Error(`ffmpeg exited ${code}: ${stderr.slice(-300)}`));
    });
  });
}

const DESKTOP_DIR = resolve(import.meta.dir, "..");
const ELECTRON_BIN = join(DESKTOP_DIR, "node_modules", ".bin", "electron");
const BUILT_MAIN = join(DESKTOP_DIR, "out", "main", "index.js");
const BUILT_RENDERER = join(DESKTOP_DIR, "out", "renderer", "index.html");

describe("VideoX Player Window E2E", () => {
  let tempRoot = "";
  let debugPort = 0;
  let electronProc: ChildProcess | null = null;
  let mainCdp: CdpClient | null = null;
  const taskId = randomUUID();

  beforeAll(async () => {
    await access(BUILT_MAIN);
    await access(BUILT_RENDERER);

    tempRoot = await realpath(await mkdtemp(join(tmpdir(), "videox-e2e-")));
    const userDataDir = join(tempRoot, "userdata");
    const videoxStoreDir = join(userDataDir, "videox");
    const mediaDir = join(tempRoot, "media");
    await mkdir(videoxStoreDir, { recursive: true });
    await mkdir(mediaDir, { recursive: true });

    const mp4Path = join(mediaDir, "sample.mp4");
    await generateSampleMp4(mp4Path);
    const mp4RealPath = await realpath(mp4Path);
    const mp4Stat = await stat(mp4RealPath);

    const cues = [
      {
        id: 1,
        start: 0,
        end: 2,
        en: "Hello standalone player",
        zh: "你好，独立播放窗口",
        status: "reviewed",
      },
      {
        id: 2,
        start: 2,
        end: 4,
        en: "Picture in picture works",
        zh: "画中画小窗已就绪",
        status: "machine",
      },
    ];
    await writeFile(join(videoxStoreDir, `${taskId}.json`), JSON.stringify(cues), "utf8");
    await writeFile(
      join(videoxStoreDir, "state.json"),
      JSON.stringify({
        tasks: [
          {
            id: taskId,
            title: "E2E Sample Video",
            url: "",
            dir: dirname(mp4RealPath),
            file: mp4RealPath,
            options: {
              quality: "1080",
              format: "mp4",
              cookies: false,
              browser: "chrome",
              autoTranslate: false,
              asr: "off",
            },
            state: "done",
            progress: 100,
            meta: {
              width: 640,
              height: 360,
              fps: 24,
              duration: 4,
              codec: "h264",
              size: mp4Stat.size,
              audio: true,
            },
            count: 2,
            translated: 2,
            reviewed: 1,
            revision: 1,
            opened: Date.now(),
          },
        ],
        terms: [],
        presets: [],
        settings: {
          appearance: "dark",
          downloadDir: mediaDir,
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
      "utf8",
    );

    debugPort = await getFreePort();
    const env = { ...process.env };
    delete env.ELECTRON_RENDERER_URL;

    electronProc = spawn(
      ELECTRON_BIN,
      [
        DESKTOP_DIR,
        `--user-data-dir=${userDataDir}`,
        `--remote-debugging-port=${debugPort}`,
        "--autoplay-policy=no-user-gesture-required",
      ],
      {
        cwd: DESKTOP_DIR,
        env,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );

    const mainTarget = await waitFor(
      async () => {
        const targets = await listTargets(debugPort);
        return targets.find(
          (t) =>
            t.type === "page" && t.url.includes("index.html") && !t.url.includes("window=player"),
        );
      },
      20000,
      "main Electron window",
    );

    assert.ok(mainTarget.webSocketDebuggerUrl, "Main window CDP websocket URL missing");
    mainCdp = await CdpClient.connect(mainTarget.webSocketDebuggerUrl);

    await waitFor(
      () =>
        mainCdp!.evaluate<boolean>(
          `Boolean(window.videox && document.body.innerText.includes("字幕编辑"))`,
        ),
      15000,
      "VideoX renderer bootstrap",
    );
  }, 30000);

  afterAll(async () => {
    mainCdp?.close();
    if (electronProc && electronProc.exitCode === null) {
      electronProc.kill("SIGTERM");
      await new Promise((r) => setTimeout(r, 800));
      if (electronProc.exitCode === null) electronProc.kill("SIGKILL");
    }
    if (tempRoot) {
      await rm(tempRoot, { recursive: true, force: true });
    }
  });

  test("editor theater mode, standalone player window, PiP transition, live style sync, and position handoff", async () => {
    assert.ok(mainCdp);

    // 1. Open the seeded video in 字幕编辑
    await mainCdp.evaluate(`(() => {
      const navButtons = Array.from(document.querySelectorAll("nav button"));
      const editorBtn = navButtons.find((b) => b.textContent?.includes("字幕编辑"));
      editorBtn?.click();
    })()`);

    await waitFor(
      () =>
        mainCdp!.evaluate<boolean>(
          `Boolean(document.querySelector("video") && document.body.innerText.includes("你好，独立播放窗口"))`,
        ),
      10000,
      "editor view with bilingual subtitle",
    );

    // Wait for inline video metadata to load and seek to 0.6s
    await waitFor(
      () =>
        mainCdp!.evaluate<boolean>(`(() => {
          const v = document.querySelector("video");
          return Boolean(v && v.readyState >= 1);
        })()`),
      10000,
      "inline video metadata loaded",
    );

    await mainCdp.evaluate(`(() => {
      const v = document.querySelector("video");
      if (v) v.currentTime = 0.6;
    })()`);

    // 2. Toggle Theater mode via keyboard 't' and verify subtitle table + inspector collapse
    await mainCdp.evaluate(
      `window.dispatchEvent(new KeyboardEvent("keydown", { key: "t", bubbles: true }))`,
    );
    await waitFor(
      () => mainCdp!.evaluate<boolean>(`document.querySelectorAll('[role="row"]').length === 0`),
      5000,
      "theater mode collapsed subtitle table",
    );

    // Exit theater mode via Escape
    await mainCdp.evaluate(
      `window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`,
    );
    await waitFor(
      () => mainCdp!.evaluate<boolean>(`document.querySelectorAll('[role="row"]').length === 2`),
      5000,
      "theater mode restored subtitle table",
    );

    // 3. Open standalone player window from editor IPC / button
    await mainCdp.evaluate(`(async () => {
      const v = document.querySelector("video");
      if (v) { v.muted = true; await v.play().catch(() => {}); }
      const btn = Array.from(document.querySelectorAll("button")).find((b) =>
        b.getAttribute("aria-label") === "独立窗口播放" || b.title === "独立窗口播放"
      );
      if (btn) btn.click();
      else await window.videox.player.open({ taskId: ${JSON.stringify(taskId)}, mode: "standard", position: 0.6, playing: false });
    })()`);

    const playerTarget = await waitFor(
      async () => {
        const targets = await listTargets(debugPort);
        return targets.find((t) => t.type === "page" && t.url.includes("window=player"));
      },
      15000,
      "standalone player BrowserWindow",
    );

    assert.ok(playerTarget.webSocketDebuggerUrl);
    const playerCdp = await CdpClient.connect(playerTarget.webSocketDebuggerUrl);

    try {
      // Main editor should pause inline playback and show the active player badge
      const mainPausedAndBadged = await waitFor(
        () =>
          mainCdp!.evaluate<boolean>(`(() => {
            const v = document.querySelector("video");
            return Boolean(v && v.paused && document.body.innerText.includes("独立窗口播放中"));
          })()`),
        8000,
        "main editor paused and showing player badge",
      );
      assert.equal(mainPausedAndBadged, true);

      // Player window loads video and renders bilingual subtitle for cue #1
      await waitFor(
        () =>
          playerCdp.evaluate<boolean>(
            `Boolean(document.querySelector("video") && document.body.innerText.includes("你好，独立播放窗口"))`,
          ),
        10000,
        "player window video and subtitle",
      );

      // Verify initial state in standard mode
      const stdState = await playerCdp.evaluate<{
        open: boolean;
        mode: string;
        alwaysOnTop: boolean;
      }>(`window.videox.player.getState()`);
      assert.equal(stdState.open, true);
      assert.equal(stdState.mode, "standard");
      assert.equal(stdState.alwaysOnTop, false);

      // 4. Switch to PiP mode via 'p' hotkey
      await playerCdp.evaluate(
        `window.dispatchEvent(new KeyboardEvent("keydown", { key: "p", bubbles: true }))`,
      );

      const pipState = await waitFor(
        async () => {
          const s = await playerCdp.evaluate<{
            open: boolean;
            mode: string;
            alwaysOnTop: boolean;
          }>(`window.videox.player.getState()`);
          return s.mode === "pip" && s.alwaysOnTop ? s : null;
        },
        8000,
        "PiP mode transition",
      );
      assert.equal(pipState.mode, "pip");
      assert.equal(pipState.alwaysOnTop, true);

      // Main editor badge updates to 画中画播放中
      await waitFor(
        () => mainCdp!.evaluate<boolean>(`document.body.innerText.includes("画中画播放中")`),
        5000,
        "main editor PiP badge",
      );

      // 5. Seek player to cue #2 (2.5s) and verify subtitle updates to cue #2
      await playerCdp.evaluate(`(() => {
        const v = document.querySelector("video");
        if (v) v.currentTime = 2.5;
      })()`);
      await waitFor(
        () => playerCdp.evaluate<boolean>(`document.body.innerText.includes("画中画小窗已就绪")`),
        8000,
        "player window cue #2 subtitle",
      );

      // Sync position to main process before closing
      await playerCdp.evaluate(`window.videox.player.update({ position: 2.5, playing: false })`);

      // 6. Close player window via main editor's 收回 button and verify position handoff
      await mainCdp.evaluate(`(() => {
        const btn = Array.from(document.querySelectorAll("button")).find((b) =>
          b.textContent?.trim() === "收回"
        );
        btn?.click();
      })()`);

      await waitFor(
        async () => {
          const targets = await listTargets(debugPort);
          return !targets.some((t) => t.type === "page" && t.url.includes("window=player"));
        },
        8000,
        "player window closed",
      );

      const syncedPosition = await waitFor(
        async () => {
          const pos = await mainCdp!.evaluate<number>(
            `document.querySelector("video")?.currentTime ?? 0`,
          );
          return Math.abs(pos - 2.5) < 0.3 ? pos : null;
        },
        8000,
        "main editor synced playback position",
      );
      assert.ok(syncedPosition >= 2.2 && syncedPosition <= 2.8);
    } finally {
      playerCdp.close();
    }
  }, 30000);
});

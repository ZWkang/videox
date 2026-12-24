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
          locale: "zh-CN",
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
          `Boolean(window.videox && document.body.innerText.includes("媒体库"))`,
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

  test("drag overlay safety, theater volume/3x speed, standalone player handoff, and PiP transition", async () => {
    assert.ok(mainCdp);

    // 1. Open 媒体库 and verify poster images disable native dragging
    await mainCdp.evaluate(`(() => {
      const navButtons = Array.from(document.querySelectorAll("nav button"));
      const libBtn = navButtons.find((b) => b.textContent?.includes("媒体库"));
      libBtn?.click();
    })()`);

    await waitFor(
      () =>
        mainCdp!.evaluate<boolean>(
          `document.body.innerText.includes("E2E Sample Video") && document.querySelectorAll("main img").length > 0`,
        ),
      10000,
      "library view with seeded video card",
    );

    const allPostersNonDraggable = await mainCdp.evaluate<boolean>(
      `Array.from(document.querySelectorAll("img")).every((img) => img.draggable === false)`,
    );
    assert.equal(allPostersNonDraggable, true, "All poster images must have draggable=false");

    // 2. Verify non-file drag never triggers import overlay, while file drag opens and reliably closes
    const nonFileTriggered = await mainCdp.evaluate<boolean>(`(() => {
      const main = document.querySelector("main");
      const dt = new DataTransfer();
      dt.setData("text/plain", "internal-drag");
      main?.dispatchEvent(new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: dt }));
      main?.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
      return document.body.innerText.includes("松开鼠标即可导入");
    })()`);
    assert.equal(nonFileTriggered, false, "Internal non-file drag must not show import overlay");

    const dispatchFileDragEnter = `(() => {
      const main = document.querySelector("main");
      const dt = new DataTransfer();
      dt.items.add(new File(["x"], "demo.mp4", { type: "video/mp4" }));
      main?.dispatchEvent(new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: dt }));
      main?.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
    })()`;

    await mainCdp.evaluate(dispatchFileDragEnter);
    await waitFor(
      () => mainCdp!.evaluate<boolean>(`document.body.innerText.includes("松开鼠标即可导入")`),
      4000,
      "file drag import overlay shown",
    );

    // Leaving window via child element must clear overlay
    await mainCdp.evaluate(`(() => {
      const main = document.querySelector("main");
      main?.dispatchEvent(new DragEvent("dragleave", { bubbles: true, cancelable: true, relatedTarget: null }));
    })()`);
    await waitFor(
      () => mainCdp!.evaluate<boolean>(`!document.body.innerText.includes("松开鼠标即可导入")`),
      4000,
      "file drag overlay cleared on dragleave",
    );

    // Escape and pointermove safety exits must also clear overlay
    await mainCdp.evaluate(dispatchFileDragEnter);
    await waitFor(
      () => mainCdp!.evaluate<boolean>(`document.body.innerText.includes("松开鼠标即可导入")`),
      4000,
      "file drag overlay shown before Escape",
    );
    await mainCdp.evaluate(
      `window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))`,
    );
    await waitFor(
      () => mainCdp!.evaluate<boolean>(`!document.body.innerText.includes("松开鼠标即可导入")`),
      4000,
      "file drag overlay cleared on Escape",
    );

    await mainCdp.evaluate(dispatchFileDragEnter);
    await waitFor(
      () => mainCdp!.evaluate<boolean>(`document.body.innerText.includes("松开鼠标即可导入")`),
      4000,
      "file drag overlay shown before pointermove",
    );
    await mainCdp.evaluate(
      `window.dispatchEvent(new PointerEvent("pointermove", { bubbles: true }))`,
    );
    await waitFor(
      () => mainCdp!.evaluate<boolean>(`!document.body.innerText.includes("松开鼠标即可导入")`),
      4000,
      "file drag overlay cleared on pointermove",
    );

    // 3. Open VideoTheaterView by clicking the seeded card
    await mainCdp.evaluate(`(() => {
      const cardBtn = Array.from(document.querySelectorAll("main button")).find((b) =>
        b.textContent?.includes("E2E Sample Video")
      );
      cardBtn?.click();
    })()`);

    await waitFor(
      () =>
        mainCdp!.evaluate<boolean>(
          `Boolean(document.querySelector("video") && document.body.innerText.includes("你好，独立播放窗口"))`,
        ),
      10000,
      "theater view with bilingual subtitle",
    );

    await waitFor(
      () =>
        mainCdp!.evaluate<boolean>(`(() => {
          const v = document.querySelector("video");
          return Boolean(v && v.readyState >= 1);
        })()`),
      10000,
      "theater video metadata loaded",
    );

    await mainCdp.evaluate(`(() => {
      const v = document.querySelector("video");
      if (v) {
        v.pause();
        v.currentTime = 0.6;
      }
    })()`);

    // 4. Verify on-demand volume slider (hidden by default, expands on hover, adjusts & restores on mute toggle)
    const initialVolWidth = await mainCdp.evaluate<number>(
      `document.querySelector('input[aria-label="音量"]')?.parentElement?.getBoundingClientRect().width ?? -1`,
    );
    assert.equal(initialVolWidth, 0, "Volume slider must be collapsed by default");

    const volBtnPoint = await mainCdp.evaluate<{ x: number; y: number } | null>(`(() => {
      const btn = document.querySelector('button[aria-label="静音"]');
      if (!btn) return null;
      const r = btn.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    assert.ok(volBtnPoint, "Volume button rect missing");

    await mainCdp.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: volBtnPoint.x,
      y: volBtnPoint.y,
    });

    await waitFor(
      () =>
        mainCdp!.evaluate<boolean>(
          `(document.querySelector('input[aria-label="音量"]')?.parentElement?.getBoundingClientRect().width ?? 0) > 40`,
        ),
      4000,
      "volume slider expanded on hover",
    );

    const volAfterAdjust = await mainCdp.evaluate<{ volume: number; muted: boolean }>(`(() => {
      const slider = document.querySelector('input[aria-label="音量"]');
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      if (slider && setter) {
        setter.call(slider, "40");
        slider.dispatchEvent(new Event("input", { bubbles: true }));
      }
      const v = document.querySelector("video");
      return { volume: v?.volume ?? -1, muted: Boolean(v?.muted) };
    })()`);
    assert.ok(Math.abs(volAfterAdjust.volume - 0.4) < 0.05);
    assert.equal(volAfterAdjust.muted, false);

    // Mute and unmute must restore 0.4
    await mainCdp.evaluate(`document.querySelector('button[aria-label="静音"]')?.click()`);
    await waitFor(
      () =>
        mainCdp!.evaluate<boolean>(`(() => {
          const v = document.querySelector("video");
          return Boolean(v && v.muted && v.volume === 0);
        })()`),
      4000,
      "video muted via volume button",
    );
    await mainCdp.evaluate(`document.querySelector('button[aria-label="取消静音"]')?.click()`);
    await waitFor(
      () =>
        mainCdp!.evaluate<boolean>(`(() => {
          const v = document.querySelector("video");
          return Boolean(v && !v.muted && Math.abs(v.volume - 0.4) < 0.05);
        })()`),
      4000,
      "video unmuted restoring previous volume",
    );

    await mainCdp.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: 100,
      y: 120,
    });
    await waitFor(
      () =>
        mainCdp!.evaluate<boolean>(
          `(document.querySelector('input[aria-label="音量"]')?.parentElement?.getBoundingClientRect().width ?? 1) === 0`,
        ),
      4000,
      "volume slider collapsed on pointerleave",
    );

    // 5. Cycle speed to 3x and verify playbackRate
    for (let i = 0; i < 4; i += 1) {
      await mainCdp.evaluate(`document.querySelector('button[title="切换倍速"]')?.click()`);
    }
    await waitFor(
      () =>
        mainCdp!.evaluate<boolean>(`(() => {
          const btn = document.querySelector('button[title="切换倍速"]');
          const v = document.querySelector("video");
          return btn?.textContent?.trim() === "3×" && v?.playbackRate === 3;
        })()`),
      4000,
      "theater playback speed reached 3x",
    );

    // 6. Verify Cmd+K search modal Escape closes modal without exiting theater view
    await mainCdp.evaluate(
      `window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true }))`,
    );
    await waitFor(
      () =>
        mainCdp!.evaluate<boolean>(
          `Boolean(document.querySelector('button[aria-label="关闭搜索"]'))`,
        ),
      4000,
      "search modal opened",
    );
    await mainCdp.evaluate(`(() => {
      const closeBtn = document.querySelector('button[aria-label="关闭搜索"]');
      if (closeBtn instanceof HTMLElement) closeBtn.focus();
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    })()`);
    await waitFor(
      () =>
        mainCdp!.evaluate<boolean>(
          `!document.querySelector('button[aria-label="关闭搜索"]') && Boolean(document.querySelector("video"))`,
        ),
      4000,
      "search modal closed while staying in theater view",
    );

    // 7. Pop out standalone player window and verify 3x speed handoff + PiP transition
    await mainCdp.evaluate(`(() => {
      const btn = Array.from(document.querySelectorAll("button")).find((b) =>
        b.textContent?.includes("弹出窗口")
      );
      btn?.click();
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
      await waitFor(
        () =>
          playerCdp.evaluate<boolean>(
            `Boolean(document.querySelector("video") && document.body.innerText.includes("你好，独立播放窗口"))`,
          ),
        10000,
        "player window video and subtitle",
      );

      // Verify initial state in standard mode inherited 3x speed and collapsed volume slider
      const stdState = await playerCdp.evaluate<{
        open: boolean;
        mode: string;
        alwaysOnTop: boolean;
        speed: number;
      }>(`window.videox.player.getState()`);
      assert.equal(stdState.open, true);
      assert.equal(stdState.mode, "standard");
      assert.equal(stdState.alwaysOnTop, false);
      assert.equal(stdState.speed, 3);

      const playerInitialVolWidth = await playerCdp.evaluate<number>(
        `document.querySelector('input[aria-label="音量"]')?.parentElement?.getBoundingClientRect().width ?? -1`,
      );
      assert.equal(
        playerInitialVolWidth,
        0,
        "Standalone player volume slider must be collapsed by default",
      );

      // Switch to PiP mode via 'p' hotkey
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

      // Seek player to cue #2 (2.5s) and verify subtitle updates
      await playerCdp.evaluate(`(() => {
        const v = document.querySelector("video");
        if (v) {
          v.pause();
          v.currentTime = 2.5;
        }
      })()`);
      await waitFor(
        () => playerCdp.evaluate<boolean>(`document.body.innerText.includes("画中画小窗已就绪")`),
        8000,
        "player window cue #2 subtitle",
      );

      await playerCdp.evaluate(`window.videox.player.close()`);

      await waitFor(
        async () => {
          const targets = await listTargets(debugPort);
          return !targets.some((t) => t.type === "page" && t.url.includes("window=player"));
        },
        8000,
        "player window closed",
      );
    } finally {
      playerCdp.close();
    }
  }, 45000);
});

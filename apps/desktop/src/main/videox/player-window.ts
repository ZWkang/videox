import { fileURLToPath } from "node:url";
import { createTranslator, resolveUiLocale } from "@snap/core";
import { app, BrowserWindow, Menu, screen, type WebContents } from "electron";
import type {
  PlayerOpenOptions,
  PlayerUpdatePatch,
  PlayerWindowMode,
  PlayerWindowState,
} from "../../shared/videox-ipc";
import { computePlayerBounds, normalizeAspectRatio } from "./player-bounds";
import type { VideoXService } from "./service";

const INITIAL_STATE: PlayerWindowState = {
  open: false,
  taskId: null,
  mode: "standard",
  alwaysOnTop: false,
  fullscreen: false,
  position: 0,
  playing: false,
  speed: 1,
};

export class VideoXPlayerWindowManager {
  private win: BrowserWindow | null = null;
  private state: PlayerWindowState = { ...INITIAL_STATE };
  private standardBounds: Electron.Rectangle | null = null;
  private pipBounds: Electron.Rectangle | null = null;
  private aspectRatio = 16 / 9;

  constructor(
    private readonly mainWindow: BrowserWindow,
    private readonly service: VideoXService,
    private readonly onStateChanged: (state: PlayerWindowState) => void,
  ) {}

  getState(): PlayerWindowState {
    return { ...this.state };
  }

  getWebContents(): WebContents | null {
    return this.win && !this.win.isDestroyed() ? this.win.webContents : null;
  }

  private emitState() {
    this.onStateChanged(this.getState());
  }

  private getTargetWorkArea() {
    const refBounds =
      this.win && !this.win.isDestroyed()
        ? this.win.getBounds()
        : !this.mainWindow.isDestroyed()
          ? this.mainWindow.getBounds()
          : undefined;
    const display = refBounds ? screen.getDisplayMatching(refBounds) : screen.getPrimaryDisplay();
    return display.workArea;
  }

  private getTranslator() {
    const locale = resolveUiLocale(this.service.snapshot().settings.locale, app.getLocale());
    return createTranslator(locale);
  }

  private resolveTaskAspect(taskId: string): { title: string; ratio: number } {
    const t = this.getTranslator();
    const task = this.service.snapshot().tasks.find((item) => item.id === taskId);
    return {
      title: task?.title || t("player.defaultTitle"),
      ratio: normalizeAspectRatio(task?.meta?.width, task?.meta?.height),
    };
  }

  private applyModeChrome(win: BrowserWindow, mode: PlayerWindowMode, alwaysOnTop: boolean) {
    const isPip = mode === "pip";
    if (isPip && win.isFullScreen()) {
      win.setFullScreen(false);
    }
    win.setMinimumSize(isPip ? 280 : 600, isPip ? 168 : 380);
    if (process.platform === "darwin") {
      win.setWindowButtonVisibility(!isPip);
      win.setVisibleOnAllWorkspaces(isPip || alwaysOnTop, { visibleOnFullScreen: isPip });
    }
    win.setAlwaysOnTop(alwaysOnTop, "floating");
    win.setAspectRatio(isPip ? this.aspectRatio : 0);
  }

  private async loadRenderer(win: BrowserWindow) {
    const dev = !app.isPackaged && process.env.ELECTRON_RENDERER_URL;
    if (dev) {
      const url = new URL(dev);
      url.searchParams.set("window", "player");
      await win.loadURL(url.toString());
    } else {
      await win.loadFile(fileURLToPath(new URL("../renderer/index.html", import.meta.url)), {
        query: { window: "player" },
      });
    }
  }

  async open(options: PlayerOpenOptions): Promise<PlayerWindowState> {
    const mode: PlayerWindowMode = options.mode ?? "standard";
    const { title, ratio } = this.resolveTaskAspect(options.taskId);
    this.aspectRatio = ratio;
    const alwaysOnTop = mode === "pip" ? true : this.state.open ? this.state.alwaysOnTop : false;
    const workArea = this.getTargetWorkArea();
    const targetBounds =
      (mode === "pip" ? this.pipBounds : this.standardBounds) ??
      computePlayerBounds(mode, workArea, ratio);

    this.state = {
      open: true,
      taskId: options.taskId,
      mode,
      alwaysOnTop,
      fullscreen: false,
      position: Number.isFinite(options.position) ? Math.max(0, options.position ?? 0) : 0,
      playing: Boolean(options.playing),
      speed: options.speed ?? this.state.speed ?? 1,
      style: options.style ?? this.state.style,
    };

    if (this.win && !this.win.isDestroyed()) {
      this.win.setTitle(title);
      this.applyModeChrome(this.win, mode, alwaysOnTop);
      this.win.setBounds(targetBounds, false);
      if (this.win.isMinimized()) this.win.restore();
      if (mode === "pip") this.win.showInactive();
      else {
        this.win.show();
        this.win.focus();
      }
      this.emitState();
      return this.getState();
    }

    const win = new BrowserWindow({
      ...targetBounds,
      minWidth: mode === "pip" ? 280 : 600,
      minHeight: mode === "pip" ? 168 : 380,
      title,
      titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
      trafficLightPosition: { x: 12, y: 12 },
      backgroundColor: "#090A0C",
      show: false,
      fullscreenable: true,
      autoHideMenuBar: true,
      webPreferences: {
        preload: fileURLToPath(new URL("../preload/index.cjs", import.meta.url)),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    this.win = win;
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (event) => event.preventDefault());
    this.applyModeChrome(win, mode, alwaysOnTop);

    win.on("enter-full-screen", () => {
      this.state = { ...this.state, fullscreen: true };
      this.emitState();
    });
    win.on("leave-full-screen", () => {
      this.state = { ...this.state, fullscreen: false };
      this.emitState();
    });
    win.on("resize", () => {
      if (win.isDestroyed() || win.isFullScreen()) return;
      if (this.state.mode === "pip") this.pipBounds = win.getBounds();
      else this.standardBounds = win.getBounds();
    });
    win.on("move", () => {
      if (win.isDestroyed() || win.isFullScreen()) return;
      if (this.state.mode === "pip") this.pipBounds = win.getBounds();
      else this.standardBounds = win.getBounds();
    });
    win.on("closed", () => {
      this.win = null;
      this.state = {
        ...this.state,
        open: false,
        fullscreen: false,
        playing: false,
      };
      this.emitState();
    });

    await this.loadRenderer(win);
    if (!win.isDestroyed()) {
      if (mode === "pip") win.showInactive();
      else {
        win.show();
        win.focus();
      }
      this.emitState();
    }
    return this.getState();
  }

  update(patch: PlayerUpdatePatch): PlayerWindowState {
    const prevMode = this.state.mode;
    const nextMode = patch.mode ?? prevMode;
    const nextAlwaysOnTop =
      patch.alwaysOnTop !== undefined
        ? patch.alwaysOnTop
        : patch.mode !== undefined
          ? nextMode === "pip"
          : this.state.alwaysOnTop;

    this.state = {
      ...this.state,
      ...(patch.mode !== undefined ? { mode: nextMode } : {}),
      alwaysOnTop: nextAlwaysOnTop,
      ...(patch.position !== undefined && Number.isFinite(patch.position)
        ? { position: Math.max(0, patch.position) }
        : {}),
      ...(patch.playing !== undefined ? { playing: patch.playing } : {}),
      ...(patch.speed !== undefined ? { speed: patch.speed } : {}),
      ...(patch.style !== undefined ? { style: patch.style } : {}),
    };

    const win = this.win;
    if (win && !win.isDestroyed()) {
      if (patch.mode !== undefined && patch.mode !== prevMode) {
        if (!win.isFullScreen()) {
          if (prevMode === "pip") this.pipBounds = win.getBounds();
          else this.standardBounds = win.getBounds();
        }
        this.applyModeChrome(win, nextMode, nextAlwaysOnTop);
        const workArea = this.getTargetWorkArea();
        const nextBounds =
          (nextMode === "pip" ? this.pipBounds : this.standardBounds) ??
          computePlayerBounds(nextMode, workArea, this.aspectRatio);
        win.setBounds(nextBounds, true);
      } else if (patch.alwaysOnTop !== undefined) {
        this.applyModeChrome(win, nextMode, nextAlwaysOnTop);
      }

      if (patch.fullscreen !== undefined && this.state.mode === "standard") {
        win.setFullScreen(patch.fullscreen);
      }
    }

    this.emitState();
    return this.getState();
  }

  focusMainAndHidePip(): void {
    if (this.win && !this.win.isDestroyed() && this.state.mode === "pip") {
      this.win.close();
    }
    if (!this.mainWindow.isDestroyed()) {
      if (this.mainWindow.isMinimized()) this.mainWindow.restore();
      this.mainWindow.show();
      this.mainWindow.focus();
    }
  }

  showContextMenu(): void {
    const win = this.win;
    if (!win || win.isDestroyed()) return;
    const t = this.getTranslator();
    const isPip = this.state.mode === "pip";
    const menu = Menu.buildFromTemplate([
      {
        label: isPip ? t("main.playerMenu.expand") : t("main.playerMenu.pip"),
        click: () => {
          this.update({ mode: isPip ? "standard" : "pip" });
        },
      },
      {
        label: t("main.playerMenu.alwaysOnTop"),
        type: "checkbox",
        checked: this.state.alwaysOnTop,
        click: () => {
          this.update({ alwaysOnTop: !this.state.alwaysOnTop });
        },
      },
      ...(!isPip
        ? [
            {
              label: this.state.fullscreen
                ? t("main.playerMenu.exitFullscreen")
                : t("main.playerMenu.enterFullscreen"),
              click: () => {
                this.update({ fullscreen: !this.state.fullscreen });
              },
            },
          ]
        : []),
      { type: "separator" },
      {
        label: t("main.playerMenu.backToMain"),
        click: () => {
          this.focusMainAndHidePip();
        },
      },
      { type: "separator" },
      {
        label: t("main.playerMenu.close"),
        click: () => {
          this.close();
        },
      },
    ]);
    menu.popup({ window: win });
  }

  close(): void {
    if (this.win && !this.win.isDestroyed()) {
      this.win.close();
    }
  }

  destroy(): void {
    if (this.win && !this.win.isDestroyed()) {
      this.win.destroy();
    }
    this.win = null;
  }
}

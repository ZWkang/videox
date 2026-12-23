import { fileURLToPath } from "node:url";
import { app, BrowserWindow, dialog, Menu, nativeImage, protocol, Tray } from "electron";
import { VIDEOX_IPC_CHANNELS } from "../shared/videox-ipc";
import { registerVideoX } from "./videox/ipc";

app.setName("VideoX");
protocol.registerSchemesAsPrivileged([
  {
    scheme: "videox-media",
    privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true },
  },
]);

let tray: Tray | null = null;

async function launch() {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1100,
    minHeight: 700,
    title: "VideoX",
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
    trafficLightPosition: { x: 14, y: 15 },
    backgroundColor: "#17181B",
    show: false,
    webPreferences: {
      preload: fileURLToPath(new URL("../preload/index.cjs", import.meta.url)),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event) => event.preventDefault());
  const { service, player } = registerVideoX(win);
  let quitting = false,
    closed = false;

  const emitLifecycle = (hidden: boolean) => {
    if (!win.isDestroyed()) {
      win.webContents.send(VIDEOX_IPC_CHANNELS.windowLifecycle, { hidden });
    }
  };
  win.on("hide", () => emitLifecycle(true));
  win.on("minimize", () => emitLifecycle(true));
  win.on("show", () => emitLifecycle(false));
  win.on("restore", () => emitLifecycle(false));

  const show = () => {
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  };

  if (process.platform === "darwin") {
    const empty = nativeImage.createEmpty();
    tray = new Tray(empty);
    tray.setTitle("VX");
    tray.setToolTip("VideoX — 视频下载与双语字幕");
    const refreshTrayMenu = () => {
      if (!tray) return;
      const snap = service.snapshot();
      const runningCount = snap.tasks.filter(
        (t) => !t.paused && !["done", "error", "cancelled"].includes(t.state),
      ).length;
      tray.setTitle(runningCount > 0 ? `VX · ${runningCount}` : "VX");
      tray.setContextMenu(
        Menu.buildFromTemplate([
          {
            label: runningCount > 0 ? `进行中：${runningCount} 个任务` : "当前空闲",
            enabled: false,
          },
          { type: "separator" },
          { label: "显示 VideoX 窗口", click: show },
          { type: "separator" },
          {
            label: "退出 VideoX",
            click: () => {
              app.quit();
            },
          },
        ]),
      );
    };
    tray.on("click", show);
    await service.init();
    refreshTrayMenu();
    const timer = setInterval(refreshTrayMenu, 3000);
    app.on("before-quit", () => clearInterval(timer));
  } else {
    await service.init();
  }

  app.on("before-quit", (event) => {
    if (closed) return;
    event.preventDefault();
    if (quitting) return;
    quitting = true;
    player.destroy();
    void service
      .close()
      .then(() => {
        tray?.destroy();
        tray = null;
        closed = true;
        app.quit();
      })
      .catch(fatal);
  });
  win.on("close", (event) => {
    if (!quitting) {
      event.preventDefault();
      if (process.platform === "darwin") win.hide();
      else app.quit();
    }
  });
  app.on("activate", show);
  app.on("second-instance", show);

  const dev = !app.isPackaged && process.env.ELECTRON_RENDERER_URL;
  if (dev) await win.loadURL(dev);
  else await win.loadFile(fileURLToPath(new URL("../renderer/index.html", import.meta.url)));
  show();
}
function fatal(error: unknown) {
  console.error(error);
  dialog.showErrorBox("VideoX", String(error));
  app.exit(1);
}
if (app.requestSingleInstanceLock()) void app.whenReady().then(launch).catch(fatal);
else app.quit();

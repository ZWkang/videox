import type { DownloadOptions } from "@snap/core";
import {
  app,
  clipboard,
  ipcMain,
  net,
  protocol,
  shell,
  type BrowserWindow,
  type IpcMainInvokeEvent,
} from "electron";
import {
  VIDEOX_IPC_CHANNELS as channels,
  type PlayerOpenOptions,
  type PlayerUpdatePatch,
  type VideoXCommand,
} from "../../shared/videox-ipc";
import { createMediaProtocolHandler, SessionFrameStore } from "../protocol-core";
import { VideoXPlayerWindowManager } from "./player-window";
import { VideoXService } from "./service";
import { checkForVideoXUpdate, isAllowedExternalUrl } from "./updater";

export function registerVideoX(window: BrowserWindow) {
  let player: VideoXPlayerWindowManager | null = null;

  const broadcast = (channel: string, value: unknown) => {
    if (!window.isDestroyed()) window.webContents.send(channel, value);
    const playerWc = player?.getWebContents();
    if (playerWc && !playerWc.isDestroyed()) playerWc.send(channel, value);
  };

  const service = new VideoXService(
    (data) => broadcast(channels.changed, data),
    (message) => broadcast(channels.error, message),
  );

  player = new VideoXPlayerWindowManager(window, service, (state) => {
    broadcast(channels.playerChanged, state);
  });

  const isTrustedSender = (event: IpcMainInvokeEvent) => {
    if (event.sender === window.webContents && event.senderFrame === window.webContents.mainFrame) {
      return true;
    }
    const playerWc = player?.getWebContents();
    return Boolean(
      playerWc && event.sender === playerWc && event.senderFrame === playerWc.mainFrame,
    );
  };

  const stream = createMediaProtocolHandler(new SessionFrameStore(), {
    resolveMediaFilePath: (id, variant) =>
      variant === "video" ? service.media(id) : variant === "poster" ? service.poster(id) : null,
  });
  protocol.handle("videox-media", async (request) => {
    if (!/^videox-media:\/\/item\/[a-f0-9-]+\/(video|poster)$/.test(request.url))
      return new Response(null, { status: 403 });
    try {
      return await stream(request);
    } catch (e) {
      console.error(e);
      return new Response(null, { status: 404 });
    }
  });
  function handle<T>(channel: string, handler: (arg: T) => unknown) {
    ipcMain.handle(channel, (event, arg: T) => {
      if (!isTrustedSender(event)) throw new Error("请求来源无效");
      return service.track(Promise.resolve(handler(arg)));
    });
  }
  handle(channels.snapshot, () => service.snapshot());
  handle(channels.command, (c: VideoXCommand) => service.command(c));
  handle(channels.cues, (id: string) => service.cues(id));
  handle(channels.waveform, (id: string) => service.waveform(id));
  handle(channels.probe, (arg: { url: string; options: DownloadOptions }) =>
    service.probe(arg.url, arg.options),
  );
  handle(channels.ollamaModels, (baseUrl: string) => service.ollamaModels(baseUrl));
  handle(channels.pasteClipboard, () => clipboard.readText());
  handle(channels.checkUpdate, () =>
    checkForVideoXUpdate({
      currentVersion: app.getVersion(),
      fetchImpl: (input, init) => net.fetch(input, init),
    }),
  );
  handle(channels.openExternal, async (url: string) => {
    if (typeof url !== "string" || !isAllowedExternalUrl(url)) {
      throw new Error("仅允许打开 HTTPS 链接");
    }
    await shell.openExternal(url);
  });
  handle(channels.playerOpen, (options: PlayerOpenOptions) => player!.open(options));
  handle(channels.playerState, () => player!.getState());
  handle(channels.playerUpdate, (patch: PlayerUpdatePatch) => player!.update(patch));
  handle(channels.playerClose, () => player!.close());
  handle(channels.playerFocusMain, () => player!.focusMainAndHidePip());
  handle(channels.playerMenu, () => player!.showContextMenu());

  return { service, player };
}

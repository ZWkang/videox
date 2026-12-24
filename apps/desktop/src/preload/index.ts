import { contextBridge, ipcRenderer, webUtils } from "electron";
import { VIDEOX_IPC_CHANNELS as vx, type VideoXApi } from "../shared/videox-ipc";

function subscribeIpc<T>(channel: string, listener: (payload: T) => void): () => void {
  const handler = (_event: Electron.IpcRendererEvent, payload: T) => {
    listener(payload);
  };
  ipcRenderer.on(channel, handler);
  return () => {
    ipcRenderer.removeListener(channel, handler);
  };
}

const videox: VideoXApi = {
  platform: process.platform,
  snapshot: () => ipcRenderer.invoke(vx.snapshot),
  command: (cmd) => ipcRenderer.invoke(vx.command, cmd),
  cues: (id) => ipcRenderer.invoke(vx.cues, id),
  waveform: (id) => ipcRenderer.invoke(vx.waveform, id),
  probe: (url, options) => ipcRenderer.invoke(vx.probe, { url, options }),
  ollamaModels: (baseUrl) => ipcRenderer.invoke(vx.ollamaModels, baseUrl),
  getPathForFile: (file) => webUtils.getPathForFile(file),
  pasteClipboard: () => ipcRenderer.invoke(vx.pasteClipboard),
  checkUpdate: () => ipcRenderer.invoke(vx.checkUpdate),
  openExternal: (url) => ipcRenderer.invoke(vx.openExternal, url),
  onChange: (listener) => subscribeIpc(vx.changed, listener),
  onError: (listener) => subscribeIpc(vx.error, listener),
  onWindowLifecycle: (listener) => subscribeIpc(vx.windowLifecycle, listener),
  player: {
    open: (options) => ipcRenderer.invoke(vx.playerOpen, options),
    getState: () => ipcRenderer.invoke(vx.playerState),
    update: (patch) => ipcRenderer.invoke(vx.playerUpdate, patch),
    close: () => ipcRenderer.invoke(vx.playerClose),
    focusMain: () => ipcRenderer.invoke(vx.playerFocusMain),
    showMenu: () => ipcRenderer.invoke(vx.playerMenu),
    onChange: (listener) => subscribeIpc(vx.playerChanged, listener),
  },
};

contextBridge.exposeInMainWorld("videox", videox);

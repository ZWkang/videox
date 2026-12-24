import type { VideoXApi } from "../../shared/videox-ipc";

declare global {
  interface Window {
    readonly videox: VideoXApi;
  }
}

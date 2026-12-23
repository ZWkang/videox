import type { VideoXApi } from "../../shared/videox-ipc";
import type { DesktopApi } from "../../shared/ipc";

declare global {
  interface Window {
    readonly desktop: DesktopApi;
    readonly videox: VideoXApi;
  }
}

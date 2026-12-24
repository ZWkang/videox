import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { VideoXDesktopApp } from "./videox/app";
import { VideoXPlayerApp } from "./videox/player";
import { RendererErrorBoundary } from "./components/RendererErrorBoundary";
import "./styles.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root not found");
}

const isPlayerWindow = new URLSearchParams(window.location.search).get("window") === "player";

createRoot(rootElement).render(
  <StrictMode>
    <RendererErrorBoundary windowKind={isPlayerWindow ? "player" : "main"}>
      {isPlayerWindow ? <VideoXPlayerApp /> : <VideoXDesktopApp />}
    </RendererErrorBoundary>
  </StrictMode>,
);

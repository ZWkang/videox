# VideoX

A local-first desktop video downloader and on-demand bilingual subtitle player for **macOS & Windows**, built with Electron, React, Bun, `yt-dlp`, `ffmpeg`, and optional local Whisper (`mlx-whisper` / `whisper`).

**[Download Page (zwkang.github.io/videox)](https://zwkang.github.io/videox/)** · **[GitHub Releases](https://github.com/ZWkang/videox/releases)**

Paste a link to download cleanly, generate or translate subtitles only when you need them, watch inline or in a floating picture-in-picture window, and export with embedded or burned-in subtitles.

---

## Download & Install

Get the latest prebuilt installers from the **[Official Download Page](https://zwkang.github.io/videox/)** or **[GitHub Releases](https://github.com/ZWkang/videox/releases/latest)**:

- **macOS (Apple Silicon, macOS 13+)**: `VideoX-<version>-macos-arm64.dmg` (or `.zip`)
  - _First launch note (unsigned build)_: After dragging `VideoX.app` into `/Applications`, run once in Terminal if macOS Gatekeeper prompts:
    ```bash
    xattr -cr /Applications/VideoX.app
    ```
- **Windows (x64)**: `VideoX-<version>-windows-x64-setup.exe` (installer) or `VideoX-<version>-windows-x64.zip` (portable)
- **Runtime CLI tools**: Ensure [`yt-dlp`](https://github.com/yt-dlp/yt-dlp) and [`ffmpeg`](https://ffmpeg.org/) are installed in your `PATH` (on macOS: `brew install yt-dlp ffmpeg`).

---

## Screenshots

### Downloads & Queue

![VideoX Downloads](docs/screenshots/downloads.png)

### In-App Theater & Synced Bilingual Subtitles

![VideoX Theater](docs/screenshots/theater.png)

### Media Library

![VideoX Library](docs/screenshots/library.png)

---

## Features

- **Streamlined Video Downloading (`yt-dlp` + `ffmpeg`)**
  - Paste links from YouTube, X (Twitter), Instagram, and other `yt-dlp`-supported sites (automatically extracts URLs from pasted share text).
  - Background resolution & thumbnail probing with a streamlined URL preview card without blocking direct download.
  - Configurable and persisted quality (`Best` / `4K` / `2K` / `1080p` / `720p` / `480p` / `360p`), container (`MP4` / `MKV`), browser Cookies (`Chrome` / `Safari` / `Firefox` / `Arc`), and optional proxy (`http://` / `https://` / `socks5://`).
  - Import local videos (`.mp4`, `.mkv`, `.mov`, `.webm`) or subtitle files (`.srt`, `.vtt`) via button or drag-and-drop.
- **On-Demand Subtitle Generation & Multi-Language Translation**
  - Pulls native subtitles when available, or generates subtitles on demand via local **Apple Silicon `mlx-whisper`** (one-click install in Settings) or Whisper CLI.
  - Multi-language LLM translation (DeepSeek, OpenAI, Anthropic, Ollama local models, or any OpenAI-compatible endpoint) with source language auto-detection and macOS Keychain encrypted API key storage.
- **In-App Theater & Floating Window Player**
  - Widescreen in-app player with a floating glass transport HUD (`Space`, `←`/`→`, playback speed `0.75×`–`2×`, live subtitle toggle, and `A-`/`A+` quick font sizing).
  - Bidirectional playback ↔ subtitle list sync: active line highlighting, smooth auto-follow with manual scroll pause + "return to current line" pill, click any line to jump, and inline typo editing.
  - Seamless handoff to a standalone floating / Picture-in-Picture player window with true macOS `floating` always-on-top support.
- **Subtitle Styling, Metadata & Export**
  - Live-synced subtitle style controls (display mode, Chinese-first order, font, size, color, backdrop, margin, secondary scale, and built-in presets).
  - Video metadata inspector (resolution, FPS, duration, codec, file size, audio track, source URL, and local file path).
  - Export as lossless soft-sub **MKV**, burned-in hard-sub **MP4**, **SRT**, or **ASS**.
- **Multi-Language UI & Dark/Light Themes**
  - Full interface localization in **English**, **Simplified Chinese (简体中文)**, **Traditional Chinese (繁體中文)**, and **Japanese (日本語)** with automatic system locale detection and a top-right quick language switcher.
- **Storage & Safe Cleanup**
  - Disk usage overview in **Settings → Storage & Cleanup** with one-click cleanup for failed/cancelled tasks, cached cover thumbnails, and missing local file records, plus safe move-to-Trash deletion for downloaded videos.

---

## Requirements

- [Bun](https://bun.sh) (`1.4.2+`)
- **macOS** 13+ (Apple Silicon) or **Windows** 10/11 (x64)
- [`yt-dlp`](https://github.com/yt-dlp/yt-dlp) and [`ffmpeg` / `ffprobe`](https://ffmpeg.org/) installed in `PATH` (e.g. `brew install yt-dlp ffmpeg` on macOS, or `winget install yt-dlp.yt-dlp Gyan.FFmpeg` on Windows)
- Optional: `mlx-whisper` (Apple Silicon recommended, one-click install inside **Settings → Local Tools**) or `whisper` CLI for offline transcription of videos without native subtitles

---

## Getting Started

```bash
bun install
bun run desktop:dev
```

### Build & Package

```bash
bun run desktop:build   # Build Electron main, preload, and renderer bundles
bun run desktop:app     # Package standalone macOS VideoX.app bundle
bun run desktop:win     # Package Windows VideoX-win32-x64 portable directory
bun run desktop:release # Build release artifacts (.dmg/.zip on macOS, setup.exe/.zip on Windows)
```

### Download Page & Design Workbench

```bash
bun run web:dev         # Start landing/download page (apps/web)
bun run design:dev      # Start UI design workbench (packages/design)
```

---

## Verification & Conventions

```bash
bun run check           # fmt:check (oxfmt), lint (oxlint), typecheck, secrets:check, bun test
bun run fmt             # Auto-format all files
bun run lint:fix        # Auto-fix lint issues
```

- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) (enforced via `.githooks/commit-msg`).

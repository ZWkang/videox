# REVIEW.md

Project-specific code review redlines for **VideoX**.

- Prefer enforcing invariants via `oxlint`, `scripts/check-architecture-guards.ts`, TypeScript types, or unit/E2E tests over adding prose here. Every rule below covers a cross-cutting failure mode that static checks miss.

---

## 1. External Process Lifecycle & Cross-Platform Resolution

- **[R-01] Serialize task mutations & terminate child process trees cleanly**: Download, subtitle extraction, Whisper transcription, LLM translation, and FFmpeg export jobs must honor `AbortSignal` end-to-end without leaving orphan processes or stuck locks. On POSIX use detached process groups (`-pid`); on Windows terminate the entire tree (`taskkill /F /T /PID` with `windowsHide: true`).
- **[R-02] Resolve external binaries honestly across macOS & Windows**: `binary-resolver.ts` must handle Windows `PATHEXT`/`.exe` suffixes, packaged `resources/bin`, and platform `PATH` conventions. Never silently fake tool support, never swallow non-zero exit codes or malformed output, and when `app.isPackaged` is `true`, never fall back to `cwd` dev directories.

## 2. Atomic Storage, Credentials & Crash Recovery

- **[R-03] Stage writes atomically, serialize mutations, and preserve corrupt data**: `state.json`, per-task cue files, posters, and exported media must write to a temp path, verify non-empty output, and swap atomically under `Store.update` serialization. On corrupt JSON, copy to a `.bak` file instead of wiping user data; never delete a task whose job or waveform lock is still active.
- **[R-04] Protect API keys & restrict LLM endpoints**: Encrypt LLM API keys exclusively via Electron `safeStorage` and reject saving plaintext when OS encryption is unavailable. Redact keys from error logs/messages, and restrict LLM `baseUrl` endpoints to `https:` or local loopback `http://` (`localhost`, `127.0.0.1`, `[::1]`) with `redirect: "error"`.

## 3. Media Protocol, Path Safety & Subtitle/Export Integrity

- **[R-05] Validate task IDs, cross-platform paths, and `videox-media://` URLs**: Reject non-UUID task IDs, path traversal, symlink escapes, and overwriting source videos during export. Use cross-platform normalized path comparisons (`isSamePath`, `isOutputInTaskDir`) so Windows backslashes and drive-letter casing work reliably without relaxing directory confinement.
- **[R-06] Keep subtitle edits, timestamps, and FFmpeg exports deterministic**: Enforce optimistic `revision` checks on cue mutations (`edit`, `mergeCues`, `splitCue`, `resegment`, `replaceAll`, `shiftCues`). For burned-in MP4 exports, require `libass` support, even-align `yuv420p` dimensions (`pad=ceil(iw/2)*2:ceil(ih/2)*2`), and `ffprobe`-verify exported media before atomic swap.

## 4. Player Windows, Renderer Security & IPC

- **[R-07] Enforce Electron sandbox, trusted IPC senders & external URL allowlist**: Keep `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` on all renderer windows (enforced by `scripts/check-architecture-guards.ts`). Verify `event.sender` and `event.senderFrame === mainFrame` for main and player windows, deny `window.open` / `will-navigate`, and allow only `https:` URLs in `openExternal`.
- **[R-08] Keep theater ↔ floating/PiP player handoff and bounds consistent**: Sync playback position, speed (`0.75×`–`3×`), volume/mute state, and subtitle style across in-app theater and standalone/PiP windows. Clamp window bounds to `display.workArea` without distorting aspect ratio, and ensure file-drag overlays and hover controls (`PlayerVolumeControl`) always dismiss cleanly on leave/blur/Esc.

---

## Rule Maintenance

Before adding, editing, or pruning a rule in this file:

1. Check whether `oxlint`, `scripts/check-architecture-guards.ts`, TypeScript types, or a unit test can enforce it deterministically first.
2. Write general failure patterns, never single-PR or single-filename hacks.
3. Validate that any new rule improves catch rate without introducing false-positive noise.

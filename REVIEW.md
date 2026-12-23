# REVIEW.md

Project-specific code review redlines for `snap`.

- Prefer enforcing invariants via `oxlint`, TypeScript types, or regression tests over adding prose here. Every rule below covers a cross-cutting failure mode that static checks miss.

---

## 1. Recording Lifecycle, Native Helper & Concurrency

- **[R-01] Serialize recording control & handle synchronous/failed process exit**: `start`, `pause`, `resume`, `stop`, `cancel`, and `kill` transitions must execute in strict FIFO order without re-entry. Verify behavior when the native helper exits synchronously before `stop` finishes, replays startup errors, or receives an `AbortSignal` mid-start; a failed `kill` must preserve process tracking rather than silently dropping it and causing orphan/lockout states.
- **[R-02] Roll back multi-step overlay & mode transitions on every exit path**: Cross-mode handoffs (screenshot freeze-frame bridged to recording, restart countdown, fullscreen capture interrupting `revertToScreenshot`) must transition state in order, roll back on failure, clear stale targets, and hide/destroy bridged overlays across all start, cancel, and error paths without dismissing unrelated active overlays.
- **[R-03] Report backend capabilities honestly; never silently fake support or cache transient probe failures**: Capability checks (paired `ffmpeg`/`ffprobe`, window capture, loopback vs. default microphone separation, baked-in cursor erasure, live mute) must surface honest state or reject explicitly. Transient capability/OCR probe failures must remain retryable while deduplicating concurrent probes.

## 2. Privacy Redaction & Video Timeline

- **[R-04] Burn redactions into every output surface with VFR & YUV420p boundary safety**: Exports, still-frame extraction (`extractFrame`), GIF posters, and split clips must apply all active redactions without leaking a single boundary frame. Under VFR or sub-frame start timestamps, expand redaction windows conservatively; even-align odd `yuv420p` crop edges and clamp `boxblur` luma/chroma radii on small crops so filters neither leak pixels nor crash.
- **[R-05] Keep output-time vs. source-time conversions explicit & preserve cross-split effect continuity**: Inspector fields, timeline drag/trim/nudge, speed-adjusted multi-clip ranges (`0.5x`–`4x`), and native export filters must never mix output time and source time. Splitting a clip across a spanning spotlight, callout, or zoom must preserve seamless continuity at the seam, and effect semantics (e.g., video-only `0.2s` fade-in) must match UI copy.

## 3. Atomic Storage, Export & Crash Recovery

- **[R-06] Stage writes atomically, serialize mutations, and preserve corrupt data for recovery**: Exports, Save-As renames, `index.json` updates, and clipboard export writes must write to a temp path, verify output, and swap atomically under serialized mutation/lock guards. Never delete a locked/in-use item; on corrupt metadata or damaged recording segments, keep a `.bak` or quarantine bad segments for partial recovery instead of wiping user media.
- **[R-07] Validate IDs, media URLs, and packaged binary paths**: Reject unsafe `itemId` values, untrusted `savedPath` writes, and path traversal in custom media protocol URLs (while preserving legacy GIF URL compatibility). When `app.isPackaged` is `true`, never fall back to `cwd` dev directories to resolve helpers or binaries.

## 4. Window Geometry, DPI & IPC Delivery

- **[R-08] Keep logical points, Retina/DPI pixels, and exact aspect ratios aligned**: Pin windows, canvas fit/pan, inline text editors, and capture-target restore on resume must distinguish logical points from physical pixels (e.g., verifying rendered PNG IHDR dimensions) and clamp to 2D `workArea` bounds without stretching aspect ratios or introducing translucent edge artifacts.
- **[R-09] Make cold-start & reload IPC delivery lossless and deduplicated**: For independent windows (HUD, Overlay, Preview), gate initial state, meter updates, and consecutive error toasts across `did-finish-load`, renderer `getState()`, and window reload so cold-start events queue in FIFO order, deliver exactly once, and resume cleanly after reload.
- **[R-10] Enforce Electron sandbox & strict external-process error handling**: Preserve `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` on renderer windows. All Swift helper, FFmpeg, and platform CLI calls must check exit codes and structured output (rejecting empty or non-ok payloads) rather than swallowing failures.

---

## Rule Maintenance

Before adding, editing, or pruning a rule in this file:

1. Check whether `oxlint`, TypeScript types, or a unit test can enforce it deterministically first.
2. Write general failure patterns, never single-PR or single-filename hacks.
3. Validate that any new rule improves catch rate without introducing false-positive noise.

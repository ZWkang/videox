# AGENTS.md

Keep changes minimal with zero speculative abstraction, and pass `bun run check` before finishing.

## Path-Triggered Guardrails (Read BEFORE Editing)

- **UI / Renderer / Design / Copy** (`apps/desktop/src/renderer/**`, `packages/design/**`, `apps/web/**`): Follow `packages/design/DESIGN.md` and architecture guards (`scripts/check-architecture-guards.ts`); if `.agents/skills/ui-anti-patterns/SKILL.md` is present locally, read all `AP-*` rules.
- **Main Process / Core / IPC** (`apps/desktop/src/main/**`, `packages/core/**`, `apps/desktop/src/shared/**`): Read `REVIEW.md` (`R-01`–`R-08`).
- **Paths, Fixtures, Docs & Git Hygiene**: Never commit real personal or corporate info (local OS paths like `/Users/<real-user>/...` or `C:\Users\<real-user>\...`, real names, hostnames, emails, internal domains, or credentials). Use safe placeholders (`/Users/alice/...`, `@example.com`), configure a repository-local `git config --local user.email`, and run `bun run secrets:check` before committing or pushing.
- **Multi-Package Parallel / Cross-Agent Work**: Freeze shared contracts first and isolate write worktrees (if `.agents/skills/snap-orchestration/SKILL.md` is present locally, follow it).

## Delivery & Blind Review Gate (Before Final Reply)

- **Prove It Works**: Prefer a failing regression test first for bug fixes; verify visible UI/layout edits in `design:dev`, `desktop:dev`, or E2E (`bun run test:e2e`) rather than trusting typecheck alone.
- **Adversarial Blind Review**: When changes span **>3 files** or touch **external process lifecycle (`yt-dlp`/FFmpeg/Whisper), atomic storage/credentials, `videox-media://` path validation, player window bounds, or IPC**, launch a clean-context read-only reviewer subagent on `git diff` against `REVIEW.md` and resolve all P0/P1 findings before replying.

# AGENTS.md

Keep changes minimal and run `bun run check` before finishing.

## Guidelines

- **Code Review Redlines**: Check `REVIEW.md` before changing recording lifecycle, video timeline/redaction, atomic storage/recovery, or window DPI/IPC behavior.
- **Privacy & Secrets Hygiene**: Never commit real personal or corporate information (local OS paths like `/Users/<real-user>/...` or `C:\Users\<real-user>\...`, real names, hostnames, personal/work emails, internal domains, or credentials). Use safe placeholders (`/Users/alice/...`, `@example.com`), configure a repository-local `git config --local user.email`, and run `bun run secrets:check` before committing or pushing.

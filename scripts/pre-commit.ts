import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { scanFileForArchitectureGuards } from "./check-architecture-guards.ts";
import { isIgnoredFile, scanTextForSecrets } from "./check-secrets.ts";

export const FORMAT_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
  ".css",
  ".html",
  ".md",
]);
export const LINT_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
export const SECRET_SKIP_BASENAMES = new Set(["bun.lock", "check-secrets.test.ts"]);
const MAX_STAGED_TEXT_BYTES = 16 * 1024 * 1024;

export function isForbiddenStagedEnvFile(fileName: string): boolean {
  return !SECRET_SKIP_BASENAMES.has(fileName) && isIgnoredFile(fileName);
}

export function listStagedFiles(repoRoot: string): string[] {
  const stdout = execFileSync(
    "git",
    ["-C", repoRoot, "diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
  );
  return stdout
    .split("\0")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0 && !entry.startsWith(".agents/"));
}

type StagedBlobResult =
  | { kind: "text"; content: string }
  | { kind: "binary" }
  | { kind: "error"; message: string };

function readStagedBlob(repoRoot: string, relPath: string): StagedBlobResult {
  const res = spawnSync("git", ["-C", repoRoot, "show", `:${relPath}`], {
    maxBuffer: MAX_STAGED_TEXT_BYTES,
  });
  if (res.error) {
    return {
      kind: "error",
      message: `Failed to read staged blob '${relPath}': ${res.error.message}`,
    };
  }
  if (res.status !== 0 || !Buffer.isBuffer(res.stdout)) {
    return {
      kind: "error",
      message: `Failed to read staged blob '${relPath}' (git show exited ${res.status ?? "unknown"})`,
    };
  }
  if (res.stdout.includes(0)) {
    return { kind: "binary" };
  }
  return { kind: "text", content: res.stdout.toString("utf8") };
}

export function validateTextSnapshots(
  files: ReadonlyArray<{ path: string; content: string }>,
  options: { forbidEnvFiles: boolean },
): string[] {
  const errors: string[] = [];
  for (const { path: relPath, content } of files) {
    const base = basename(relPath);
    if (options.forbidEnvFiles && isForbiddenStagedEnvFile(base)) {
      errors.push(
        `Forbidden environment file staged [PL-03]: ${relPath} (only .env.example / .env.sample templates are allowed)`,
      );
    }
    if (!SECRET_SKIP_BASENAMES.has(base)) {
      for (const s of scanTextForSecrets(relPath, content)) {
        errors.push(`Secret/PII detected [${s.rule}]: ${s.file}:${s.line}`);
      }
    }
    for (const g of scanFileForArchitectureGuards(relPath, content)) {
      errors.push(`Architecture guard [${g.rule}]: ${g.file}:${g.line} — ${g.hint}`);
    }
  }
  return errors;
}

export function validateStagedSnapshot(
  files: ReadonlyArray<{ path: string; content: string }>,
): string[] {
  return validateTextSnapshots(files, { forbidEnvFiles: true });
}

export function resolveNodeToolCli(repoRoot: string, toolName: "oxfmt" | "oxlint"): string | null {
  const relCli = join("node_modules", toolName, "bin", toolName);
  const direct = join(repoRoot, relCli);
  if (existsSync(direct)) return direct;

  const commonDirRes = spawnSync("git", ["-C", repoRoot, "rev-parse", "--git-common-dir"], {
    encoding: "utf8",
  });
  if (commonDirRes.status === 0 && typeof commonDirRes.stdout === "string") {
    const commonGitDir = resolve(repoRoot, commonDirRes.stdout.trim());
    const mainWorktreeCli = join(dirname(commonGitDir), relCli);
    if (existsSync(mainWorktreeCli)) return mainWorktreeCli;
  }
  return null;
}

export function runOxfmtAndOxlint(
  configRoot: string,
  targetRoot: string,
  relFiles: readonly string[],
): string[] {
  const issues: string[] = [];
  const formatTargets = relFiles.filter((f) => FORMAT_EXTENSIONS.has(extname(f).toLowerCase()));
  if (formatTargets.length > 0) {
    const oxfmtCli = resolveNodeToolCli(configRoot, "oxfmt");
    if (!oxfmtCli) {
      issues.push("oxfmt binary not found; run `bun install` before committing or finishing.");
    } else {
      const oxfmtConfig = join(configRoot, ".oxfmtrc.json");
      const args = [
        oxfmtCli,
        ...(existsSync(oxfmtConfig) ? ["-c", oxfmtConfig] : []),
        "--check",
        ...formatTargets,
      ];
      const fmt = spawnSync(process.execPath, args, {
        cwd: targetRoot,
        encoding: "utf8",
      });
      if (fmt.status !== 0) {
        const out = `${fmt.stdout ?? ""}\n${fmt.stderr ?? ""}`.trim();
        issues.push(`Formatting check failed (run \`bun run fmt\`):\n${out.slice(0, 1000)}`);
      }
    }
  }

  const lintTargets = relFiles.filter((f) => LINT_EXTENSIONS.has(extname(f).toLowerCase()));
  if (lintTargets.length > 0) {
    const oxlintCli = resolveNodeToolCli(configRoot, "oxlint");
    if (!oxlintCli) {
      issues.push("oxlint binary not found; run `bun install` before committing or finishing.");
    } else {
      const oxlintConfig = join(configRoot, ".oxlintrc.json");
      const tsconfig = join(configRoot, "tsconfig.json");
      const args = [
        oxlintCli,
        ...(existsSync(oxlintConfig) ? ["-c", oxlintConfig] : []),
        ...(existsSync(tsconfig) ? ["--tsconfig", tsconfig] : []),
        ...lintTargets,
      ];
      const lint = spawnSync(process.execPath, args, {
        cwd: targetRoot,
        encoding: "utf8",
      });
      if (lint.status !== 0) {
        const out = `${lint.stdout ?? ""}\n${lint.stderr ?? ""}`.trim();
        issues.push(`oxlint failed:\n${out.slice(0, 1200)}`);
      }
    }
  }

  return issues;
}

function resolvePythonCommand(): { cmd: string; prefixArgs: string[] } | null {
  const candidates: ReadonlyArray<{ cmd: string; prefixArgs: string[] }> =
    process.platform === "win32"
      ? [
          { cmd: "python", prefixArgs: [] },
          { cmd: "py", prefixArgs: ["-3"] },
          { cmd: "python3", prefixArgs: [] },
        ]
      : [
          { cmd: "python3", prefixArgs: [] },
          { cmd: "python", prefixArgs: [] },
        ];
  for (const candidate of candidates) {
    const probe = spawnSync(candidate.cmd, [...candidate.prefixArgs, "--version"], {
      stdio: "ignore",
    });
    if (!probe.error && probe.status === 0) return candidate;
  }
  return null;
}

export function runPreCommit(
  repoRoot: string,
  logError: (msg: string) => void = console.error,
): number {
  const root = resolve(repoRoot);
  const staged = listStagedFiles(root);
  if (staged.length === 0) return 0;

  const snapshots: Array<{ path: string; content: string }> = [];
  for (const relPath of staged) {
    if (isForbiddenStagedEnvFile(basename(relPath))) {
      logError(
        `[pre-commit] Forbidden environment file staged [PL-03]: ${relPath} (only .env.example / .env.sample templates are allowed)`,
      );
      return 1;
    }
    const blob = readStagedBlob(root, relPath);
    if (blob.kind === "error") {
      logError(`[pre-commit] ${blob.message}`);
      return 1;
    }
    if (blob.kind === "text") {
      snapshots.push({ path: relPath, content: blob.content });
    }
  }

  const snapshotErrors = validateStagedSnapshot(snapshots);
  if (snapshotErrors.length > 0) {
    for (const err of snapshotErrors) logError(`[pre-commit] ${err}`);
    return 1;
  }

  const privacyScript = join(root, ".agents/skills/no-personal-info/scripts/audit-privacy.py");
  if (existsSync(privacyScript)) {
    const py = resolvePythonCommand();
    if (!py) {
      logError("[pre-commit] Python 3 is required to run audit-privacy.py.");
      return 1;
    }
    const audit = spawnSync(py.cmd, [...py.prefixArgs, privacyScript, "--staged"], {
      cwd: root,
      stdio: "inherit",
    });
    if (audit.status !== 0) return audit.status ?? 1;
  }

  const stagedCheckTargets = snapshots.filter(
    ({ path: f }) =>
      FORMAT_EXTENSIONS.has(extname(f).toLowerCase()) ||
      LINT_EXTENSIONS.has(extname(f).toLowerCase()),
  );
  if (stagedCheckTargets.length > 0) {
    const tempDir = mkdtempSync(join(tmpdir(), "videox-precommit-"));
    try {
      for (const { path: relPath, content } of stagedCheckTargets) {
        const dest = join(tempDir, relPath);
        mkdirSync(dirname(dest), { recursive: true });
        writeFileSync(dest, content, "utf8");
      }
      const toolIssues = runOxfmtAndOxlint(
        root,
        tempDir,
        stagedCheckTargets.map((s) => s.path),
      );
      if (toolIssues.length > 0) {
        for (const issue of toolIssues) logError(`[pre-commit] ${issue}`);
        return 1;
      }
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  }

  return 0;
}

if (import.meta.main) {
  process.exit(runPreCommit(process.argv[2] ?? process.cwd()));
}

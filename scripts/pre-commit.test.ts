import { describe, expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { runPreCommit, validateStagedSnapshot } from "./pre-commit.ts";

describe("validateStagedSnapshot", () => {
  test("blocks staged files containing personal paths, secrets, or UI anti-patterns", () => {
    const fakeUser = "jsmith";
    const errors = validateStagedSnapshot([
      {
        path: "apps/desktop/src/renderer/src/Bad.tsx",
        content: [
          `const leak = "/Users/${fakeUser}/Movies/demo.mp4";`,
          'export const Bad = () => <div className="data-selected:bg-black" />;',
        ].join("\n"),
      },
    ]);
    expect(errors.length).toBe(2);
    expect(errors[0]).toContain("personal-home-path");
    expect(errors[1]).toContain("AP-12/no-bare-cmdk-data-selected");
  });

  test("blocks staged .env and .env.local files while still scanning .env.example", () => {
    const fakeKey = `${"sk-proj"}-AbCdEf1234567890_xyz-1234567890`;
    const envErrors = validateStagedSnapshot([
      {
        path: ".env",
        content: `OPENAI_API_KEY=${fakeKey}\n`,
      },
      {
        path: ".env.local",
        content: "PORT=3000\n",
      },
    ]);
    expect(
      envErrors.some((e) => e.includes("Forbidden environment file staged [PL-03]: .env")),
    ).toBe(true);
    expect(envErrors.some((e) => e.includes("openai-key"))).toBe(true);
    expect(
      envErrors.some((e) => e.includes("Forbidden environment file staged [PL-03]: .env.local")),
    ).toBe(true);

    expect(
      validateStagedSnapshot([{ path: ".env.example", content: "OPENAI_API_KEY=\n" }]),
    ).toEqual([]);
  });

  test("passes clean staged files", () => {
    const errors = validateStagedSnapshot([
      {
        path: "apps/desktop/src/renderer/src/Good.tsx",
        content:
          'export const Good = () => <div className="data-[selected=true]:bg-signal-soft" />;',
      },
    ]);
    expect(errors).toEqual([]);
  });
});

describe("runPreCommit partial staging isolation", () => {
  test("verifies staged index snapshot rather than working-tree disk content", () => {
    const mainRepoRoot = resolve(import.meta.dir, "..");
    const tempRepo = mkdtempSync(join(tmpdir(), "snap-precommit-git-"));
    try {
      execFileSync("git", ["init", "-q"], { cwd: tempRepo });
      writeFileSync(
        join(tempRepo, ".oxfmtrc.json"),
        '{ "$schema": "./node_modules/oxfmt/configuration_schema.json" }\n',
        "utf8",
      );
      writeFileSync(
        join(tempRepo, ".oxlintrc.json"),
        JSON.stringify({
          rules: { "typescript/no-explicit-any": "error" },
          plugins: ["typescript"],
        }),
        "utf8",
      );
      // Link node_modules from main repo cross-platform so resolveNodeToolCli finds oxfmt & oxlint
      symlinkSync(join(mainRepoRoot, "node_modules"), join(tempRepo, "node_modules"), "junction");

      mkdirSync(join(tempRepo, "src"), { recursive: true });
      const file = join(tempRepo, "src/sample.ts");
      const logs: string[] = [];

      // Case 1: Stage broken code (`any` + unformatted), then fix disk without re-staging -> must FAIL
      writeFileSync(file, "export const x:any=1\n", "utf8");
      execFileSync("git", ["add", "src/sample.ts"], { cwd: tempRepo });
      writeFileSync(file, "export const x: number = 1;\n", "utf8");
      expect(runPreCommit(tempRepo, (m) => logs.push(m))).toBe(1);
      expect(logs.some((m) => m.includes("Formatting check failed") || m.includes("oxlint"))).toBe(
        true,
      );

      // Case 2: Stage clean formatted code, then leave WIP unformatted code unstaged on disk -> must PASS
      execFileSync("git", ["add", "src/sample.ts"], { cwd: tempRepo });
      writeFileSync(file, "export const x:any=1\n", "utf8");
      expect(runPreCommit(tempRepo, () => {})).toBe(0);
    } finally {
      rmSync(tempRepo, { recursive: true, force: true });
    }
  });
});

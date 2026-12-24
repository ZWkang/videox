import { describe, expect, test } from "bun:test";
import { resolve } from "node:path";
import {
  scanFileForArchitectureGuards,
  scanWorkspaceArchitectureGuards,
} from "./check-architecture-guards.ts";

describe("scanFileForArchitectureGuards", () => {
  test("catches AP-10 global Chromium scrollbar-width: thin / scrollbar-color in CSS", () => {
    const css = [
      "@layer base {",
      "  * { scrollbar-width: thin; scrollbar-color: #888 transparent; }",
      "}",
    ].join("\n");
    expect(
      scanFileForArchitectureGuards("apps/desktop/src/renderer/src/styles.css", css).map(
        (f) => f.rule,
      ),
    ).toEqual(["AP-10/no-global-scrollbar-width"]);
  });

  test("catches AP-11 md:text-sm regression across single or multi-line design Input", () => {
    const inputTsx = [
      "export const Input = () => (",
      '  <input className={cn("h-8 text-base",',
      '    "md:text-sm px-2.5")} />',
      ");",
    ].join("\n");
    expect(
      scanFileForArchitectureGuards("packages/design/src/components/ui/input.tsx", inputTsx).map(
        (f) => ({ rule: f.rule, line: f.line }),
      ),
    ).toEqual([{ rule: "AP-11/no-desktop-md-text-sm-input", line: 3 }]);
  });

  test("catches AP-12 bare and variant-prefixed data-selected: / no-scrollbar while ignoring comments", () => {
    const bad = [
      '<div className="dark:data-selected:bg-muted peer-data-selected:text-white md:no-scrollbar !no-scrollbar" />',
    ].join("\n");
    expect(
      scanFileForArchitectureGuards("packages/design/src/components/ui/command.tsx", bad).map(
        (f) => f.rule,
      ),
    ).toEqual(["AP-12/no-bare-cmdk-data-selected", "AP-12/no-undefined-no-scrollbar"]);

    const commentedAndGood = [
      '{/* <div className="data-selected:bg-muted no-scrollbar" /> */}',
      '<div className="data-[selected=true]:bg-signal-soft group-data-[selected=true]/item:text-foreground [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" />',
    ].join("\n");
    expect(
      scanFileForArchitectureGuards(
        "packages/design/src/components/ui/command.tsx",
        commentedAndGood,
      ),
    ).toEqual([]);
  });

  test("catches AP-13 https and protocol-relative remote img in renderer while ignoring comments", () => {
    const badRenderer = [
      '// Never render <img src="https://example.com/ignored.jpg" /> directly',
      '{/* <img src="https://example.com/ignored2.jpg" /> */}',
      "export function Cover() {",
      "  return (",
      "    <>",
      "      <img",
      "        onError={() => { // don't break quote tracking",
      "        }}",
      '        src={"https://example.com/cover.jpg"}',
      '        alt=""',
      "      />",
      '      <img src="//i0.hdslb.com/bfs/archive/sample.jpg" alt="" />',
      "    </>",
      "  );",
      "}",
    ].join("\n");
    const findings = scanFileForArchitectureGuards(
      "apps/desktop/src/renderer/src/videox/Cover.tsx",
      badRenderer,
    );
    expect(findings.map((f) => ({ rule: f.rule, line: f.line }))).toEqual([
      { rule: "AP-13/no-renderer-direct-remote-img", line: 9 },
      { rule: "AP-13/no-renderer-direct-remote-img", line: 12 },
    ]);

    const goodRenderer = '<img src={poster(item.id)} alt="" onError={handleErr} />';
    expect(
      scanFileForArchitectureGuards("apps/desktop/src/renderer/src/videox/Cover.tsx", goodRenderer),
    ).toEqual([]);
  });

  test("catches R-10 weakened Electron BrowserWindow sandbox settings even after inline block comments", () => {
    const badMain = [
      "const win = new BrowserWindow({",
      "  /* temp note */ webPreferences: { contextIsolation: false, nodeIntegration: true, sandbox: false },",
      "});",
    ].join("\n");
    expect(
      scanFileForArchitectureGuards("apps/desktop/src/main/window.ts", badMain).map((f) => f.rule),
    ).toEqual(["R-10/no-weakened-electron-sandbox"]);
  });

  test("current workspace apps/ and packages/ pass all architecture and UI anti-pattern guards", () => {
    const repoRoot = resolve(import.meta.dir, "..");
    expect(scanWorkspaceArchitectureGuards(repoRoot)).toEqual([]);
  });
});

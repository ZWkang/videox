import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

export interface GuardFinding {
  file: string;
  line: number;
  rule: string;
  hint: string;
}

const IGNORED_DIRS = new Set([".git", ".agents", ".build", "node_modules", "dist", "out"]);
const SCANNED_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".css", ".html"]);
const TEST_FILE_RE = /\.(?:test|spec|e2e)\.[cm]?[jt]sx?$/;
const MAX_SCAN_BYTES = 1_000_000;

function toPosixPath(filePath: string): string {
  return filePath.replaceAll("\\", "/");
}

function lineNumberAt(content: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < content.length; i += 1) {
    if (content.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function maskRangePreservingNewlines(chars: string[], start: number, endExclusive: number): void {
  for (let k = start; k < endExclusive && k < chars.length; k += 1) {
    if (chars[k] !== "\n" && chars[k] !== "\r") {
      chars[k] = " ";
    }
  }
}

export function stripCommentsPreservingLines(content: string, ext: string): string {
  const chars = [...content];
  if (ext === ".html") {
    let i = 0;
    while (i < chars.length) {
      if (content.startsWith("<!--", i)) {
        const close = content.indexOf("-->", i + 4);
        const end = close === -1 ? chars.length : close + 3;
        maskRangePreservingNewlines(chars, i, end);
        i = end;
        continue;
      }
      i += 1;
    }
    return chars.join("");
  }

  const allowLineComments = ext !== ".css";
  let quote: string | null = null;
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (quote) {
      if (ch === "\\" && i + 1 < chars.length) {
        i += 1;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || (allowLineComments && ch === "`")) {
      quote = ch;
      continue;
    }
    if (allowLineComments && ch === "/" && chars[i + 1] === "/") {
      let end = i + 2;
      while (end < chars.length && chars[end] !== "\n") end += 1;
      maskRangePreservingNewlines(chars, i, end);
      i = end - 1;
      continue;
    }
    if (ch === "/" && chars[i + 1] === "*") {
      let end = i + 2;
      while (end < chars.length && !(chars[end] === "*" && chars[end + 1] === "/")) {
        end += 1;
      }
      const closeEnd = end < chars.length ? end + 2 : chars.length;
      maskRangePreservingNewlines(chars, i, closeEnd);
      i = closeEnd - 1;
    }
  }
  return chars.join("");
}

function findJsxOpeningTagEnd(content: string, openIndex: number): number {
  let quote: string | null = null;
  let braceDepth = 0;
  for (let i = openIndex + 4; i < content.length; i += 1) {
    const ch = content[i];
    if (quote) {
      if (ch === "\\" && i + 1 < content.length) {
        i += 1;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "{") {
      braceDepth += 1;
      continue;
    }
    if (ch === "}") {
      if (braceDepth > 0) braceDepth -= 1;
      continue;
    }
    if (ch === ">" && braceDepth === 0) {
      return i + 1;
    }
  }
  return -1;
}

function findRemoteRendererImgLines(strippedContent: string): number[] {
  const lines: number[] = [];
  const imgOpenRe = /<img\b/g;
  const remoteSrcRe = /\bsrc\s*=\s*(?:\{\s*)?["'`](?:https?:)?\/\//i;
  for (const match of strippedContent.matchAll(imgOpenRe)) {
    const start = match.index ?? 0;
    const end = findJsxOpeningTagEnd(strippedContent, start);
    if (end === -1) continue;
    const tagText = strippedContent.slice(start, end);
    const srcMatch = remoteSrcRe.exec(tagText);
    if (srcMatch) {
      lines.push(lineNumberAt(strippedContent, start + srcMatch.index));
    }
  }
  return lines;
}

export function scanFileForArchitectureGuards(
  relFilePath: string,
  content: string,
): GuardFinding[] {
  const rel = toPosixPath(relFilePath);
  if (TEST_FILE_RE.test(rel)) return [];

  const ext = extname(rel).toLowerCase();
  if (!SCANNED_EXTENSIONS.has(ext)) return [];

  const stripped = stripCommentsPreservingLines(content, ext);
  const findings: GuardFinding[] = [];
  const isDesktopOrDesign = rel.startsWith("apps/desktop/") || rel.startsWith("packages/design/");
  const isRendererView =
    rel.startsWith("apps/desktop/src/renderer/") &&
    (ext === ".tsx" || ext === ".jsx" || ext === ".html");
  const isDesktopMain = rel.startsWith("apps/desktop/src/main/") && ext === ".ts";
  const isCss = ext === ".css";
  const isTsOrTsx = ext === ".ts" || ext === ".tsx";

  const lines = stripped.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    if (!line.trim()) continue;

    if (isDesktopOrDesign && isCss && /\bscrollbar-(?:width\s*:\s*thin|color\s*:)/.test(line)) {
      findings.push({
        file: rel,
        line: i + 1,
        rule: "AP-10/no-global-scrollbar-width",
        hint: "Avoid `scrollbar-width: thin` / `scrollbar-color` in Electron/Chromium CSS; keep macOS native overlay scrollbars and use `[scrollbar-width:none] [&::-webkit-scrollbar]:hidden` per container.",
      });
    }

    if (rel === "packages/design/src/components/ui/input.tsx" && /\bmd:text-sm\b/.test(line)) {
      findings.push({
        file: rel,
        line: i + 1,
        rule: "AP-11/no-desktop-md-text-sm-input",
        hint: "Use `text-sm` directly on desktop `Input` instead of `text-base md:text-sm` so `tailwind-merge` does not override `text-xs` callers.",
      });
    }

    if (isDesktopOrDesign && isTsOrTsx) {
      if (/(?:^|[\s"'`:!])(?:(?:group|peer)-)?data-selected:/.test(line)) {
        findings.push({
          file: rel,
          line: i + 1,
          rule: "AP-12/no-bare-cmdk-data-selected",
          hint: '`cmdk` renders `data-selected="false"` on unselected items; use `data-[selected=true]:` or `group-data-[selected=true]/...:`.',
        });
      }
      if (/(?:^|[\s"'`:!])no-scrollbar(?=$|[\s"'`])/.test(line)) {
        findings.push({
          file: rel,
          line: i + 1,
          rule: "AP-12/no-undefined-no-scrollbar",
          hint: "`no-scrollbar` is undefined; use explicit `[scrollbar-width:none] [&::-webkit-scrollbar]:hidden`.",
        });
      }
    }

    if (isDesktopMain) {
      if (
        /\bnodeIntegration\s*:\s*true\b/.test(line) ||
        /\bcontextIsolation\s*:\s*false\b/.test(line) ||
        /\bsandbox\s*:\s*false\b/.test(line)
      ) {
        findings.push({
          file: rel,
          line: i + 1,
          rule: "R-10/no-weakened-electron-sandbox",
          hint: "Renderer windows must keep `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.",
        });
      }
    }
  }

  if (isRendererView) {
    for (const line of findRemoteRendererImgLines(stripped)) {
      findings.push({
        file: rel,
        line,
        rule: "AP-13/no-renderer-direct-remote-img",
        hint: "Do not load direct remote `http(s)://` or `//` URLs in Electron renderer `<img>`; proxy via main-process `net.fetch` or local media protocol with `onError` fallback.",
      });
    }
  }

  return findings;
}

function walkScopedFiles(currentDir: string, out: string[]): void {
  let entries: string[];
  try {
    entries = readdirSync(currentDir);
  } catch {
    return;
  }
  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry)) continue;
    const full = join(currentDir, entry);
    let stat;
    try {
      stat = lstatSync(full);
    } catch {
      continue;
    }
    if (stat.isSymbolicLink()) continue;
    if (stat.isDirectory()) {
      walkScopedFiles(full, out);
      continue;
    }
    if (!stat.isFile() || stat.size >= MAX_SCAN_BYTES) continue;
    const dot = entry.lastIndexOf(".");
    if (dot === -1 || !SCANNED_EXTENSIONS.has(entry.slice(dot).toLowerCase())) continue;
    out.push(full);
  }
}

export function scanWorkspaceArchitectureGuards(rootDir: string): GuardFinding[] {
  const resolvedRoot = resolve(rootDir);
  const files: string[] = [];
  for (const top of ["apps", "packages"]) {
    walkScopedFiles(join(resolvedRoot, top), files);
  }
  return files.flatMap((fullPath) => {
    const rel = toPosixPath(relative(resolvedRoot, fullPath));
    return scanFileForArchitectureGuards(rel, readFileSync(fullPath, "utf8"));
  });
}

if (import.meta.main) {
  const root = process.argv[2] ?? process.cwd();
  const findings = scanWorkspaceArchitectureGuards(root);
  if (findings.length > 0) {
    for (const f of findings) {
      console.error(`Architecture guard [${f.rule}]: ${f.file}:${f.line} — ${f.hint}`);
    }
    process.exit(1);
  }
}

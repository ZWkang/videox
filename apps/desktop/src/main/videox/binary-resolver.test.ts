import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, test } from "node:test";
import {
  buildSearchDirs,
  candidateFileNames,
  jsRuntimeFileNames,
  probeBinaries,
} from "./binary-resolver";
import { buildSpawnSpec, isWindowsBatchFile, run } from "./process";

const tempDirs: string[] = [];

async function makeTempDir(prefix = "vx-bin-test-"): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  for (const dir of tempDirs.splice(0)) {
    await rm(dir, { recursive: true, force: true });
  }
});

async function createMockTool(dir: string, name: string, scriptBody: string): Promise<string> {
  await mkdir(dir, { recursive: true });
  const jsPath = join(dir, `${name}.mock.mjs`);
  await writeFile(jsPath, scriptBody, "utf8");
  if (process.platform === "win32") {
    const cmdPath = join(dir, `${name}.cmd`);
    await writeFile(cmdPath, `@echo off\r\n"${process.execPath}" "%~dp0${name}.mock.mjs" %*\r\n`);
    return cmdPath;
  }
  const shPath = join(dir, name);
  await writeFile(
    shPath,
    `#!/bin/sh\nexec "${process.execPath}" "$(dirname "$0")/${name}.mock.mjs" "$@"\n`,
    "utf8",
  );
  await chmod(shPath, 0o755);
  return shPath;
}

test("candidateFileNames and jsRuntimeFileNames filter Windows PATHEXT and leave POSIX unchanged", () => {
  assert.deepEqual(candidateFileNames("yt-dlp", "darwin"), ["yt-dlp"]);
  assert.deepEqual(candidateFileNames("ffmpeg", "linux"), ["ffmpeg"]);
  assert.deepEqual(jsRuntimeFileNames("node", "darwin"), ["node"]);

  const winCandidates = candidateFileNames(
    "yt-dlp",
    "win32",
    ".COM;.EXE;.BAT;.CMD;.VBS;.JS;.MSC;.WSF",
  );
  assert.equal(winCandidates[0], "yt-dlp.exe");
  assert.ok(winCandidates.includes("yt-dlp.cmd"));
  assert.ok(winCandidates.includes("yt-dlp.bat"));
  assert.ok(!winCandidates.includes("yt-dlp.js"));
  assert.ok(!winCandidates.includes("yt-dlp.vbs"));
  assert.ok(!winCandidates.includes("yt-dlp.msc"));
  assert.equal(winCandidates.at(-1), "yt-dlp");

  const winJs = jsRuntimeFileNames("node", "win32", ".COM;.EXE;.BAT;.CMD;.VBS;.JS");
  assert.equal(winJs[0], "node.exe");
  assert.ok(winJs.includes("node.cmd"));
  assert.ok(!winJs.includes("node.js"));
  assert.ok(!winJs.includes("node"));

  // Already has extension -> do not append duplicate extensions
  assert.deepEqual(candidateFileNames("ffmpeg.exe", "win32"), ["ffmpeg.exe"]);
});

test("buildSearchDirs prioritizes packaged resources/bin, strips Windows quotes, and deduplicates", () => {
  const winDirs = buildSearchDirs({
    platform: "win32",
    packaged: true,
    resourcesPath: "C:\\Program Files\\VideoX\\resources",
    homeDir: "C:\\Users\\alice",
    env: {
      path: '"C:\\Tools\\ffmpeg\\bin";relative\\ignored;c:\\tools\\ffmpeg\\bin\\;C:\\Tools\\yt-dlp',
      LocalAppData: "C:\\Users\\alice\\AppData\\Local",
      PROGRAMDATA: "C:\\ProgramData",
    },
  });
  assert.equal(winDirs[0], "C:\\Program Files\\VideoX\\resources\\bin");
  assert.ok(winDirs.includes("C:\\Tools\\ffmpeg\\bin"));
  assert.equal(winDirs.filter((d) => d.toLowerCase() === "c:\\tools\\ffmpeg\\bin").length, 1);
  assert.ok(winDirs.includes("C:\\Tools\\yt-dlp"));
  assert.ok(!winDirs.includes("relative\\ignored"));
  assert.ok(winDirs.includes("C:\\Users\\alice\\AppData\\Local\\Microsoft\\WinGet\\Links"));
  assert.ok(winDirs.includes("C:\\Users\\alice\\scoop\\shims"));
  assert.ok(winDirs.includes("C:\\ProgramData\\chocolatey\\bin"));

  const macDirs = buildSearchDirs({
    platform: "darwin",
    packaged: true,
    resourcesPath: "/Applications/VideoX.app/Contents/Resources",
    homeDir: "/Users/alice",
    env: {
      PATH: "/usr/bin:/usr/bin/:/bin",
    },
  });
  assert.equal(macDirs[0], "/Applications/VideoX.app/Contents/Resources/bin");
  assert.equal(macDirs.filter((d) => d === "/usr/bin").length, 1);
  assert.ok(macDirs.includes("/opt/homebrew/bin"));
  assert.ok(macDirs.includes("/Users/alice/.local/bin"));
});

test("buildSpawnSpec wraps Windows .cmd/.bat safely and rejects unsafe batch characters", () => {
  assert.equal(isWindowsBatchFile("C:\\Tools\\yt-dlp.cmd", "win32"), true);
  assert.equal(isWindowsBatchFile("C:\\Tools\\yt-dlp.BAT", "win32"), true);
  assert.equal(isWindowsBatchFile("C:\\Tools\\yt-dlp.exe", "win32"), false);
  assert.equal(isWindowsBatchFile("/usr/local/bin/yt-dlp.cmd", "darwin"), false);

  const exeSpec = buildSpawnSpec("C:\\Tools\\yt-dlp.exe", ["--version"], "win32");
  assert.deepEqual(exeSpec, { command: "C:\\Tools\\yt-dlp.exe", args: ["--version"] });

  const cmdSpec = buildSpawnSpec(
    "C:\\Program Files\\Tools\\yt-dlp.cmd",
    ["--", "https://example.com/watch?v=1&t=2", "C:\\Users\\alice\\Videos\\"],
    "win32",
    "C:\\Windows\\System32\\cmd.exe",
  );
  assert.equal(cmdSpec.command, "C:\\Windows\\System32\\cmd.exe");
  assert.equal(cmdSpec.windowsVerbatimArguments, true);
  assert.equal(cmdSpec.args[0], "/d");
  assert.equal(cmdSpec.args[1], "/s");
  assert.equal(cmdSpec.args[2], "/c");
  assert.equal(
    cmdSpec.args[3],
    '""C:\\Program Files\\Tools\\yt-dlp.cmd" "--" "https://example.com/watch?v=1&t=2" "C:\\Users\\alice\\Videos\\\\""',
  );

  assert.throws(() => buildSpawnSpec("C:\\Tools\\yt-dlp.cmd", ['bad"arg'], "win32"));
  assert.throws(() => buildSpawnSpec("C:\\Tools\\yt-dlp.cmd", ["line1\nline2"], "win32"));
});

test("probeBinaries prioritizes packaged resources/bin, skips directories/non-executables, and blocks symlinked cwd dev binaries", async () => {
  const root = await makeTempDir();
  const resourcesDir = join(root, "resources");
  const resourcesBin = join(resourcesDir, "bin");
  const pathBin = join(root, "path-bin");
  const decoyBin = join(root, "decoy-bin");
  const realCwdDir = join(root, "real-dev-cwd");
  const symlinkCwdDir = join(root, "link-dev-cwd");
  const fakeHome = join(root, "home");

  await Promise.all([
    mkdir(resourcesBin, { recursive: true }),
    mkdir(pathBin, { recursive: true }),
    mkdir(decoyBin, { recursive: true }),
    mkdir(realCwdDir, { recursive: true }),
    mkdir(fakeHome, { recursive: true }),
  ]);
  await symlink(realCwdDir, symlinkCwdDir, process.platform === "win32" ? "junction" : "dir");

  const bundledFfmpeg = await createMockTool(
    resourcesBin,
    "ffmpeg",
    `
    if (process.argv.includes("-filters")) {
      console.log(" ... ass V->V Render ASS subtitles");
    } else {
      console.log("ffmpeg version bundled-7.1");
    }
    `,
  );
  await createMockTool(pathBin, "ffmpeg", `console.log("ffmpeg version path-6.0");`);
  const pathFfprobe = await createMockTool(
    pathBin,
    "ffprobe",
    `console.log("ffprobe version 7.1");`,
  );
  const pathYtDlp = await createMockTool(
    pathBin,
    "yt-dlp",
    `
    if (process.argv.includes("--help")) {
      console.log("--cookies-from-browser BROWSER  chrome, firefox, safari, arc Optionally");
    } else {
      console.log("2026.03.17");
    }
    `,
  );
  const pathMlx = await createMockTool(pathBin, "mlx_whisper", `console.log("path mlx help");`);

  // Decoy entries in an earlier PATH dir that must NOT be picked by findJsRuntime / probe
  await mkdir(join(decoyBin, process.platform === "win32" ? "deno.exe" : "deno"), {
    recursive: true,
  });
  if (process.platform === "win32") {
    await writeFile(join(decoyBin, "deno"), "#!/bin/sh\necho posix-only\n", "utf8");
    await writeFile(join(decoyBin, "deno.js"), "console.log('not executable');\n", "utf8");
  } else {
    const nonExec = join(decoyBin, "yt-dlp");
    await writeFile(nonExec, "#!/bin/sh\necho non-exec\n", "utf8");
    await chmod(nonExec, 0o644);
  }
  const pathDeno = await createMockTool(pathBin, "deno", `console.log("deno 2.0.0");`);

  // Dev binary inside cwd (listed BEFORE pathBin): must be skipped when packaged=true even via symlinked cwd
  const cwdMlx = await createMockTool(realCwdDir, "mlx_whisper", `console.log("cwd mlx help");`);

  const sep = process.platform === "win32" ? ";" : ":";
  const pathValue =
    process.platform === "win32"
      ? `"${decoyBin}";"${realCwdDir}";"${pathBin}"`
      : [decoyBin, realCwdDir, pathBin].join(sep);

  const env: NodeJS.ProcessEnv = {
    PATH: pathValue,
    PATHEXT: ".COM;.EXE;.BAT;.CMD;.VBS;.JS",
    LOCALAPPDATA: join(fakeHome, "AppData", "Local"),
    ProgramData: join(fakeHome, "ProgramData"),
  };

  const packagedCaps = await probeBinaries(true, root, undefined, {
    env,
    resourcesPath: resourcesDir,
    homeDir: fakeHome,
    cwd: symlinkCwdDir,
    arch: "x64",
  });

  assert.equal(packagedCaps.ffmpeg.path, bundledFfmpeg);
  assert.equal(packagedCaps.ffmpeg.version, "ffmpeg version bundled-7.1");
  assert.equal(packagedCaps.ffmpeg.libass, true);
  assert.equal(packagedCaps.ffprobe.path, pathFfprobe);
  assert.equal(packagedCaps["yt-dlp"].path, pathYtDlp);
  assert.equal(packagedCaps["yt-dlp"].arc, true);
  assert.equal(packagedCaps["yt-dlp"].jsRuntime, `deno:${pathDeno}`);
  // Packaged mode must ignore cwdMlx even though cwd is a symlink to realCwdDir
  assert.equal(packagedCaps.mlx_whisper.path, pathMlx);

  // Unpackaged dev mode may resolve binary from cwd
  const devCaps = await probeBinaries(false, root, undefined, {
    env,
    resourcesPath: resourcesDir,
    homeDir: fakeHome,
    cwd: symlinkCwdDir,
    arch: "x64",
  });
  assert.equal(devCaps.mlx_whisper.path, cwdMlx);
  assert.equal(devCaps.mlx_whisper.version, "CLI 可用");

  // Packaged mode launched with cwd inside resources/bin must still allow bundled resources/bin
  const launchedInBinCaps = await probeBinaries(true, root, undefined, {
    env: { PATH: "" },
    resourcesPath: resourcesDir,
    homeDir: fakeHome,
    cwd: resourcesBin,
    arch: "x64",
  });
  assert.equal(launchedInBinCaps.ffmpeg.path, bundledFfmpeg);

  // Non-zero exit codes and empty output must report failure honestly (never fake success)
  const failingCaps = await probeBinaries(true, root, undefined, {
    env,
    resourcesPath: resourcesDir,
    homeDir: fakeHome,
    cwd: root,
    arch: "x64",
    runCommand: async (bin) => {
      if (bin.toLowerCase().includes("ffprobe")) return "   \n";
      throw new Error("simulated failure");
    },
  });
  assert.equal(failingCaps.ffmpeg.path, undefined);
  assert.match(failingCaps.ffmpeg.error ?? "", /simulated failure/);
  assert.equal(failingCaps.ffprobe.path, undefined);
  assert.match(failingCaps.ffprobe.error ?? "", /未返回版本或帮助信息/);
});

if (process.platform === "win32") {
  test("run() executes Windows .cmd shims in spaced paths and preserves special arguments", async () => {
    const root = await makeTempDir();
    const spacedDir = join(root, "dir with spaces");
    const cmdPath = await createMockTool(
      spacedDir,
      "echo-args",
      `console.log(JSON.stringify(process.argv.slice(2)));`,
    );
    const expected = [
      "--print",
      "after_move:filepath",
      "-f",
      "bv*[height<=?1080]+ba/b[height<=?1080]",
      "download:vx|%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s|%(progress._total_bytes_str)s",
      "source.%(ext)s",
      "C:\\Users\\alice\\My Videos\\",
      "--",
      "https://example.com/watch?v=abc&t=42",
    ];
    const out = await run(cmdPath, expected);
    assert.deepEqual(JSON.parse(out.trim()), expected);
    await assert.rejects(() => run(cmdPath, ['bad"quote']), /控制字符|双引号/);
  });
}

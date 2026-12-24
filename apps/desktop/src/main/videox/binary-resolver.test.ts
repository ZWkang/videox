import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSearchDirs, candidateFileNames } from "./binary-resolver";

test("candidateFileNames resolves Windows PATHEXT with .exe prioritized and leaves POSIX unchanged", () => {
  assert.deepEqual(candidateFileNames("yt-dlp", "darwin"), ["yt-dlp"]);
  assert.deepEqual(candidateFileNames("ffmpeg", "linux"), ["ffmpeg"]);

  const winCandidates = candidateFileNames("yt-dlp", "win32", ".COM;.EXE;.BAT;.CMD");
  assert.equal(winCandidates[0], "yt-dlp.exe");
  assert.ok(winCandidates.includes("yt-dlp.cmd"));
  assert.ok(winCandidates.includes("yt-dlp.bat"));
  assert.equal(winCandidates.at(-1), "yt-dlp");

  // Already has extension -> do not append duplicate extensions
  assert.deepEqual(candidateFileNames("ffmpeg.exe", "win32"), ["ffmpeg.exe"]);
});

test("buildSearchDirs prioritizes packaged resources/bin and includes platform package managers", () => {
  const winDirs = buildSearchDirs({
    platform: "win32",
    packaged: true,
    resourcesPath: "C:\\Program Files\\VideoX\\resources",
    homeDir: "C:\\Users\\alice",
    env: {
      PATH: "C:\\Tools\\ffmpeg\\bin;relative\\ignored;C:\\Tools\\yt-dlp",
      LOCALAPPDATA: "C:\\Users\\alice\\AppData\\Local",
      ProgramData: "C:\\ProgramData",
    },
  });
  assert.equal(winDirs[0], "C:\\Program Files\\VideoX\\resources\\bin");
  assert.ok(winDirs.includes("C:\\Tools\\ffmpeg\\bin"));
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
      PATH: "/usr/bin:/bin",
    },
  });
  assert.equal(macDirs[0], "/Applications/VideoX.app/Contents/Resources/bin");
  assert.ok(macDirs.includes("/opt/homebrew/bin"));
  assert.ok(macDirs.includes("/Users/alice/.local/bin"));
});

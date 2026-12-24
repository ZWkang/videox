import { spawn } from "node:child_process";

interface RunOptions {
  signal?: AbortSignal;
  cwd?: string;
  line?: (line: string) => void;
  chunk?: (data: Buffer) => void;
}
export function isWindowsBatchFile(
  bin: string,
  platform: NodeJS.Platform = process.platform,
): boolean {
  return platform === "win32" && /\.(?:cmd|bat)$/i.test(bin);
}

function quoteCmdArg(value: string): string {
  if (/[\r\n\0"]/.test(value)) {
    throw new Error("Windows 批处理参数包含不支持的控制字符或双引号");
  }
  return `"${value.replace(/(\\+)$/, "$1$1")}"`;
}

export function buildSpawnSpec(
  bin: string,
  args: string[],
  platform: NodeJS.Platform = process.platform,
  comspec: string | undefined = process.env.ComSpec ?? process.env.COMSPEC,
): { command: string; args: string[]; windowsVerbatimArguments?: boolean } {
  if (!isWindowsBatchFile(bin, platform)) {
    return { command: bin, args };
  }
  const cmdLine = [bin, ...args].map(quoteCmdArg).join(" ");
  return {
    command: comspec?.trim() || "cmd.exe",
    args: ["/d", "/s", "/c", `"${cmdLine}"`],
    windowsVerbatimArguments: true,
  };
}

export function run(
  bin: string,
  args: string[],
  { signal, cwd, line, chunk }: RunOptions = {},
): Promise<string> {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const grouped = process.platform !== "win32";
    const spec = buildSpawnSpec(bin, args);
    const child = spawn(spec.command, spec.args, {
      cwd,
      detached: grouped,
      windowsHide: true,
      windowsVerbatimArguments: spec.windowsVerbatimArguments,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "",
      stderr = "",
      failure: Error | undefined,
      timer: ReturnType<typeof setTimeout> | undefined;
    function kill(sig: NodeJS.Signals) {
      if (!child.pid) return;
      if (!grouped) {
        try {
          const killer = spawn("taskkill", ["/F", "/T", "/PID", String(child.pid)], {
            stdio: "ignore",
            windowsHide: true,
          });
          killer.on("error", () => {
            try {
              if (child.pid) process.kill(child.pid, sig);
            } catch {
              // ignore already exited
            }
          });
        } catch {
          try {
            process.kill(child.pid, sig);
          } catch {
            // ignore already exited
          }
        }
        return;
      }
      try {
        process.kill(-child.pid, sig);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ESRCH") {
          failure = e as Error;
          console.error(e);
        }
      }
    }
    function abort() {
      kill("SIGTERM");
      timer = setTimeout(() => kill("SIGKILL"), 2000);
    }
    signal?.addEventListener("abort", abort, { once: true });
    let lineBuf = "";
    const flushLineBuf = () => {
      if (line && lineBuf.length > 0) {
        const remaining = lineBuf.endsWith("\r") ? lineBuf.slice(0, -1) : lineBuf;
        lineBuf = "";
        if (remaining.length > 0) line(remaining);
      }
    };
    if (line) {
      child.stdout.setEncoding("utf8").on("data", (s: string) => {
        lineBuf += s;
        const parts = lineBuf.split(/\r?\n/);
        lineBuf = parts.pop() ?? "";
        for (const entry of parts) line(entry);
      });
      child.stdout.on("end", flushLineBuf);
    } else if (chunk) {
      child.stdout.on("data", chunk);
    } else {
      child.stdout.setEncoding("utf8").on("data", (s: string) => {
        stdout += s;
      });
    }
    child.stderr.setEncoding("utf8").on("data", (s: string) => {
      stderr = (stderr + s).slice(-8192);
    });
    child.on("error", (e) => {
      failure = e;
    });
    child.on("close", (code, sig) => {
      flushLineBuf();
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      if (failure) reject(failure);
      else if (signal?.aborted) reject(signal.reason);
      else if (code !== 0) reject(new Error(bin + " (" + (sig ?? code) + ") " + stderr.trim()));
      else resolve(stdout);
    });
  });
}

import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, test } from "node:test";
import { endpoint } from "./llm-translator";
import { run } from "./process";
import { atomic, Store, validId } from "./store";
import { options, parseProgress, readSubs } from "./ytdlp-runner";

const dirs: string[] = [];
async function directory() {
  const path = await mkdtemp(join(tmpdir(), "vx-test-"));
  dirs.push(path);
  return path;
}
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});
function unavailable(): never {
  throw new Error("钥匙串不可用");
}
const vault = {
  isEncryptionAvailable: () => false,
  encryptString: unavailable,
  decryptString: unavailable,
};
test("concurrent changes serialize and unavailable encryption cannot save plaintext", async () => {
  const dir = await directory(),
    store = new Store(dir, vault);
  await store.init(dir);
  const updates = Array.from({ length: 8 }, () =>
    store.update((d) => {
      d.settings.batchSize++;
    }),
  );
  await Promise.all(updates);
  const before = await readFile(join(dir, "state.json"), "utf8");
  assert.equal(JSON.parse(before).settings.batchSize, 33);
  assert.throws(() => store.setKey(store.state, "example"), /不可用/);
  assert.equal(await readFile(join(dir, "state.json"), "utf8"), before);
  assert.equal(store.state.settings.hasApiKey, false);
  assert.throws(() => store.cues("../escape"));
  assert.equal(validId("a/b"), false);
});
test("corrupt data is backed up and an interrupted write preserves the destination", async () => {
  const dir = await directory(),
    path = join(dir, "state.json");
  await writeFile(path, "{broken");
  await assert.rejects(new Store(dir, vault).init(dir), /bak/);
  const bak = (await readdir(dir)).find((n) => n.endsWith(".bak"));
  assert.ok(bak);
  assert.equal(await readFile(join(dir, bak), "utf8"), "{broken");
  await assert.rejects(
    atomic(path, async (temp) => {
      await writeFile(temp, "partial");
      throw new Error("interrupted");
    }),
    /interrupted/,
  );
  assert.equal(await readFile(path, "utf8"), "{broken");
  assert.equal((await readdir(dir)).length, 2);
});
test("reject invalid options, insecure endpoints and malformed subtitles", async () => {
  const dir = await directory(),
    store = new Store(dir, vault);
  await store.init(dir);
  assert.throws(() => options({ ...store.state.settings, format: "../mp4" as "mp4" }));
  assert.throws(() => endpoint("http://example.com"));
  assert.equal(endpoint("http://127.0.0.1:11434/v1/"), "http://127.0.0.1:11434/v1");
  const path = join(dir, "broken.vtt");
  await writeFile(path, "WEBVTT");
  await assert.rejects(readSubs(path), /有效字幕/);
});
test("progress only accepts the yt-dlp template", () => {
  assert.deepEqual(parseProgress("vx| 21.3%| 2.5MiB/s|00:30| 100MiB"), {
    progress: 21.3,
    speed: "2.5MiB/s",
    eta: "00:30",
    total: "100MiB",
  });
  assert.equal(parseProgress("[download] 12%"), undefined);
});
test("runner reports nonzero exits, launch failures and pre-abort", async () => {
  await assert.rejects(
    run(process.execPath, ["-e", "console.error('child failure');process.exit(3)"]),
    /child failure/,
  );
  await assert.rejects(run(join(await directory(), "missing"), []), /ENOENT/);
  await assert.rejects(
    async () => run(process.execPath, [], { signal: AbortSignal.abort() }),
    /abort/i,
  );
});

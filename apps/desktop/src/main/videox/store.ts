import { randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  DEFAULT_SOURCE_LANG,
  DEFAULT_TARGET_LANG,
  DEFAULT_UI_LOCALE,
  isTranslationSourceLang,
  isTranslationTargetLang,
  isUiLocalePreference,
  type StylePreset,
  type SubtitleCue,
  type VideoXSnapshot,
} from "@snap/core";
import type { safeStorage } from "electron";

type State = Pick<VideoXSnapshot, "tasks" | "terms" | "settings"> & {
  encrypted?: string;
  presets?: StylePreset[];
};
type Vault = Pick<typeof safeStorage, "encryptString" | "decryptString" | "isEncryptionAvailable">;
export async function atomic(path: string, write: (temp: string) => Promise<void>) {
  const temp = path + "." + randomUUID() + ".tmp";
  try {
    await write(temp);
    if (!(await stat(temp)).size) throw new Error("输出文件为空");
    await rename(temp, path);
  } finally {
    await rm(temp, { force: true });
  }
}
function save(path: string, value: unknown) {
  return atomic(path, (tmp) => writeFile(tmp, JSON.stringify(value), { mode: 0o600 }));
}
async function read<T>(path: string, validate: (data: T) => boolean, initial?: T): Promise<T> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT" && initial !== undefined) return initial;
    throw e;
  }
  try {
    const data: T = JSON.parse(raw);
    if (!validate(data)) throw new Error("文件结构无效");
    return data;
  } catch (e) {
    const bak = path + "." + randomUUID() + ".bak";
    await copyFile(path, bak);
    throw new Error("数据损坏，已备份至 " + bak + " " + String(e), { cause: e });
  }
}
export function validId(id: string) {
  return /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id);
}
export class Store {
  private tail = Promise.resolve();
  private data!: State;
  constructor(
    private root: string,
    private vault: Vault,
  ) {}
  get state() {
    return this.data;
  }
  async init(downloadDir: string) {
    await mkdir(this.root, { recursive: true });
    this.data = await read<State>(
      join(this.root, "state.json"),
      (d) =>
        !!d.settings &&
        Array.isArray(d.terms) &&
        Array.isArray(d.tasks) &&
        d.tasks.every((t) => validId(t.id)),
      {
        tasks: [],
        terms: [],
        presets: [],
        settings: {
          appearance: "dark",
          locale: DEFAULT_UI_LOCALE,
          downloadDir,
          quality: "1080",
          format: "mp4",
          cookies: false,
          browser: "chrome",
          asr: "off",
          autoTranslate: false,
          exportFormat: "mkv",
          provider: "DeepSeek",
          model: "deepseek-chat",
          baseUrl: "https://api.deepseek.com/v1",
          hasApiKey: false,
          keyPreview: "",
          batchSize: 25,
          sourceLang: DEFAULT_SOURCE_LANG,
          targetLang: DEFAULT_TARGET_LANG,
        },
      },
    );
    if (!isTranslationSourceLang(this.data.settings.sourceLang)) {
      this.data.settings.sourceLang = DEFAULT_SOURCE_LANG;
    }
    if (!isTranslationTargetLang(this.data.settings.targetLang)) {
      this.data.settings.targetLang = DEFAULT_TARGET_LANG;
    }
    if (!isUiLocalePreference(this.data.settings.locale)) {
      this.data.settings.locale = DEFAULT_UI_LOCALE;
    }
    const missing = this.data.tasks.filter((t) => t.revision > 0 && t.translated === undefined);
    if (missing.length) {
      const counts = new Map<string, number>();
      for (const t of missing) {
        try {
          const rows = await this.cues(t.id);
          counts.set(t.id, rows.filter((c) => Boolean(c.zh.trim())).length);
        } catch {
          // ignore unreadable cue file
        }
      }
      if (counts.size) {
        await this.update((d) => {
          for (const t of d.tasks) {
            const n = counts.get(t.id);
            if (n !== undefined) t.translated = n;
          }
        });
      }
    }
  }
  key(state = this.data) {
    return state.encrypted ? this.vault.decryptString(Buffer.from(state.encrypted, "base64")) : "";
  }
  setKey(d: State, key: string) {
    if (key && !this.vault.isEncryptionAvailable()) throw new Error("系统密钥存储不可用");
    d.encrypted = key ? this.vault.encryptString(key).toString("base64") : undefined;
    d.settings.hasApiKey = !!key;
    d.settings.keyPreview = key ? "••••••••" : "";
  }
  update(change: (data: State) => void | Promise<void>) {
    const commit = async () => {
      const next = structuredClone(this.data);
      await change(next);
      await save(join(this.root, "state.json"), next);
      this.data = next;
    };
    const result = this.tail.then(commit);
    this.tail = result.catch((e) => console.error("VideoX 保存失败", e));
    return result;
  }
  private file(id: string) {
    if (!validId(id)) throw new Error("任务编号无效");
    return join(this.root, id + ".json");
  }
  cues(id: string) {
    return read<SubtitleCue[]>(
      this.file(id),
      (c) =>
        Array.isArray(c) &&
        c.every(
          (row) =>
            Number.isSafeInteger(row.id) &&
            Number.isFinite(row.end) &&
            row.start >= 0 &&
            ["machine", "reviewed", "pending", "writing"].includes(row.status) &&
            Number.isFinite(row.start) &&
            row.end > row.start &&
            typeof row.en === "string" &&
            typeof row.zh === "string",
        ),
    );
  }
  saveCues(id: string, cues: SubtitleCue[], remaining?: number[]) {
    return this.update(async (d) => {
      const task = d.tasks.find((t) => t.id === id);
      if (!task) throw new Error("任务已删除");
      await save(this.file(id), cues);
      task.revision++;
      task.translationIds = remaining;
      task.count = cues.length;
      task.translated = cues.filter((c) => Boolean(c.zh.trim())).length;
      task.reviewed = cues.filter((c) => c.status === "reviewed").length;
    });
  }
  async remove(id: string) {
    await this.update((d) => {
      d.tasks = d.tasks.filter((t) => t.id !== id);
      d.terms = d.terms.filter((t) => t.taskId !== id);
    });
    await rm(this.file(id), { force: true });
  }
  flush() {
    return this.tail;
  }
}

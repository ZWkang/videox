import { randomUUID } from "node:crypto";
import { access, mkdir, readdir, realpath, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import {
  BUILTIN_STYLE_PRESETS,
  createTranslator,
  DEFAULT_UI_LOCALE,
  isTranslationSourceLang,
  isTranslationTargetLang,
  isUiLocalePreference,
  resegmentCues,
  resolveUiLocale,
  shiftCues,
  type BinaryCapabilities,
  type DownloadOptions,
  type MessageKey,
  type SubtitleCue,
  type TranslationLangConfig,
  type VideoTask,
  type VideoXSnapshot,
} from "@snap/core";
import { homedir } from "node:os";
import { run } from "./process";
import { app, dialog, net, safeStorage, shell } from "electron";
import type { VideoXCommand } from "../../shared/videox-ipc";
import { probeBinaries } from "./binary-resolver";
import { exportVideo, extractPoster, probeVideo, waveform } from "./ffmpeg-muxer";
import {
  endpoint,
  listOllamaModels,
  summarizeVideo,
  testConnection,
  translate,
} from "./llm-translator";
import { atomic, Store, validId } from "./store";
import {
  download,
  extForImageMime,
  fetchFirstThumbnail,
  fetchThumbnail,
  isSamePath,
  options,
  probeUrl,
  readSubs,
  resolveSafeFileInDir,
  resolveSafeTaskDir,
  subtitles,
} from "./ytdlp-runner";

const POSTER_EXTS = [".jpg", ".webp", ".png", ".gif"] as const;
const MAX_PROBE_CACHE = 20;
const netFetch = (input: string, init?: RequestInit) => net.fetch(input, init);

function extractHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/https?:\/\/[^\s"'<>]+/i);
  return match ? match[0] : trimmed;
}

function taskById(tasks: VideoTask[], id: string) {
  const task = tasks.find((t) => t.id === id);
  if (!validId(id) || !task) throw new Error("任务不存在");
  return task;
}
function active(t: VideoTask) {
  return !["done", "error", "cancelled"].includes(t.state) && !t.paused;
}
export class VideoXService {
  private store = new Store(join(app.getPath("userData"), "videox"), safeStorage);
  private caps!: BinaryCapabilities;
  private probing?: Promise<BinaryCapabilities>;
  private sequence = 0;
  private shutdown = new AbortController();
  private jobs = new Map<string, { controller: AbortController; done: Promise<void> }>();
  private progress = new Map<string, Partial<VideoTask>>();
  private pending = new Set<Promise<unknown>>();
  private locks = new Set<string>();
  private waves = new Map<string, Promise<number[]>>();
  private posters = new Map<string, Promise<string>>();
  private probeCache = new Map<
    string,
    { title: string; thumb?: { bytes: Buffer; mime: string } }
  >();
  private outputs = new Set<string>();
  constructor(
    private emit: (snapshot: VideoXSnapshot) => void,
    private report: (message: string) => void,
  ) {}
  private t(key: MessageKey, params?: Record<string, string | number>) {
    const pref = this.store.state?.settings.locale ?? DEFAULT_UI_LOCALE;
    const locale = resolveUiLocale(pref, app.getLocale());
    return createTranslator(locale)(key, params);
  }
  async init() {
    await this.store.init(join(app.getPath("downloads"), "VideoX"));
    if (this.store.state.tasks.some(active))
      await this.store.update((d) => {
        for (const t of d.tasks)
          if (active(t)) {
            t.state = "error";
            t.error = this.t("main.service.interrupted");
          }
      });
    await this.refresh();
  }
  private async refresh() {
    this.probing ??= probeBinaries(app.isPackaged, app.getAppPath(), this.shutdown.signal).finally(
      () => {
        this.probing = undefined;
      },
    );
    this.caps = await this.probing;
  }
  async track<T>(promise: Promise<T>) {
    this.pending.add(promise);
    try {
      return await promise;
    } finally {
      this.pending.delete(promise);
    }
  }
  async close() {
    this.shutdown.abort();
    for (const job of this.jobs.values()) job.controller.abort();
    await Promise.allSettled([...this.pending, ...Array.from(this.jobs.values(), (j) => j.done)]);
    await this.store.flush();
  }
  snapshot(): VideoXSnapshot {
    const { settings, terms, tasks, presets } = this.store.state;
    return {
      settings,
      terms,
      presets: [...BUILTIN_STYLE_PRESETS, ...(presets ?? [])],
      tasks: tasks.map((t) => ({ ...t, ...this.progress.get(t.id) })),
      capabilities: this.caps,
      sequence: ++this.sequence,
    };
  }
  private changed() {
    this.emit(this.snapshot());
  }
  private task(id: string) {
    return taskById(this.store.state.tasks, id);
  }
  private async patch(id: string, patch: Partial<VideoTask>) {
    await this.store.update((d) => {
      Object.assign(taskById(d.tasks, id), patch);
    });
    this.changed();
  }
  async media(id: string) {
    const task = this.task(id);
    if (
      !task.file ||
      !task.meta ||
      !/\.(mp4|mkv|mov|m4v|webm)$/i.test(task.file) ||
      (task.url &&
        (process.platform === "win32"
          ? basename(task.dir).toLowerCase() !== id.toLowerCase()
          : basename(task.dir) !== id))
    )
      throw new Error("视频路径无效或文件已移动");
    try {
      const safeDir = task.url ? await resolveSafeTaskDir(task.dir) : await realpath(task.dir);
      return await resolveSafeFileInDir(task.file, safeDir);
    } catch {
      throw new Error("视频路径无效或文件已移动");
    }
  }
  private postersDir() {
    return join(app.getPath("userData"), "videox", "posters");
  }
  private async findCachedPoster(id: string) {
    const dir = this.postersDir();
    for (const ext of POSTER_EXTS) {
      const candidate = join(dir, id + ext);
      try {
        await access(candidate);
        return candidate;
      } catch {
        // try next extension
      }
    }
    return null;
  }
  private async writePosterBytes(id: string, thumb: { bytes: Buffer; mime: string }) {
    const dir = this.postersDir();
    await mkdir(dir, { recursive: true });
    const dest = join(dir, id + extForImageMime(thumb.mime));
    await atomic(dest, (temp) => writeFile(temp, thumb.bytes));
    return dest;
  }
  private async cacheRemotePoster(id: string, url: string, signal: AbortSignal) {
    if (await this.findCachedPoster(id)) {
      if (!this.store.state.tasks.find((t) => t.id === id)?.hasPoster) {
        await this.patch(id, { hasPoster: true }).catch(() => {});
      }
      return;
    }
    const pageUrl = this.store.state.tasks.find((t) => t.id === id)?.url;
    const thumb = await fetchThumbnail(url, signal, netFetch, pageUrl);
    if (!thumb || signal.aborted) return;
    if (!this.store.state.tasks.some((t) => t.id === id)) return;
    await this.writePosterBytes(id, thumb);
    await this.patch(id, { hasPoster: true }).catch(() => {});
  }
  async poster(id: string) {
    const task = this.task(id);
    const cached = await this.findCachedPoster(id);
    if (cached) return cached;
    if (!task.meta) throw new Error("尚未读取视频信息");
    const dest = join(this.postersDir(), id + ".jpg");
    let result = this.posters.get(id);
    if (!result) {
      result = this.media(id)
        .then((file) =>
          extractPoster(file, dest, task.meta!.duration, this.caps, this.shutdown.signal),
        )
        .finally(() => this.posters.delete(id));
      this.posters.set(id, result);
    }
    return result;
  }
  async waveform(id: string) {
    const meta = this.task(id).meta;
    if (!meta) throw new Error("尚未读取视频信息");
    let result = this.waves.get(id);
    if (!result) {
      result = this.media(id)
        .then((file) => waveform(file, meta, this.caps, this.shutdown.signal))
        .finally(() => this.waves.delete(id));
      this.waves.set(id, result);
    }
    return result;
  }
  cues(id: string) {
    return this.task(id).revision ? this.store.cues(id) : Promise.resolve([]);
  }
  async probe(url: string, opts: DownloadOptions) {
    const trimmed = extractHttpUrl(url);
    if (!/^https?:\/\//i.test(trimmed)) throw new Error("请输入 http 或 https 视频链接");
    const { thumbnails, ...res } = await probeUrl(trimmed, opts, this.caps, this.shutdown.signal);
    const candidates = thumbnails?.length ? thumbnails : res.thumbnail ? [res.thumbnail] : [];
    const thumb = candidates.length
      ? await fetchFirstThumbnail(candidates, this.shutdown.signal, netFetch, trimmed)
      : undefined;
    if (this.probeCache.size >= MAX_PROBE_CACHE) {
      const oldest = this.probeCache.keys().next().value;
      if (oldest) this.probeCache.delete(oldest);
    }
    this.probeCache.set(trimmed, { title: res.title, thumb });
    return {
      ...res,
      thumbnail: thumb ? `data:${thumb.mime};base64,${thumb.bytes.toString("base64")}` : undefined,
    };
  }
  ollamaModels(baseUrl: string) {
    return listOllamaModels(baseUrl || this.store.state.settings.baseUrl, this.shutdown.signal);
  }
  private async save(id: string, cues: SubtitleCue[]) {
    await this.store.saveCues(id, cues);
    this.changed();
  }
  private async translate(
    id: string,
    cues: SubtitleCue[],
    signal: AbortSignal,
    ids?: number[],
    lang?: TranslationLangConfig,
  ) {
    const state = this.store.state;
    const { terms, settings } = state;
    const sourceLang = lang?.sourceLang ?? settings.sourceLang;
    const targetLang = lang?.targetLang ?? settings.targetLang;
    await this.patch(id, {
      state: "translating",
      progress: 0,
      error: undefined,
      translationIds: ids,
      sourceLang,
      targetLang,
    });
    await translate(
      cues,
      ids ? new Set(ids) : undefined,
      terms.filter((t) => !t.taskId || t.taskId === id),
      settings,
      this.store.key(state),
      signal,
      (writing) => {
        this.progress.set(id, { ...this.progress.get(id), writing });
        this.changed();
      },
      async (progress, remaining) => {
        this.progress.set(id, { progress });
        await this.store.saveCues(id, cues, remaining);
        this.changed();
      },
      { sourceLang, targetLang },
    );
  }
  private async pipeline(id: string, signal: AbortSignal) {
    const task = this.task(id);
    const settings = this.store.state.settings;
    const lang: TranslationLangConfig = {
      sourceLang: task.options.sourceLang ?? settings.sourceLang,
      targetLang: task.options.targetLang ?? settings.targetLang,
    };
    if (task.meta && task.revision) {
      await this.translate(id, await this.cues(id), signal, task.translationIds, lang);
      return;
    }
    await this.patch(id, { state: "downloading", paused: false, error: undefined, progress: 0 });
    if (
      (!task.file && (!this.caps["yt-dlp"].path || !this.caps.ffmpeg.path)) ||
      !this.caps.ffprobe.path ||
      (task.options.asr !== "off" && !this.caps[task.options.asr].path)
    )
      await this.refresh();
    const file =
      task.file ??
      (await download(
        task,
        this.caps,
        signal,
        (patch) => {
          this.progress.set(id, { ...this.progress.get(id), ...patch });
          this.changed();
        },
        (thumbUrl) => {
          void this.cacheRemotePoster(id, thumbUrl, signal);
        },
      ));
    const title = this.progress.get(id)?.title ?? task.title;
    this.progress.delete(id);
    await this.patch(id, { title, file, dir: dirname(file), state: "extracting_subs" });
    if (
      task.url &&
      (process.platform === "win32"
        ? basename(dirname(file)).toLowerCase() !== id.toLowerCase()
        : basename(dirname(file)) !== id)
    )
      throw new Error("下载目录无效");
    const meta = await probeVideo(file, this.caps, signal);
    const cues = await subtitles(task, file, this.caps, signal, lang.targetLang);
    await this.patch(id, { meta });
    await this.save(id, cues);
    if (task.options.autoTranslate && cues.some((c) => c.en))
      await this.translate(id, cues, signal, undefined, lang);
  }
  private start(id: string, work: (signal: AbortSignal) => Promise<void>) {
    this.shutdown.signal.throwIfAborted();
    if (this.jobs.has(id)) throw new Error("任务正在运行");
    const controller = new AbortController();
    const done = (async () => {
      try {
        await work(controller.signal);
        controller.signal.throwIfAborted();
        this.progress.delete(id);
        await this.patch(id, {
          state: "done",
          progress: 100,
          paused: false,
          error: undefined,
          translationIds: undefined,
        });
      } catch (e) {
        const title = this.progress.get(id)?.title ?? this.task(id).title;
        const progress = this.progress.get(id)?.progress ?? this.task(id).progress;
        this.progress.delete(id);
        const paused = controller.signal.reason === "pause";
        const error = controller.signal.aborted ? undefined : String(e);
        await this.patch(id, {
          title,
          progress,
          state: paused ? "queued" : error ? "error" : "cancelled",
          paused,
          error,
        });
        if (error) this.report(error);
      } finally {
        this.jobs.delete(id);
      }
    })();
    this.jobs.set(id, { controller, done });
    void done.catch((e) => this.report(String(e)));
  }
  private async add(urls: string[], opts: DownloadOptions, local?: string) {
    const dir = this.store.state.settings.downloadDir;
    const cachedThumbs: { id: string; thumb: { bytes: Buffer; mime: string } }[] = [];
    const tasks = urls.map((rawUrl): VideoTask => {
      const url = local ? rawUrl : extractHttpUrl(rawUrl);
      if (!local && !["https:", "http:"].includes(new URL(url).protocol))
        throw new Error("仅支持 HTTP 或 HTTPS 视频链接");
      const id = randomUUID();
      const cached = !local ? this.probeCache.get(url.trim()) : undefined;
      if (cached?.thumb) cachedThumbs.push({ id, thumb: cached.thumb });
      return {
        id,
        url,
        title: local ? basename(local) : (cached?.title ?? url),
        file: local,
        dir: local ? dirname(local) : join(dir, id),
        options: options(opts),
        state: "queued",
        progress: 0,
        hasPoster: cached?.thumb ? true : undefined,
        count: 0,
        reviewed: 0,
        revision: 0,
      };
    });
    if (!tasks.length) throw new Error("请输入视频链接");
    for (const entry of cachedThumbs) {
      try {
        await this.writePosterBytes(entry.id, entry.thumb);
      } catch {
        const target = tasks.find((t) => t.id === entry.id);
        if (target) target.hasPoster = undefined;
      }
    }
    await this.store.update((d) => {
      d.tasks.unshift(...tasks);
    });
    this.changed();
    for (const { id } of tasks) this.start(id, (signal) => this.pipeline(id, signal));
  }
  async command(c: VideoXCommand): Promise<string | undefined> {
    const store = this.store;
    this.shutdown.signal.throwIfAborted();
    switch (c.type) {
      case "refresh":
        await this.refresh();
        break;
      case "addUrls":
        await this.add(c.urls, c.options);
        return;
      case "importVideo": {
        const {
          filePaths: [file],
        } = await dialog.showOpenDialog({
          properties: ["openFile"],
          filters: [
            {
              name: this.t("main.dialog.videoFilter"),
              extensions: ["mp4", "mov", "mkv", "webm", "m4v"],
            },
          ],
        });
        if (file) await this.add([""], store.state.settings, await realpath(file));
        return;
      }
      case "importFiles": {
        let videos = 0;
        let subs = 0;
        for (const rawPath of c.paths) {
          if (!rawPath) continue;
          const p = await realpath(rawPath);
          if (/\.(mp4|mov|mkv|webm|m4v)$/i.test(p)) {
            await this.add([""], store.state.settings, p);
            videos++;
          } else if (/\.(srt|vtt)$/i.test(p) && c.taskId) {
            const targetTask = store.state.tasks.find((t) => t.id === c.taskId);
            if (targetTask && !active(targetTask)) {
              await this.save(targetTask.id, await readSubs(p));
              await this.patch(targetTask.id, {
                state: "done",
                error: undefined,
                translationIds: undefined,
              });
              subs++;
            }
          }
        }
        if (!videos && !subs)
          throw new Error("未识别到支持的视频 (.mp4/.mkv/.mov) 或字幕 (.srt/.vtt)");
        return [videos ? `已导入 ${videos} 个视频` : "", subs ? `已载入 ${subs} 份字幕` : ""]
          .filter(Boolean)
          .join("，");
      }
      case "savePreset": {
        const name = c.name.trim();
        if (!name) throw new Error("请输入预设名称");
        await store.update((d) => {
          const list = d.presets ?? [];
          list.unshift({ id: randomUUID(), name, style: c.style });
          d.presets = list.slice(0, 20);
        });
        this.changed();
        return `已保存样式预设「${name}」`;
      }
      case "deletePreset": {
        await store.update((d) => {
          d.presets = (d.presets ?? []).filter((p) => p.id !== c.id);
        });
        break;
      }
      case "installMlxWhisper": {
        if (process.platform !== "darwin" || process.arch !== "arm64") {
          throw new Error("mlx-whisper 仅支持 Apple Silicon (M 系列芯片) Mac");
        }
        const searchDirs = [
          join(homedir(), ".local/bin"),
          "/opt/homebrew/bin",
          "/usr/local/bin",
          "/opt/anaconda3/bin",
          ...(process.env.PATH ?? "").split(":").filter(Boolean),
        ];
        const findBin = async (name: string): Promise<string | undefined> => {
          for (const dir of new Set(searchDirs)) {
            const cand = join(dir, name);
            try {
              await access(cand);
              return cand;
            } catch {
              // try next
            }
          }
          return undefined;
        };
        const uvBin = await findBin("uv");
        const pipxBin = uvBin ? undefined : await findBin("pipx");
        const pip3Bin = uvBin || pipxBin ? undefined : await findBin("pip3");
        if (uvBin) {
          await run(uvBin, ["tool", "install", "--upgrade", "mlx-whisper"], {
            signal: this.shutdown.signal,
          });
        } else if (pipxBin) {
          await run(pipxBin, ["install", "--force", "mlx-whisper"], {
            signal: this.shutdown.signal,
          });
        } else if (pip3Bin) {
          await run(pip3Bin, ["install", "-U", "mlx-whisper"], {
            signal: this.shutdown.signal,
          });
        } else {
          throw new Error("未找到 uv / pipx / pip3，请先运行 brew install uv 后重试");
        }
        await this.refresh();
        this.changed();
        return this.caps.mlx_whisper.path
          ? this.t("main.service.mlxReady")
          : this.t("main.service.mlxRecheck");
      }
      case "chooseDownloadDir": {
        const {
          filePaths: [dir],
        } = await dialog.showOpenDialog({ properties: ["openDirectory", "createDirectory"] });
        if (dir) {
          const path = await realpath(dir);
          await store.update((d) => {
            d.settings.downloadDir = path;
          });
        }
        break;
      }
      case "openDownloadDir": {
        await mkdir(store.state.settings.downloadDir, { recursive: true });
        await shell.openPath(store.state.settings.downloadDir);
        return;
      }
      case "cleanup": {
        if (c.scope === "posters") {
          const dir = this.postersDir();
          let bytes = 0;
          let removed = 0;
          try {
            const entries = await readdir(dir);
            for (const name of entries) {
              const p = join(dir, name);
              try {
                bytes += (await stat(p)).size;
                await rm(p, { force: true });
                removed++;
              } catch {
                // ignore individual file errors
              }
            }
          } catch {
            // posters dir may not exist yet
          }
          this.posters.clear();
          this.changed();
          const mb = (bytes / 1048576).toFixed(1);
          return removed > 0
            ? this.t("main.service.cleanupPostersDone", { count: removed, mb })
            : this.t("main.service.cleanupPostersEmpty");
        }
        if (c.scope === "failed") {
          const targets = store.state.tasks.filter(
            (t) => !active(t) && (t.state === "error" || t.state === "cancelled"),
          );
          for (const t of targets) {
            await store.remove(t.id);
            await Promise.allSettled(
              POSTER_EXTS.map((ext) => rm(join(this.postersDir(), t.id + ext), { force: true })),
            );
          }
          this.changed();
          return targets.length > 0
            ? this.t("main.service.cleanupFailedDone", { count: targets.length })
            : this.t("main.service.cleanupFailedEmpty");
        }
        if (c.scope === "missing") {
          const targets: VideoTask[] = [];
          for (const t of store.state.tasks) {
            if (active(t) || !t.file) continue;
            try {
              await access(t.file);
            } catch {
              targets.push(t);
            }
          }
          for (const t of targets) {
            await store.remove(t.id);
            await Promise.allSettled(
              POSTER_EXTS.map((ext) => rm(join(this.postersDir(), t.id + ext), { force: true })),
            );
          }
          this.changed();
          return targets.length > 0
            ? this.t("main.service.cleanupMissingDone", { count: targets.length })
            : this.t("main.service.cleanupMissingEmpty");
        }
        return;
      }
      case "settings":
        await store.update((d) => {
          const prev = d.settings,
            s = { ...prev, ...c.settings };
          if (!Number.isSafeInteger(s.batchSize) || s.batchSize < 1)
            throw new Error("批量句数须为正整数");
          if (!isTranslationSourceLang(s.sourceLang) || !isTranslationTargetLang(s.targetLang))
            throw new Error("翻译语言配置无效");
          const locale = isUiLocalePreference(s.locale) ? s.locale : DEFAULT_UI_LOCALE;
          const baseUrl = endpoint(s.baseUrl);
          const validated = options(s);
          d.settings = {
            ...prev,
            ...validated,
            proxy: validated.proxy,
            baseUrl,
            provider: s.provider,
            model: s.model,
            appearance: s.appearance,
            locale,
            batchSize: s.batchSize,
            exportFormat: s.exportFormat,
            sourceLang: s.sourceLang,
            targetLang: s.targetLang,
          };
          if (c.key !== undefined || baseUrl !== prev.baseUrl || s.provider !== prev.provider)
            store.setKey(d, c.key?.trim() ?? "");
        });
        break;
      case "testConnection":
        await testConnection(store.state.settings, store.key(), this.shutdown.signal);
        return this.t("main.service.testConnectionOk");
      case "terms":
        await store.update((d) => {
          d.terms = c.terms.map(({ id, source, target, taskId }) => {
            if (taskId) taskById(d.tasks, taskId);
            if (!source.trim() || !target.trim()) throw new Error("请填写术语和译文");
            return { id, source, target, taskId };
          });
        });
        break;
      case "open":
        await this.patch(c.id, { opened: Date.now() });
        return;
      case "revealInFinder":
        shell.showItemInFolder(await this.media(c.id));
        return;
      case "cancel":
      case "pause": {
        const job = this.jobs.get(c.id);
        if (!job) {
          if (c.type === "cancel" && this.task(c.id).paused) {
            await this.patch(c.id, { state: "cancelled", paused: false });
            return;
          }
          throw new Error("任务未在运行");
        }
        job.controller.abort(c.type);
        await job.done;
        return;
      }
      default: {
        const { id } = c,
          task = this.task(id);
        if (this.locks.has(id) || (c.type === "delete" && this.waves.has(id)))
          throw new Error("任务正在保存或导出");
        if (this.jobs.has(id) || active(task)) throw new Error("请先停止正在运行的任务");
        this.locks.add(id);
        try {
          switch (c.type) {
            case "retry": {
              if (task.state === "done") throw new Error("任务已完成");
              const opts = options(c.options);
              this.start(id, async (signal) => {
                await this.patch(id, { options: opts, paused: false, error: undefined });
                await this.pipeline(id, signal);
              });
              return;
            }
            case "translate": {
              if (
                (c.sourceLang !== undefined && !isTranslationSourceLang(c.sourceLang)) ||
                (c.targetLang !== undefined && !isTranslationTargetLang(c.targetLang))
              )
                throw new Error("翻译语言配置无效");
              if (
                !task.count ||
                (!c.ids && !c.force && task.count === task.reviewed) ||
                c.ids?.length === 0
              )
                throw new Error("没有需要翻译的字幕");
              this.start(id, async (signal) => {
                const cues = await this.cues(id);
                const ids = c.ids ?? (c.force ? cues.map((row) => row.id) : undefined);
                await this.translate(id, cues, signal, ids, {
                  sourceLang: c.sourceLang,
                  targetLang: c.targetLang,
                });
              });
              return;
            }
            case "generateSubs": {
              const file = await this.media(id);
              const preferredAsr =
                c.asr ??
                (this.caps.mlx_whisper.path
                  ? "mlx_whisper"
                  : this.caps.whisper.path
                    ? "whisper"
                    : "off");
              this.start(id, async (signal) => {
                if (preferredAsr !== "off" && !this.caps[preferredAsr].path) {
                  await this.refresh();
                }
                const nextTask: VideoTask = {
                  ...task,
                  options: { ...task.options, asr: preferredAsr },
                };
                await this.patch(id, {
                  state: "extracting_subs",
                  progress: 0,
                  error: undefined,
                  options: nextTask.options,
                });
                const cues = await subtitles(nextTask, file, this.caps, signal);
                await this.save(id, cues);
                if (c.autoTranslate && cues.some((row) => row.en)) {
                  await this.translate(id, cues, signal);
                }
              });
              return;
            }
            case "delete": {
              const trashDir =
                c.deleteFiles && task.url && basename(task.dir) === id ? task.dir : undefined;
              await store.remove(id);
              await Promise.allSettled(
                POSTER_EXTS.map((ext) => rm(join(this.postersDir(), id + ext), { force: true })),
              );
              if (trashDir) {
                try {
                  await shell.trashItem(trashDir);
                } catch {
                  // file may already be moved or removed
                }
              }
              break;
            }
            case "edit": {
              if (c.revision !== task.revision) throw new Error("字幕已更新，请重新编辑");
              const cues = await this.cues(id),
                ids = new Set(c.ids);
              for (const row of cues)
                if (ids.has(row.id)) {
                  if (c.action === "edit") row.zh = c.zh?.trim() ?? "";
                  if (c.action !== "delete") row.status = row.zh ? "reviewed" : "pending";
                }
              await this.save(
                id,
                c.action === "delete" ? cues.filter((row) => !ids.has(row.id)) : cues,
              );
              return;
            }
            case "resegment": {
              if (c.revision !== task.revision) throw new Error("字幕已更新，请重新操作");
              const cues = await this.cues(id);
              const next = resegmentCues(cues);
              await this.save(id, next);
              return `已重新断句：${cues.length} 句 → ${next.length} 句`;
            }
            case "mergeCues": {
              if (c.revision !== task.revision) throw new Error("字幕已更新，请重新操作");
              if (c.ids.length < 2) throw new Error("请至少选择 2 句进行合并");
              const cues = await this.cues(id);
              const idSet = new Set(c.ids);
              const picked = cues.filter((r) => idSet.has(r.id));
              if (picked.length < 2) throw new Error("未找到足够的字幕行");
              const first = picked[0]!;
              const last = picked.at(-1)!;
              const merged: SubtitleCue = {
                id: first.id,
                start: first.start,
                end: Math.max(first.end, last.end),
                en: picked
                  .map((r) => r.en.trim())
                  .filter(Boolean)
                  .join(" "),
                zh: picked
                  .map((r) => r.zh.trim())
                  .filter(Boolean)
                  .join(""),
                status: picked.every((r) => r.status === "reviewed")
                  ? "reviewed"
                  : picked.some((r) => r.zh.trim())
                    ? "machine"
                    : "pending",
              };
              const next: SubtitleCue[] = [];
              let inserted = false;
              for (const r of cues) {
                if (idSet.has(r.id)) {
                  if (!inserted) {
                    next.push(merged);
                    inserted = true;
                  }
                } else {
                  next.push(r);
                }
              }
              await this.save(
                id,
                next.map((r, i) => ({ ...r, id: i + 1 })),
              );
              return `已合并 ${picked.length} 句`;
            }
            case "splitCue": {
              if (c.revision !== task.revision) throw new Error("字幕已更新，请重新操作");
              const cues = await this.cues(id);
              const idx = cues.findIndex((r) => r.id === c.cueId);
              if (idx < 0) throw new Error("未找到指定字幕行");
              const row = cues[idx]!;
              const dur = row.end - row.start;
              if (dur < 0.2) throw new Error("该句时长过短，无法拆分");
              const at =
                c.splitAt && c.splitAt > row.start + 0.08 && c.splitAt < row.end - 0.08
                  ? c.splitAt
                  : row.start + dur / 2;
              const ratio = (at - row.start) / dur;
              const splitText = (txt: string, space: boolean): [string, string] => {
                const t = txt.trim();
                if (!t) return ["", ""];
                const mid = Math.max(1, Math.min(t.length - 1, Math.round(t.length * ratio)));
                if (space) {
                  const leftSpace = t.lastIndexOf(" ", mid);
                  const rightSpace = t.indexOf(" ", mid);
                  const cut = leftSpace > 0 ? leftSpace : rightSpace > 0 ? rightSpace : mid;
                  return [t.slice(0, cut).trim(), t.slice(cut).trim()];
                }
                return [t.slice(0, mid).trim(), t.slice(mid).trim()];
              };
              const [en1, en2] = splitText(row.en, true);
              const [zh1, zh2] = splitText(row.zh, false);
              const next = [
                ...cues.slice(0, idx),
                { ...row, end: at, en: en1, zh: zh1 },
                { ...row, start: at, en: en2, zh: zh2 },
                ...cues.slice(idx + 1),
              ].map((r, i) => ({ ...r, id: i + 1 }));
              await this.save(id, next);
              return this.t("main.service.splitDone");
            }
            case "replaceAll": {
              if (c.revision !== task.revision) throw new Error("字幕已更新，请重新操作");
              const find = c.find;
              if (!find) throw new Error("请输入查找内容");
              const cues = await this.cues(id);
              let hits = 0;
              for (const row of cues) {
                if (row.zh.includes(find)) {
                  row.zh = row.zh.replaceAll(find, c.replace);
                  hits++;
                }
              }
              if (!hits) return this.t("main.service.replaceNone");
              await this.save(id, cues);
              return this.t("main.service.replaceDone", { count: hits });
            }
            case "shiftCues": {
              if (c.revision !== task.revision) throw new Error("字幕已更新，请重新操作");
              const cues = await this.cues(id);
              if (!cues.length) throw new Error("没有可偏移的字幕");
              await this.save(id, shiftCues(cues, c.offsetSec));
              const sign = c.offsetSec > 0 ? "+" : "";
              return this.t("main.service.shiftDone", {
                offset: `${sign}${c.offsetSec.toFixed(1)}`,
              });
            }
            case "summarize": {
              const cues = await this.cues(id);
              const summary = await summarizeVideo(
                task.title,
                cues,
                store.state.settings,
                store.key(),
                this.shutdown.signal,
              );
              await this.patch(id, { summary });
              return this.t("main.service.summarizeDone", { count: summary.chapters.length });
            }
            case "importSubs": {
              const {
                filePaths: [file],
              } = await dialog.showOpenDialog({
                properties: ["openFile"],
                filters: [
                  { name: this.t("main.dialog.subtitleFilter"), extensions: ["srt", "vtt"] },
                ],
              });
              if (file) {
                await this.save(id, await readSubs(file));
                await this.patch(id, {
                  state: "done",
                  error: undefined,
                  translationIds: undefined,
                });
              }
              return;
            }
            case "export": {
              const file = await this.media(id),
                format = c.options.format;
              if (!["mp4", "mkv", "ass", "srt", "md"].includes(format)) throw new Error("格式无效");
              const { filePath } = await dialog.showSaveDialog({
                defaultPath: join(dirname(file), basename(file) + ".sub." + format),
                filters: [{ name: format, extensions: [format] }],
              });
              if (!filePath) return;
              if (!filePath.toLowerCase().endsWith("." + format))
                throw new Error("文件扩展名与导出格式不一致");
              const target = resolve(await realpath(dirname(filePath)), basename(filePath));
              const outputKey = process.platform === "win32" ? target.toLowerCase() : target;
              if (
                this.outputs.has(outputKey) ||
                isSamePath(file, target) ||
                store.state.tasks.some((t) => (t.file ? isSamePath(t.file, target) : false))
              )
                throw new Error("不能覆盖源视频或正在导出的文件");
              this.outputs.add(outputKey);
              try {
                await exportVideo(
                  file,
                  target,
                  await this.cues(id),
                  c.options,
                  this.caps,
                  this.shutdown.signal,
                  { title: task.title, summary: task.summary },
                );
                return this.t("main.service.exportedTo", { path: target });
              } finally {
                this.outputs.delete(outputKey);
              }
            }
          }
        } finally {
          this.locks.delete(id);
        }
      }
    }
    this.changed();
  }
}

import {
  CheckCircle2Icon,
  CircleDashedIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FolderOpenIcon,
  LayoutGridIcon,
  ListIcon,
  PlayIcon,
  PlusIcon,
  RotateCwIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { UpdateCheckResult } from "../../../shared/videox-ipc";
import {
  getUiLocaleOptions,
  type ExportFormat,
  type VideoTask,
  type VideoXSettings,
  type VideoXSnapshot,
} from "@snap/core";
import { IS_MAC } from "../lib/platform";
import { Btn, Field, Group, IconBtn, Radio, Seg, Toolbar } from "@snap/design/pages/videox/app/kit";
import { cn } from "../../../../../../packages/design/src/lib/utils";
import {
  durationShort,
  getExportMeta,
  getSourceLangOptions,
  inputCls,
  LabeledSelect,
  poster,
  send,
  TARGET_LANG_OPTS,
} from "./common";
import { Options } from "./downloads";
import { useI18n } from "./i18n";

const PROVIDER_DEFAULTS: Record<VideoXSettings["provider"], { baseUrl: string; model: string }> = {
  DeepSeek: { baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  OpenAI: { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  Ollama: { baseUrl: "http://127.0.0.1:11434/v1", model: "qwen2.5:7b" },
  Anthropic: { baseUrl: "https://api.anthropic.com/v1", model: "claude-3-5-sonnet-latest" },
  Custom: { baseUrl: "", model: "" },
};

type LibraryFilter = "all" | "withSubs" | "noSubs";

export function LibraryView({
  items,
  onPlay,
  onSubtitles,
}: {
  items: VideoTask[];
  onPlay: (id: string) => void;
  onSubtitles: (id: string) => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [grid, setGrid] = useState(true);
  const [confirmDelId, setConfirmDelId] = useState<string | null>(null);

  const filterLabels: Record<LibraryFilter, string> = {
    all: t("library.filter.all"),
    withSubs: t("library.filter.withSubs"),
    noSubs: t("library.filter.noSubs"),
  };

  const shown = items.filter(
    (item) =>
      item.title.toLowerCase().includes(query.toLowerCase()) &&
      (filter === "all" || (filter === "withSubs") === item.count > 0),
  );

  return (
    <>
      <Toolbar>
        <label className="flex h-7 w-[210px] items-center gap-2 rounded-(--r) bg-(--field) px-2.5 ring-1 ring-(--hair) focus-within:ring-(--accent)">
          <SearchIcon className="size-3.5 shrink-0 text-(--fg)/40" />
          <input
            placeholder={t("library.searchPlaceholder")}
            className="h-full flex-1 bg-transparent text-[12px] text-(--fg) outline-none placeholder:text-(--fg)/35"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="ml-1 w-[210px]">
          <Seg
            full
            value={filter}
            options={["all", "withSubs", "noSubs"] as const}
            renderLabel={(v) => filterLabels[v]}
            onChange={setFilter}
          />
        </div>
        <span className="ml-auto text-[11.5px] text-(--fg)/45 tabular-nums">
          {t("library.count", { count: shown.length })}
        </span>
        <IconBtn
          icon={LayoutGridIcon}
          label={t("library.view.grid")}
          active={grid}
          onClick={() => setGrid(true)}
        />
        <IconBtn
          icon={ListIcon}
          label={t("library.view.list")}
          active={!grid}
          onClick={() => setGrid(false)}
        />
        <Btn primary onClick={() => void send({ type: "importVideo" })}>
          <PlusIcon className="size-3.5" />
          {t("library.action.import")}
        </Btn>
      </Toolbar>

      <div className="min-h-0 flex-1 overflow-y-auto p-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {shown.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <p className="text-[13.5px] font-medium text-(--fg)/75">
              {items.length ? t("library.empty.noMatchTitle") : t("library.empty.title")}
            </p>
            <p className="text-[12px] text-(--fg)/45">
              {items.length ? t("library.empty.noMatchHint") : t("library.empty.hint")}
            </p>
            {!items.length ? (
              <Btn primary onClick={() => void send({ type: "importVideo" })}>
                <PlusIcon className="size-3.5" />
                {t("library.action.importLocal")}
              </Btn>
            ) : null}
          </div>
        ) : grid ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-x-4 gap-y-5">
            {shown.map((item) => {
              const hasBilingual = item.count > 0 && (item.translated ?? 0) > 0;
              const confirming = confirmDelId === item.id;
              return (
                <article
                  key={item.id}
                  className="group flex min-w-0 flex-col"
                  onDoubleClick={() => onSubtitles(item.id)}
                >
                  <button
                    type="button"
                    onClick={() => onSubtitles(item.id)}
                    className="relative aspect-video w-full overflow-hidden rounded-xl bg-black text-left shadow-sm outline-none ring-1 ring-(--hair) transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-lg group-hover:ring-(--accent)/45"
                  >
                    <img
                      src={poster(item.id)}
                      alt=""
                      loading="lazy"
                      draggable={false}
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all group-hover:bg-black/30 group-hover:opacity-100">
                      <span className="flex size-10 items-center justify-center rounded-full bg-black/65 text-white ring-1 ring-white/20 backdrop-blur-md">
                        <PlayIcon className="size-4 fill-current pl-0.5" />
                      </span>
                    </span>
                    <span className="absolute right-2 bottom-2 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[10.5px] text-white/95 tabular-nums backdrop-blur-xs">
                      {durationShort(item.meta?.duration ?? 0)}
                    </span>
                    <span
                      className={cn(
                        "absolute top-2 left-2 rounded-md px-2 py-0.5 text-[10.5px] font-medium tabular-nums ring-1 ring-white/10 backdrop-blur-md",
                        item.state === "translating" || item.state === "extracting_subs"
                          ? "bg-black/70 text-(--accent)"
                          : hasBilingual
                            ? "bg-black/65 text-(--ok)"
                            : "bg-black/65 text-white/90",
                      )}
                    >
                      {item.state === "extracting_subs"
                        ? t("library.badge.extracting")
                        : item.state === "translating"
                          ? t("library.badge.translating", {
                              translated: item.translated ?? 0,
                              total: item.count,
                            })
                          : item.count > 0
                            ? hasBilingual
                              ? t("library.badge.bilingual")
                              : t("library.badge.original")
                            : t("library.badge.noSub")}
                    </span>
                  </button>

                  <div className="mt-2 flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSubtitles(item.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="line-clamp-1 text-[13px] font-medium text-(--fg) group-hover:text-(--accent-text)">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-(--fg)/45 tabular-nums">
                        {item.meta
                          ? `${item.meta.width}×${item.meta.height} · ${(item.meta.size / 1048576).toFixed(1)} MB`
                          : ""}
                      </p>
                    </button>

                    <div
                      className={cn(
                        "flex shrink-0 items-center gap-1 transition-opacity",
                        confirming ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                      )}
                    >
                      {confirming ? (
                        <>
                          <Btn
                            dangerSolid
                            onClick={() => {
                              setConfirmDelId(null);
                              void send(
                                { type: "delete", id: item.id },
                                t("library.toast.removed"),
                              );
                            }}
                          >
                            {t("common.remove")}
                          </Btn>
                          <Btn onClick={() => setConfirmDelId(null)}>{t("common.cancel")}</Btn>
                        </>
                      ) : (
                        <>
                          <IconBtn
                            icon={ExternalLinkIcon}
                            label={t("library.action.popOut")}
                            onClick={() => onPlay(item.id)}
                          />
                          <IconBtn
                            icon={FolderOpenIcon}
                            label={t("common.revealInFinder")}
                            onClick={() => void send({ type: "revealInFinder", id: item.id })}
                          />
                          <IconBtn
                            icon={Trash2Icon}
                            label={t("library.action.remove")}
                            onClick={() => setConfirmDelId(item.id)}
                          />
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}

            <button
              type="button"
              onClick={() => void send({ type: "importVideo" })}
              className="flex aspect-video flex-col items-center justify-center gap-1.5 rounded-(--r-lg) text-(--fg)/40 ring-1 ring-(--hair) transition-colors hover:bg-(--well) hover:text-(--fg)/75"
            >
              <PlusIcon className="size-5" strokeWidth={1.6} />
              <span className="text-[12px]">{t("library.action.importLocal")}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {shown.map((item) => (
              <div
                key={item.id}
                onDoubleClick={() => onSubtitles(item.id)}
                className="group flex items-center gap-3 rounded-(--r) px-3 py-2 transition-colors hover:bg-(--well)"
              >
                <img
                  src={poster(item.id)}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  className="aspect-video w-20 shrink-0 rounded-(--r-sm) bg-black object-cover"
                />
                <button
                  type="button"
                  onClick={() => onSubtitles(item.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-[13px] font-medium text-(--fg) group-hover:text-(--accent-text)">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-(--fg)/45 tabular-nums">
                    {durationShort(item.meta?.duration ?? 0)} ·{" "}
                    {item.meta ? `${item.meta.width}×${item.meta.height}` : ""} ·{" "}
                    {item.count > 0
                      ? (item.translated ?? 0) > 0
                        ? t("library.list.bilingual", { count: item.count })
                        : t("library.list.original", { count: item.count })
                      : t("library.badge.noSub")}
                  </p>
                </button>
                <IconBtn
                  icon={PlayIcon}
                  label={t("downloads.task.openTheater")}
                  onClick={() => onSubtitles(item.id)}
                />
                <IconBtn
                  icon={ExternalLinkIcon}
                  label={t("library.action.popOut")}
                  onClick={() => onPlay(item.id)}
                />
                <IconBtn
                  icon={FolderOpenIcon}
                  label={t("common.revealInFinder")}
                  onClick={() => void send({ type: "revealInFinder", id: item.id })}
                />
                <IconBtn
                  icon={Trash2Icon}
                  label={t("library.action.remove")}
                  onClick={() =>
                    void send({ type: "delete", id: item.id }, t("library.toast.removed"))
                  }
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

const updateSettings = (settings: Partial<VideoXSettings>) =>
  void send({ type: "settings", settings });

function ModelsSection({ value }: { value: VideoXSettings }) {
  const { t } = useI18n();
  const [provider, setProvider] = useState(value.provider);
  const [baseUrl, setBaseUrl] = useState(value.baseUrl);
  const [model, setModel] = useState(value.model);
  const [batchSize, setBatchSize] = useState(String(value.batchSize));
  const [key, setKey] = useState<string | undefined>(undefined);
  const [testing, setTesting] = useState(false);
  const [ollamaList, setOllamaList] = useState<string[]>([]);
  const [loadingOllama, setLoadingOllama] = useState(false);

  const providerOpts = useMemo(
    () =>
      [
        { value: "DeepSeek", label: "DeepSeek" },
        { value: "OpenAI", label: "OpenAI" },
        { value: "Anthropic", label: "Claude (Anthropic)" },
        { value: "Ollama", label: t("settings.translation.providerOllama") },
        { value: "Custom", label: t("settings.translation.providerCustom") },
      ] as const,
    [t],
  );

  const changed = provider !== value.provider || baseUrl !== value.baseUrl;

  const refreshOllama = useCallback(async (url: string) => {
    setLoadingOllama(true);
    try {
      const list = await window.videox.ollamaModels(url);
      setOllamaList(list);
    } catch {
      setOllamaList([]);
    } finally {
      setLoadingOllama(false);
    }
  }, []);

  useEffect(() => {
    if (provider === "Ollama") {
      void refreshOllama(baseUrl || "http://127.0.0.1:11434/v1");
    }
  }, [provider, baseUrl, refreshOllama]);

  function onProviderChange(next: VideoXSettings["provider"]) {
    setProvider(next);
    const preset = PROVIDER_DEFAULTS[next];
    if (preset.baseUrl) setBaseUrl(preset.baseUrl);
    if (preset.model) setModel(preset.model);
  }

  async function save(runTest: boolean) {
    const parsedBatch = Math.max(5, Math.min(50, Number(batchSize) || 25));
    const ok = await send(
      {
        type: "settings",
        settings: {
          provider,
          baseUrl: baseUrl.trim(),
          model: model.trim(),
          batchSize: parsedBatch,
        },
        key,
      },
      runTest ? undefined : t("settings.translation.saved"),
    );
    if (!ok) return;
    setKey(undefined);
    if (runTest) {
      setTesting(true);
      try {
        await send({ type: "testConnection" });
      } finally {
        setTesting(false);
      }
    }
  }

  return (
    <Group title={t("settings.translation.engineTitle")}>
      <Field label={t("settings.translation.provider")}>
        <LabeledSelect value={provider} options={providerOpts} onChange={onProviderChange} />
      </Field>
      <Field label={t("settings.translation.baseUrl")}>
        <input
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          placeholder="https://api.deepseek.com/v1"
          className={inputCls + " flex-1 font-mono"}
        />
      </Field>
      <Field label={t("settings.translation.model")}>
        {provider === "Ollama" && ollamaList.length > 0 ? (
          <>
            <LabeledSelect
              value={ollamaList.includes(model) ? model : ollamaList[0]!}
              options={ollamaList.map((m) => ({ value: m, label: m }))}
              onChange={setModel}
            />
            <IconBtn
              label={
                loadingOllama
                  ? t("settings.translation.ollamaRefreshing")
                  : t("settings.translation.ollamaRefresh")
              }
              icon={RotateCwIcon}
              onClick={() => void refreshOllama(baseUrl)}
            />
          </>
        ) : (
          <>
            <input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="deepseek-chat"
              className={inputCls + " flex-1 font-mono"}
            />
            {provider === "Ollama" ? (
              <IconBtn
                label={t("settings.translation.ollamaDetect")}
                icon={RotateCwIcon}
                onClick={() => void refreshOllama(baseUrl)}
              />
            ) : null}
          </>
        )}
      </Field>
      <Field label={t("settings.translation.apiKey")}>
        <input
          type="password"
          value={key ?? ""}
          onChange={(e) => setKey(e.target.value)}
          placeholder={
            value.hasApiKey
              ? t("settings.translation.apiKeySaved", { preview: value.keyPreview })
              : provider === "Ollama"
                ? t("settings.translation.apiKeyOllama")
                : t("settings.translation.apiKeyInput")
          }
          className={inputCls + " flex-1 font-mono"}
        />
      </Field>
      <Field label={t("settings.translation.batchSize")} hint={t("settings.translation.batchHint")}>
        <input
          type="number"
          min={5}
          max={50}
          value={batchSize}
          onChange={(e) => setBatchSize(e.target.value)}
          className={inputCls + " w-20 font-mono tabular-nums"}
        />
      </Field>
      <p className="mt-2.5 text-[11.5px] leading-relaxed text-(--fg)/45">
        {changed
          ? t("settings.translation.keyChangedHint")
          : t("settings.translation.keychainHint")}
      </p>
      <div className="mt-3.5 flex gap-2">
        <Btn primary onClick={() => void save(false)}>
          {t("settings.translation.save")}
        </Btn>
        <Btn onClick={() => void save(true)}>
          {testing ? t("settings.translation.testing") : t("settings.translation.saveAndTest")}
        </Btn>
      </div>
    </Group>
  );
}

const SETTINGS_TABS = [
  "general",
  "downloads",
  "translation",
  "export",
  "storage",
  "tools",
] as const;
type SettingsTab = (typeof SETTINGS_TABS)[number];

function formatDiskBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  if (bytes >= 1073741824) return `${(bytes / 1073741824).toFixed(2)} GB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export function SettingsView({
  data,
  initialUpdate,
  onUpdateChecked,
}: {
  data: VideoXSnapshot;
  initialUpdate?: UpdateCheckResult | null;
  onUpdateChecked?: (res: UpdateCheckResult) => void;
}) {
  const { locale, t } = useI18n();
  const { settings: s, capabilities: c, tasks } = data;
  const [tab, setTab] = useState<SettingsTab>("general");
  const [installingAsr, setInstallingAsr] = useState(false);
  const [cleaning, setCleaning] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(initialUpdate ?? null);

  useEffect(() => {
    if (initialUpdate && !updateResult) setUpdateResult(initialUpdate);
  }, [initialUpdate, updateResult]);

  async function runCheckUpdate() {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const res = await window.videox.checkUpdate();
      setUpdateResult(res);
      onUpdateChecked?.(res);
    } finally {
      setCheckingUpdate(false);
    }
  }

  const tabLabels: Record<SettingsTab, string> = {
    general: t("settings.tab.general"),
    downloads: t("settings.tab.downloads"),
    translation: t("settings.tab.translation"),
    export: t("settings.tab.export"),
    storage: t("settings.tab.storage"),
    tools: t("settings.tab.tools"),
  };
  const toolLabels: Record<string, string> = {
    "yt-dlp": t("settings.tools.ytdlp"),
    ffmpeg: t("settings.tools.ffmpeg"),
    ffprobe: t("settings.tools.ffprobe"),
    mlx_whisper: t("settings.tools.mlxWhisper"),
    whisper: t("settings.tools.whisper"),
  };
  const localeOpts = useMemo(() => getUiLocaleOptions(locale), [locale]);
  const sourceLangOpts = useMemo(() => getSourceLangOptions(t), [t]);
  const exportMeta = useMemo(() => getExportMeta(t), [t]);

  const totalVideoBytes = tasks.reduce((sum, item) => sum + (item.meta?.size ?? 0), 0);
  const completedCount = tasks.filter((item) => Boolean(item.meta && item.revision)).length;
  const failedCount = tasks.filter(
    (item) => item.state === "error" || item.state === "cancelled",
  ).length;

  async function runCleanup(scope: "failed" | "posters" | "missing") {
    if (cleaning) return;
    setCleaning(scope);
    try {
      await send({ type: "cleanup", scope });
    } finally {
      setCleaning(null);
    }
  }

  return (
    <div className="flex min-h-0 flex-1">
      <nav className="w-[176px] shrink-0 border-r border-(--line) bg-(--panel) p-2">
        {SETTINGS_TABS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={cn(
              "flex h-7 w-full items-center rounded-(--r) px-2.5 text-left text-[12.5px] transition-colors",
              tab === item
                ? "bg-(--sel) font-medium text-(--fg)"
                : "text-(--fg)/65 hover:bg-(--fg)/[0.04] hover:text-(--fg)",
            )}
          >
            {tabLabels[item]}
          </button>
        ))}
      </nav>

      <div className="min-h-0 flex-1 overflow-y-auto p-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="mx-auto max-w-[560px] overflow-hidden rounded-(--r-lg) bg-(--panel) ring-1 ring-(--hair)">
          {tab === "general" ? (
            <>
              <Group title={t("settings.general.title")}>
                <Field label={t("settings.general.appearance")}>
                  <div className="w-40">
                    <Seg
                      full
                      options={["dark", "light"] as const}
                      renderLabel={(v) =>
                        v === "dark" ? t("settings.general.dark") : t("settings.general.light")
                      }
                      value={s.appearance}
                      onChange={(appearance) => updateSettings({ appearance })}
                    />
                  </div>
                </Field>
                <Field label={t("settings.general.language")}>
                  <LabeledSelect
                    value={s.locale ?? "system"}
                    options={localeOpts}
                    onChange={(nextLocale) => updateSettings({ locale: nextLocale })}
                  />
                </Field>
              </Group>

              <Group
                title={t("settings.update.title")}
                action={
                  <Btn onClick={() => void runCheckUpdate()}>
                    <RotateCwIcon className={cn("size-3.5", checkingUpdate && "animate-spin")} />
                    {checkingUpdate ? t("settings.update.checking") : t("settings.update.checkNow")}
                  </Btn>
                }
              >
                <div className="flex items-center justify-between gap-4 py-1">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-medium text-(--fg)">
                      {t("settings.update.currentVersion")}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-(--fg)/50">
                      {updateResult?.status === "available"
                        ? t("settings.update.available", {
                            version: updateResult.latestVersion ?? "",
                          })
                        : updateResult?.status === "up-to-date"
                          ? t("settings.update.upToDate")
                          : updateResult?.status === "error"
                            ? t("settings.update.error", {
                                reason: updateResult.error ?? "Network error",
                              })
                            : `v${updateResult?.currentVersion ?? "0.1.0"}`}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[12px] text-(--fg)/65 tabular-nums">
                    v{updateResult?.currentVersion ?? "0.1.0"}
                  </span>
                </div>

                {updateResult?.status === "available" ? (
                  <div className="mt-3 rounded-(--r) bg-(--well) p-3">
                    {updateResult.releaseNotes ? (
                      <pre className="mb-3 max-h-32 overflow-y-auto font-sans text-[11.5px] leading-relaxed whitespace-pre-wrap text-(--fg)/75 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        {updateResult.releaseNotes}
                      </pre>
                    ) : null}
                    <div className="flex items-center gap-2">
                      <Btn
                        primary
                        onClick={() =>
                          void window.videox.openExternal(
                            updateResult.downloadUrl ?? updateResult.releaseUrl,
                          )
                        }
                      >
                        <DownloadIcon className="size-3.5" />
                        {t("settings.update.download")}
                      </Btn>
                      <Btn onClick={() => void window.videox.openExternal(updateResult.releaseUrl)}>
                        <ExternalLinkIcon className="size-3.5" />
                        {t("settings.update.viewRelease")}
                      </Btn>
                    </div>
                  </div>
                ) : null}
              </Group>
            </>
          ) : null}

          {tab === "downloads" ? (
            <Group title={t("settings.downloads.title")}>
              <Field label={t("settings.downloads.saveDir")}>
                <span
                  className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-(--fg)/70"
                  title={s.downloadDir}
                >
                  {s.downloadDir}
                </span>
                <Btn onClick={() => void send({ type: "chooseDownloadDir" })}>
                  {t("settings.downloads.changeDir")}
                </Btn>
              </Field>
              <Options value={s} change={updateSettings} />
            </Group>
          ) : null}

          {tab === "translation" ? (
            <>
              <Group title={t("settings.translation.langTitle")}>
                <Field label={t("downloads.option.sourceLang")}>
                  <LabeledSelect
                    value={s.sourceLang}
                    options={sourceLangOpts}
                    onChange={(sourceLang) => updateSettings({ sourceLang })}
                  />
                </Field>
                <Field label={t("downloads.option.targetLang")}>
                  <LabeledSelect
                    value={s.targetLang}
                    options={TARGET_LANG_OPTS}
                    onChange={(targetLang) => updateSettings({ targetLang })}
                  />
                </Field>
                <p className="mt-2 text-[11.5px] leading-relaxed text-(--fg)/45">
                  {t("settings.translation.langHint")}
                </p>
              </Group>
              <ModelsSection value={s} />
            </>
          ) : null}

          {tab === "export" ? (
            <Group title={t("settings.export.title")}>
              <div className="flex flex-col gap-1" role="radiogroup">
                {exportMeta.map((item) => (
                  <Radio
                    key={item.id}
                    checked={s.exportFormat === item.id}
                    onSelect={() => updateSettings({ exportFormat: item.id as ExportFormat })}
                    hint={item.hint}
                  >
                    {item.title}
                  </Radio>
                ))}
              </div>
            </Group>
          ) : null}

          {tab === "storage" ? (
            <>
              <Group
                title={t("settings.storage.title")}
                action={
                  <Btn onClick={() => void send({ type: "openDownloadDir" })}>
                    <FolderOpenIcon className="size-3.5" />
                    {t("settings.storage.openDir")}
                  </Btn>
                }
              >
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-(--r) bg-(--well) px-3 py-2.5">
                    <p className="text-[11px] text-(--fg)/45">{t("settings.storage.videos")}</p>
                    <p className="mt-1 text-[15px] font-semibold text-(--fg) tabular-nums">
                      {t("settings.storage.videosCount", { count: completedCount })}
                    </p>
                  </div>
                  <div className="rounded-(--r) bg-(--well) px-3 py-2.5">
                    <p className="text-[11px] text-(--fg)/45">{t("settings.storage.space")}</p>
                    <p className="mt-1 text-[15px] font-semibold text-(--fg) tabular-nums">
                      {formatDiskBytes(totalVideoBytes)}
                    </p>
                  </div>
                  <div className="rounded-(--r) bg-(--well) px-3 py-2.5">
                    <p className="text-[11px] text-(--fg)/45">{t("settings.storage.failed")}</p>
                    <p className="mt-1 text-[15px] font-semibold text-(--fg) tabular-nums">
                      {t("settings.storage.failedCount", { count: failedCount })}
                    </p>
                  </div>
                </div>
                <p
                  className="mt-2.5 truncate font-mono text-[11px] text-(--fg)/40"
                  title={s.downloadDir}
                >
                  {t("settings.storage.dirLabel", { dir: s.downloadDir })}
                </p>
              </Group>

              <Group title={t("settings.storage.cleanupTitle")}>
                <div className="divide-y divide-(--hair)">
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-(--fg)">
                        {t("settings.storage.cleanupFailedTitle")}
                      </p>
                      <p className="mt-0.5 text-[11px] text-(--fg)/45">
                        {t("settings.storage.cleanupFailedDesc")}
                      </p>
                    </div>
                    <Btn onClick={() => void runCleanup("failed")}>
                      {cleaning === "failed"
                        ? t("settings.storage.cleaning")
                        : t("settings.storage.cleanupCount", { count: failedCount })}
                    </Btn>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-(--fg)">
                        {t("settings.storage.cleanupPostersTitle")}
                      </p>
                      <p className="mt-0.5 text-[11px] text-(--fg)/45">
                        {t("settings.storage.cleanupPostersDesc")}
                      </p>
                    </div>
                    <Btn onClick={() => void runCleanup("posters")}>
                      {cleaning === "posters"
                        ? t("settings.storage.cleaning")
                        : t("settings.storage.clearCache")}
                    </Btn>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-(--fg)">
                        {t("settings.storage.cleanupMissingTitle")}
                      </p>
                      <p className="mt-0.5 text-[11px] text-(--fg)/45">
                        {t("settings.storage.cleanupMissingDesc")}
                      </p>
                    </div>
                    <Btn onClick={() => void runCleanup("missing")}>
                      {cleaning === "missing"
                        ? t("settings.storage.scanning")
                        : t("settings.storage.scanCleanup")}
                    </Btn>
                  </div>
                </div>
              </Group>
            </>
          ) : null}

          {tab === "tools" ? (
            <Group
              title={t("settings.tools.title")}
              action={
                <Btn onClick={() => void send({ type: "refresh" }, t("settings.tools.rechecked"))}>
                  <RotateCwIcon className="size-3.5" />
                  {t("settings.tools.recheck")}
                </Btn>
              }
            >
              <div className="divide-y divide-(--hair)">
                {Object.entries(c).map(([name, b]) => (
                  <div key={name} className="flex items-center justify-between gap-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-(--fg)">
                        {toolLabels[name] ?? name}
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-(--fg)/40">
                        {b.path ?? t("settings.tools.notFound")}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "flex shrink-0 items-center gap-1.5 text-[11.5px] tabular-nums",
                        b.path ? "text-(--ok)" : "text-(--fg)/40",
                      )}
                    >
                      {b.path ? (
                        <CheckCircle2Icon className="size-3.5" />
                      ) : (
                        <CircleDashedIcon className="size-3.5" />
                      )}
                      {b.version ?? t("settings.tools.notInstalled")}
                    </span>
                  </div>
                ))}
              </div>
              {IS_MAC && !c.mlx_whisper.path ? (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-(--r) bg-(--well) px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-(--fg)">
                      {t("settings.tools.asrBannerTitle")}
                    </p>
                    <p className="mt-0.5 text-[11px] text-(--fg)/45">
                      {t("settings.tools.asrBannerDesc")}
                    </p>
                  </div>
                  <Btn
                    primary
                    onClick={async () => {
                      if (installingAsr) return;
                      setInstallingAsr(true);
                      try {
                        await send({ type: "installMlxWhisper" });
                      } finally {
                        setInstallingAsr(false);
                      }
                    }}
                  >
                    {installingAsr
                      ? t("settings.tools.installing")
                      : t("settings.tools.installNow")}
                  </Btn>
                </div>
              ) : null}
              <p className="mt-3 text-[11.5px] leading-relaxed text-(--fg)/45">
                {t("settings.tools.libassLabel")}
                {c.ffmpeg.libass
                  ? t("settings.tools.libassBuiltin")
                  : c.ffmpeg.burnPath
                    ? t("settings.tools.libassBundled")
                    : t("settings.tools.libassMissing")}
              </p>
            </Group>
          ) : null}
        </div>
      </div>
    </div>
  );
}

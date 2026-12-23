import { en } from "./en";
import { ja } from "./ja";
import { zhCN, type MessageDict, type MessageKey } from "./zh-CN";
import { zhTW } from "./zh-TW";

export type { MessageDict, MessageKey };

export const UI_LOCALES = ["zh-CN", "zh-TW", "en", "ja"] as const;
export type UiLocale = (typeof UI_LOCALES)[number];
export type UiLocalePreference = "system" | UiLocale;

export const DEFAULT_UI_LOCALE: UiLocalePreference = "system";

export const UI_LOCALE_NATIVE_LABELS: Record<UiLocale, string> = {
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  en: "English",
  ja: "日本語",
};

const MESSAGES: Record<UiLocale, MessageDict> = {
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  en,
  ja,
};

export function isUiLocale(value: unknown): value is UiLocale {
  return typeof value === "string" && (UI_LOCALES as readonly string[]).includes(value);
}

export function isUiLocalePreference(value: unknown): value is UiLocalePreference {
  return value === "system" || isUiLocale(value);
}

export function resolveUiLocale(
  preference: UiLocalePreference | undefined,
  systemLocale?: string,
): UiLocale {
  if (isUiLocale(preference)) return preference;
  const raw = (systemLocale ?? "").trim().toLowerCase().replaceAll("_", "-");
  if (!raw) return "zh-CN";
  if (raw === "zh-tw" || raw === "zh-hk" || raw === "zh-mo" || raw.startsWith("zh-hant")) {
    return "zh-TW";
  }
  if (raw.startsWith("zh")) return "zh-CN";
  if (raw.startsWith("ja")) return "ja";
  return "en";
}

export function translateMessage(
  locale: UiLocale,
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  const dict = MESSAGES[locale] ?? zhCN;
  let template = dict[key] ?? zhCN[key] ?? key;
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      template = template.replaceAll(`{${name}}`, String(value));
    }
  }
  return template;
}

export type Translator = (key: MessageKey, params?: Record<string, string | number>) => string;

export function createTranslator(locale: UiLocale): Translator {
  return (key, params) => translateMessage(locale, key, params);
}

export function getUiLocaleOptions(
  locale: UiLocale,
): readonly { value: UiLocalePreference; label: string }[] {
  return [
    { value: "system", label: translateMessage(locale, "settings.general.languageSystem") },
    ...UI_LOCALES.map((code) => ({ value: code, label: UI_LOCALE_NATIVE_LABELS[code] })),
  ];
}

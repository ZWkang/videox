import {
  createTranslator,
  DEFAULT_UI_LOCALE,
  resolveUiLocale,
  type Translator,
  type UiLocale,
  type UiLocalePreference,
} from "@snap/core";
import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";

interface I18nContextValue {
  locale: UiLocale;
  preference: UiLocalePreference;
  t: Translator;
}

function detectBrowserLocale(): string {
  if (typeof navigator === "undefined") return "zh-CN";
  return navigator.languages?.[0] ?? navigator.language ?? "zh-CN";
}

const defaultLocale = resolveUiLocale(DEFAULT_UI_LOCALE, detectBrowserLocale());
const I18nContext = createContext<I18nContextValue>({
  locale: defaultLocale,
  preference: DEFAULT_UI_LOCALE,
  t: createTranslator(defaultLocale),
});

export function I18nProvider({
  preference = DEFAULT_UI_LOCALE,
  children,
}: {
  preference?: UiLocalePreference;
  children: ReactNode;
}) {
  const locale = resolveUiLocale(preference, detectBrowserLocale());

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      preference,
      t: createTranslator(locale),
    }),
    [locale, preference],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

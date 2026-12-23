import { describe, expect, it } from "bun:test";
import { en } from "./en";
import {
  createTranslator,
  getUiLocaleOptions,
  isUiLocale,
  isUiLocalePreference,
  resolveUiLocale,
  translateMessage,
  UI_LOCALES,
} from "./index";
import { ja } from "./ja";
import { zhCN, type MessageKey } from "./zh-CN";
import { zhTW } from "./zh-TW";

function extractPlaceholders(text: string): string[] {
  return Array.from(text.matchAll(/\{(\w+)\}/g), (m) => m[1]!).toSorted();
}

describe("videox i18n", () => {
  it("resolves system locales and explicit preferences", () => {
    expect(resolveUiLocale("en", "zh-CN")).toBe("en");
    expect(resolveUiLocale("ja", "en-US")).toBe("ja");
    expect(resolveUiLocale("zh-TW", "zh-CN")).toBe("zh-TW");
    expect(resolveUiLocale("system", "zh-CN")).toBe("zh-CN");
    expect(resolveUiLocale("system", "zh_Hans_CN")).toBe("zh-CN");
    expect(resolveUiLocale("system", "zh-TW")).toBe("zh-TW");
    expect(resolveUiLocale("system", "zh-HK")).toBe("zh-TW");
    expect(resolveUiLocale("system", "zh-Hant-TW")).toBe("zh-TW");
    expect(resolveUiLocale("system", "ja-JP")).toBe("ja");
    expect(resolveUiLocale("system", "en-US")).toBe("en");
    expect(resolveUiLocale("system", "fr-FR")).toBe("en");
    expect(resolveUiLocale("system", "")).toBe("zh-CN");
  });

  it("validates locale guards", () => {
    expect(isUiLocale("zh-CN")).toBe(true);
    expect(isUiLocale("en")).toBe(true);
    expect(isUiLocale("system")).toBe(false);
    expect(isUiLocalePreference("system")).toBe(true);
    expect(isUiLocalePreference("ja")).toBe(true);
    expect(isUiLocalePreference("ko")).toBe(false);
  });

  it("interpolates placeholders correctly", () => {
    expect(translateMessage("zh-CN", "downloads.count", { count: 3 })).toBe("共 3 项任务");
    expect(translateMessage("en", "downloads.count", { count: 3 })).toBe("3 tasks");
    const tJa = createTranslator("ja");
    expect(tJa("main.tray.running", { count: 2 })).toBe("進行中：2 件のタスク");
  });

  it("keeps all locale dictionaries aligned in keys and placeholders", () => {
    const baseKeys = Object.keys(zhCN) as MessageKey[];
    const dicts = { "zh-CN": zhCN, "zh-TW": zhTW, en, ja };

    for (const locale of UI_LOCALES) {
      const dict = dicts[locale];
      expect(Object.keys(dict).length).toBe(baseKeys.length);
      for (const key of baseKeys) {
        const value = dict[key];
        expect(typeof value).toBe("string");
        expect(value.trim().length).toBeGreaterThan(0);
        expect(extractPlaceholders(value)).toEqual(extractPlaceholders(zhCN[key]));
      }
    }
  });

  it("returns localized locale options with system default first", () => {
    const opts = getUiLocaleOptions("en");
    expect(opts[0]).toEqual({ value: "system", label: "System Default" });
    expect(opts.map((o) => o.value)).toEqual(["system", "zh-CN", "zh-TW", "en", "ja"]);
  });
});

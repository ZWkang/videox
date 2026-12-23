import { expect, test } from "bun:test";
import {
  assColor,
  clipCues,
  parseSubtitles,
  resegmentCues,
  serializeAss,
  serializeMarkdown,
  serializeSrt,
  shiftCues,
} from "./subtitle-codec";
import {
  batches,
  detectSubtitleLanguage,
  parseSummary,
  parseTranslation,
  summaryPrompt,
  translationPrompt,
} from "./subtitle-segmenter";
import { defaultStyle, type SubtitleCue } from "./types";
const cue: SubtitleCue = {
  id: 1,
  start: 0.01,
  end: 3672.34,
  en: "Hello",
  zh: "你好",
  status: "machine",
};
test("VTT strips metadata, inline timings, tags and consecutive rolling lines", () => {
  const rows = parseSubtitles(
    "\uFEFFWEBVTT\r\n\r\nNOTE ignore\n\n00:01.000 --> 00:02.000 align:start\n<c>A &amp; B</c>\n\n00:02.000 --> 00:02.030\nA &amp; B\n\n00:02.030 --> 00:03.500\nA &amp; B\n<00:02.045><c>Next</c>\n\n00:05.000 --> 00:06.000\nNext",
  );
  expect(rows.map((c) => c.en)).toEqual(["A & B", "Next", "Next"]);
  expect(rows[0]?.end).toBe(2.03);
});
test("SRT roundtrip with hours, multiline and mixed separators", () => {
  const s = serializeSrt([cue]);
  expect(s).toBe("1\n00:00:00,010 --> 01:01:12,340\n你好\nHello\n");
  expect(parseSubtitles(s.replace(",010", ".010"))[0]).toMatchObject({
    start: 0.01,
    end: 3672.34,
    en: "你好\nHello",
  });
  expect(parseSubtitles("broken")).toEqual([]);
});
test("language selection, numbering and ordering", () => {
  expect(serializeSrt([cue], { ...defaultStyle, zhFirst: false })).toContain("Hello\n你好");
  expect(serializeSrt([cue], { ...defaultStyle, display: "仅原文" })).not.toContain("你好");
  expect(serializeSrt([{ ...cue, zh: "" }, cue], { ...defaultStyle, display: "仅中文" })).toMatch(
    /^1\n.*\n你好\n$/,
  );
});
test("ASS styles, time precision and escaped dialogue", () => {
  expect(assColor("#12ab34")).toBe("&H0034AB12");
  expect(() => assColor("red")).toThrow();
  const s = serializeAss([{ ...cue, zh: "{hi}" }], {
    ...defaultStyle,
    font: "Demo",
    backdrop: "底条",
    margin: 10,
  });
  expect(s).toContain("Default,Demo,26");
  expect(s).toContain(",3,3,0,2,16,16,36,1");
  expect(s).toContain("0:00:00.01,1:01:12.34");
  expect(s).toContain("｛hi｝\\N");
  expect(serializeAss([cue], { ...defaultStyle, zhFirst: false })).toContain("Hello\\N{\\r}你好");
});
test("windows retain original context and skip reviewed unless selected", () => {
  const rows = Array.from({ length: 51 }, (_, id) => ({ ...cue, id }));
  const groups = batches(rows);
  expect(groups.map((b) => b.items.length)).toEqual([25, 25, 1]);
  expect(groups[1]?.context.map((c) => c.id)).toEqual([22, 23, 24]);
  rows[4]!.status = "reviewed";
  expect(batches(rows, 1)).toHaveLength(50);
  const b = batches(rows, 1, new Set([4]))[0]!;
  expect(b.context.map((c) => c.id)).toEqual([1, 2, 3]);
  expect(translationPrompt(b, [{ id: "a", source: "x", target: "术语" }])).toContain("术语");
  expect(() => batches(rows, 0)).toThrow();
});
test("translations require complete unique IDs", () => {
  expect(parseTranslation('```json\n[{"id":1,"zh":"好"}]\n```', [cue]).get(1)).toBe("好");
  expect(parseTranslation("1: 好", [cue]).get(1)).toBe("好");
  for (const bad of ["[]", "1: ", "2: 好", "bad", "1: a\n1: b"])
    expect(() => parseTranslation(bad, [cue])).toThrow();
});
test("resegmentCues merges fragmented auto-captions at sentence boundaries", () => {
  const frags: SubtitleCue[] = [
    { id: 1, start: 0, end: 1.5, en: "In winter the sun", zh: "", status: "pending" },
    { id: 2, start: 1.6, end: 3.1, en: "barely rises.", zh: "", status: "pending" },
    { id: 3, start: 3.2, end: 5.0, en: "Nothing here is rushed.", zh: "", status: "pending" },
  ];
  const merged = resegmentCues(frags);
  expect(merged).toHaveLength(2);
  expect(merged[0]).toMatchObject({
    id: 1,
    start: 0,
    end: 3.1,
    en: "In winter the sun barely rises.",
  });
  expect(merged[1]).toMatchObject({ id: 2, start: 3.2, end: 5.0, en: "Nothing here is rushed." });
});
test("summary prompt, parser and bilingual markdown export", () => {
  const prompt = summaryPrompt("Winter Film", [cue]);
  expect(prompt).toContain("Winter Film");
  const summary = parseSummary(
    '<think>ok</think>```json\n{"overview":"一段冬日影像","takeaways":["安静","克制"],"chapters":[{"startSec":65,"title":"开场","summary":"介绍背景"}]}\n```',
  );
  expect(summary.overview).toBe("一段冬日影像");
  expect(summary.chapters[0]).toMatchObject({ startSec: 65, title: "开场" });
  const md = serializeMarkdown("Winter Film", [cue], summary);
  expect(md).toContain("# Winter Film");
  expect(md).toContain("[01:05] 开场");
  expect(md).toContain("> Hello");
});
test("shiftCues and clipCues adjust timestamps safely", () => {
  const rows: SubtitleCue[] = [
    { id: 1, start: 1, end: 3, en: "A", zh: "甲", status: "machine" },
    { id: 2, start: 5, end: 8, en: "B", zh: "乙", status: "machine" },
    { id: 3, start: 12, end: 15, en: "C", zh: "丙", status: "machine" },
  ];
  const shifted = shiftCues(rows, -2);
  expect(shifted[0]?.start).toBe(0);
  expect(shifted[1]?.start).toBe(3);
  const clipped = clipCues(rows, 4, 10);
  expect(clipped).toHaveLength(1);
  expect(clipped[0]).toMatchObject({ id: 1, start: 1, end: 4, zh: "乙" });
});

test("translationPrompt and summaryPrompt support multi-language targeting and auto-detect", () => {
  const b = batches([cue])[0]!;
  const autoZh = translationPrompt(b, []);
  expect(autoZh).toContain("自动识别");
  expect(autoZh).toContain("简体中文");

  const jaToEn = translationPrompt(b, [], { sourceLang: "ja", targetLang: "en" });
  expect(jaToEn).toContain("日本語（日语）");
  expect(jaToEn).toContain("English");
  expect(jaToEn).not.toContain("自动识别");

  const autoJa = translationPrompt(b, [], { sourceLang: "auto", targetLang: "ja" });
  expect(autoJa).toContain("自动识别");
  expect(autoJa).toContain("日本語");

  expect(parseTranslation('[{"id":1,"translation":"Bonjour"}]', [cue]).get(1)).toBe("Bonjour");
  expect(summaryPrompt("Winter Film", [cue], "ja")).toContain("日本語");
});

test("detectSubtitleLanguage identifies common scripts and languages", () => {
  expect(detectSubtitleLanguage([{ en: "今日はいい天気ですね。" }])).toBe("ja");
  expect(detectSubtitleLanguage([{ en: "안녕하세요 반갑습니다." }])).toBe("ko");
  expect(detectSubtitleLanguage([{ en: "Привет, как дела сегодня?" }])).toBe("ru");
  expect(detectSubtitleLanguage([{ en: "مرحبا بكم في هذا الفيديو" }])).toBe("ar");
  expect(detectSubtitleLanguage([{ en: "这是一个简体中文的测试字幕句子。" }])).toBe("zh-CN");
  expect(detectSubtitleLanguage([{ en: "這是一個繁體中文的測試字幕，我們來看看這個結果。" }])).toBe(
    "zh-TW",
  );
  expect(detectSubtitleLanguage([{ en: "This is a simple English sentence for testing." }])).toBe(
    "en",
  );
  expect(
    detectSubtitleLanguage([{ en: "Bonjour, c'est une très bonne vidéo pour nous tous." }]),
  ).toBe("fr");
  expect(
    detectSubtitleLanguage([{ en: "Das ist eine sehr gute Erklärung für die Prüfung." }]),
  ).toBe("de");
  expect(detectSubtitleLanguage([{ en: "   " }])).toBeUndefined();
});

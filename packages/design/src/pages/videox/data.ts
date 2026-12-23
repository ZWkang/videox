import type { SceneId } from "./artwork";

export interface Task {
  id: string;
  title: string;
  channel: string;
  platform: "YouTube" | "Vimeo" | "Bilibili";
  duration: string;
  quality: string;
  size: string;
  scene: SceneId;
  /** 0 下载 · 1 字幕 · 2 翻译 · 3 封装 · 4 完成 */
  stage: 0 | 1 | 2 | 3 | 4;
  progress: number;
  state: "active" | "done" | "error";
  meta: string;
  eta: string;
  subSource: string;
}

export interface Cue {
  id: string;
  time: string;
  end: string;
  en: string;
  zh: string;
  term?: string;
}

export const STAGES = ["下载", "字幕", "翻译", "封装"] as const;

export const TASKS: readonly [Task, ...Task[]] = [
  {
    id: "t1",
    title: "Designing Fluid Interfaces — Motion & Spring Physics",
    channel: "Design Systems Archive",
    platform: "YouTube",
    duration: "28:14",
    quality: "4K",
    size: "648 MB",
    scene: "keynote",
    stage: 2,
    progress: 68,
    state: "active",
    meta: "正在翻译 142 / 208 句",
    eta: "剩余 14 秒",
    subSource: "原生英文字幕",
  },
  {
    id: "t2",
    title: "Building Tokenizers & Transformers from Scratch",
    channel: "Neural Engineering",
    platform: "YouTube",
    duration: "46:18",
    quality: "1080p",
    size: "412 MB",
    scene: "tokenizer",
    stage: 0,
    progress: 42,
    state: "active",
    meta: "18.6 MB/s · 173 / 412 MB",
    eta: "剩余 13 秒",
    subSource: "原生英文字幕",
  },
  {
    id: "t3",
    title: "Inside Dieter Rams' Braun Studio",
    channel: "Film Essay Collective",
    platform: "Vimeo",
    duration: "16:40",
    quality: "4K",
    size: "524 MB",
    scene: "braun",
    stage: 4,
    progress: 100,
    state: "done",
    meta: "双语字幕已内封",
    eta: "10 分钟前",
    subSource: "原生德语字幕",
  },
  {
    id: "t4",
    title: "Kyoto Timber Joinery — Mortise Joints Without Nails",
    channel: "Craft & Architecture",
    platform: "Vimeo",
    duration: "19:42",
    quality: "4K",
    size: "596 MB",
    scene: "kyoto",
    stage: 4,
    progress: 100,
    state: "done",
    meta: "Whisper 转写 + 翻译完成",
    eta: "昨天",
    subSource: "Whisper 本地转写",
  },
  {
    id: "t5",
    title: "Blender Geometry Nodes — Procedural Lighting",
    channel: "CG Studio Pro",
    platform: "YouTube",
    duration: "34:05",
    quality: "4K",
    size: "—",
    scene: "blender",
    stage: 0,
    progress: 0,
    state: "error",
    meta: "需要登录，读取浏览器 Cookies 后重试",
    eta: "已暂停",
    subSource: "原生英文字幕",
  },
];

export const LIBRARY_EXTRA: readonly Task[] = [
  {
    id: "t6",
    title: "Typography in Motion — Kinetic Type for Interfaces",
    channel: "Design Systems Archive",
    platform: "YouTube",
    duration: "22:31",
    quality: "1080p",
    size: "318 MB",
    scene: "keynote",
    stage: 4,
    progress: 100,
    state: "done",
    meta: "双语字幕已内封",
    eta: "3 天前",
    subSource: "原生英文字幕",
  },
  {
    id: "t7",
    title: "Attention Is All You Need — Paper Walkthrough",
    channel: "Neural Engineering",
    platform: "Bilibili",
    duration: "58:02",
    quality: "1080p",
    size: "702 MB",
    scene: "tokenizer",
    stage: 4,
    progress: 100,
    state: "done",
    meta: "Whisper 转写 + 翻译完成",
    eta: "上周",
    subSource: "Whisper 本地转写",
  },
];

export const CUES: readonly [Cue, ...Cue[]] = [
  {
    id: "c1",
    time: "04:02.4",
    end: "04:06.1",
    en: "A great interface never waits for an animation to finish before listening to you.",
    zh: "好的界面从不让你干等动画播完，才肯响应下一步操作。",
  },
  {
    id: "c2",
    time: "04:06.3",
    end: "04:10.8",
    en: "Instead of fixed durations, we drive every gesture with a real spring.",
    zh: "我们不再写死时长，而是用真实的弹簧曲线驱动每一次手势。",
    term: "spring → 弹簧曲线",
  },
  {
    id: "c3",
    time: "04:11.0",
    end: "04:15.4",
    en: "Catch a card mid-flight, and its velocity flows back to your finger.",
    zh: "半途按住一张飞出的卡片，它的速度会自然交还到指尖。",
    term: "velocity → 速度",
  },
  {
    id: "c4",
    time: "04:15.6",
    end: "04:20.2",
    en: "That continuity turns pixels on glass into something that feels physical.",
    zh: "正是这种连续感，让屏幕里的像素有了实物般的手感。",
  },
  {
    id: "c5",
    time: "04:20.4",
    end: "04:24.9",
    en: "Keep the chrome quiet so the content carries the rhythm.",
    zh: "让界面框架保持安静，把节奏交给内容本身。",
    term: "chrome → 界面框架",
  },
  {
    id: "c6",
    time: "04:25.1",
    end: "04:29.8",
    en: "Every keyframe should answer a physical question.",
    zh: "每一个关键帧，都应该回应一个物理直觉。",
  },
];

export function stageLabel(task: Task): string {
  return STAGES[task.stage as 0 | 1 | 2 | 3] ?? "完成";
}

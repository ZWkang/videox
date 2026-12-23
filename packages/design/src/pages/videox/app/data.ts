export const photo = (id: number, w: number) =>
  `https://picsum.photos/id/${id}/${w}/${Math.round((w * 9) / 16)}`;

export type TaskState = "translating" | "downloading" | "queued" | "login" | "done";

export interface Project {
  id: string;
  photo: number;
  title: string;
  channel: string;
  site: "YouTube" | "Vimeo" | "Bilibili";
  url: string;
  duration: string;
  resolution: string;
  fps: string;
  codec: string;
  size: string;
  quality: string;
  format: string;
  state: TaskState;
  /** whole pipeline 0–100 */
  developed: number;
  progress: number;
  speed: string;
  eta: string;
  subSource: string;
  cues: number;
  reviewed: number;
  added: string;
}

export const PROJECTS: readonly [Project, ...Project[]] = [
  {
    id: "p1",
    photo: 1011,
    title: "Paddling North",
    channel: "Wild Lines",
    site: "YouTube",
    url: "youtube.com/watch?v=pN7r2kQ",
    duration: "32:16",
    resolution: "3840 × 2160",
    fps: "29.97",
    codec: "H.264 / AAC",
    size: "1.21 GB",
    quality: "4K",
    format: "MKV",
    state: "translating",
    developed: 67,
    progress: 68,
    speed: "—",
    eta: "约 14 秒",
    subSource: "原生英文字幕",
    cues: 208,
    reviewed: 36,
    added: "今天 10:52",
  },
  {
    id: "p2",
    photo: 1015,
    title: "Norway from Above",
    channel: "Aerial Archive",
    site: "Vimeo",
    url: "vimeo.com/918273645",
    duration: "18:40",
    resolution: "3840 × 2160",
    fps: "25",
    codec: "H.265 / AAC",
    size: "412 / 980 MB",
    quality: "4K",
    format: "MKV",
    state: "downloading",
    developed: 11,
    progress: 42,
    speed: "18.6 MB/s",
    eta: "约 31 秒",
    subSource: "无字幕，用 Whisper 转写",
    cues: 0,
    reviewed: 0,
    added: "今天 11:02",
  },
  {
    id: "p3",
    photo: 1018,
    title: "Highlands Drive",
    channel: "Road Notes",
    site: "YouTube",
    url: "youtube.com/watch?v=hD91xQe",
    duration: "26:03",
    resolution: "1920 × 1080",
    fps: "30",
    codec: "H.264 / AAC",
    size: "—",
    quality: "1080p",
    format: "MP4",
    state: "queued",
    developed: 0,
    progress: 0,
    speed: "—",
    eta: "排队中",
    subSource: "原生英文字幕",
    cues: 0,
    reviewed: 0,
    added: "今天 11:03",
  },
  {
    id: "p4",
    photo: 1067,
    title: "Chicago at Golden Hour",
    channel: "City Frames",
    site: "YouTube",
    url: "youtube.com/watch?v=cG0lD3n",
    duration: "09:52",
    resolution: "—",
    fps: "—",
    codec: "—",
    size: "—",
    quality: "4K",
    format: "MKV",
    state: "login",
    developed: 0,
    progress: 0,
    speed: "—",
    eta: "已暂停",
    subSource: "原生英文字幕",
    cues: 0,
    reviewed: 0,
    added: "今天 09:15",
  },
  {
    id: "p5",
    photo: 1069,
    title: "The Deep Ocean",
    channel: "Blue Planet Notes",
    site: "YouTube",
    url: "youtube.com/watch?v=dO4cEaN",
    duration: "48:12",
    resolution: "3840 × 2160",
    fps: "23.976",
    codec: "H.265 / AAC",
    size: "2.08 GB",
    quality: "4K",
    format: "MKV",
    state: "done",
    developed: 100,
    progress: 100,
    speed: "—",
    eta: "",
    subSource: "原生英文字幕",
    cues: 412,
    reviewed: 412,
    added: "今天 09:41",
  },
  {
    id: "p6",
    photo: 1036,
    title: "Winter Above the Clouds",
    channel: "Alpine Stories",
    site: "Bilibili",
    url: "bilibili.com/video/BV1aX4y1",
    duration: "22:40",
    resolution: "1920 × 1080",
    fps: "60",
    codec: "H.264 / AAC",
    size: "860 MB",
    quality: "1080p",
    format: "MP4",
    state: "done",
    developed: 100,
    progress: 100,
    speed: "—",
    eta: "",
    subSource: "Whisper 本地转写",
    cues: 176,
    reviewed: 40,
    added: "昨天",
  },
  {
    id: "p7",
    photo: 1043,
    title: "Yosemite in Four Seasons",
    channel: "National Parks",
    site: "Vimeo",
    url: "vimeo.com/827364519",
    duration: "31:05",
    resolution: "3840 × 2160",
    fps: "24",
    codec: "ProRes / AAC",
    size: "1.42 GB",
    quality: "4K",
    format: "MKV",
    state: "done",
    developed: 100,
    progress: 100,
    speed: "—",
    eta: "",
    subSource: "原生英文字幕",
    cues: 254,
    reviewed: 0,
    added: "周一",
  },
  {
    id: "p8",
    photo: 1074,
    title: "Lions of the Serengeti",
    channel: "Wild Planet",
    site: "YouTube",
    url: "youtube.com/watch?v=lS3rNgT",
    duration: "52:18",
    resolution: "3840 × 2160",
    fps: "25",
    codec: "H.265 / AAC",
    size: "2.36 GB",
    quality: "4K",
    format: "MKV",
    state: "done",
    developed: 100,
    progress: 100,
    speed: "—",
    eta: "",
    subSource: "原生英文字幕",
    cues: 398,
    reviewed: 120,
    added: "上周",
  },
  {
    id: "p9",
    photo: 1039,
    title: "Falls of the Pacific Northwest",
    channel: "Wet Coast",
    site: "YouTube",
    url: "youtube.com/watch?v=fP2nWcT",
    duration: "14:27",
    resolution: "1920 × 1080",
    fps: "30",
    codec: "H.264 / AAC",
    size: "540 MB",
    quality: "1080p",
    format: "MP4",
    state: "done",
    developed: 100,
    progress: 100,
    speed: "—",
    eta: "",
    subSource: "原生英文字幕",
    cues: 118,
    reviewed: 118,
    added: "上周",
  },
];

export type CueStatus = "reviewed" | "machine" | "writing" | "pending";

export interface Cue {
  id: number;
  start: string;
  end: string;
  en: string;
  zh: string;
  status: CueStatus;
}

export const CUES: readonly Cue[] = [
  {
    id: 136,
    start: "11:32.10",
    end: "11:36.40",
    en: "The forecast said rain, so I left before dawn.",
    zh: "天气预报说会下雨，所以我天没亮就出发了。",
    status: "reviewed",
  },
  {
    id: 137,
    start: "11:36.80",
    end: "11:39.20",
    en: "The first hour is always the hardest.",
    zh: "第一个小时总是最难熬的。",
    status: "reviewed",
  },
  {
    id: 138,
    start: "11:39.60",
    end: "11:43.90",
    en: "Your shoulders haven't found the rhythm yet.",
    zh: "肩膀还没找到划桨的节奏。",
    status: "reviewed",
  },
  {
    id: 139,
    start: "11:44.30",
    end: "11:49.80",
    en: "Then, somewhere past the second island, it clicks.",
    zh: "然后，大概过了第二座小岛，一切就顺了。",
    status: "machine",
  },
  {
    id: 140,
    start: "11:50.20",
    end: "11:52.60",
    en: "I stopped counting strokes.",
    zh: "我不再数划了多少下。",
    status: "machine",
  },
  {
    id: 141,
    start: "11:55.90",
    end: "12:01.30",
    en: "Out here, the only sound is the paddle cutting the water.",
    zh: "在这里，唯一的声音是船桨划开水面。",
    status: "machine",
  },
  {
    id: 142,
    start: "12:01.80",
    end: "12:07.70",
    en: "I came to slow down, and the lake slowed me down.",
    zh: "我来这里是想慢下来，结果是湖让我慢了下来。",
    status: "machine",
  },
  {
    id: 143,
    start: "12:08.40",
    end: "12:12.10",
    en: "By the third day, I stopped checking the time.",
    zh: "到第三天，我已经不再看时间了。",
    status: "machine",
  },
  {
    id: 144,
    start: "12:14.70",
    end: "12:18.20",
    en: "A loon surfaced ten metres from the bow.",
    zh: "一只潜鸟在船头十米外浮出水面。",
    status: "machine",
  },
  {
    id: 145,
    start: "12:18.60",
    end: "12:22.30",
    en: "It looked at me like I was the strange one.",
    zh: "它看着我，好像我才是那个奇怪的家伙。",
    status: "writing",
  },
  { id: 146, start: "12:22.70", end: "12:24.10", en: "Maybe I was.", zh: "", status: "pending" },
  {
    id: 147,
    start: "12:26.90",
    end: "12:30.40",
    en: "The wind picked up just after noon.",
    zh: "",
    status: "pending",
  },
  {
    id: 148,
    start: "12:30.80",
    end: "12:35.20",
    en: "I pulled into a cove to wait it out.",
    zh: "",
    status: "pending",
  },
  {
    id: 149,
    start: "12:35.90",
    end: "12:41.60",
    en: "There's a kind of patience you only learn on water.",
    zh: "",
    status: "pending",
  },
  {
    id: 150,
    start: "12:42.30",
    end: "12:46.00",
    en: "And a kind of quiet you only hear when you stop.",
    zh: "",
    status: "pending",
  },
];

export interface Term {
  id: string;
  src: string;
  dst: string;
  note: string;
  scope: "全局" | "当前项目";
  hits: number;
}

export const TERMS: readonly Term[] = [
  { id: "g1", src: "loon", dst: "潜鸟", note: "不要译成“疯子”", scope: "全局", hits: 6 },
  { id: "g2", src: "portage", dst: "陆路搬运", note: "独木舟术语", scope: "当前项目", hits: 4 },
  { id: "g3", src: "bow", dst: "船头", note: "不是“鞠躬”", scope: "当前项目", hits: 9 },
  { id: "g4", src: "stern", dst: "船尾", note: "", scope: "当前项目", hits: 3 },
  { id: "g5", src: "cove", dst: "小湾", note: "", scope: "全局", hits: 2 },
  { id: "g6", src: "timelapse", dst: "延时摄影", note: "", scope: "全局", hits: 11 },
  { id: "g7", src: "color grading", dst: "调色", note: "", scope: "全局", hits: 7 },
];

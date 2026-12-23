import "../apps/desktop/node_modules/electron/electron.d.ts";
import type * as ElectronAPI from "electron";
// Run from the repository root after desktop:build. Only the renderer is loaded.
// The temporary Electron host supplies offline IPC fixtures, never the user's profile.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { BUILTIN_STYLE_PRESETS, defaultStyle } from "../packages/core/src/videox/types";

const fps = 24;
const out = resolve("apps/web/public/media");
const renderer = resolve("apps/desktop/out/renderer/index.html");
const lines = [
  ["The tide comes in.", "潮水涌上岸。"],
  ["Light spills across the bay.", "霞光铺满海湾。"],
  ["A flock turns as one.", "群鸟一同转向。"],
  ["The hills fade into blue.", "群山隐入暮蓝。"],
  ["Only the waves remain.", "只剩下潮声。"],
];
const cues = lines.map(([en, zh], i) => ({
  id: i + 1,
  en,
  zh,
  start: 1.6 * i,
  end: 1.6 * (i + 1),
  status: "reviewed",
}));
const settings = {
  locale: "zh-CN",
  appearance: "dark",
  quality: "1080",
  format: "mp4",
  autoTranslate: true,
  asr: "mlx_whisper",
  browser: "safari",
  sourceLang: "en",
  targetLang: "zh-CN",
  downloadDir: "/Users/alice/Movies/VideoX",
  exportFormat: "srt",
  provider: "Ollama",
  model: "",
  baseUrl: "",
  keyPreview: "",
  batchSize: 10,
};
const titles = [
  "Blue Hour  ·  A Coastal Study",
  "The Last Light of Summer",
  "Beyond the Northern Ridge",
  "Where the River Bends",
  "Afterglow  ·  A Film in Motion",
];
const tasks = titles.map((title, i) => ({
  id: String(i),
  title,
  options: settings,
  state: "done",
  file: "coast.mp4",
  url: "",
  dir: settings.downloadDir,
  opened: 5 - i,
  progress: 100,
  revision: 1,
  count: 5,
  reviewed: 5,
  translated: 5,
  hasPoster: true,
  meta: {
    duration: [8, 432, 728, 342, 602][i],
    width: i === 0 ? 1600 : 1920,
    height: i === 0 ? 900 : 1080,
    size: 85300000 + i * 21735000,
  },
}));
const capabilities = Object.fromEntries(
  ["yt-dlp", "ffmpeg", "ffprobe", "mlx_whisper", "whisper"].map((name) => [
    name,
    { path: "/opt/homebrew/bin/" + name, version: "已就绪", libass: true },
  ]),
);
const fixture = JSON.stringify({
  settings,
  capabilities,
  terms: [],
  presets: BUILTIN_STYLE_PRESETS,
  tasks: tasks.slice(0, 4),
  sequence: 1,
});
const bridge = `
const data=${fixture},nextTask=${JSON.stringify(tasks[4])},listeners=new Set();
const url="https://video.example.com/watch/afterglow";
window.advance=progress=>{
 Object.assign(nextTask,{progress,state:progress===100?"done":"downloading",speed:"12.8 MB/s"});
 data.sequence++;
 for(const fn of listeners)fn(structuredClone(data));
};
window.videox={
 snapshot:async()=>structuredClone(data),onChange:fn=>{listeners.add(fn);return ()=>listeners.delete(fn)},
 onError:()=>()=>{}, checkUpdate:async()=>({status:"offline"}),
 cues:async()=>${JSON.stringify(cues)},pasteClipboard:async()=>url,
 probe:async()=>({title:nextTask.title,url,channel:"Field Studies",duration:602,thumbnail:"videox-media://item/4/poster",subLang:"English",formats:[{quality:"1080",label:"1080p",height:1080}]}),
 command:async c=>{
 if(c.type==="addUrls"){data.tasks.unshift(nextTask);window.advance(0)}
 else if(c.type!=="open")throw Error("Unexpected command "+c.type)
 },
 player:{getState:async()=>({taskId:"0",playing:true,open:true,position:0,mode:"pip",alwaysOnTop:true,speed:1,style:${JSON.stringify({ ...defaultStyle, size: 34, enScale: 70 })}}),onChange:()=>()=>{},update:async()=>{}}
};`;

// Draw a periodic coastal panorama. Each layer moves at its own depth.
const coast = String.raw`
const canvas=document.createElement('canvas'),g=canvas.getContext('2d');
canvas.width=1600;canvas.height=900;
window.draw=(t,variant)=>{
 const a=t*Math.PI*2,s=Math.sin,c=Math.cos;
 let seed=57+variant*10;
 const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
 const x=990+90*s(a)+variant*92*(variant%2?1:-1),y=356+54*c(a);
 const sky=g.createLinearGradient(0,0,0,560);
 ['#192556','#6459a0','#e08495','#ffbb83','#ffe4ac'].forEach((color,i)=>sky.addColorStop(i/4,color));
 g.fillStyle=sky;g.fillRect(0,0,1600,560);
 const halo=g.createRadialGradient(x,y,60,x,y,490);
 halo.addColorStop(0,'#ffcf80');halo.addColorStop(1,'#ff917100');
 g.fillStyle=halo;g.fillRect(0,0,1600,560);
 g.fillStyle='#fff5cd';g.beginPath();g.arc(x,y,88,0,7);g.fill();
 for(let i=0;i<95;i++){
 g.fillStyle='rgba(255,226,200,'+rnd()*.14+')';
 g.beginPath();g.ellipse(rnd()*1600+100*s(a),110+rnd()*315,20+rnd()*210,1+rnd()*4,-.035,0,7);g.fill()
 }
 for(let k=0;k<5;k++){
 g.fillStyle=['#aa679099','#915784bb','#604978','#3b3865','#22284e'][k];
 g.beginPath();g.moveTo(0,560);
 for(let i=0;i<=1600;i++){
 const u=i+45*s(a+k)+variant*141;
 const h=80*s(u/186+k)+35*c(u/67+k)+9*s(u/16)+4*s(u/7)+2*c(u/3);
 g.lineTo(i,450+45*k+h*.62-185*Math.pow(Math.abs(i-890)/890,2))
 }
 g.lineTo(1600,560);g.closePath();g.fill()
 }
 const sea=g.createLinearGradient(0,552,0,900);
 sea.addColorStop(0,'#d18498');sea.addColorStop(.38,'#685888');sea.addColorStop(1,'#101938');
 g.fillStyle=sea;g.fillRect(0,552,1600,348);
 for(let i=0;i<3100;i++){
 const d=rnd(),u=rnd()*1660-30+25*s(a*2+i),v=552+348*d*d;
 const bright=Math.abs(u-x)<(45+130*rnd())*(1+d);
 g.fillStyle=bright?'#ffe5a7':i%2?'#ffc7bf':'#202450';
 g.globalAlpha=(bright?.54:.13)*(.65+.35*s(a*3+i));
 g.fillRect(u,v,(5+55*rnd())*(1+d)*(.8+.3*c(i+a*2)),1+d*3)
 }
 g.globalAlpha=1;
 for(let i=0;i<11;i++){
 const u=((t*1930+1550-i*42+1930)%1930)-150,v=216+Math.abs(5-i)*17+25*s(i*3+a);
 const w=10+5*s(i),h=7*s(8*a+i);
 g.strokeStyle='#252241';g.lineWidth=2.6;g.beginPath();g.moveTo(u-w,v-h);g.quadraticCurveTo(u-4,v-5,u,v+3);g.quadraticCurveTo(u+4,v-5,u+w,v-h);g.stroke()
 }
 return canvas.toDataURL('image/jpeg',.96).split(',')[1]
};`;

const desk = `<style>
body{background:#14161c;color:#cdd2de;margin:0;font:15px -apple-system}
header{background:#22252d;border-bottom:1px solid #363943;height:46px;display:flex;align-items:center;color:#aab0bd;font-size:13px}
i{margin:0 105px 0 20px;width:12px;height:12px;border-radius:50%;background:#fa675f;box-shadow:20px 0 #f9bd4a,40px 0 #5fc761}
aside{float:left;width:185px;height:100vh;background:#1b1e26;padding:30px 18px;line-height:2.5;color:#9199ac;font-size:14px}
b{display:block;color:#e4e8ef;background:#303646;padding-left:10px;border-radius:6px;font-weight:500}
article{margin:56px 0 0 280px;line-height:1.8}small{color:#9caad3;letter-spacing:2px}h1{font-size:36px;margin:8px 0 18px;color:white}
h3{margin:32px 0 6px}p{color:#aab1c2}em{color:#b2c5ff;font:14px monospace}
img{position:fixed;right:38px;bottom:38px;width:560px;border-radius:18px;box-shadow:0 20px 48px #000a,0 0 0 1px #ffffff30}
</style><header><i></i>Field Notes　 /　 Film Studies　 /　 Blue Hour</header>
<aside>⌄　Film Studies<b>　Blue Hour</b>　　Light &amp; Color<br>　　Camera Motion<br>　　Sound Design<br><br>›　Reading List<br>›　References</aside>
<article><small>FILM STUDIES　 /　 01</small><h1>Blue Hour</h1>
<p>Observations on light, movement and the rhythm of a coastal landscape.</p>
<h3>Visual cues</h3><em>00:00</em>　Incoming tide<br><em>00:02</em>　Warm reflections<br><em>00:03</em>　Birds in flight
<h3>Vocabulary</h3><p>tide　　潮汐<br>flock　 鸟群<br>bay　　 海湾</p></article><img>`;

const ff = (...args: string[]) =>
  execFileSync("/opt/homebrew/bin/ffmpeg", ["-loglevel", "error", "-y", ...args]);
async function render(temp: string) {
  const { app, BrowserWindow, protocol, net } = require("electron") as typeof ElectronAPI;
  const { pathToFileURL } = await import("node:url");
  app.setPath("userData", temp);
  app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
  protocol.registerSchemesAsPrivileged([
    {
      scheme: "videox-media",
      privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true },
    },
  ]);
  await app.whenReady();
  const file = (name: string) => join(temp, name);
  const movie = file("coast.mp4");
  const view = async (width: number, height: number) => {
    const win = new BrowserWindow({
      width,
      height,
      frame: false,
      show: false,
      webPreferences: { backgroundThrottling: false },
    });
    const wc = win.webContents;
    await wc.loadURL("data:text/html,<body></body>");

    const dbg = wc.debugger;
    dbg.attach("1.3");
    await dbg.sendCommand("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await dbg.sendCommand("Page.enable");
    wc.on("console-message", (details) => {
      if (details.level === "error") console.error(details.message);
    });
    const js = async (expression: string) => {
      const result = await dbg.sendCommand("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        returnByValue: true,
        userGesture: true,
      });
      if (result.exceptionDetails)
        throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
      return result.result.value;
    };
    const shot = async () =>
      Buffer.from(
        (await dbg.sendCommand("Page.captureScreenshot", { format: "png", fromSurface: true }))
          .data,
        "base64",
      );
    return { win, wc, js, shot, dbg };
  };
  try {
    const studio = await view(1120, 700);

    await studio.js(coast + ";true");
    const pattern = file("sky%d.jpg");
    for (let i = 0; i < fps * 8; i++) {
      writeFileSync(
        file("sky" + i + ".jpg"),
        Buffer.from(await studio.js("draw(" + i / (8 * fps) + ",0)"), "base64"),
      );
    }
    for (let i = 0; i < 5; i++) {
      const source = file("poster.jpg");
      writeFileSync(
        source,
        Buffer.from(await studio.js("draw(" + i / 5 + "," + i + ")"), "base64"),
      );
      ff(
        "-i",
        source,
        "-vf",
        "scale=480:270,hue=h=" + [0, 35, 212, 145, -42][i],
        "-q:v",
        "2",
        file(i + ".jpg"),
      );
    }
    ff(
      "-framerate",
      String(fps),
      "-i",
      pattern,
      "-c:v",
      "libx264",
      "-g",
      "12",
      "-crf",
      "14",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      movie,
    );
    // Seekable responses are essential for frame-accurate playback.
    const sourceBytes = readFileSync(movie);
    protocol.handle("videox-media", (req) => {
      const [, id, type] = new URL(req.url).pathname.split("/");
      if (type === "poster") return net.fetch(pathToFileURL(file(id + ".jpg")).href);
      const range = req.headers.get("range");
      const size = sourceBytes.length;
      const headers = new Headers({ "Content-Type": "video/mp4", "Accept-Ranges": "bytes" });
      if (!range) return new Response(sourceBytes, { headers });
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      assert(match);
      const start = Number(match[1]),
        end = match[2] ? Number(match[2]) : size - 1;
      headers.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
      headers.set("Content-Length", String(end - start + 1));
      return new Response(sourceBytes.subarray(start, end + 1), { status: 206, headers });
    });
    console.log("Coastal loop ready");
    const load = async (v: typeof studio, pip = false) => {
      await v.dbg.sendCommand("Page.addScriptToEvaluateOnNewDocument", { source: bridge });
      await v.wc.loadFile(renderer, { query: pip ? { window: "player" } : {} });
      await v.js("document.fonts.ready.then(()=>true)");
      await sleep(350);
    };
    await load(studio);
    const { js } = studio;
    const click = async (label: string) => {
      await js(
        `{const btn=[...document.querySelectorAll("button")].findLast(b=>b.innerText.trim()===${JSON.stringify(label)});if(!btn)throw Error(document.body.innerText);btn.click()}`,
      );
      await sleep(80);
    };
    const entries = [];
    function record(name: string, description: string, video = false) {
      const filename = name + (video ? ".mp4" : ".png"),
        path = join(out, filename);
      const meta = JSON.parse(
        execFileSync("ffprobe", ["-v", "error", "-show_streams", "-of", "json", path], {
          encoding: "utf8",
        }),
      );
      const [{ width, height, codec_name, pix_fmt, duration }] = meta.streams;
      const bytes = statSync(path).size;
      assert(bytes > 0 && width % 2 === 0 && height % 2 === 0 && meta.streams.length === 1);
      if (video) {
        assert(codec_name === "h264" && pix_fmt === "yuv420p" && bytes < 3500000);
        const data = readFileSync(path);
        assert(data.indexOf("moov") < data.indexOf("mdat"));
      } else assert.equal(codec_name, "png");
      const item = {
        file: filename,
        kind: video ? "video" : "image",
        width,
        height,
        ...(video ? { durationSec: Number(duration) } : {}),
        bytes,
        description,
      };
      console.log(item);
      return item;
    }
    const clip = async (
      name: string,
      seconds: number,
      poster: number,
      description: string,
      frame: (i: number) => Promise<Buffer>,
    ) => {
      // Dissolve back to frame zero before the player can show its ended state.
      const scale = name === "hero-theater" ? "1920:800" : "1600:1000";
      const transition = 8;
      const last = fps * seconds - transition - 1;
      for (let i = 0; i <= last; i++) {
        const png = await frame(i);
        writeFileSync(file(name + i + ".png"), png);
        if (i === poster) writeFileSync(join(out, name + ".png"), png);
      }
      ff(
        "-framerate",
        String(fps),
        "-i",
        file(name + "%d.png"),
        "-vf",
        `scale=${scale}:flags=lanczos,split[body][start];` +
          `[start]trim=end_frame=1,tpad=stop_mode=clone:stop=${transition}[head];` +
          `[body]tpad=stop_mode=clone:stop=${transition}[tail];` +
          `[tail][head]xfade=transition=fade:duration=${transition / fps}:offset=${last / fps}`,
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "17",
        "-pix_fmt",
        "yuv420p",
        "-an",
        "-movflags",
        "+faststart",
        join(out, name + ".mp4"),
      );
      entries.push(record(name, description, true), record(name, description));
    };
    await clip("demo-download", 6, 48, "粘贴链接、1080p MP4 解析预览与示例下载队列", async (i) => {
      if (i === 12) {
        await click("粘贴");
        await sleep(520);
      }
      if (i === 64) await click("下载");
      if (i >= 64) await js("advance(" + Math.min(100, (i - 64) * 1.65) + ")");
      if (i === 48 || i === 90)
        assert(
          await js(
            "document.images.length>=5 && [...document.images].every(im=>im.naturalWidth>0)",
          ),
        );
      return studio.shot();
    });
    await click("设置");
    await click("本地工具");
    await sleep(220);
    assert(await js("document.body.innerText.includes('/opt/homebrew/bin/mlx_whisper')"));
    writeFileSync(file("tools.png"), await studio.shot());
    ff("-i", file("tools.png"), "-vf", "crop=1816:976:416:0", join(out, "demo-tools-export.png"));
    entries.push(record("demo-tools-export", "本地工具与脱敏的示例就绪状态"));
    await studio.dbg.sendCommand("Emulation.setDeviceMetricsOverride", {
      width: 1152,
      height: 480,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await studio.wc.loadFile(renderer);
    await sleep(350);
    await js("document.querySelector('main img').click()");
    const seek = async (v: typeof studio, i: number) => {
      await v.js(`(async()=>{
 const el=document.querySelector('video');
 if(!el||el.error)throw Error(el?.error?.message||document.body.innerText);
 el.playbackRate=.0625;
 if(el.paused)await el.play();
 await new Promise(resolve=>{el.onseeked=resolve;el.currentTime=${(i + 0.2) / fps}});
 if(Math.abs(el.currentTime-${i / fps})>.04)throw Error('Seek failed: '+el.currentTime+' / '+el.seekable.length);
 el.dispatchEvent(new Event('timeupdate'));
 el.dispatchEvent(new MouseEvent('mousemove',{bubbles:true}));
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))));
 })()`);
    };
    await sleep(400);
    await clip("hero-theater", 8, 114, "海湾暮色、双语字幕跟读与字幕预设切换", async (i) => {
      if (i === 67) await click("样式与导出");
      if (i === 80) await click("竖屏大字");
      if (i === 99) await click("字幕");
      await seek(studio, i);
      if (i === 165)
        assert(
          await js("[...document.querySelectorAll('main div')].some(d=>d.scrollTop>0)"),
          "Subtitle list did not scroll",
        );
      return studio.shot();
    });
    const pip = await view(560, 315);
    await load(pip, true);
    const notes = await view(1120, 700);
    await notes.wc.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(desk));
    await clip("demo-pip", 6, 64, "笔记工作台与独立画中画播放器合成", async (i) => {
      await seek(pip, i);
      const img = await pip.shot();
      await notes.js(
        `{const im=document.querySelector('img');im.src="data:image/png;base64,${img.toString("base64")}";im.decode()}`,
      );
      return notes.shot();
    });
    writeFileSync(join(out, "manifest.json"), JSON.stringify(entries, null, 2) + "\n");
  } finally {
    for (const w of BrowserWindow.getAllWindows()) w.destroy();
  }
}

if (process.versions.electron) {
  const { app } = require("electron") as typeof ElectronAPI;
  render(process.argv[2]!).then(
    () => app.exit(0),
    (error) => {
      console.error(error);
      app.exit(1);
    },
  );
} else {
  void launch();
}
async function launch() {
  const dir = mkdtempSync(join(tmpdir(), "videox-media-"));
  try {
    mkdirSync(out, { recursive: true });
    const build = await Bun.build({
      entrypoints: [import.meta.path],
      target: "node",
      format: "cjs",
      external: ["electron"],
    });
    const script = join(dir, "capture.cjs");
    await Bun.write(script, build.outputs[0]!);
    const child = Bun.spawn(
      ["apps/desktop/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron", script, dir],
      {
        stdout: "inherit",
        stderr: "inherit",
        env: { HOME: dir, TMPDIR: dir, PATH: process.env.PATH, LANG: "en_US.UTF-8" },
      },
    );
    process.on("SIGINT", () => child.kill());
    process.on("SIGTERM", () => child.kill());
    const exit = await child.exited;
    assert.equal(exit, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

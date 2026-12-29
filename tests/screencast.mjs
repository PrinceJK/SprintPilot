import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const width = 1600, height = 816, fps = 30;

// Chromium streams changed frames, without a system pointer. Keep the original
// frame times and draw the pointer from the mouse events sent to the browser.
export async function startCapture({ send, listeners }) {
  const dir = mkdtempSync("test-results/take-");
  const frames = [], pointer = [], captions = [];
  await send("Emulation.setDeviceMetricsOverride", {
    width, height, deviceScaleFactor: 1, mobile: false,
  });
  await send("Emulation.setScrollbarsHidden", { hidden: true });
  await sleep(650);
  listeners["Page.screencastFrame"] = ({ sessionId, data, metadata }) => {
    send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    const file = frames.length + ".jpg";
    frames.push({ file, at: metadata.timestamp * 1000 });
    writeFileSync(join(dir, file), Buffer.from(data, "base64"));
  };
  await send("Page.startScreencast", { format: "jpeg", quality: 97, everyNthFrame: 1 });
  for (let n = 0; !frames.length && n < 100; n++) await sleep(50);
  if (!frames.length) throw Error("Browser did not start the screencast");

  const start = Date.now();
  return {
    cursor(x, y, click = false) {
      pointer.push({ at: Date.now() - start, x, y, click });
    },
    caption(section, line) {
      const at = captions.length ? Date.now() - start : 0;
      captions.push({ at, section, line });
      console.log((at / 1000).toFixed(1), section, line);
    },
    async finish() {
      const duration = Date.now() - start;
      await send("Page.stopScreencast");
      delete listeners["Page.screencastFrame"];
      for (const f of frames) f.at = Math.max(0, f.at - start);
      if (frames.length < 50 || frames.at(-1).at < duration - 10000)
        throw Error("Incomplete browser capture");
      console.log(frames.length, "browser frames in", dir, duration / 1000, "seconds");
      return { dir, duration, frames, pointer, captions };
    },
  };
}

// ASS vector overlays are rendered at video frame rate, including while the
// page is static. All captions sit below the browser viewport.
function overlays({ duration, pointer, captions }) {
  const lines = [
    "[Script Info]", "ScriptType: v4.00+", "PlayResX: 1600", "PlayResY: 900",
    "ScaledBorderAndShadow: yes", "[V4+ Styles]",
    "Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding",
    "Style: Default,Segoe UI,31,&HFFFFFF,&HFFFFFF,&HFFFFFF,&H70000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1",
    "[Events]", "Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text",
  ];
  const clock = (ms) => new Date(Math.round(ms / 10) * 10).toISOString().slice(11, 22);
  function draw(layer, begin, end, tags, body) {
    lines.push("Dialogue: " + [layer, clock(begin), clock(end), "Default", "", 0, 0, 0, "",
      "{" + tags + "}" + body].join(","));
  }
  const pos = (x, y) => "\\pos(" + Math.round(x) + "," + Math.round(y) + ")";
  draw(0, 0, duration, "\\move(-1600,816,0,816)\\1c&HFF988A&\\p1", "m 0 0 l 1600 0 1600 4 0 4");
  draw(0, 0, duration, pos(318, 841) + "\\1c&H704F48&\\p1", "m 0 0 l 2 0 2 38 0 38");
  captions.forEach(({ at, section, line }, i) => {
    const end = captions[i + 1]?.at ?? duration;
    draw(1, at, end, pos(46, 859) + "\\an4\\b1\\fs22\\fsp2\\1c&HFFBCB5&", section);
    draw(1, at, end, pos(354, 858) + "\\an4\\fad(125,85)", line);
  });
  for (const { x, y, at, click } of pointer) {
    if (!click) continue;
    const circle = "m 24 0 b 37 0 48 11 48 24 48 37 37 48 24 48 11 48 0 37 0 24 0 11 11 0 24 0";
    draw(2, at, at + 500, pos(x, y) + "\\an5\\bord3\\3c&HFF704C&\\1c&HFF9278&\\1a&HBB&" +
      "\\fscx42\\fscy42\\t(0,500,\\fscx155\\fscy155)\\fad(0,380)\\p1", circle);
  }
  // Interpolate between adjacent delivered samples only during motion.
  let j = 0;
  for (let frame = 0; frame < duration * fps / 1000; frame++) {
    const at = frame * 1000 / fps;
    while (pointer[j + 1]?.at <= at) j++;
    const a = pointer[j], b = pointer[j + 1] ?? a;
    const t = a === b ? 0 : Math.max(0, (at - a.at) / (b.at - a.at));
    const location = pos(a.x + t * (b.x - a.x), a.y + t * (b.y - a.y));
    draw(3, at, (frame + 1) * 1000 / fps, location + "\\bord2\\shad1.5\\1c&H2C1713&\\p1",
      "m 0 0 l 1 28 8 21 14 33 19 30 13 18 23 18");
  }
  return lines.join("\n") + "\n";
}

// Keep one continuous timeline. A uniform speed adjustment gives captions
// enough reading time even on machines that deliver input very quickly.
export function encode(take, output) {
  const { dir } = take;
  const duration = 78000;
  const retime = (samples) => samples.map((s) => ({
    ...s, at: Math.round(s.at * duration / take.duration),
  }));
  // JPEG compression may finish out of order. Use the browser's presentation times.
  const frames = retime(take.frames).sort((a, b) => a.at - b.at);
  const pointer = retime(take.pointer);
  const captions = retime(take.captions);
  const source = frames.map(({ file, at }, i) => {
    const seconds = ((frames[i + 1]?.at ?? duration) - at) / 1000;
    return "file " + file + "\noption framerate 1000\nduration " + Math.max(0.001, seconds);
  });
  // Repeat the final frame once so the concat demuxer honors its duration.
  source.push("file " + frames.at(-1).file + "\noption framerate 1000");
  writeFileSync(join(dir, "source.txt"), source.join("\n"));
  writeFileSync(join(dir, "labels.ass"), overlays({ duration, pointer, captions }));
  execFileSync("ffmpeg", [
    "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", "source.txt",
    "-vf", "fps=" + fps + ",scale=in_range=full:out_range=tv,format=yuv420p,pad=1600:900:0:0:color=0x15172F,ass=labels.ass",
    "-c:v", "libx264", "-threads", "4", "-crf", "16", "-preset", "veryfast",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-t", String(duration / 1000), resolve(output),
  ], { cwd: dir, stdio: "inherit", windowsHide: true });
}

// Record the sample workflow from a local production build.

import { server } from "./tests/server.mjs";
import { openWorkspace } from "./tests/route.mjs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
const stop = await server();
const b = await openWorkspace();
const { run, send, wait, close } = b;
try {
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });

  await wait("!!document.querySelector('.hero')");
  const call = (fn, ...args) => run("(" + fn.toString() + ")(..." + JSON.stringify(args) + ")");
  function change(selector, value) {
    const el = document.querySelector(selector);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, value);
    el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  }
  const clip = spawn(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "image2pipe",
      "-framerate",
      "2",
      "-i",
      "pipe:0",
      "-vf",
      "fps=24",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-threads",
      "3",
      "-crf",
      "17",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      process.argv[2] || "SprintPilot.mp4",
    ],
    { stdio: ["pipe", "inherit", "inherit"] }
  );
  const done = once(clip, "exit");
  async function frame(label, seconds = 4) {
    await call((label) => {
      const div = document.createElement("div");
      div.id = "caption";
      div.style.cssText =
        "position:fixed;inset:auto 0 0;z-index:999999;background:#171633;color:white;padding:20px 44px;display:flex;align-items:center;gap:28px;font:500 22px Segoe UI, Arial,sans-serif;border-top:3px solid #8664ff;pointer-events:none";
      const brand = document.createElement("b");
      brand.style.cssText = "font-size:15px;letter-spacing:1.5px;color:#bcafff";
      brand.textContent = "SPRINTPILOT   /   OFFLINE DEMO";
      div.append(brand, label);
      (document.querySelector("dialog[open]") || document.body).append(div);
    }, label);
    await sleep(280);
    const buffer = Buffer.from((await send("Page.captureScreenshot")).data, "base64");
    await run("document.querySelector('#caption').remove()");
    for (let i = 0; i < seconds * 2; i++) {
      if (!clip.stdin.write(buffer)) await once(clip.stdin, "drain");
    }
  }

  const click = async (a) => {
    await call((name) => document.querySelector('[data-act="' + name + '"]').click(), a);
    await sleep(100);
  };
  await frame(
    "The checkout team has finished 13 of 26 points. Two stories are waiting on other work.",
    5
  );
  await click("plan:stories");
  await click("example");
  await frame("Start with a checkout problem. Connect your AI account or use local templates.", 5);
  await call(change, "#brief", "Retry a failed payment without losing the cart");
  await click("local");
  await call(
    change,
    "[name=criteria0]",
    "Given a failed payment, when I retry, then my cart still contains the same items and quantities."
  );
  await call(change, "[name=risk0]", "Prevent duplicate charges on a retry.");
  await run("document.querySelector('dialog').scrollTop=0");
  await frame(
    "Review the draft. Make the acceptance criteria specific and flag duplicate charges.",
    5
  );
  await run("document.querySelector('#review [type=submit]').click()");
  await frame("The new story adds three points to the sprint. The progress percentage updates.", 4);
  await click("nav:1");
  await frame("Compare stories by RICE score. Unscheduled work stays in the backlog.", 4);
  await click("nav:2");
  await frame("On the board, the payment error message depends on the saved payment method.", 5);
  await call(change, '[name="move:124"]', "2");
  await frame("Move the saved payment story to Done. The dependency clears automatically.", 4);
  await click("nav:3");
  await frame("Draft release notes from completed stories. Edit them before sharing.", 4);
  clip.stdin.end();
  const [code] = await done;
  if (code) throw Error("Video encoding failed");
} finally {
  await close();
  stop();
}

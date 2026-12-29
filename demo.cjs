// Build a silent, captioned walkthrough using only sample data.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await p.goto(pathToFileURL(path.resolve("dist/index.html")).href);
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
        process.argv[2] || "../SprintPilot.mp4",
      ],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    const done = once(clip, "exit");
    async function frame(label, seconds = 4) {
      await p.evaluate((label) => {
        const div = document.createElement("div");
        div.id = "caption";
        div.style.cssText =
          "position:fixed;inset:auto 0 0;z-index:999999;background:#171633;color:white;padding:20px 44px;display:flex;align-items:center;gap:28px;font:500 22px Segoe UI, Arial,sans-serif;border-top:3px solid #8664ff;pointer-events:none";
        const brand = document.createElement("b");
        brand.style.cssText =
          "font-size:15px;letter-spacing:1.5px;color:#bcafff";
        brand.textContent = "SPRINTPILOT   /   OFFLINE DEMO";
        div.append(brand, label);
        (document.querySelector("dialog[open]") || document.body).append(div);
      }, label);
      await p.waitForTimeout(280);
      const buffer = await p.screenshot();
      await p.locator("#caption").evaluate((x) => x.remove());
      for (let i = 0; i < seconds * 2; i++) {
        if (!clip.stdin.write(buffer)) await once(clip.stdin, "drain");
      }
    }
    const click = (a) =>
      p
        .locator('[data-act="' + a + '"]:visible')
        .first()
        .click();
    await frame(
      "The checkout team has finished 13 of 26 points. Two stories are waiting on other work.",
      5,
    );
    await click("plan:stories");
    await click("example");
    await frame(
      "Start with a checkout problem. Connect your AI account or use local templates.",
      5,
    );
    await p.fill("#brief", "Retry a failed payment without losing the cart");
    await click("local");
    await p.fill(
      "[name=criteria0]",
      "Given a failed payment, when I retry, then my cart still contains the same items and quantities.",
    );
    await p.fill("[name=risk0]", "Prevent duplicate charges on a retry.");
    await p.locator("dialog").evaluate((el) => (el.scrollTop = 0));
    await frame(
      "Review the draft. Make the acceptance criteria specific and flag duplicate charges.",
      5,
    );
    await p.locator("#review [type=submit]").click();
    await frame(
      "The new story adds three points to the sprint. The progress percentage updates.",
      4,
    );
    await click("nav:1");
    await frame(
      "Compare stories by RICE score. Unscheduled work stays in the backlog.",
      4,
    );
    await click("nav:2");
    await frame(
      "On the board, the payment error message depends on the saved payment method.",
      5,
    );
    await p.selectOption('[name="move:124"]', "2");
    await frame(
      "Move the saved payment story to Done. The dependency clears automatically.",
      4,
    );
    await click("nav:3");
    await frame(
      "Draft release notes from completed stories. Edit them before sharing.",
      4,
    );
    clip.stdin.end();
    const [code] = await done;
    if (code) throw Error("Video encoding failed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

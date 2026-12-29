import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { server } from "./tests/server.mjs";
import { openWorkspace } from "./tests/route.mjs";
import { startCapture, encode } from "./tests/screencast.mjs";

// Run inputs briskly in the isolated profile. Playback is paced for reading.
const pace = 0.5;
const sleep = (ms) => delay(ms * pace);
const action = (name) => '[data-act="' + name + '"]';
const el = (selector) => "document.querySelector(" + JSON.stringify(selector) + ")";

async function walkthrough(browser) {
  const { run, send, wait, errors } = browser;
  const capture = await startCapture(browser);
  const { cursor, caption } = capture;
  const downloadPath = resolve("test-results", "downloads-" + Date.now());
  await send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath });

  let x = 766, y = 383;
  const mouse = (type) => send("Input.dispatchMouseEvent", {
    type, x, y, ...(type === "mouseMoved" ? {} : {
      button: "left", buttons: type === "mousePressed" ? 1 : 0, clickCount: 1,
    }),
  });
  async function hover(selector, u = 0.5, v = 0.5) {
    const target = el(selector);
    await wait("!!" + target);
    const rect = () => run(target + ".getBoundingClientRect().toJSON()");
    let r = await rect();
    if (r.y < 12 || r.bottom > 804) {
      await run(target + ".scrollIntoView({ block: 'center', behavior: 'smooth' })");
      await delay(650);
      r = await rect();
    }
    const sx = x, sy = y, dx = r.x + u * r.width - sx, dy = r.y + v * r.height - sy;
    const length = Math.hypot(dx, dy);
    const ms = pace * Math.min(1180, 430 + length * 0.65);
    const start = performance.now();
    for (;;) {
      const t = Math.min(1, (performance.now() - start) / ms);
      const q = t * t * (3 - 2 * t);
      const bend = Math.sin(q * Math.PI) * 0.075;
      x = Math.round(sx + q * dx - bend * dy);
      y = Math.round(sy + q * dy + bend * dx);
      cursor(x, y);
      await mouse("mouseMoved");
      if (t === 1) break;
      await delay(16);
    }
    await sleep(180);
  }
  async function click(selector, u, v) {
    await hover(selector, u, v);
    assert.ok(await run(el(selector) + ".contains(document.elementFromPoint(" + x + "," + y + "))"),
      "Obscured target " + selector);
    cursor(x, y, true);
    await mouse("mousePressed");
    await sleep(105);
    await mouse("mouseReleased");
    await sleep(470);
  }
  async function type(selector, text) {
    await click(selector, 0.82, 0.65);
    if (await run(el(selector) + ".value")) {
      const key = { key: "a", code: "KeyA", windowsVirtualKeyCode: 65, modifiers: 2 };
      await send("Input.dispatchKeyEvent", { type: "keyDown", ...key, commands: ["selectAll"] });
      await send("Input.dispatchKeyEvent", { type: "keyUp", ...key });
      await sleep(320);
    }
    for (const char of text) {
      const start = performance.now();
      await send("Input.insertText", { text: char });
      const interval = char === " " ? 117 : 58 + char.charCodeAt(0) % 30;
      await sleep(Math.max(0, interval - (performance.now() - start) / pace));
    }
    assert.equal(await run(el(selector) + ".value"), text);
    await sleep(600);
  }

  cursor(x, y);
  caption("01    SPRINT 12", "The checkout team has finished 13 of 26 points. Can one more story fit?");
  await sleep(1250);
  await hover(".progress", 0.55, 0.85);
  await sleep(1150);
  await click(action("plan:stories"));
  caption("02    PLANNING", "A failed payment should never cost a shopper their cart.");
  const brief = "Retry a failed payment without losing the cart";
  await type("#brief", brief);
  await click(action("connect:plan"));
  await wait("!!" + el(action("wallet")));
  caption("03    AI CONNECT", "Draft with your own AI account through TensorPass AI Connect.");
  await hover("dialog .choices", 0.65, 0.45);
  await sleep(2050);
  caption("03    AI CONNECT", "If sign-in opens another browser, return here to resume the draft.");
  await hover("dialog .link");
  await sleep(1150);
  await click(action("back"));
  assert.equal(await run(el("#brief") + ".value"), brief);
  await sleep(1150);
  caption("04    LOCAL DRAFT", "This draft uses a local template. No prompt leaves the browser.");
  await click(action("local"));
  await wait("!!" + el("#review"));
  await sleep(2100);
  caption("05    REVIEW", "The shopper needs to try another card without rebuilding the order.");
  await type("[name=description0]", "As a shopper, I want to try another card without rebuilding my cart.");
  caption("05    REVIEW", "A retry passes only if the items and quantities stay the same.");
  await type("[name=criteria0]", "After a decline, a second card pays for the same items and quantities.");
  caption("05    REVIEW", "Record the payment risk before adding the story to the sprint.");
  await type("[name=risk0]", "Prevent duplicate charges on retry.");
  await click("#review button[type=submit]");
  await wait("!!" + el(action("move:135")));
  caption("06    CAPACITY", "The new story adds three points. Sprint 12 now has 29 of 30 points planned.");
  await hover(action("edit:135"), 0.32, 0.72);
  await sleep(1150);
  await click(action("nav:2"));
  await hover(".boardInfo", 0.18);
  await sleep(1000);
  caption("07    DEPENDENCIES", "SP-126 is waiting for the team to finish saved payment methods.");
  await hover('[data-id="126"] .risk', 0.36);
  await sleep(1650);
  await click(action("nav:0"));
  await click(action("move:124"));
  caption("07    DEPENDENCIES", "When saved payment methods are ready, move SP-124 to Done.");
  await sleep(1100);
  await click(action("set:124:2"));
  await wait("document.querySelector('.progress').innerText.includes('18 of 29')");
  await sleep(1200);
  await click(action("nav:2"));
  await wait("!" + el('[data-id="126"] .risk'));
  assert.ok(await run("!!" + el('[data-lane="2"] [data-id="124"]')));
  caption("08    SPRINT BOARD", "SP-126 can move ahead. The order confirmation still depends on guest checkout.");
  await hover('[data-id="126"]', 0.62, 0.72);
  await sleep(1550);
  await click(action("nav:3"));
  await wait("!!" + el("#notes"));
  const notes = await run(el("#notes") + ".value");
  assert.match(notes, /SP-124/);
  assert.doesNotMatch(notes, /SP-135/);
  caption("09    RELEASE NOTES", "The notes include saved payment methods and omit the unfinished payment retry.");
  await hover("#notes", 0.36, 0.37);
  await sleep(1450);
  await click(".notes .tools button");
  await sleep(2600);
  assert.equal(readFileSync(resolve(downloadPath, "Release-notes.txt"), "utf8"), notes);
  assert.deepEqual(errors, []);
  return capture.finish();
}

const stop = await server();
let browser, take;
try {
  browser = await openWorkspace();
  take = await walkthrough(browser);
} finally {
  await browser?.close();
  stop();
}
encode(take, process.argv[2] || "SprintPilot.mp4");

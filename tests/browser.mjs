import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

import { assertRelease } from "./production.mjs";
import { server } from "./server.mjs";
import { openWorkspace } from "./route.mjs";
import { initial } from "../lib/planner.ts";

// The npm SDK runs unmodified. Only the external wallet is simulated in this isolated page.
function installTestWallet() {
  window.aiwallet = {
    isAIWallet: true,
    onLink: () => () => {},
    async request(method, params, onEvent, signal) {
      if (method === "status" || method === "disconnect") return { connected: false };
      if (method === "connect")
        return { connected: true, providerName: "Test wallet", model: "test" };
      if (method !== "chat") throw Error("Unexpected method " + method);
      window.sent = params;
      if (window.scenario === "slow")
        return new Promise((_, reject) =>
          signal.addEventListener("abort", () => {
            window.stopped = true;
            reject(signal.reason);
          })
        );
      const content =
        window.scenario === "invalid"
          ? "bad"
          : JSON.stringify([
              {
                title: "Retry payment",
                description: "Preserve basket",
                criteria: "Cart survives failed payment",
                points: 3,
                risk: "Duplicate charge",
              },
            ]);
      return { message: { role: "assistant", content }, model: "test", finishReason: "stop" };
    },
  };
}
const stop = await server();
const b = await openWorkspace();
const { run, send, wait, close, errors } = b;
const $ = (selector) => "document.querySelector(" + JSON.stringify(selector) + ")";
const act = (name) => '[data-act="' + name + '"]';
const exists = (selector) => wait("!!" + $(selector));
const click = async (selector) => {
  await exists(selector);
  const { x, y } = await run(
    `(()=>{const el=${$(
      selector
    )};el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();if(!r.width)throw Error('Hidden '+el.outerHTML);return {x:r.x+r.width/2,y:r.y+r.height/2}})()`
  );
  for (const type of ["mousePressed", "mouseReleased"])
    await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
  await sleep(35);
};
const action = (name) => click(act(name));
const submit = () => click("dialog button[type=submit]");
const get = () => run("JSON.parse(localStorage.getItem('sprintpilot-1'))");
const input = async (selector, value) => {
  await exists(selector);
  await run(
    `(()=>{const el=${$(
      selector
    )};Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,${JSON.stringify(
      value
    )});el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}))})()`
  );
  await sleep(40);
};
const screenshot = async (name) =>
  writeFileSync(
    "test-results/" + name + ".png",
    Buffer.from((await send("Page.captureScreenshot")).data, "base64")
  );
const navigate = async () => {
  await send("Page.navigate", { url: "https://sprintpilot.test/" });
  await exists(".hero");
};
const width = (width) =>
  send("Emulation.setDeviceMetricsOverride", {
    width,
    height: 890,
    deviceScaleFactor: 1,
    mobile: false,
  });
async function nav(index) {
  if (await run("innerWidth<=900")) await action("menu");
  await action("nav:" + index);
  await exists([".hero", "#rows", ".board", "#notes"][index]);
}
const file = async (data) =>
  run(
    `(()=>{const file=new File([${JSON.stringify(
      JSON.stringify(data)
    )}],'backup.json',{type:'application/json'}),dt=new DataTransfer();dt.items.add(file);const el=document.querySelector('#importFile');el.files=dt.files;el.dispatchEvent(new Event('change',{bubbles:true}))})()`
  );
try {
  if (process.env.GITHUB_SHA) await assertRelease(b, process.env.GITHUB_SHA);
  await action("connect");
  await exists(act("openrouter"));
  await exists(act("wallet"));
  console.log("Bundled SDK initialized without an extension");
  await action("close");
  for (const w of [1440, 1100, 1024, 768, 390, 320]) {
    await width(w);
    for (let i = 0; i < 4; i++) {
      await nav(i);
      assert.equal(
        await run("document.documentElement.scrollWidth<=innerWidth"),
        true,
        "Overflow " + w + " view " + i
      );
      if (w <= 700 && i === 1)
        assert.equal(
          await run("document.querySelector('.full .th span:last-child').offsetWidth"),
          0,
          "Mobile header should align with RICE column"
        );
      if (w === 1440 || w === 390) await screenshot("view-" + i + "-" + w);
    }
    console.log("Four views fit " + w + "px");
  }
  await nav(0);
  await action("plan:stories");
  await action("example");
  const brief = await run("document.querySelector('#brief').value");

  // A returning planner should keep the exact input without sending it during sign-in.
  await action("connect:plan");
  await wait("document.querySelector('dialog')?.innerText.includes('Copy requirement')");
  await screenshot("mobile-handoff");
  assert.equal(await run("location.href.includes(encodeURIComponent(" + JSON.stringify(brief) + "))"), false);
  await action("back");
  await exists("#brief");
  assert.equal(await run("document.querySelector('#brief').value"), brief);
  await action("close");
  await navigate();
  await wait("document.querySelector('.actions .primary')?.textContent.includes('Resume')");
  await action("plan:stories");
  assert.equal(await run("document.querySelector('#brief').value"), brief);
  assert.equal(
    await run(
      "document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth"
    ),
    true
  );
  await action("local");
  await screenshot("review-320");
  await click("[name=pick1]");
  await input("[name=title0]", "New mobile story");
  await submit();
  assert.equal((await get()).stories[0].title, "New mobile story");
  assert.equal((await get()).stories.length, 12);
  await navigate();
  await action("edit:135");
  await input("[name=title]", "Edited mobile story");
  await submit();
  await action("move:135");
  await action("set:135:2");
  assert.equal((await get()).stories[0].status, 2);
  await action("edit:124");
  await input("[name=dependency]", "126");
  await submit();
  await wait("document.querySelector('#notice').innerText.includes('cycle')");
  await action("close");
  await nav(1);
  await input("#search", "Edited mobile");
  assert.equal(await run("document.querySelectorAll('#rows .story').length"), 1);
  await action("scope:135");
  assert.equal((await get()).stories[0].scope, false);
  await nav(2);
  await input('[name="move:124"]', "2");
  assert.equal((await get()).stories.find((s) => s.id === 124).status, 2);
  assert.equal(await run("!!document.querySelector('[data-id=\"126\"] .risk')"), false);
  await action("plan:goal");
  await action("local");
  await submit();
  assert.match((await get()).goal, /This sprint/);
  await nav(3);
  assert.match(await run("document.querySelector('#notes').value"), /SP-124/);
  await input("#notes", "Release one");
  await navigate();
  await nav(3);
  assert.equal(await run("document.querySelector('#notes').value"), "Release one");
  await action("menu");
  await action("settings");
  await input("[name=project]", "Test project");
  await submit();
  assert.equal((await get()).project, "Test project");
  console.log(
    "Mobile review, editing, reload, cycles, filtering, scope, goals, release notes and settings passed"
  );
  await width(1440);
  await nav(0);
  await click(".legendrow:last-child");
  assert.equal(
    await run("document.querySelectorAll('#rows .story').length"),
    2,
    "Sprint legend excludes unscheduled stories"
  );
  await nav(0);
  await action("new");
  await input("[name=title]", "<img src=x onerror=alert(1)>");
  await submit();
  assert.equal(await run("document.querySelectorAll('.story img').length"), 0);
  await action("edit:136");
  await action("delete:136");
  await action("confirm");
  assert.equal((await get()).stories.length, 12);
  await action("settings");
  await file({ bad: true });
  await wait("document.querySelector('#notice').textContent.includes('valid')");
  assert.equal((await get()).project, "Test project");
  await file(initial());
  await action("confirm");
  assert.deepEqual(await get(), initial());
  console.log("HTML escaping, deletion, invalid import and backup restore passed");
  {
    await send("Page.addScriptToEvaluateOnNewDocument", {
      source: "(" + installTestWallet.toString() + ")()",
    });
    await navigate();
    await action("plan:stories");
    await input("#brief", "Retry checkout");
    await action("connect:plan");
    await action("wallet");
    await exists(act("disconnect"));
    await action("back");
    await run("window.scenario='slow'");
    await action("generate");
    await wait("!!window.sent");
    await click("dialog .outline");
    await wait("window.stopped===true");
    await run("window.scenario='invalid'");
    await action("generate");
    await wait("document.querySelector('#feedback')?.textContent.includes('usable')");
    assert.deepEqual(await get(), initial());
    await run("window.scenario='ok'");
    await action("generate");
    await exists("#review");
    assert.equal(await run("document.querySelector('[name=title0]').value"), "Retry payment");
    const sent = await run("window.sent");
    assert.equal(sent.messages[1].content, "Retry checkout");
    assert.doesNotMatch(JSON.stringify(sent), /John Kehinde|Atlas Mobile/);
    assert.deepEqual(await get(), initial());
    await submit();
    assert.equal((await get()).stories.length, 12);
    await action("connect");
    await action("disconnect");
    await action("close");
    console.log(
      "TensorPass SDK with test wallet — connection, cancellation, malformed output, review gate and disconnect passed"
    );
  }
  assert.deepEqual(errors, []);
  console.log("No browser runtime errors");
} catch (error) {
  console.error(errors, await run("document.body?.innerText.slice(-600)").catch(() => ""));
  await screenshot("failure").catch(() => {});
  throw error;
} finally {
  await close();
  stop();
}

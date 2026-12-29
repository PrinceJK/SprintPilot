const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  { chromium } = require("playwright");
const {
  initial,
  stats,
  rice,
  cycle,
  parsePlan,
  requestAI,
  release,
} = require("./planner");
const d = initial(),
  q = stats(d);
assert.deepEqual(
  [q.points, q.done, q.percent, q.waiting.length],
  [26, 13, 50, 2],
);
assert.equal(rice({ reach: 100, impact: 2, confidence: 80, effort: 4 }), 40);
assert.equal(cycle(d.stories, 124, 126), true);
assert.equal(cycle(d.stories, 126, 124), false);
assert.ok(!release(d).includes("SP-124"));
assert.throws(() => parsePlan('[{"title":"no criteria"}]'));
assert.throws(() => parsePlan("not JSON"));
const output = [
  {
    title: "Retry payment",
    description: "Preserve the basket",
    criteria: "Cart survives failed payment",
    points: 3,
    risk: "Double charging",
  },
];
const stub = `export class AiConnect {
 state={status:'disconnected'};
 subscribe(fn){this.fn=fn;fn(this.state)}
 connect(){this.fn(this.state={status:'connected'})}
 disconnect(){this.fn(this.state={status:'disconnected'})}
 async fetch(url,opts){window.sent=JSON.parse(opts.body);return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(${JSON.stringify(output)})}}]}))}
}`;
(async () => {
  await assert.rejects(
    requestAI(
      { fetch: async () => new Response("", { status: 403 }) },
      "goal",
      "Test",
    ),
    /403/,
  );
  console.log("Planner checks passed");
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
    headless: true,
  });
  try {
    const p = await browser.newPage();
    p.setDefaultTimeout(4000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/*", (r) => {
      const u = r.request().url();
      if (u === "https://example.test/")
        return r.fulfill({
          contentType: "text/html",
          body: fs.readFileSync("dist/index.html"),
        });
      if (u.includes("esm.sh/") || u.endsWith("/connect.js"))
        return r.fulfill({
          headers: { "Access-Control-Allow-Origin": "*" },
          contentType: "application/javascript",
          body: stub,
        });
      return r.abort();
    });
    await p.goto("https://example.test/");
    const click = (sel) =>
        p
          .locator('[data-act="' + sel + '"]:visible')
          .first()
          .click(),
      submit = () => p.locator("[type=submit]").click(),
      get = () =>
        p.evaluate(() => JSON.parse(localStorage.getItem("sprintpilot-1")));
    for (const width of [1440, 1024, 768, 390, 320]) {
      await p.setViewportSize({ width, height: 850 });
      for (let i = 0; i < 4; i++) {
        if (width <= 900) await click("menu");
        await click("nav:" + i);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          "overflow " + width + " view " + i,
        );
      }
      console.log("All four views fit", width);
    }
    await click("menu");
    await click("nav:0");
    await click("plan:stories");
    await click("example");
    await click("local");
    await p.uncheck("[name=pick1]");
    await p.fill("[name=title0]", "New mobile story");
    await submit();
    assert.equal((await get()).stories[0].title, "New mobile story");
    await p.reload();
    await click("edit:135");
    await p.fill("[name=title]", "Edited mobile story");
    await submit();
    await click("move:135");
    await click("set:135:2");
    assert.equal((await get()).stories[0].status, 2);
    await click("edit:124");
    await p.selectOption("[name=dependency]", "126");
    await submit();
    assert.match(await p.innerText("#notice"), /cycle/);
    await click("close");
    await click("menu");
    await click("nav:1");
    await p.fill("#search", "edited mobile");
    assert.equal(await p.locator("#rows .story").count(), 1);
    await click("scope:135");
    assert.equal((await get()).stories[0].scope, false);
    await click("menu");
    await click("nav:2");
    await p.selectOption('[name="move:124"]', "2");
    assert.equal((await get()).stories.find((x) => x.id === 124).status, 2);
    await click("plan:goal");
    await click("local");
    await submit();
    assert.match((await get()).goal, /This sprint/);
    await click("menu");
    await click("nav:3");
    assert.match(await p.inputValue("#notes"), /SP-124/);
    await p.fill("#notes", "Release one");
    await p.reload();
    await click("menu");
    await click("nav:3");
    assert.equal(await p.inputValue("#notes"), "Release one");
    await click("menu");
    await click("settings");
    await p.fill("[name=project]", "Example");
    await submit();
    assert.equal((await get()).project, "Example");
    console.log(
      "Mobile editing, dependencies, scope, persistence, goals, notes passed",
    );
    await p.setViewportSize({ width: 1360, height: 900 });
    await click("nav:0");
    await click("plan:stories");
    await p.fill("#brief", "Retry checkout");
    await click("connect:plan");
    await click("wallet");
    await click("back");
    await click("generate");
    await p.waitForSelector("#review");
    assert.equal(await p.inputValue("[name=title0]"), "Retry payment");
    assert.equal((await get()).stories.length, 12);
    const sent = await p.evaluate(() => window.sent);
    assert.equal(sent.messages[1].content, "Retry checkout");
    assert(!JSON.stringify(sent).includes("John Kehinde"));
    await submit();
    assert.equal((await get()).stories.length, 13);
    await click("connect");
    await click("disconnect");
    await click("close");
    await click("edit:136");
    await click("delete:136");
    await click("remove:136");
    assert.equal((await get()).stories.length, 12);
    await click("settings");
    const buf = Buffer.from(JSON.stringify(d));
    await p.setInputFiles("#importFile", {
      name: "test.json",
      mimeType: "application/json",
      buffer: buf,
    });
    await click("restore");
    assert.deepEqual(await get(), d);
    assert.deepEqual(errors, []);
    console.log("Simulated AI Connect, import, delete and review passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

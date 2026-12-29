import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  stats,
  cycle,
  rice,
  release,
  goalDraft,
  parsePlan,
  requestAI,
  sampleDraft,
} from "../lib/planner.ts";
import { imported } from "../lib/validation.ts";

test("sample sprint uses weighted progress, in-scope stories and outstanding dependencies", () => {
  const d = initial(),
    q = stats(d);
  assert.deepEqual(
    [q.points, q.done, q.percent, q.waiting.length, q.counts],
    [26, 13, 50, 2, [2, 2, 4]]
  );
  d.stories[0].status = 2;
  assert.deepEqual(
    stats(d).waiting.map((s) => s.id),
    [127]
  );
  assert.equal(stats(d).percent, 69);
  d.stories = [];
  assert.equal(stats(d).percent, 0);
  assert.match(release(d), /No completed stories/);
});
test("RICE uses fractional confidence and person-months", () =>
  assert.equal(rice({ reach: 100, impact: 2, confidence: 80, effort: 4 }), 40));
test("dependency chains reject cycles", () => {
  const d = initial();
  assert.ok(cycle(d.stories, 124, 126));
  assert.ok(cycle(d.stories, 124, 124));
  assert.equal(cycle(d.stories, 126, 124), false);
  d.stories[0].dependency = 125;
  assert.ok(cycle(d.stories, 125, 126));
});
test("release notes and goals exclude unscheduled work", () => {
  const d = initial();
  d.stories.at(-1).status = 2;
  assert.doesNotMatch(release(d), /SP-124|SP-134/);
  assert.match(release(d), /SP-128/);
  assert.doesNotMatch(goalDraft(d), /wallets|discount|simplify the checkout/i);
});
test("templates trim bullets and limit output to six", () => {
  const drafts = sampleDraft(" • Keep cart\n- Retry\n\n3\n4\n5\n6\n7");
  assert.equal(drafts[0].title, "Keep cart");
  assert.equal(drafts.length, 6);
  assert.deepEqual(sampleDraft("   "), []);
});
test("valid exports round trip and invalid workspaces are rejected", () => {
  const d = initial();
  assert.deepEqual(imported(JSON.parse(JSON.stringify(d))), d);
  for (const changes of [
    { start: "2026-02-30" },
    { end: "2020-01-01" },
    { project: "" },
    { capacity: 0 },
    { next: 124 },
    { stories: [null] },
  ])
    assert.throws(() => imported({ ...d, ...changes }));
  for (const changes of [
    { id: 125 },
    { dependency: 126 },
    { dependency: 777 },
    { owner: 50 },
    { points: -3 },
    { confidence: 101 },
    { impact: 4 },
    { effort: 0 },
    { title: " " },
  ])
    assert.throws(() =>
      imported({ ...d, stories: [{ ...d.stories[0], ...changes }, ...d.stories.slice(1)] })
    );
});
const draft = {
  title: "Retry payment",
  description: "Preserve basket",
  criteria: "No duplicate charge",
  risk: "Timeout",
  points: 3,
};
test("AI parser accepts fenced JSON and discards unexpected keys", () => {
  assert.deepEqual(
    parsePlan("```json\n" + JSON.stringify([{ ...draft, id: 99, scope: true }]) + "\n```"),
    [draft]
  );
});
test("AI parser rejects invalid records and excessive output", () => {
  for (const raw of ["not JSON", "[]", "{}", "[null]", JSON.stringify(Array(7).fill(draft))])
    assert.throws(() => parsePlan(raw));
  for (const changes of [
    { title: " " },
    { points: 4 },
    { points: "3" },
    { criteria: ["test"] },
    { risk: 0 },
    { description: "x".repeat(3001) },
  ])
    assert.throws(() => parsePlan(JSON.stringify([{ ...draft, ...changes }])));
});
const answer = (content) => new Response(JSON.stringify({ choices: [{ message: { content } }] }));
const signal = new AbortController().signal;
test("AI Connect transport sends only chosen input and passes cancellation through", async () => {
  const client = {
    fetch: async (url, options) => {
      assert.equal(url, "https://api.openai.com/v1/chat/completions");
      assert.equal(options.signal, signal);
      const body = JSON.parse(options.body);
      assert.equal(body.messages[1].content, "Retry checkout");
      assert.equal(body.stream, false);
      assert.doesNotMatch(options.body, /John Kehinde|Atlas Mobile/);
      return answer(JSON.stringify([draft]));
    },
  };
  assert.deepEqual(await requestAI(client, "stories", "Retry checkout", signal), [draft]);
});
test("goal and notes are bounded plain text", async () => {
  for (const [mode, n] of [
    ["goal", 140],
    ["notes", 9000],
  ])
    assert.equal(
      (await requestAI({ fetch: async () => answer("x".repeat(9500)) }, mode, "input", signal))
        .length,
      n
    );
});
test("provider and malformed response errors propagate", async () => {
  await assert.rejects(
    requestAI({ fetch: async () => new Response("", { status: 403 }) }, "goal", "test", signal),
    /403/
  );
  await assert.rejects(
    requestAI({ fetch: async () => answer(" ") }, "notes", "test", signal),
    /Empty/
  );
  await assert.rejects(requestAI({ fetch: async () => answer("bad") }, "stories", "test", signal));
});

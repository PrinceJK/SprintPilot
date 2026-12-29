import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { browser } from "./edge.mjs";

const production = "https://sprint-pilot-mauve.vercel.app/";

// Exercise the same revision marker and client-rendered UI on the CI build and live site.
export async function assertRelease(page, expected) {
  const revision = await page.run(`document.querySelector('meta[name="sprintpilot-revision"]')?.content`);
  assert.equal(revision, expected, "The page is serving a different commit");
  await page.wait(
    `document.title === "SprintPilot" && !!document.querySelector(".hero") &&
     !!document.querySelector('button[data-act="plan:stories"]')`
  );
}

async function checkProduction(expected) {
  assert.match(expected ?? "", /^[0-9a-f]{40}$/, "Provide the full Git commit SHA to verify");
  const page = await browser();
  try {
    await page.send("Network.setCacheDisabled", { cacheDisabled: true });
    // Promotion and propagation may still be in progress after both CI jobs finish.
    const deadline = Date.now() + 7 * 60_000;
    for (;;) {
      try {
        const response = await page.send("Page.navigate", { url: production });
        if (response.errorText) throw Error(response.errorText);
        await page.wait(
          'document.readyState === "complete" && location.href === ' + JSON.stringify(production)
        );
        await assertRelease(page, expected);
        console.log(production + " loaded the sprint overview for " + expected);
        return;
      } catch (error) {
        if (Date.now() >= deadline) throw error;
        console.log("Waiting for production. " + error.message.split("\n")[0]);
        await sleep(15_000);
      }
    }
  } finally {
    await page.close();
  }
}

if (import.meta.main) await checkProduction(process.argv[2] ?? process.env.GITHUB_SHA);

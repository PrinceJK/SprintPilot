import { url } from "./server.mjs";
async function intercept({ listeners, send }) {
  listeners["Fetch.requestPaused"] = async ({ requestId, request }) => {
    try {
      if (request.url.startsWith("https://sprintpilot.test/")) {
        const res = await fetch(request.url.replace("https://sprintpilot.test/", url), {
          signal: AbortSignal.timeout(5000),
        });
        const body = Buffer.from(await res.arrayBuffer()).toString("base64");
        await send("Fetch.fulfillRequest", {
          requestId,
          responseCode: res.status,
          body,
          responseHeaders: [
            {
              name: "Content-Type",
              value: res.headers.get("content-type") || "application/octet-stream",
            },
          ],
        });
      } else await send("Fetch.failRequest", { requestId, errorReason: "InternetDisconnected" });
    } catch (e) {
      console.error(request.url, e.message);
      await send("Fetch.failRequest", { requestId, errorReason: "Failed" });
    }
  };
  await send("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
}

export async function openWorkspace() {
  const { browser } = await import("./edge.mjs");
  for (let attempt = 1; ; attempt++) {
    let b;
    try {
      b = await browser();
      await intercept(b);
      await new Promise((resolve) => setTimeout(resolve, 350));
      await b.send("Page.navigate", { url: "https://sprintpilot.test/" });
      await b.wait("!!document.querySelector('.hero')");
      return b;
    } catch (err) {
      await b?.close();
      const startupTimeout = /^Timeout (Runtime\.enable|Page\.enable|Page\.navigate)$/.test(err.message);
      if (attempt >= 3 || !startupTimeout) throw err;
      console.log("Retrying browser startup with a fresh test profile");
    }
  }
}

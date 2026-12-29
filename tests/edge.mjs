import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { setTimeout as sleep } from "node:timers/promises";

export async function browser() {
  mkdirSync("test-results", { recursive: true });
  const profile = mkdtempSync(join(tmpdir(), "sprintpilot-test-"));
  const executable =
    process.env.BROWSER_PATH ||
    [
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
      "/usr/bin/google-chrome",
      "/usr/bin/chromium",
    ].find(existsSync);
  if (!executable) throw Error("Set BROWSER_PATH to a Chromium browser");
  const child = spawn(
    executable,
    [
      "--headless",
      "--no-first-run",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
      "--disable-component-update",
      "--disable-sync",
      "--no-default-browser-check",
      "--disable-background-networking",
      "--disable-gpu",
      "--disable-crash-reporter",
      "--disable-breakpad",
      "--user-data-dir=" + profile,
      "--remote-debugging-port=0",
      "about:blank",
    ],
    { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] }
  );
  const log = [];
  child.stderr.on("data", (d) => {
    log.push(String(d));
    if (process.env.SP_DEBUG) console.log(String(d).slice(0, 300));
  });
  try {
    let port;
    for (let i = 0; i < 120; i++) {
      port = log.join("").match(/DevTools listening on ws:\/\/127.0.0.1:(\d+)/)?.[1];
      if (port || child.exitCode !== null) break;
      await sleep(100);
    }
    if (!port)
      throw Error("Could not start browser " + child.exitCode + " " + log.join("").slice(-600));
    const pages = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
    const page =
      pages.find((p) => p.type === "page" && p.url === "about:blank") ??
      pages.find((p) => p.type === "page");
    if (process.env.SP_DEBUG) console.log("page", page.url);
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await once(ws, "open");
    let serial = 0;
    const callbacks = new Map(),
      errors = [];
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++serial;
        if (process.env.SP_DEBUG && id < 14) console.log("CDP", method);
        const timer = setTimeout(() => {
          callbacks.delete(id);
          reject(Error("Timeout " + method));
        }, 12000);
        callbacks.set(id, (msg) => {
          clearTimeout(timer);
          msg.error ? reject(Error(JSON.stringify(msg.error))) : resolve(msg.result);
        });
        ws.send(JSON.stringify({ method, id, params }));
      });
    }
    const listeners = {};
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (process.env.SP_DEBUG && serial < 14) console.log("received", msg.method || msg.id);
      if (msg.id) {
        callbacks.get(msg.id)?.(msg);
        callbacks.delete(msg.id);
      }
      if (msg.method === "Runtime.exceptionThrown")
        errors.push(msg.params.exceptionDetails.exception?.description || "uncaught");
      if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error")
        errors.push(msg.params.args.map((a) => a.value || a.description).join(" "));
      listeners[msg.method]?.(msg.params);
    };
    await send("Runtime.enable");
    await send("Page.enable");
    await send("Network.enable");
    const run = async (expression) => {
      const r = await send("Runtime.evaluate", {
        expression,
        returnByValue: true,
        awaitPromise: true,
        userGesture: true,
      });
      if (r.exceptionDetails)
        throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    };
    async function wait(expression) {
      for (let i = 0; i < 120; i++) {
        if (await run(expression)) return;
        await sleep(65);
      }
      throw Error(
        "Timeout waiting for " +
          expression +
          " " +
          (await run("document.body?.innerText.slice(-350)")) +
          " " +
          errors.join(";")
      );
    }
    async function close() {
      await send("Browser.close").catch(() => {});
      ws.close();
      if (child.exitCode === null) await Promise.race([once(child, "exit"), sleep(1000)]);
      if (child.exitCode === null) child.kill();
    }
    return { run, send, wait, close, errors, listeners };
  } catch (error) {
    child.kill();
    console.error(log.join("").slice(-800));
    throw error;
  }
}

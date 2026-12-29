import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
export const url = "http://127.0.0.1:4175/";
export async function server() {
  const child = spawn(
    process.execPath,
    [require.resolve("next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", "4175"],
    { windowsHide: true, stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } }
  );
  child.unref();
  process.on("exit", () => child.kill());
  for (let i = 0; i < 70 && child.exitCode === null; i++) {
    await sleep(250);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2500) });
      if (response.ok && (await response.text()).includes("SprintPilot")) return () => child.kill();
    } catch {}
  }
  child.kill();
  throw Error("Next.js production server did not start");
}

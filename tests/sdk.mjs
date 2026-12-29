// Check the installed npm package, without sign-in, credentials or a billable prompt.
import assert from "node:assert/strict";
import { loadClient } from "../lib/sdk.ts";
import { AiConnect } from "@tensorpass/aiconnect";
const client = await loadClient();
assert.ok(client instanceof AiConnect);
assert.equal(await loadClient(), client);
for (const method of [
  "subscribe",
  "connect",
  "disconnect",
  "fetch",
  "signIn",
  "cancelSignIn",
  "handOverToApp",
]) {
  assert.equal(typeof client[method], "function", method);
}
assert.ok(client.webAccounts.includes("openrouter"));
assert.equal(
  client.webAccounts.includes("tensorpass"),
  !!process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY
);
console.log("Installed TensorPass AI Connect client initialized. No provider request was sent.");

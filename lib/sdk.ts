// Load only in the browser. Reuse the client across React strict mode remounts.
import type { AiConnect } from "@tensorpass/aiconnect";
let session: Promise<AiConnect> | undefined;
export function loadClient() {
  session ??= import("@tensorpass/aiconnect")
    .then(
      ({ AiConnect }) =>
        new AiConnect({ siteKey: process.env.NEXT_PUBLIC_TENSORPASS_SITE_KEY || undefined })
    )
    .catch((error) => {
      session = undefined;
      throw error;
    });
  return session;
}

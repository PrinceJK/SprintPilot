# SprintPilot

Plan a sprint from a short requirement, review AI suggestions before they enter the backlog, and draft release notes from completed work.

[Open SprintPilot](https://sprint-pilot-mauve.vercel.app/) · [Watch the live AI demo (66 seconds)](docs/SprintPilot-Live.mp4) · [Read the mobile onboarding assessment](PRODUCT.md) · [Try the sample sprint](#one-minute-walkthrough)

![Atlas Mobile sprint with 13 of 26 points complete and two stories waiting on dependencies](docs/sprint-overview.png)

## What to look for

In the sample checkout sprint, SP-126 needs a saved payment method before the team can finish the payment error flow. Move SP-124 to **Done**. The dependency warning clears, the sprint total updates and the completed story appears in the release notes.

**[Live AI planning demo (66 seconds)](docs/SprintPilot-Live.mp4)** · In this recorded workspace, Sprint 12 is already 35 points over capacity. A PM asks to show shoppers an estimated delivery date before payment. TensorPass AI Connect returns a three-point story. The PM adds a check for shipping address changes. The PM saves SP-140 to the unscheduled backlog and verifies it with the filter.

The video uses screen captures from the connected browser session. It includes close-ups, captions and cursor highlights. Pauses and the provider wait are shortened. The story ID and estimates reflect that session.

**[Local template walkthrough (78 seconds)](docs/SprintPilot.mp4)** · Follow a payment retry story from a resumed requirement into the sprint, then check that the exported release notes cover only finished work. This walkthrough works without an AI account.

For an AI draft, connect an account through TensorPass, enter a requirement and choose **Generate**. Review the result, change the acceptance criteria and decide whether to add it to the sprint. Cancelling leaves the backlog unchanged.

## Local setup

Use Node.js 22.18 or later and npm. The application uses the Next.js App Router, React, strict TypeScript, Tailwind CSS and the TensorPass AI Connect client.

```sh
npm ci
npm run verify:sdk
npm run build
npm start
```

Open [SprintPilot](http://127.0.0.1:4173). For development use `npm run dev`. The generated production build lives in `.next`. Deploy as a Next.js project with the standard build settings.

### TensorPass

The browser creates a single [AiConnect](https://tensorpass.app/docs/reference/core/client) client and subscribes to connection changes. The planner submits non-streaming Chat Completions via `client.fetch`. The URL selects the SDK protocol. No developer AI key is used. Use a non-confidential example because the chosen provider receives your requirement or the listed story titles plus drafting instructions. Usage charges may apply.

Use a [public site key](https://tensorpass.app/docs/quickstart/site-key) for TensorPass sign-in. Copy `.env.example` to `.env.local`, set `NEXT_PUBLIC_TENSORPASS_SITE_KEY` and rebuild. Without a site key the connect dialog offers AI Wallet and OpenRouter. This prototype requires a connection before generation.

The npm build bundles `@tensorpass/aiconnect@0.1.30`. Use `npm run verify:sdk` to check the installed client without sending a prompt.

## One-minute walkthrough

1. In **Plan with AI**, choose **Use example**, then **Use template**. Each line becomes an editable story, up to six. This path runs locally.
2. Keep one story, edit the acceptance criteria, and add it to the sprint. Check the new point total.
3. Open **Backlog** to compare RICE scores. Reach is monthly users, impact is a multiplier, confidence is a percentage and effort is person-months. Points measure sprint capacity separately.
4. On **Sprint board** move SP-124 to Done. SP-126 loses its dependency warning. Drag cards or use their status menus.
5. Open **Release notes**. Only completed stories in the sprint are included. Edited notes persist until rebuilt. Export the workspace from **Settings**.

Press N to add a story, P to plan or Escape to dismiss a dialog. If sign-in opens another browser, **Copy requirement** lets you take your text with you. **Resume draft** restores the requirement when you return to the original browser. The app saves one workspace and the last unfinished requirement in the browser. Different devices, profiles and origins have separate storage. JSON exports include workspace data and notes but exclude the requirement and AI credentials. There is no cloud sync, analytics or shared team account.

## Vercel delivery

Vercel creates previews for branches through its GitHub integration. On `main`, Vercel builds the production candidate while [GitHub Actions](https://github.com/PrinceJK/SprintPilot/actions/workflows/ci.yml) runs **Tests** and **Build**. Both jobs are blocking checks under **Project Settings → Build and Deployment → Deployment Checks**. Keep automatic domain assignment enabled and the job names in sync with the Vercel settings.

After both checks pass, **Verify Vercel production** waits up to seven minutes for [the public app](https://sprint-pilot-mauve.vercel.app/) to serve the expected commit and render the sprint overview in Chrome. The page reads its revision from Vercel’s `VERCEL_GIT_COMMIT_SHA` at build time. Leave this verification job out of the blocking checks because it runs after promotion.

If verification fails, compare the current production deployment with the commit in Actions. Check the Vercel deployment logs and system environment variables, then rerun the failed job. A failed verification does not roll back a release automatically. No Vercel access token or separate deployment hook is needed.

## Verification

- `npm test` checks TypeScript and the planning, import and request logic.
- `npm run test:e2e` starts the production build on port 4175. It needs an installed Edge or Chrome browser. Set `BROWSER_PATH` to override detection. The runner uses an isolated browser profile, serves actual Next.js responses at a test origin, blocks external traffic and saves screenshots under `test-results/`. It initializes the bundled SDK without an extension and then with a test wallet. The test wallet handles chat requests locally, including cancellation, invalid output, review and disconnect checks. No provider account is used.
- `npm run demo` records the local template walkthrough using the production build to `SprintPilot.mp4` after `npm run build`. It requires the same browser harness and FFmpeg with libass and libx264. The script drives the browser with mouse and keyboard input, checks the downloaded notes against the app and renders the cursor and click highlights from the recorded input events. The video uses one continuous take with playback slowed for readability. Temporary captures and downloads stay in `test-results/`.
- For a live acceptance check, open the app in a regular browser. Type a test requirement, connect an account and return to the planner. Confirm the requirement survived before choosing Generate. Review and edit a draft, then save it once. Test stopping a second generation, reloading and disconnecting. Repeat on a phone to verify the handoff.

Independent application prototype by John Kehinde, developed with AI assistance. SprintPilot is not affiliated with TensorPass.

# SprintPilot

> **Original prototype.** This branch preserves the browser-based version for comparison. The [Next.js application and walkthrough](https://github.com/PrinceJK/SprintPilot/tree/docs/reviewer-walkthrough) are under review in [the open pull requests](https://github.com/PrinceJK/SprintPilot/pulls). The setup instructions below apply to this prototype.

SprintPilot helps a product manager turn a requirement into a reviewed story and follow it through delivery. It runs in the browser and starts with a fictional mobile checkout sprint. No server database or shared team account is required.

## Try it in one minute

Run `npm install` and `npm run preview`, then open `dist/index.html` in Chrome. Select **Plan with AI → Use example → Use template**. Edit the acceptance criteria, select a draft, then add it to the sprint. Open **Sprint board** and move SP-124 to Done. SP-126 loses its dependency warning. Open **Release notes** to see the change.

This offline path uses deterministic templates, one story per line, up to six lines. It never simulates a live AI response. Press N to add a story or P to open the planner.

## How the integration works

The web build instantiates [AiConnect](https://tensorpass.app/docs/reference/core/client) on page load so the SDK can resume an approved session and process sign-in returns. Connect AI opens the wallet or web sign-in choices. When an account is connected, Generate sends a non-streaming Chat Completions request through `client.fetch`. The URL identifies the SDK protocol. SprintPilot does not call a provider with a developer API key.

Only the entered requirements, sprint titles or completed titles are sent to the connected provider along with the relevant instructions. The client checks the story response shape and escapes rendered text. A timeout, cancellation or invalid response leaves the backlog intact. Review is required before any AI output changes the workspace. The app stores stories, notes and the last brief in browser local storage. Export JSON in Settings for a backup. Browser profiles, devices and origins do not share this data. Avoid confidential input. AI providers may charge for usage.

## Run a hosted test

Use a current Node.js release (development used Node 26), npm and Chrome. The source uses browser JavaScript and CSS. The build embeds Lucide icons and bundles the pinned TensorPass package for web use.

```sh
npm install
npm run build
npm test
npm start
```

Visit http://127.0.0.1:4173. Run tests with installed Google Chrome. Set CHROME_CHANNEL to msedge to use Edge. Run `node demo.cjs walkthrough.mp4` with FFmpeg available to recreate the silent offline walkthrough.

The optional `npm run preview` command generates a portable HTML preview. When served over HTTP it resolves the SDK via esm.sh. The file version disables sign-in. Use the bundled build for deployment.

## Deployment and verification

1. Import this project root into Vercel. The included configuration builds to `dist`. Use a stable HTTPS domain for account sign-in.
2. Register the domain using [TensorPass site keys](https://tensorpass.app/docs/quickstart/site-key). Set the public TENSORPASS_SITE_KEY in the build environment and redeploy. Never substitute a personal AI credential. Without the key the integration offers AI Wallet and OpenRouter only.
3. Connect a test account and submit a non-sensitive example. Verify a provider-generated draft, edit it, then add it. Test cancellation, reload, disconnect and return from a phone browser. Check usage terms before generating.
4. Share the live URL and source only after that check. The Chrome tests use an isolated fake SDK for the provider flow. The production npm build and live authentication still require verification in a network-enabled environment.

## Product decisions

Reach is monthly users, impact is a multiplier, confidence is a percentage and effort is measured in person-months. Story points are used separately for capacity. Dependencies block by warning and are checked for cycles. Release notes reflect completed stories until edited, then preserve manual edits until Rebuild. The project and sprint can be renamed in Settings. The sample owner list is fixed. There is one workspace and one sprint, with no cloud sync, live team collaboration or analytics.

See [the mobile onboarding assessment](PRODUCT.md) for the proposed experiment. This independent prototype was developed with AI assistance. It is not affiliated with TensorPass.

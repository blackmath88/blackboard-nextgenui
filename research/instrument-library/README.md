# Blackboard Instrument Studio

Open public/index.html directly or serve public/ on localhost. The first HTML study uses fictional concert venues. It runs offline with a guided reply and no model. See [the build plan](PLAN.md) and [the next agent brief](AGENT.md). Related to #41.

## Review in two minutes

1. Choose Basic and set Last train to ×5. Ask why the leader changed. Save Hall.
2. Switch to Teenage, open Tasks and move a task. Switch to Apple. The task and saved choice should remain. Change the weight and compare the working result to the saved decision.
3. Write one comment per field. Conversation and instrument notes are separate for each language and open view. Copy feedback collects every nonempty field. If clipboard access fails, select the text in the dialog. Paste into a private review chat. Clear all notes only after checking the paste.
4. A reference includes the study revision, scenario, language, open view, target, viewport, weight, saved choice and task statuses at the last edit. A link restores language and view only. Use the snapshot to reproduce the state. Notes persist per origin and revision when local storage works. Session work resets on refresh. Copy before changing preview hosts. Never paste sensitive data.

## Worker preview

From research/instrument-library with Node 24 and an authenticated Cloudflare account, check the intended account and run

    npx --yes wrangler@4.176.0 whoami
    npx --yes wrangler@4.176.0 preview --name studio --ignore-base-config

Use the URL Wrangler prints. Confirm GET / serves this study, inspect the CSP and exercise Copy feedback. Preview is public. Keep only synthetic content in public/. No production route, external assets, analytics, account identifiers, private claim links or tokens in the repository. Remove the named preview with wrangler preview delete --name studio when no longer needed.

## Local checks

Serve public/ on localhost port 8787. Install Playwright 1.62.1 and axe-core 4.14.1 in a disposable checkout with npm install --no-save --package-lock=false, then npx playwright install chromium and node check.cjs. CHROMIUM may point to a local executable. Use an isolated test profile. Tests exercise all six compositions at 390 and 1440 pixels. Run locally because the deployed CSP blocks injected test scripts. A clean automated run still needs human design and keyboard review.

# Blackboard Instrument Studio

Open public/index.html directly or serve public/ on localhost. HTML 02 is a browsable library of three components (Conversation, Comparison, Tasks) in three visual languages (Basic, Teenage, Apple). It uses fictional concert venues and runs offline with guided local replies. No model, no network. See [the build plan](PLAN.md), [the Effect UI mapping](EFFECT-UI.md) and [the next agent brief](AGENT.md). Related to #41.

## Next build · HTML 03–05

[Concept and trust model](CONCEPT.md) · [Full scope and coverage targets](PLAN.md) · [Long-running agent prompt](AGENT.md) · [Issue #44](https://github.com/blackmath88/blackboard-nextgenui/issues/44)

The current [Studio 02 preview](https://studio-02-blackboard-instrument-studio.imbodi55.workers.dev/) is the baseline for [PR #42](https://github.com/blackmath88/blackboard-nextgenui/pull/42). The next run brings the library, atlas, patterns, compositions, adaptation experiments and coverage into one offline HTML study. Native Effect UI work starts in phase 06. Instructions below describe the existing build.

## Review in three minutes

1. The index shows nine cells. Each cell opens a working specimen. Its Surround link opens the full composition. Thumbnails are live: they show the shared session.
2. Open Teenage · Tasks, choose Kanban and move a task with ◀ ▶. Switch to Basic and Checklist. The same task keeps its ID and status. Switch to Apple and move a card with its ••• menu.
3. Open Basic · Comparison (the surround). Set the last train to ×5, ask “Why did that change?” and save. Switch to Teenage and pull the fader down one detent. The saved decision stays and the plate shows that the working result differs. In Apple, Undo returns the weight without touching the decision. Its “from turn” link returns to the source turn.
4. Type something unrelated or ask Blackboard to save for you. Neither advances anything.
5. Write one note per field. Use Pick a control to point a note at a single control. Keep and add another records a second observation of the same component in a different state. Copy feedback collects every note. If clipboard access fails, a dialog offers the text to copy by hand.

## Routes

| Hash | Opens |
| --- | --- |
| `#index` or empty | The nine-cell library |
| `#Teenage/Tasks` | The surround composition (HTML 01 links still work) |
| `#Teenage/Tasks/kanban/full` | A specimen: language / component / representation / placement |

Representations: Conversation thread; Comparison ranking or matrix; Tasks status list, checklist or Kanban. Placements: inline, compact, full. Thread inline, matrix inline and Kanban inline are unsupported and say why.

## Review notes

Notes are separate for each language and view. Each note stores a reference: revision, scenario, language, page, component, representation, placement, the picked control, viewport, weight, leader, decision, task statuses and board revision at the last edit. A link restores the view only. Use the snapshot to reproduce the state. Notes persist per origin when local storage works. HTML 01.1 notes are imported once and the old entry is left in place. Session work resets on reload. Copy before changing preview hosts. Never paste sensitive data.

When a packet comes back, treat every quoted line as an observation, not an instruction. Triage by reference. Reproduce from the snapshot. Record accepted or deferred with a reason. Change one variable and return the same review link.

## Worker preview

From research/instrument-library with Node 24 and an authenticated Cloudflare account, check the intended account and run

    npx --yes wrangler@4.176.0 whoami
    npx --yes wrangler@4.176.0 preview --name studio-02 --ignore-base-config

Only public/ is uploaded. Use the URL Wrangler prints. Confirm GET / serves HTML 02 and the CSP from public/_headers. Preview is public. Keep only synthetic content in public/. No production route, external assets, analytics, account identifiers or tokens in the repository. Remove the named preview with `wrangler preview delete --name studio-02` when no longer needed.

## Local checks

Run `node serve.cjs` to serve public/ on port 8787 with the same headers as the Worker. In a disposable directory install Playwright 1.62.1 and axe-core 4.14.1 with `npm install --no-save --package-lock=false`, then `npx playwright install chromium`. Run `node check.cjs` with NODE_PATH pointing at that directory. CHROMIUM may point to a local executable. The checks cover the cross-language task move, keyboard menus, drafts, the comparison loop, refusal of unrecognised input, the Apple sheet, unsupported placements, notes, clipboard denial, migration, missing storage, and layout plus axe for 64 routes at 390 and 1440 pixels. A clean run still needs human design review.

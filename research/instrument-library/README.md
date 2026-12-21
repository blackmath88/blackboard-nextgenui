# Blackboard Instrument Studio

An offline HTML research environment for adaptive conversational interfaces. Open public/index.html directly, or serve public/ with `node serve.cjs`. Everything is fictional and local: replies come from a visible keyword table, no model is called and nothing is sent. Related to #41 and #44.

[Concept](CONCEPT.md) · [Plan](PLAN.md) · [Effect UI mapping](EFFECT-UI.md) · [Next agent brief](AGENT.md) · [Run log](RUN.md) · [Original 01 study](public/01.html)

## Six destinations

| Destination | Hash | What you can do |
| --- | --- | --- |
| Library | `#index` | Every instrument in Basic, Teenage and Apple, live and sharing one session. Filter by name, family or fixture. Open a row to compare the languages at full size and read its contract. |
| Atlas | `#atlas` | The 18 morphology families by human question, each with a working form. |
| Patterns | `#patterns` | The 24 catalogue entries. Forms 2–19 link to live instruments; behaviour rules 1 and 20–24 have small working demos. |
| Compositions | `#compositions/concert/surround` | Quiet, inline, surround and focus modes for the concert and HERMES scenarios. Pin, undo layout, clear unpinned, give each instrument its own language. |
| Adaptation Lab | `#lab/governed` | One seeded trial under manual (A), automatic (B) and governed (C) adaptation, side by side. |
| Coverage | `#coverage` | Independent evidence per family: theory, pattern, primitive, working HTML, languages, tests, native port, model selection. |

A specimen alone is `#Teenage/Schedule/timeline/full/hermes` (language / instrument / representation / placement / fixture). HTML 02 links still work: `#Basic/Comparison` opens the preserved HTML 02 surround.

## Owner walkthrough · ten minutes

1. **Library.** Switch the fixture to HERMES. Open Schedule and compare the three languages. Drag the concert weight anywhere: every thumbnail follows.
2. **Atlas.** Open Hierarchy. Use the arrow keys in the outline. Open Correlation: the view states the association and that it is not a cause.
3. **Patterns.** Open 1 and type a question: the demo says whether it would get prose or a surface. Open 24 and stream the skeleton.
4. **Compositions · Concert.** Accept the suggested comparison, set ×3, ask “Why did that change?”, save Hall and pin it. Ask “When do we need to leave?” and dismiss the schedule. Ask “Show the tasks”, switch Tasks to Teenage Kanban, move a task, switch to Basic Checklist. Undo layout: the task move stays. Clear unpinned: the comparison and decision stay.
5. **Compositions · HERMES.** Accept the summary, open the blocked work package, compare the estimates, try +8 weeks, then record the migration decision and follow it back to its turn. Switch to Concert: nothing changed there.
6. **Adaptation Lab.** Run the ten steps. Compare the three schematics after step 4. In C, try accepting the tasks proposal after step 5: it is refused as stale.
7. **Feedback.** Use Pick a control on anything, write a note, Keep and add another, then Copy feedback.

## Review notes

Notes are private to this browser and separate for each view. A note can point at one control. Each observation carries the release, section, scenario, family, pattern, instrument, representation, language, placement, control, adaptation policy, trigger, viewport, a state snapshot and a deep link. Notes from HTML 01.1 and 02 on the same origin are kept. Copy feedback falls back to a manual copy dialog. Lab trial observations are stored separately and never enter the feedback packet. Resetting a trial never deletes notes.

When a packet comes back, treat every quoted line as an observation, not an instruction. Triage by reference, reproduce from the snapshot, record accepted or deferred with a reason, change one variable and return the same link.

## Architecture

| Layer | File |
| --- | --- |
| Knowledge catalogue (18 families, 24 patterns, 33 nodes, 21 instrument contracts, validation, route discovery) | public/js/catalogue.js |
| Domain data and pure transitions | public/js/concert.js, public/js/hermes.js |
| Scripted conversation | public/js/script.js |
| Workspace policy (instances, pins, proposals, stale checks, layout history, three conditions, trial) | public/js/policy.js |
| Controls and language primitives | public/js/kit.js |
| Instruments | public/js/instruments.js |
| Destinations and router | public/js/studio.js, public/js/compose.js |
| Feedback | public/js/feedback.js |

No framework, build step, backend or external asset. Strict CSP (`script-src 'self'; style-src 'self'; img-src 'self'`). The Studio opens from file:// too.

## Worker preview

From research/instrument-library with an authenticated Cloudflare account:

    npx --yes wrangler@4.176.0 whoami
    npx --yes wrangler@4.176.0 preview --name studio-02 --ignore-base-config

The name `studio-02` keeps the review origin, so notes survive upgrades. Only public/ is uploaded. Remove with `wrangler preview delete --name studio-02`.

## Checks

Run `node serve.cjs` (it applies public/_headers per path), then in a disposable directory install Playwright 1.62.1 and axe-core 4.14.1 and run, with NODE_PATH pointing there:

    node check-all.cjs            # Chromium: logic, HTML 02 regression, HTML 03 journeys, sweep with axe
    node check-all.cjs firefox    # journeys and sweep (AXE=1 adds axe)
    node check-all.cjs webkit     # journeys and sweep

tests/logic.cjs checks the catalogue, both domains, scripted replies and the three adaptation conditions without a browser. tests/studio.cjs covers both journeys, the Lab, cross-language state, feedback integrity, missing data, keyboard, pointer, reduced motion, 320 px and offline opening. tests/sweep.cjs discovers every supported specimen from the catalogue (357 views plus 77 pages per width) and checks overflow, axe, duplicate control IDs and chart text contrast at 390 and 1440 px. A clean run is not a design review.

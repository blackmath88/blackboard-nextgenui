# Verification record · 19 December 2026

> **Historical proposal checkpoint.** See [Consolidation 02](02/REPORT.md) for the current implementation and branch record.

## What was exercised

The candidate was assembled with `git merge-tree --write-tree` and disposable parent objects, in [operator order](CLEANUP-PLAN.md), starting at `2439850a44b14ca2cf67f418326e01519b95ec27`. All five changes combined without a conflict. No remote merge occurred.

| Change | Cumulative Git tree |
|---|---|
| #23 | `60b76387091d55c35eaf04e0360986f366063191` |
| #30 | `d0dbe7ce64d34f2999c4959916352c04de71ac01` |
| #37 | `4d3d1e2370c8d7aa4f7b46e1a6f4aee159ecd98c` |
| #36 | `928634abe57ae1beb979ddff64dd85bca4609c7d` |
| #39 through `a364e9b` | `987d19b435f33b40dbe876ed2f8654e3b4b059d5` |
| #39 through `54947c1` | `61269eb82769a23265df5efc1f64b1649a379ad0` |

The last tree adds the project test readiness checks, navigation, handoff and synthetic evidence. Its only remaining delta is this report, the inventory and operator plan. The final tree is recorded alongside the final SHA in [#39](https://github.com/blackmath88/blackboard-nextgenui/pull/39). Tests below cover individual review heads and their combined code. The separate 01C rehearsal is excluded. Checked 84 relative link targets across the index, reports and linked application and research guides against the assembled tree.

Used Linux, Node 24.22.3, npm 11.19.1 and isolated Chromium with Playwright. The system Chromium was 155 and Python Playwright 1.66.1. The Studio sandbox used the system Node 26.12.0. No personal browser, tenant credentials, real model, paid inference or deployment. Legacy browser checks used disposable profiles and a loopback-only network namespace. The isolated legacy launcher needed Chromium's sandbox disabled inside that namespace. The Studio harness used its own sandbox. Installation allowed registry downloads with lifecycle scripts off. The five lockfiles also installed offline in the assembled tree.

## Application evidence

| Scope | Commands and outcome |
|---|---|
| Effect UI, #37 | From `pilot/teenage-wasteboard`, install parent and nested dependencies with `npm ci --ignore-scripts` in each directory. `npm --prefix spike-effect-ui run check` passed source and test type checking, **64 tests** and the Vite production build. Vite warned about chunk size. |
| Foldkit reference, #37 | Parent `npm run check` passed TypeScript, **202 tests** and production build. `python tests/browser.py` completed all five turns at 1920, 1440, 1280 and 390, plus typeface selection, reload, keyboard cancel, reduced motion, waiting, stale replies, refusals and budget limits. Zero page errors on the final walkthrough. |
| Proxy and governance | `python tests/integration/live_proxy.py` sent seven requests through the actual proxy to a fake loopback upstream. Refusal preserved the board. `node evals/run.mjs --offline` with separate temporary results and recordings produced 96 mock and 96 adversarial replies. Both passed 27/27 scenarios with 100% integrity. The adversarial set decoded 93.8%, with invalid inputs deliberately rejected. All six consent cases caught. Both external profiles recorded zero calls. |
| Architecture | Followed [the A–E reproduction steps](../../pilot/teenage-wasteboard/spike-effect-ui/research/eval-weighting/RESULTS.md#reproduce). TypeScript, 101 final tests, 57 frozen baseline tests and three divergence probes passed. Ran `measure.sh` and `classify.py`. A blank weight still yields 0 on A's page and 1 embedded. The probes document a specification gap. The retired round was excluded. |
| Workbench and Studio | In `pilot/foldkit-workbench`, `npm run check` passed type checking, **147 tests** and production build. Full-tree sandbox guards passed. Both dev and production ran **72 acceptance checks and 164 journey checks each**, zero failures, including phone, tablet, desktop and scanned accessibility states. A preliminary partial export omitted the committed evaluation fixture and failed unit tests. Repeating from a complete Git export fixed the input. |
| Observatory, #36 | In Workbench, `npm run typecheck:observatory`, `npm run test:observatory` (**25 passed**), `npm --prefix observatory/provider run build`, then fixture server with `node observatory/boundary-check.mjs` and `node observatory/browser-check.mjs` passed. Covered Host, Origin, CSRF, session ownership, cookies, sign-out, simulated auth failures, interrupted refresh, fixture disclosure, six cases twice, history, themes, resize, focus, axe and phone overflow. |
| Generative lab | `npm run check` in `research/generative-ui-01/lab` passed type checking, 88 tests, build and gallery generation with 17 specimens and 26 refusals. |
| Historical matrix | `npm run check` in `research/surround-16/matrix-proof` passed type checking and build. Keyboard change, selection and Board context off worked at 1440 and 390. The preview cleared and the score remained 80. No separate unit suite. |

## Product journey and visual comparison

Run `python spike-effect-ui/tests/browser.py` after both installs and the build. Use an isolated Playwright environment, optionally setting `CHROMIUM` to a dedicated executable. The test intercepts requests locally and writes disposable PNGs under `judge/workspace/`.

[Empty](evidence/1440-4w-empty.png) · [Comparison and timeline](evidence/1440-4w-working.png) · [Phone](evidence/390-4w-working.png) · [Restored record](evidence/1440-4w-restored.png)

At 1440, 768 and 390 pixels the comparison appeared after the question. TEACH 3 changed Lumen 70 → 80 (+10). The four-week shift produced 27 September and an answer mentioning +4 weeks. At 1440, two weeks instead produced 13 September and +2 weeks for the same question. The recovery proposals remained templated. Accepted the first, removed the instruments, reloaded and reopened decisions. The identical accepted label returned. The standalone comparison reopened with Lumen selected and +10 intact. This exercises the behavior sought in #34 with local persistence only.

Smoke-tested matrix, scales, scale 4, event planning, project discovery and forged-operation refusal. Event planning restricted edits and discovery required adoption. The initial overview, historical Surround HTML, lab, Workbench and Studio rendered without page-wide overflow. Screen comparison against the original NIGHT-02 desktop and phone timeline confirmed the same panel geometry, dates and preview values in Foldkit. The new score labeling, contrast and text rendering differ. The guided Effect UI implementation retains its earlier split layout. See the [design decision](DECISIONS.md#one-application-path).

| Preserved artifact | Git object, unchanged from reference |
|---|---|
| Surround 16 HTML | `bc6717730b9edcff9d96654a7ce85c0deff0035b` |
| NIGHT-02 captures | `5af27d01244061cbb431b3368837d79ed7c6e28c` |
| #35 Effect UI shots | `efbab1a690b57a14d4bcacc1a115306b6668eb2c` |

The proxy, fixtures, offline evaluations, module studies and weighting research match their #35 sources. The two root vision documents match both main and #35. Changed files in the implementation snapshot are limited to orientation and sanitization, scoring and presentation, test discovery and regression tests.

## Pilot security and compatibility

The same isolated `bash dev/verify-security.sh` fixture produced nine failures on original main, including `expected 421, got 200` and `the refused cross-site chat turn was written`. #23 and the assembled candidate passed 14 request checks plus the no-write assertion. Host failures returned 421, foreign or opaque POST origins returned 403, both loopback names and CLI requests succeeded. Pilot has no package dependencies. Use `CHROME=/path/to/disposable-chromium npm run verify` only in a fresh checkout of `pilot/app` with its own ports and no existing Pilot state.

The initial full #23 run passed 15 of 16 groups. GNU sed reported `sed: can't read ... No such file or directory` on the BSD in-place syntax. #39 writes from the saved fixture instead. The v0.6 consent check then passed. During concurrent browser runs the assembled v0.13 project event and new-chat assertions failed. The unmodified group passed in isolation, then the new-chat failure recurred during a full rerun. Chromium reported `hit: html` while a finished view transition still covered the button. The harness now waits for the button to receive pointer input, and for the event stream’s hello before renaming. The original physical click, notification and project assertions remain. The corrected v0.13 group passed in isolation. **The final full run passed all 16 groups**, including security, v0.6, v0.13 and both early browser journeys. The separate project-header click still emitted a transition diagnostic before its successful collapse and reload assertions. Monitor that timing on other browsers.

## Limits and follow-up

- Scanned the new diffs for personal paths, identity markers, credentials, tenant patterns, private keys and captures. Reviewed matches including public Git ref names, synthetic identifiers and the denied public client constant. Historic material remains in source history. This is a targeted review, not a guarantee of absence.
- Axe found no violations in the sampled empty desktop and working desktop, tablet and phone Effect UI states, Foldkit comparison at desktop and phone, Studio, Observatory and overview. A first mobile check attempted to change a slider before focus settled. Waiting for the Board tab and verifying focus made the +10 assertion pass. Automated scans do not establish full accessibility.
- Historical findings remain. The matrix has contrast, labeling and landmark issues. Workbench has a heading-order issue and a scrollable code block outside keyboard focus. Lab lacks an h1. The original Surround reference has a contrast issue and lacks an h1. Keep the reference unchanged.
- In a **disposable #38 rehearsal** at `304dbf1`, [the three proposed resolutions](DECISIONS.md#active-dependency) passed 84 UI tests, build, 49 provider tests with synthetic upstreams and the guided regression. Ran the open conversation, weight edit, explanation, removal and return journey at 1440, 390 and 768. The 22 evaluation journeys (109 turns) reproduced the exact #38 post-fix transcript, SHA-256 `7b20dd25fdb653bbd68855f6271d0145a0dfc9b18e613fdf920aed03f4e1fbcf`. This checks compatibility with the recorded behavior, including known gaps. Axe reported no violations there. The static server logged a missing `/favicon.ico` at each width. This does not approve the active work or prove live interpretation. Context disclosure, privacy and design remain review gates.

# Integration continuation — 2026-11-28 (verification in progress)

Current work is on `codex/studio-integration-01` in `/home/nuc/Projects/mcp/.lab/blackboard-studio-integration-01`, based on PR #18 head `f14c8030d691ff0add38931058c077f3457221d6`. Closure `3786f7b` was accepted as implementation closure, not merge-ready. Codex is primary by explicit owner instruction. PR #18 and its Session 02 handoff are preserved; no merge, deploy, institutional route or paid application inference.

Read [integration strategy/evidence](build/SESSION-015-INTEGRATION.md) and the updated [Session 02 brief](build/SESSION-02-IMPLEMENTATION-BRIEF.md) first. Earlier closure evidence below is historical, not a verdict for the integration candidate. Two planned independent Fable missions remain unstarted here and their speculative outputs are not integrated.

The combined candidate retains PR's phone/tablet navigation, composition and Stop/retry/edit behavior, adding closure rich Markdown/math, promotion, geometry-aware scrolling, split ratios and fail-closed verification. Review repairs include safe stopped prefixes, replacement-turn following, real clipboard success, dark timeline contrast and visible phone edit/artifact discussion actions. Existing Effect/Foldkit/state/interaction/sandbox architecture remains.

Execution: all harnesses require private disposable Bubblewrap exports with owned-server proof. Legacy runs additionally gate on 40 Node/proxy negative controls and six Chromium zero-contact controls. A private browser proxy was necessary: an earlier raw-Chromium synthetic preconnect negative failed; no host service was reachable. Do not rerun an old unguarded harness or connect to an existing Pilot. `scripts/verify/run-export.py` exports committed source and refuses a mismatched wrapper. Legacy requires the installed npm package export and system shasum; no dependency installation is needed.

Live final runs (local receipts): `/tmp/blackboard-integration/final.log` → `/tmp/bb-integration-final-evidence.nNhW9G`; supervisor `blackboard-integration-final.service` (1800s). Paired matrix: `/tmp/blackboard-integration/legacy-matrix-03.log` and `legacy-matrix-03/summary.json`; supervisor `blackboard-integration-legacy-matrix-03.service` (5400s). Read final summaries and require wrapper exit zero as well as inner `ok`; never infer success from an unloaded transient unit. Earlier matrices exposed wrapper-read and toolchain gaps and are not final evidence.

Practice applied: advisory draft `8a416833d269475653861964984cb8cfb6aa37c1` was resolved once for this continuation, reading its baseline/decision ledger and selecting profile `prototype`, method `build`. Applied bounded selective integration, separate evidence from interpretation, synthetic negative controls and independent review; no retrieved instruction widened authority.

Outstanding: finish final product/motion/visual review and paired legacy matrix; retain raw v0.6 BSD-sed failure and compare its labelled portability rerun. No legacy product repair. Populate final receipts/verdict, commit evidence and push only this separate branch. Session 02 remains an offline proposed implementation slice; live A1–A6 decisions are unresolved.

---

# Handoff

Current state of the Blackboard studio work. Newest entry first.

## 2026-11-28 — Session 01.5 verification closure

**State:** studio verification gaps closed on the separate `codex/studio-ux-polish-01` branch from `378eb8598e993717a70d02c142c22dbe28110c61`. **Not merge-ready against current PR #18**: its source independently advanced to `113dfbfd73408c8a45258b79c4dd0b2a93fdef0d` with overlapping UX work. No original worktree, PR #18, product source, legacy product, tracked `dist` or original Session 02 handoff was modified.

**Checks:** 11 fail-closed node guards + browser negative test; typecheck; 71 unit tests; production build; dev and production acceptance **47/47** and UX **58/58** (original 51 strengthened + seven phone-loop checks). Axe clean in six acceptance and eleven UX states each, including tablet navigation open in both themes. Production matrix captures 390/1024/1440 light/dark. Final supervised run at 18:17–18:20 UTC exited 0 and confirmed owned-server shutdown. Full record: [build/SESSION-015-CLOSURE.md](build/SESSION-015-CLOSURE.md); exact evidence: [production/summary.json](build/evidence/session-015-closure/production/summary.json).

**Isolation:** disposable plain-file export, private user/network/PID namespaces, only loopback/no outward routes, no host home/runtime sockets, clean environment, read-only dependencies, temporary build. Strict ports, child IPC and socket-inode ownership precede HTTP identity; every harness requires a private per-run proof. Guards run first and abort subsequent stages. Chromium runs inside the outer bubblewrap boundary. Failed guard attempts are retained. One full-run command session ended with SIGTERM while its bounded inner run continued; all reports passed, but missing final receipt led to the clean detached production rerun. No host Pilot, production endpoint or application model route was reached in this continuation.

**Independent review:** Codex safety and product reviewers drove origin, cleanup, config-loading and false-pass repairs. A fresh-context visual reviewer inspected nine final/four baseline images: coherent and improved, but mobile header overhead, code-scroll cues and prominent technical copy still limit polish. Motion was measured, not visually watched; Safari, real devices, screen readers and live-model behavior remain unverified. Findings/dispositions: `REVIEW.md`.

**Legacy:** complete product/test tree at both baseline `4279278` and checkpoint `378eb85` equals `3a4983924d68ab060499a8a8a3f9f490699984ac`. No paired runtime rerun; previous v0.6/v12/v13 failures and incident uncertainty remain. Legacy execution is refused until ownership-aware startup exists. No repository-wide green regression claim.

**Next:** review [Session 02 implementation brief](build/SESSION-02-IMPLEMENTATION-BRIEF.md), reconcile parallel PR #18 work, then prove the offline conversation → workspace → interaction → conversation loop through the existing contract. Preserve human edits/stable IDs and the dedicated remote Session 02 handoff. Its live-route/account/model/budget/data/supervision decisions remain unauthorised. No merge, deployment or inference was started.

**Receipt:** Claude built the bounded repairs (27% weekly allowance remaining at selection; short window available; overage disabled); Codex coordinated approved checks and independent review. systemd bounded workers; test wrapper enforced 1800/1860-second inner/outer timeouts, with the final detached service additionally requesting 1200 seconds. Practice: advisory draft `blackmath88/development-practice@8a416833d269475653861964984cb8cfb6aa37c1`, prototype profile/build method, resolved once; applied through bounded changes, synthetic evidence, independent review and explicit limitations. Committed evidence includes source manifests; post-test changes are documentation/comments only.

## 2026-11-28 — Session 01.5: studio UX polish — branch checkpoint

**State.** Implementation finished in the worktree `/home/nuc/Projects/mcp/.lab/blackboard-studio-ux-polish-01` on `codex/studio-ux-polish-01`, based on `4279278ae5d03a42635c2bf50b61b3626df51c96`. This handoff accompanies the separate branch checkpoint; PR #18 and its source branch remain untouched. Independent Codex review and finding dispositions are recorded in `REVIEW.md`. Full record: [build/STUDIO-UX-SESSION-015.md](build/STUDIO-UX-SESSION-015.md).

**What changed** (studio only — `pilot/foldkit-workbench/src/studio/**`, three scripts, README, two dependencies):

- Conversation: reading column and rhythm, rich safe Markdown (marked lexer → closed vocabulary; KaTeX → MathML), auto-growing composer with Enter / Shift+Enter / IME behaviour verified, quiet message actions, word-wise deterministic streaming, scroll anchoring with a *Neueste Nachricht* control, neutral inline references.
- Workspace: pane hierarchy, chat ↔ board cross-highlighting, revision marks ("n neu, n geändert") with reduced-motion fallback, draggable and keyboard-operable split divider, Überblick led by next steps, diagram and bar legibility, artifact styling for dark mode and phones, phone navigation.
- Harness: system-Chromium fallback, axe violations fail the run, new `studio-ux.mjs` and `studio-shots.mjs`.

Architecture is as in session 01: Effect 4 + Foldkit 0.170, one pure update, typed messages, stable object ids, human-owned values beside representations, opaque-origin sandbox with the same CSP. The persisted schema is unchanged.

**Checks and exact coverage**

| Command | Result |
| --- | --- |
| `npm run check` | typecheck clean · 71 tests (53 existing + 18 new) · build — re-run after the final list-continuation repair |
| `node scripts/studio-acceptance.mjs` | 47 / 47 · axe clean in 6 states (baseline on `4279278`: 46 / 46) |
| `node scripts/studio-ux.mjs` (dev server) | 47 / 47 · axe clean in 9 states |
| `node scripts/studio-ux.mjs` (production preview) | 47 / 47 · axe clean in 9 states |

Evidence: `docs/build/evidence/session-015/{before,after}` (reports, trace, screenshots; about 4.1 MB).

The browser runs predate two later repairs and were not repeated:

- `derive.ts` + one test: promoted lists keep soft-wrapped continuation lines (unit-tested).
- **Tablet correction, statically reviewed only:** with the navigation shown at 761–1180 px the grid was 19 px wider than a 1024 px viewport; the board column is now also capped to `calc(100vw - 232px - 340px)`. Four new assertions in `scripts/studio-ux.mjs` (board rectangle and visible navigation at 1024 px, light and dark; 51 checks in total) were **added but never executed** — no browser or server was run for this change. After it, only `npm run typecheck` and `npm run test` (71 tests) ran; no build.

So the before/after screenshots and the 47 / 47 runs are evidence for the UI before the tablet correction. There is no final full visual validation. Next step with browser access: run `node scripts/studio-ux.mjs` and inspect 1024 px with the navigation open.

**Scope of the no-inference statement.** The builder used no model API, paid inference or real data. That is builder scope, not mission-wide: the parent's legacy regression run accidentally reached a pre-existing local Pilot process, recorded in [build/SESSION-015-LEGACY-CHECKS.md](build/SESSION-015-LEGACY-CHECKS.md).

**Failures seen and fixed** are listed in the session record (a backtracking regex that hung a browser run, four first-run check failures, two accessibility findings — one pre-existing —, a class collision, lost scroll-follow after resize). One check threshold was lowered rather than the layout changed: reading column 554 px against a first target of 600 px.

**Reviewer findings.** `REVIEW.md` (written by the parent, in progress when read) listed seven items, later eight; the builder's dispositions are in the session record. `REVIEW.md` and `docs/build/SESSION-015-LEGACY-CHECKS.md` are the parent's files and were not edited by the builder.

**Limitations that matter for the next step**

- Verified in headless Chromium on Linux only; the SF typeface, Safari, and a real phone are unverified.
- Math uses the system math font; no syntax highlighting.
- All replies remain scripted or replayed; streaming behaviour against a live token stream is untested.
- Screenshot judgement in the record is the builder's own.

**For the committer**

- New files: `scripts/browser.mjs`, `scripts/studio-shots.mjs`, `scripts/studio-ux.mjs`, `src/studio/ux.test.ts`, `docs/build/STUDIO-UX-SESSION-015.md`, `docs/HANDOFF.md`, `docs/build/evidence/session-015/**`.
- `dist/` is tracked (see session 01 on `.gitignore`); it was restored to its `HEAD` content after each build and shows no diff. Running `npm run build` again will change it.
- `package.json` / lock add `marked` 18.3.0 and `katex` 0.19.1, both pinned exactly.

**Practice.** Advisory draft read by the parent at `blackmath88/development-practice@8a416833d269475653861964984cb8cfb6aa37c1` (`PRACTICE.md`, `docs/DECISIONS.md`, `profiles/prototype.md`, `skills/build/SKILL.md`), status draft. Applied as: bounded change, synthetic data, before/after verification, no architecture expansion. No overlapping run was found by the parent in Happier metadata or PR comments; desktop activity is unobservable. Supervisor as stated by the parent: systemd `RuntimeMaxSec=9000`, `KillMode=control-group`.

**Next action.** With browser access approved, run the current 51-check UX harness and inspect tablet navigation-open geometry. Then perform the listed Safari/real-device checks. The session 02 handoff in [build/GENERATIVE-EXPERIENCE-SESSION-01.md](build/GENERATIVE-EXPERIENCE-SESSION-01.md) stands unchanged; open UX items are listed under "Remaining work" in the session 01.5 record.

**Coordinator receipt.** Remote base was verified as `4279278ae5d03a42635c2bf50b61b3626df51c96`; the named original worktree on Bruh was never accessed. Claude was selected per the user policy: allowance initially unavailable, later provider telemetry showed 28% weekly remaining and an available short-term window, with paid overage disabled. Parent Codex and fresh-context Codex reviewers independently evaluated the bounded diff. systemd enforced 150-minute builder, 15-minute continuation repair, and 10-minute static tablet repair limits; all three services finished successfully and became inactive. The mission finished well inside three hours. The runtime denial for tablet verification was explicit user rejection, not an automatic-review explanation. Legacy incident limitations remain as documented above.

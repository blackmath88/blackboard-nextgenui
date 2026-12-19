# Integration handoff · 19 December 2026

Prepared for review from main `2439850` and the retired-01B checkpoint `f7fe1e1`. [Inventory](consolidation/INVENTORY.md) records the inputs. [Decisions](consolidation/DECISIONS.md) separates the product, migration reference and optional fixture work. [Verification](consolidation/VERIFICATION.md) records evidence and limitations. Next, compare the latest Mission 01C work against the pin before the [operator steps](consolidation/CLEANUP-PLAN.md). No merge or deletion authorized by this document.

Development Practice v0.1 working draft at `8a416833d269475653861964984cb8cfb6aa37c1` was advisory. Applied the baseline, decision ledger, prototype profile and review method to source comparison, isolated synthetic checks and evidence reporting. Blackboard's own instructions govern the implementation. No external promotion or change of mission.

---

# Experience 01 — persistent generative design conversation, 2026-11-29

Branch `fable/persistent-experience-01`, draft PR (see below); base `codex/studio-integration-02@2b61100` (PR #20, studio source `2d146c2`). Separate clones: Mac `~/Developer/blackboard-exp01`, linuc `~/Projects/mcp/.lab/blackboard-experience-01`. PR #20's worktree (uncommitted follow-up harness edits) and `blackboard.service` were not touched. No merge, inference, UniBas or deployment.

**Found while choosing the base:** PR #20's final `2d146c2` run did finish (10:33 CET, receipt `/tmp/bb-export-evidence.01rohy74` on linuc). Everything passed except one prod UX check, "scroll anchoring: the control returns to the newest message and hides". The PR still says pending.

**Built:**
- A `specimen` catalogue leaf: original typographic artboards with human-owned colour, scale and composition parameters.
- Inline and Blackboard presentations of the same pane.
- A packet-only replayed design conversation through the real parse, validate, stream and commit path.
- Revision `basis` with stale refusal at decode and at commit.
- Correct pinned successors; a UTF-8 packet bound.

Record: [build/EXPERIENCE-01.md](build/EXPERIENCE-01.md). Evidence, metrics, screenshots and review dispositions: [build/evidence/experience-01/README.md](build/evidence/experience-01/README.md).

**Verified at `901de2a`:**
- Units 144/144; typecheck.
- Isolated experience harness 69/69 on dev and prod (desktop 1440/1920/dark, phones 390/320; keyboard, reduced motion, axe, reload, isolation, refusals); outer exit 0.

Independent Codex review is **pending**: the Codex CLI is unavailable on the builder host. A same-provider fresh-context review found 2 high and 3 medium/low issues; all fixed with tests.

**Follow-up done:** compact version comparison in the split (`18909cb`), with versions as columns, variants as rows, and a stated diff; see the record.

**Next:** owner taste review of the specimen and the comparison. Then tie `basis` to upserted ids. Run the Codex review where Codex is installed.

---

# Integration 02 in progress — 2026-11-29

Exclusive worktree `/home/nuc/Projects/mcp/.lab/blackboard-studio-integration-02`, branch `codex/studio-integration-02`, draft PR [20](https://github.com/blackmath88/blackboard-nextgenui/pull/20), base `codex/studio-integration-01@cc638f0`. Original PR18 e0c85c8, PR19 f4a42c6 and UX/isolation3786f7b heads were verified and remain unchanged. No application inference, UniBas, deployment or merge. Original mission stop: 11:40 UTC; no scheduled continuation.

Claude builds because allowance could not be read and its probe succeeded; no quota response or fallback. Codex coordinates isolated tests and independently reviews. Studio source is frozen at `2d146c2` (includes zero-weight/accessible-tab corrections); final guard/typecheck/unit/build/dev/prod acceptance/UX/journeys/shots run `blackboard-int02-studio-2d146` is active. Prior `4809f6b` passes114 units, typecheck/build and dev71 acceptance/95 UX, but journeys fails an exact bare-tab-name lookup after human edits; its full receipt is retained. New tests target the corrected lookup and scrolled phone matrix. Final pass is not yet claimed.

Legacy source `cdd62a4`: independent safety/source review resolved pending-listener publication, SSE freshness and CDP lifecycle findings. Guards-only68 Node/proxy+6 browser checks pass. Focused v0.5 passes63 and v0.12-portable passes97; v0.13 passes69 with three related new-chat/task/reload failures. Diagnostics show the click point hits html during a view-transition overlay. Claude follow-up `run_2da5b94c-4cfd-4793-8041-38fc37ed52fc` owns ONLY `pilot/app/dev/browser-check.js` and its builder doc to add bounded pre-click hit-test readiness. No other writer is active. Settle this run before replacing it. All prior Claude runs are settled. Application files under pilot/app remain unchanged except the two dev harness scripts.

Read `build/INTEGRATION-02.md`, both builder records, `REVIEW.md`, `build/INTEGRATION-02-VISION-REVIEW.md`, and the evidence index. Independent image review finds stronger desktop workspace/action clarity and preserved phone budget provenance; additional scrolling to the matrix, truncated starter descriptions and small diagram annotations remain weaknesses. Final source renders and physical-device/AT/live quality remain distinct gates.

Session02: `build/SESSION-02-CONTROLLED-READINESS.md` records offline semantic/action/stream/context/budget gaps, A1–A6/SDK/network decisions, and a data-only verified manifest of the exact19-step synthetic set. The historical21-turn description is not a fully instantiated prompt set. No live route enabled. Practice source `blackmath88/development-practice@8a416833d269475653861964984cb8cfb6aa37c1` was resolved once; draft prototype/build guidance applied as bounded ownership, evidence preservation and explicit limits.

Earlier pending tool counts were misinterpreted as possible permission blocking; questions were withdrawn after edits appeared. Both builders reported no blocked permission request. No permission mode was widened or pending edit applied by an alternate writer. Do not infer approval failure or provider quota from a pending count.

---

# Integration closure — historical, 2026-11-28

Codex is primary by explicit owner instruction to conserve Claude allowance. Separate branch/worktree: `codex/studio-integration-01`, `/home/nuc/Projects/mcp/.lab/blackboard-studio-integration-01`. Accepted closure3786f7b is reconciled with PR #18 f14c803, mobile1a7a23e and offline preparatione0c85c8. Final product commitbbd35b2; verification helper checkpoint5088096. PR #18, its dedicated Session02 handoff and the original Mac worktree are untouched. No merge/deploy/institutional route/application inference.

**Verdict: verified studio candidate, not repository-wide merge-ready.** Final dev and production each pass71 acceptance,93 UX/21 clean axe states and152 journey checks;108 units, typecheck, build, guards, responsive screenshots and six motion captures per environment pass. Final outer exit0 and owned-server shutdown are recorded. Independent Codex product/safety/visual reviews are advisory; actual motion frames sampled, not continuously played. Safari, real devices, screen readers and live generation remain unverified.

Legacy coverage completed32 raw paired cases,2 P2 diagnostics,6 unchanged repeats and8 portable cases. App tree is unchanged (`3a4983924d68ab060499a8a8a3f9f490699984ac`). Retain paired SSE/drawer/collapse failures, initial P2 asymmetry, baseline-only repeat failures and fatal ownership-publication refusals. Portablev10/v11 pass both;v09 baseline refuses;v12 retains drawer failure. Every case passes41 Node/proxy+6 browser guard controls; portable cases also pass9 fixture controls. No legacy product repairs; no claim of all-green regression.

Read [integration strategy, exact evidence and verdict](build/SESSION-015-INTEGRATION.md), [evidence index](build/evidence/session-015-integration/README.md) and [Session02 brief](build/SESSION-02-IMPLEMENTATION-BRIEF.md). Next: implement the entirely offline streamed transport/semantic acceptance slice through the existing Effect/Foldkit contract. Preserve human edits, pane-qualified stable IDs, explicit interaction discussion and pinned successors. Live Session02 remains unauthorised/not ready (A1–A6); imported experimental evaluator is not runtime proof. Fable Desktop Design Studio and Generative UI Research Lab retain independent design/architecture exploration.

All bounded test runs completed. Logs/exports remain under `/tmp/blackboard-integration/` and unique `/tmp/bb-export-*` paths; portable committed runner emits source and outer-exit receipts. Frozen wrappers, systemd deadlines and private namespace guards must remain required for future execution. Do not launch harnesses against host listeners. Reproduction needs the same approved isolation mechanism, not direct host browser commands.

Practice source: `blackmath88/development-practice@8a416833d269475653861964984cb8cfb6aa37c1`, resolved once; baseline/ledger, draft prototype profile/build method. Applied bounded integration, exact source/evidence and independent review. No speculative Fable output adopted. Historical closure below is not evidence for this combined candidate.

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

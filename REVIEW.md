# Integration 02 — independent source review, 2026-11-29

Scope: baseline `cc638f0`; native Codex isolation and legacy reviewers read source and prior receipts only. No reviewer executed application code. Findings below remain open until disposition and isolated evidence are recorded.

[FIX] pilot/foldkit-workbench/src/studio/update.ts:534 — Frozen c85cda8 restores pre-split width on closing/switching conversations but retains new manual ownership from an in-split resize (560/false → 900/false → 1000/true → 560/true). Restore width and ownership together or preserve the human-resized pair; add regression. Independent source review, not runtime.
[CHECK] pilot/foldkit-workbench/src/studio/update.ts:124 — Legacy non-default width can come from automatic split widening; migration preserves prior width but its comment must not claim every such width was human-set.
[FIX] pilot/foldkit-workbench/scripts/verify/legacy-guard.cjs:81 — Proof publication occurs on Node's listening event after the kernel listener exists; legitimate startup/restart can be fatally refused. Any pending-registration repair must deny TCP until full proof and bind PID/start/script/port/generation/deadline, retaining collision/foreign/expired refusal.
[CHECK] pilot/foldkit-workbench/scripts/verify/legacy-negative.mjs:38 — Restart control waits for the new generation and misses the publication window. Add deterministic delayed-publication/restart and invalid-pending controls.
[CHECK] pilot/foldkit-workbench/scripts/verify/legacy-curl.cjs:17 — Ownership verification precedes curl process connection; existing zero-contact tests do not prove absence of a replacement race between those operations. Preserve private namespaces and disclose residual scope.
[FIX] pilot/app/dev/verify-v0.5.sh:31 — SSE readiness can consume a previous listener's stale hello; synchronously truncate/use unique output, require fresh readiness and fail on child exit/timeout without weakening the exact error-event assertion.
[FIX] pilot/app/dev/browser-check.js:109 — close disconnects CDP but leaves its target open; close the actual tab and foreground the tested target before physical input/resize.
[CHECK] pilot/app/dev/browser-check.js:1553 — Ignored animation-wait timeout can allow clicks into a transition; require readiness and preserve hit-target/state diagnostics.
[CHECK] pilot/app/dev/browser-check.js:1449 — Compound drawer failure does not identify hidden/display/media-query/viewport/overflow state. Background-tab behavior is a hypothesis, not a confirmed product defect.

## Completed studio source review — 4809f6b and narrow follow-up

Independent Codex reviewer read the completed studio diff and builder record. The earlier split ownership issue is resolved: drag and keyboard resize clear the parked pre-split width, and regressions cover split close and conversation switching. Tab focus, single action placement and responsive CSS have no additional concrete source finding. The 380px minimum reading-column assertion matches the deliberately narrower fixed480px thread; rendered readability remains a separate check.

[FIX] pilot/foldkit-workbench/src/studio/view.ts:479 — The new verdict exposed a safety-clamped denominator for all-zero weights (“0 von 1”). Claude follow-up 7a67f08 separates raw possible total from bar divisor and adds a zero-weight regression. Runtime proof of the follow-up is pending.
[CHECK] pilot/foldkit-workbench/src/studio/mount.ts:125 — Actual roving focus depends on rendered DOM mutation; final physical-key browser check required. No source-only review is substituted for it.

## Legacy complete-diff review — repairs queued before runtime

[FIX] pilot/app/dev/browser-check.js:570 — Await every newly asynchronous secondary-target close, including v05 and v11, so closure failures settle before scenario verdicts.
[FIX] pilot/app/dev/browser-check.js:130 — Failed CDP listing cannot prove target absence; require a successful listing or independently confirmed owned-browser exit.
[CHECK] pilot/app/dev/browser-check.js:194 — Foreground before measuring physical-click coordinates, not only before the later input dispatch.
[FIX] pilot/foldkit-workbench/scripts/verify/legacy-guard.cjs:144 — Revalidate every pending field before promotion to full proof; PID/generation alone could overwrite a corrupted intent. Add corrupt-then-release producer coverage.

The completed pending protocol removes stale reclamation, makes identity-read failures fatal and retries only verified pending denial. Independent safety reviewer found no unsafe relaxation blocking isolated negative controls. Synthetic hooks are confined to the probe. The verification-to-connect residual race remains disclosed; negative tests are not a blanket guarantee.

## Unapplied guard proposal — independent pre-review

Source: `docs/build/evidence/integration-02/proposals/pending-guard-proposal.txt`, captured from the pending Claude native Edit call. It is incomplete, not applied or executed, and is not an approved implementation. Line references below are to this proposal snapshot. Parent forwarded findings to its sole builder.

[FIX] docs/build/evidence/integration-02/proposals/pending-guard-proposal.txt:44 — Stale-intent deletion races: two starters can read the old file, then one deletes the other's newly published intent. Fail closed on any existing pending intent; a new isolated run can recover. Do not add concurrent reclamation.
[FIX] docs/build/evidence/integration-02/proposals/pending-guard-proposal.txt:43 — Recovery omits port/netns/role/generation/deadline validation and silently erases malformed intents that should be fatal.
[CHECK] docs/build/evidence/integration-02/proposals/pending-guard-proposal.txt:26 — Process exit between identity reads can throw without recording the fatal sentinel; normalize identity-read failures.
[CHECK] docs/build/evidence/integration-02/proposals/pending-guard-proposal.txt:62 — Test old-listener snapshots paired with a new pending generation; false restart refusals may remain. Pending itself grants no TCP permission in the reviewed fragment; full wiring and negative controls remain unreviewed.

---

# Integration review — historical final evidence assessment

Scope: accepted3786f7b reconciled with PR18 through e0c85c8 on a separate branch. Productbbd35b2; verification5088096. Independent native Codex product, safety and fresh-context visual reviewers inspected source/images/receipts, not independent harness executions. Verdict: studio verified, repository-wide merge not ready. Full dispositions and evidence: docs/build/SESSION-015-INTEGRATION.md.

[FIX] pilot/foldkit-workbench/src/studio/view.ts:630 — Repaired phone split scroll-region focusability; final dev/prod UX93/93 and21 axe states clean each, keyboard PageDown verified.
[FIX] pilot/foldkit-workbench/src/studio/update.ts:385 — Repaired safe Stop prefix and truthful clipboard feedback; final units/journeys pass.
[FIX] pilot/foldkit-workbench/src/studio/mount.ts:23 — Edit/retry following uses message identity; final scrolling checks pass.
[FIX] pilot/foldkit-workbench/scripts/verify/legacy-fixture.cjs:7 — Null-prototype map preserves __proto__ filenames; owner-executable comparison and nine fixture controls pass in every portable case.
[CHECK] pilot/foldkit-workbench/scripts/verify/legacy-guard.cjs:38 — Unregistered/stale ownership refuses before contact but intermittently aborts legitimate startup/restart; publication-race explanation remains unproven. No waiver or pending-registration protocol implemented.
[CHECK] docs/build/SESSION-015-INTEGRATION.md:1 — Full legacy coverage completed, not green: paired SSE and drawer/collapse assertions plus asymmetric P2/repeat observations remain unresolved; no legacy repair scope.
[CHECK] pilot/foldkit-workbench/src/studio/eval/semantic.ts:135 — Experimental evaluator combines old/new IDs; require effective post-patch, pane-qualified semantic validation before runtime adoption.
[CHECK] pilot/foldkit-workbench/src/studio/eval/runner.ts:163 — Manual action fidelity, cancellation/timeouts and failed-call budget reservation remain Session02 gates; no provider wired.
[CHECK] pilot/foldkit-workbench/src/studio/eval/score.ts:156 — Continuity denominator excludes missing/refused evolution; final evaluation rubric not accepted.
[CHECK] docs/build/SESSION-02-IMPLEMENTATION-BRIEF.md:1 — Offline implementation brief ready; live route remains unauthorised. Preserve independent Fable exploration. Real devices/AT/live generation and continuous motion review remain unverified.

---

# Session 01.5 — independent review

Reviewed by parent Codex and three bounded fresh-context Codex reviewers against `4279278`. Claude implemented the repairs. Review covered source, before/after screenshots, Markdown probes and reported regression evidence. No code was edited by reviewers. No unresolved source-level blocker was identified after the repairs; final tablet visual verification remains open.

## Resolved findings

[FIX] pilot/foldkit-workbench/src/studio/markdown.ts:101 — Resolved literal-code corruption: code spans retain entities instead of decoding them; unit-tested.
[FIX] pilot/foldkit-workbench/src/studio/view.ts:97 — Resolved ordered-list renumbering: the parsed start attribute is rendered; unit-tested.
[FIX] pilot/foldkit-workbench/src/studio/derive.ts:80 — Resolved promotion loss of nested content, task state and ordinary continuation lines at both nesting levels; unit-tested.
[FIX] pilot/foldkit-workbench/src/studio/studio.css:276 — Resolved composer/navigation class collision using `.autogrow`; regenerated screenshots inspected.
[FIX] pilot/foldkit-workbench/src/studio/derive.ts:186 — Resolved false acceptance implication: overview uses `Entscheidungen`, preserves proposed badges, and names proposals in next-step hints.
[FIX] pilot/foldkit-workbench/src/studio/studio.css:714 — Resolved narrow split badge overlap; regenerated `06-split-dark.jpg` inspected.
[CHECK] pilot/foldkit-workbench/src/studio/mount.ts:62 — Verified geometry-aware following and preservation of older-message position in the recorded UX checks; resize uses an observer and distinguishes layout changes from reader scrolling.

## Remaining verification

[CHECK] pilot/foldkit-workbench/src/studio/studio.css:582 — Tablet navigation-open grid previously allocated 1043px at a 1024px viewport. Static repair caps the board to the available 452px. Four rectangle-based browser assertions were added but NOT run; the independent Chromium escalation returned `Rejected("rejected by user")`. No alternate browser route was used after that denial. Screenshots and 47/47 browser reports predate this final CSS repair.
[CHECK] pilot/app/scripts/verify-all.sh:1 — Repository-wide regression is not green: unchanged v12/v13 Linux browser navigation assertions fail, and a v0.6 shell check uses BSD sed syntax. See `docs/build/SESSION-015-LEGACY-CHECKS.md`, including the disclosed test-isolation incident.

Baseline IME concern was retracted: Foldkit 0.170.0 already guards composition events and keyCode 229. The browser regression verifies this inherited behavior. Raw HTML/unsafe-link probes stayed inert; sandbox CSP, sender validation, message bounds, stable IDs, human-edit/pin merge logic and the Session 02 handoff remain intact.

Final recorded checks: 71 unit tests and typecheck pass. The build passed after the continuation repair; subsequent CSS-only tablet correction was not rebuilt. Earlier studio acceptance 47/47 and dev/production UX 47/47 passed, with axe clean in six/nine states. Current UX harness has 51 assertions, not yet all executed. No claim of Safari, real-device, screen-reader or live-model verification.

## Verification-closure infrastructure review — in progress

Fresh-context Codex source review, before any runtime execution in this continuation:

[FIX] pilot/foldkit-workbench/scripts/verify/guard.mjs:preflight — Require proof.origin exactly `http://127.0.0.1:${proof.port}` before identity(), otherwise a malformed proof can cause an HTTP probe to a different listener. Add a zero-contact negative check.
[FIX] pilot/foldkit-workbench/scripts/verify/runner.mjs:run — Stop before browser stages if guard tests fail; handle child spawn errors and await readiness-timeout cleanup before returning.
[FIX] pilot/foldkit-workbench/scripts/verify/owned-server.mjs:config — Vite config bundling writes node_modules/.vite-temp independently of cacheDir. Use supported nonbundling config loading or a private writable mount, including build/unit configuration.
[CHECK] pilot/foldkit-workbench/scripts/verify/guard.test.mjs:occupied-port — Require collision-specific failure and a successful startup control; an unrelated startup error must not count as occupied-port protection.

Wrapper and runtime evidence remain pending. No test or browser was run by this reviewer.

Additional independent product review (source only):

[FIX] pilot/foldkit-workbench/scripts/studio-ux.mjs:291 — Revision assertion succeeds when revision is missing or still 1. Require expected revision 2 and change marks.
[CHECK] pilot/foldkit-workbench/scripts/studio-ux.mjs:414 — Tablet accessibility scan precedes navigation opening. Add nav-open axe coverage and a responsive workspace → interaction → conversation exercise.

Additional isolation review: remove wrapper exec so EXIT cleanup runs; reject hardlinked or special files in writable exports; restrict WebSockets as well as HTTP. Legacy preload alone does not prove client/server ownership; legacy execution must remain refused until that boundary is implemented.

## Verification closure — finding dispositions

Independent reviewers: `closure_safety_review`, `closure_product_review`, and fresh-context `closure_visual_review` (Codex; advisory, read-only). Claude implemented source repairs; parent Codex ran approved checks and corrected one explanatory comment.

- **Resolved:** canonical proof origin before HTTP; mandatory guard failure gating; child-spawn errors and awaited startup cleanup; native Vite config loading; collision-specific refusal plus positive startup control; private exports/evidence; wrapper cleanup; HTTP/WebSocket and navigation restrictions. Eleven node guards and the browser negative test pass in the isolated runtime.
- **Resolved:** the revision assertion now requires the named plan at revision 2 with change marks. All original 51 UX assertions pass, plus seven phone-loop checks. Tablet navigation-open axe scans and screenshots exist in both themes. Dev and production reports show 58/58 UX and 47/47 acceptance; the first full run lost its final orchestration receipt; the supervised production rerun then passed all stages, stopped its owned server and exited 0 (`production/summary.json`).
- **Resolved test weaknesses:** foreign browser contact is checked with zero-TCP counters, positive owned-page loading, phased diagnostics and proof that page navigation actually dispatched. Failed attempts are preserved. Effective Chromium policy and the original TCP connection's precise cause remain unverified; only combined guard behavior is claimed.
- **Source/brief review:** the conversation → interaction → reply and human-value preservation paths remain intact. The proposed Session 02 brief now explicitly requires semantic validation beyond schema shape, pane-qualified references, hard packet bounds and request-generation/pane-revision handling. No live route was introduced.

### Remaining checks and visual limitations

[CHECK] `docs/build/SESSION-015-LEGACY-CHECKS.md` — Legacy source tree is identical at baseline and checkpoint; no fresh paired runtime run. Legacy startup still lacks client/server ownership proof, so the new wrapper refuses it. Repository-wide regression is not green.
[CHECK] `docs/build/SESSION-015-CLOSURE.md` — PR #18 independently contains overlapping UX work at `113dfbfd`; integration/reconciliation remains untested. Do not merge this branch on local test results alone.
[CHECK] `pilot/foldkit-workbench/src/studio/view.ts` — Final phone screenshots show substantial vertical header/metadata overhead before editing controls; follow-up actions require returning to chat. Functional loop passes, touch discoverability remains unverified.
[CHECK] `pilot/foldkit-workbench/src/studio/studio.css` — Mobile code has weak visible horizontal-scroll affordance; tablet nav-open geometry fits but compresses prose. No new functional blocker inferred from these screenshots.

Visual verdict: coherent and visibly improved prototype, with stronger prose, restrained references and clearer workspace state. Premium direction is credible; full ChatGPT/Claude/native-app parity is not established. Reviewer inspected nine final and four baseline images. Motion was measured (53 normal updates over 1,949 ms; median 33 ms, max 200 ms; reduced-motion 10 blocks), not visually watched. No live competitor, Safari, real-device or screen-reader evaluation was performed.

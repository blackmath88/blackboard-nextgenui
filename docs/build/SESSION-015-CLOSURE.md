# Session 01.5 verification closure

Status: **studio verification closed; not merge-ready against current PR #18**. This continuation starts at `378eb85` on `codex/studio-ux-polish-01`. It changes verification infrastructure and documentation; studio product source, legacy `pilot/app`, tracked build output and the original Session 02 handoff are unchanged. PR #18 was neither modified nor merged.

## Scope and provenance

Read `docs/HANDOFF.md`, `REVIEW.md`, `STUDIO-UX-SESSION-015.md` and `SESSION-015-LEGACY-CHECKS.md` before execution. The prior browser denial was respected until a fresh approval for this continuation's isolated browser command. No existing Pilot instance, production service or application model route was contacted. All browser state and test content are synthetic.

PR #18's source branch independently advanced to `113dfbfd73408c8a45258b79c4dd0b2a93fdef0d`, including a parallel Session 01.5 implementation and dedicated Session 02 handoff. Those remote records were read at that exact revision; their reported checks are not treated as this branch's evidence. No automatic rebase, merge or cherry-pick was attempted.

Claude implemented the bounded infrastructure and harness repairs. Provider telemetry showed 27% weekly allowance remaining, an available short window and paid overage disabled. Codex coordinated the approved runtime checks and independent reviews. Each Claude service had a systemd runtime ceiling (3–30 minutes), `KillMode=control-group` and 20-second stop timeout. The test wrapper independently enforces 1,800 seconds inside and 1,860 seconds outside its sandbox. The overall mission remained bounded; no paid application inference was enabled.

## Isolation established before execution

`scripts/verify/sandbox.sh` mounts a private disposable source export, read-only dependencies and an empty evidence directory into bubblewrap. It uses fresh user/network/PID/IPC namespaces, synthetic `/etc`, fresh `/proc`, `/dev`, `/tmp`, and a cleared environment. Host home, runtime sockets, original worktrees and external network routes are absent. Input validation rejects symlinks, hardlinks, special files, overlapping writable roots and non-private evidence paths. A missing isolation capability fails without host fallback.

The runner verifies namespace differences, loopback-only interfaces and no outward routes before tests. Owned Vite dev/preview servers require strict ports and readiness over child IPC; the parent matches listening socket inodes to that child before making an identity request. Per-run proof, exact canonical origin and live ownership are rechecked by all three harness entrypoints before Chromium. Missing/wrong proof, occupied ports, dead children and replacement listeners fail closed. Guard failure aborts subsequent stages. Native config loading and temporary caches/build output permit read-only dependencies and leave tracked `dist` untouched. The isolated Vite config never imports model middleware.

Browser controls include fresh contexts, HTTP/WebSocket interception, API-navigation validation, resolver restrictions and a synthetic Chromium network-prediction policy mounted only inside the sandbox. Chromium uses `--no-sandbox` inside the outer bubblewrap boundary. This is bounded Linux isolation, not a proof against kernel exploits. The effective browser policy was not queried; observed zero-contact behavior establishes the combined controls for this run, not the policy's individual contribution or the first failure's root cause.

Legacy execution is explicitly refused: its shell clients still lack ownership-aware startup. No legacy repair or unsafe rerun was performed.

## Exact execution and failed attempts

Each command used a fresh `/tmp/bb-closure-…-src.*` export and empty `/tmp/bb-closure-…-evidence.*` directory. `source-manifest.json` records HEAD and SHA-256 of every exported source file. The final production-only rerun used a detached `blackboard-production-verification` systemd service, requested `RuntimeMaxSec=1200`, `KillMode=control-group`. Its journal records 2min56.933s elapsed; the transient unit was subsequently unloaded. Post-run default unit properties are not evidence of its runtime configuration. The local orchestration command was `bash /tmp/blackboard-closure/run-studio.sh <label> <stages>`; that script copies only Git-listed workbench files (excluding dependencies and tracked `dist`) and invokes:

```sh
bash pilot/foldkit-workbench/scripts/verify/sandbox.sh studio "$W" \
  "$PWD/pilot/foldkit-workbench/node_modules" "$EV" \
  --stages guard,check,dev,prod --harness acceptance,ux,shots
```

The README contains export instructions for reproducing this without the temporary orchestration helper. Node is `/usr/bin/node`; installed Playwright Core is 1.65.1; Chromium's net log identifies **155.0.8059.84, Arch Linux**.

| Attempt | Actual outcome | Durable evidence |
| --- | --- | --- |
| `nonbrowser guard,check`, 17:57 UTC | 10 guards, typecheck, 71 unit tests, temporary production build passed; no Chromium | `evidence/session-015-closure/nonbrowser/` |
| `browser-final guard,check,dev,prod` | 10 guards passed; browser guard detected 1 connection to a deliberately foreign synthetic listener; aborted before product suites | `browser-guard-attempt-1/` |
| `browser-retry guard,check,dev,prod` | New node negative caught `blob:` origin unwrapping; 10/11 passed, aborted before Chromium | `browser-guard-attempt-2/` |
| `browser-final-3 guard,check,dev,prod` | 11 guards passed; port-scoped resolver rule failed owned-page positive control; aborted before product suites | `browser-guard-attempt-3/` |
| `browser-final-4 guard,check,dev,prod` | All dev/prod reports passed (47 acceptance + 58 UX each); screenshot matrices completed. Command session exited 143 while inner bounded run continued; no final runner receipt. Recorded owned PIDs subsequently absent. | `verified-dev/` (reports, dev UX images, coordinator receipt) |
| `production-supervised guard,check,prod`, 18:17:06–18:20:02 UTC | 11 node guards + browser guard, typecheck, 71 units, build, 47 acceptance, 58 UX, screenshots and server-stop check passed; runner exit 0 | `production/summary.json`, `production/supervisor.log` |

Failed attempts remain evidence; no assertion was removed to obtain a pass. Repairs preserved zero TCP connections to foreign synthetic listeners, added per-phase diagnostics and required proof that page-initiated navigation was actually dispatched. Final guard evidence shows successful owned loading and zero foreign HTTP/WebSocket connections through probe, API navigation, page navigation, idle and teardown. The URL validator now checks the scheme as well as origin. The resolver rule was returned to host-only; it is not a port firewall.

## Product coverage and review

The original 51 UX assertions remain, with the false-pass in the revision assertion repaired: the named plan must actually reach revision 2 with visible change marks. Seven additional phone-loop checks cover local recalculation without a turn, explicit discussion, two new messages, edited value in reply and packet, and the retained slider value on return to the workspace (58 total). Tablet navigation-open light/dark states now get axe scans and final screenshots. Acceptance retains 47 checks.

Independent Codex safety review accepted the final guard evidence with the policy-effectiveness limitation above. Independent Codex product review confirmed the repaired revision assertion, extra phone loop and nav-open accessibility coverage; no product source changes were found. The Session 02 brief was independently reviewed against actual source, resulting in explicit requirements for semantic validation, pane-qualified references, real packet bounds, request generations and preservation of human overrides.

The fresh-context visual reviewer inspected nine final screenshots and four baseline images. Verdict: visibly improved and coherent, with stronger prose hierarchy, restrained object references, clear revision/ownership marks and a substantially better simulator. Premium direction is credible, but parity with ChatGPT, Claude or polished native apps is not established. No live competitor benchmark was performed.

Remaining visual limits: mobile pane headers spend considerable height on description, pin/close and revision rows; controls and discussion actions require scrolling/navigation. Tablet navigation-open geometry fits but compresses prose into short lines. Mobile code's horizontal-scroll cue is weak, and simulator implementation/security copy remains prominent. These are recorded product limitations, not newly inferred functional failures.

Actual runtime motion sampling on the dev run measured 53 text updates across 1,949 ms, median interval 33 ms, maximum 200 ms, and zero mid-word states; reduced motion used 10 blocks with animations disabled. This is deterministic headless measurement, not a watched animation or proof of perceived smoothness. Safari, real devices, screen readers and live model streaming remain unverified.

At 1024 px with navigation open in both themes, measured rectangles are rail 0–232, chat 232–572 (340 px), board 572–1024 (452 px). The phone loop records development spending at 320,000 CHF, reserve −40k, no new turn from the local edit, explicit discussion carrying `values['b.dev']`, and retained value after returning to the workspace.

Existing before screenshots at `evidence/session-015/before/shots/` are retained with their original provenance; they are not newly captured baseline runs.

## Final result and merge-readiness verdict

| Check | Dev | Production (supervised receipt) |
| --- | --- | --- |
| Acceptance | 47/47; axe clean in 6 states | 47/47; axe clean in 6 states |
| UX (51 original + 7 loop checks) | 58/58; axe clean in 11 states | 58/58; axe clean in 11 states |
| Screenshot matrix | captured at 390/1024/1440, light/dark | 30 images retained, plus UX and acceptance captures |
| Isolation/startup | 11 node guards + browser guard passed | same guards passed; owned server stopped; exit 0 |

Typecheck, all 71 unit tests and temporary production build passed again in the final supervised run. See [final receipt](evidence/session-015-closure/production/summary.json), [UX report](evidence/session-015-closure/production/prod/ux/report.json) and [acceptance report](evidence/session-015-closure/production/prod/acceptance/report.json). Raw Chromium network logs remain in temporary storage; bounded diagnostics and source/version receipts are committed. Export manifests establish the tested source. Subsequent changes are documentation and an acceptance-header comment only, listed in `production/post-test-edits.json`.

**Verdict: ready as an independently reviewed verification checkpoint, not ready to merge into the advanced PR #18 branch.** The final tablet and studio runtime gaps are closed. Parallel UX implementations still need reconciliation and integration testing; repository-wide legacy runtime verification remains incomplete. No product repair, merge or deployment is included. Session 02's offline implementation brief is prepared; live generative quality, route approval and spend supervision remain separate gates.

## Legacy comparison and Session 02

`git rev-parse 4279278:pilot/app 378eb85:pilot/app` returns `3a4983924d68ab060499a8a8a3f9f490699984ac` for both. The complete legacy product/test tree is unchanged. Previous v0.6 portability, v12 and v13 failures remain recorded; source identity does not constitute a fresh paired runtime result or a green repository-wide regression suite. The incident's upstream-usage uncertainty is preserved.

[Session 02 implementation brief](SESSION-02-IMPLEMENTATION-BRIEF.md) is proposed, not started. It prioritises conversation → workspace → interaction → conversation, begins with an offline synthetic transport and retains the dedicated remote handoff's unresolved live-route authorisations. Reconcile parallel PR #18 changes before choosing its implementation base. No merge, deployment, route configuration or inference is authorised by this document.

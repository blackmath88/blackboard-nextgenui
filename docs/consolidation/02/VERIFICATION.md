# Verification

Executed in an isolated checkout with Node 24, npm lockfiles and separate synthetic state. Chromium used fresh automated profiles. Independent reviewers inspected source Git objects and the restored backup and exercised the integrated application.

| Scope | Result |
|---|---|
| Prepared five-PR rehearsal | Exact tree match `d4c57dbfb2bd483ee40d17372ac3e2eb86608254`. Independently reran 64 Effect UI and 202 Foldkit tests and both builds on that tree. |
| Effect UI application | `npm --prefix spike-effect-ui run check` from `pilot/teenage-wasteboard` passed source and test typechecks, 101 tests and the production build. Vite reported a bundle-size warning. |
| Foldkit pilot and provider contracts | Parent `npm run check` passed TypeScript, 207 tracked tests and production build. Replaying two disposable run recordings brings the count to 209 in a checkout that contains them. The 01D historical total of 460 used recursive discovery, which also picked up nested suites. This consolidation runs the nested suites and frozen research explicitly. |
| Architecture | Weighting research typecheck, 101 current tests, 57 frozen baseline tests and 3 divergence probes passed. Measure and classification scripts ran. See [A–E results](../../../pilot/teenage-wasteboard/spike-effect-ui/research/eval-weighting/RESULTS.md). |
| Workbench and Observatory | Workbench typecheck, 147 tests and production build passed. Observatory provider typecheck and build, 25 tests, Host/Origin/CSRF and session boundary checks, and synthetic browser walkthrough passed. The older Studio browser supervisor requires Linux and bubblewrap. The earlier [prepared verification](../VERIFICATION.md) covers its recorded Studio sweeps. |
| Historical lab and Surround matrix | Lab typecheck, 88 tests, build and gallery generation passed. Surround matrix typecheck and build passed. |
| Legacy Pilot | `npm run verify` passed all 16 script and browser groups against fixtures. The security group passed all 14 request checks and the no-write assertion. |
| Backup | SHA-256 validation, `git bundle verify`, empty bare import, `git fsck --full` and independent exact comparison passed for all 24 heads, 31 tag objects and closed #1. The advancing Studio head was backed up separately. |

## Interaction and accessibility

- Open workspace: new conversation, plain chat, comparison from synthetic names, manual weight and rating, an edit-aware answer, unrelated turn, recede and return, remove, undo, reload, guided example, and synthetic provider failure. Independent runs at 390, 768 and 1440 px had no overflow or page errors. Axe reported zero violations in settled empty and restored comparison states. These samples exercise specific states and widths.
- The guided workspace regression passed the same widths plus a separate two-week scenario. The two- and four-week changes produced different dates and explanations. Accepted work survived hiding, reload and the standalone comparison route.
- Foldkit browser walkthrough passed four widths and a second domain. It checked waiting, refusal, cancellation, focus, reduced motion, stale replies and recovery. The local proxy integration sent seven requests to a fake upstream and preserved the board on refusal.
- Regression tests check withholding across current board and plan, pending and earlier interactions, adjacent derived rankings and layout. They cover current-turn cell authority, task-duration authority, stale task replies and retained deadlines.

## Evidence levels

Recorded [historical 01C evaluation](../../../pilot/teenage-wasteboard/spike-effect-ui/research/eval-01c/REPORT.md) and [historical 01D judgement](../../../pilot/teenage-wasteboard/spike-effect-ui/research/eval-01d/JUDGED-RULE.md) remain available. The offline guided proxy evaluation ran 96 mock and 96 adversarial synthetic replies with 100% integrity in both. The 01D rule baseline met 15 of 170 unseen goal expectations under the original rubric. A separate offline rerun exercised 197 turns with zero unexplained-number flags. Parser-aware fallback counts changed from 8 to 9 after integration. The rerun did not re-score the historical human judgement. Live model, enterprise authentication and cloud deployment were outside these checks.

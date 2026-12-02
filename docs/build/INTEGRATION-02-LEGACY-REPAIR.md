# Legacy closure — bounded repair brief

Status: proposed implementation after the studio builder settles. Independent Codex source findings are in `REVIEW.md`; fresh baseline failures and guard passes are preserved under `evidence/integration-02/baseline/legacy/`. No product/harness repair is claimed yet.

## Exact scope

- `pilot/foldkit-workbench/scripts/verify/legacy-guard.cjs`, `legacy-negative.mjs`, and the existing synthetic `legacy-probe.cjs` only if needed for deterministic negatives.
- `pilot/app/dev/verify-v0.5.sh`: SSE subscriber readiness.
- `pilot/app/dev/browser-check.js`: owned tab lifecycle, foreground physical interaction, required readiness and diagnostics.
- Focused tests/checkpoint documentation. Do not change `pilot/app` product behavior to accommodate a harness failure without separate source evidence and review. No new dependency, real data, middleware, network permission or endpoint.

## Required behavior

1. A legitimate pending listener must never receive client TCP before complete proof. Publish a short-lived intent before listen, bound to token, namespace, PID/start time, canonical script/role, port and generation. A verified pending owner may yield a normal deny/retry; it must not permit connection. Foreign/mixed inodes, forged or stale identities, expired intent, real collision, malformed state and replacement remain fatal. Retain the immutable full-proof and fatal-sentinel requirements.
2. Deterministic controls: delayed initial publication, delayed restart with old proof, zero TCP before full proof, expired/wrong-role/wrong-PID intent, foreign replacement, actual collision and failed-listen cleanup. Guard failures stop all product cases. No retry may hide a safety failure.
3. SSE readiness cannot read a previous subscriber's `hello`: truncate synchronously or use a unique file, require fresh hello, observe child exit and a bounded deadline. Preserve the exact broken-state `rev:null` and error assertion. Fresh baseline v0.5 passing once does not invalidate the stale-file source finding.
4. CDP `close()` must close its browser target as well as transport. Bring the tested page to the foreground before physical input/viewport changes; require animation/media-query readiness, and report viewport/hidden/display/overflow/hit-target state on failure. Keep real pointer/keyboard events and existing assertions; do not replace them with DOM `.click()` or delete failing expectations.

## Verification and limits

Parent snapshots the bounded diff, obtains independent source review, then runs the guard suites and focused v0.5/v0.12-portable/v0.13 cases via committed `run-export.py` and `sandbox.sh`. Every invocation uses fresh private network/PID/user namespaces, owned synthetic listeners, no external routes, and an external process-group deadline. No host application commands.

After focused checks pass, run the complete historical case set using explicitly labelled portable variants for GNU sed and Git-less fixture verification. Preserve raw old failures, new source/outer receipts and exact assertion totals; compare application files separately from changed test files. A portable pass does not establish BSD/GNU equivalence beyond the exact substitution or Git-index semantics. Do not use `--legacy-baseline` if its unchanged-tree precondition no longer holds after test changes.

Current tooling verifies ownership before connections; its tests do not prove freedom from every process-replacement race between verification and actual connect (notably spawned curl). This residual limit must remain explicit. The private namespace excludes host listeners, credentials and outbound model routes; no individual guard is described as a kernel isolation guarantee.

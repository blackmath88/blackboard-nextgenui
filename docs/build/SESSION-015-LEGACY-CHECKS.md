# Session 01.5 — independent legacy regression record

The legacy `pilot/app` is unchanged from `4279278`. These checks supplement the Foldkit studio suite; they do not establish a green repository-wide regression result.

## Test isolation incident

The first sandboxed run failed with `EPERM` binding localhost. A retry with localhost access encountered `EADDRINUSE` on port 4747. The legacy P0 script continued despite its failed server startup, sending synthetic chat requests to a pre-existing local Pilot process from `/home/nuc/blackboard/pilot/app`. Its responses reported `scicore: fetch failed`. The run was stopped when the collision was identified. No successful inference response was observed; upstream usage is unverified. At least three synthetic messages were submitted. The harness also read existing transcript content. Its raw log remains outside this repository and must not be published. No attempt was made to rewrite existing conversation data or stop the pre-existing service.

All subsequent legacy checks ran in a private user/network namespace with only loopback enabled. That namespace cannot access host listeners or external inference endpoints. This is a required precondition for repeating these legacy scripts on this host.

## Commands and results

- Full suite: `unshare --user --map-root-user --net` with `ip link set lo up`, then `CHROME=/usr/bin/chromium timeout 1200 npm run verify` in `pilot/app`. Completed; failed because browser checks could not start Chromium in a root-mapped namespace, plus the v0.6 portability failure below.
- All browser scenarios rerun in the same isolated network configuration, using a temporary Chromium launcher adding `--no-sandbox --disable-dev-shm-usage`. Each scenario was limited to 100 seconds. `all` (P1/P2), `v03`, `v04`, `v05`, `v06`, `v07`, `v08`, `v09`, `v10`, and `v11` passed.
- `v12`: one failed assertion — 820px sidebar drawer/opening/no-horizontal-scroll behavior.
- `v13`: four failed assertions — project collapse, collapse persistence, 820px drawer behavior, and choosing another project's chat in the drawer.
- The v0.6 shell check uses BSD `sed -i ''` syntax, which fails under GNU sed before the assertion about a hand-written consent entry. Its browser checks passed on rerun.

No legacy product or verification source was edited to hide these failures. Synthetic test directories were created only in the separate worktree. The namespace/Chromium launchers and raw logs are temporary local test infrastructure, not application changes.

## Closure comparison — 2026-11-28 (source evidence, no rerun)

Executed `git rev-parse 4279278:pilot/app 378eb85:pilot/app` in the separate worktree. Both return the complete tree identity `3a4983924d68ab060499a8a8a3f9f490699984ac`. Thus the legacy product **and its test sources** are byte-identical between the unchanged baseline and the Session 01.5 checkpoint. The previously recorded v0.6 GNU/BSD sed failure, v12 drawer assertion and four v13 assertions are not attributable to a change in that tree on this branch. This is a source comparison, not a fresh paired runtime comparison or proof that environment-dependent failures reproduce identically.

No legacy harness was executed in the closure continuation. Review found that the proposed legacy listener preload still allowed shell clients to continue after a failed server: an isolated network alone does not prove which synthetic server a client contacted. Legacy execution is therefore refused by the new wrapper pending an ownership-aware legacy runner. No product repair was attempted. This deliberately leaves repository-wide runtime regression coverage incomplete; studio results must be reported separately. The original incident and its unverified upstream-usage limitation remain unchanged.

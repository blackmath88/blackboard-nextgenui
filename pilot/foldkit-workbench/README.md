# Blackboard Foldkit workbench spike

Runtime-generated workbench for issue #13, using synthetic Microsoft 365 rollout records. The deterministic fixture provider is the default. An opt-in local preview can request view proposals through the configured UniBas sciCORE launcher.

```sh
cd pilot/foldkit-workbench
npm install
npm run check
npm run dev
```

Open <http://127.0.0.1:4320>. State is stored in browser `localStorage`. Use **Reset fixture** to return to the initial synthetic project.

For the optional live trial on a machine with the configured `pi-scicore` launcher, run `BLACKBOARD_UNIBAS=1 npm run dev` and open <http://127.0.0.1:4320/?unibas=1>. Use the original synthetic fixture revision. Only view proposals are sent to UniBas. Follow-up turns remain simulated locally.

The two question buttons use the same Effect Schema decoding and record-level validation path. The probe controls exercise malformed, unknown-ID, cross-project, unsupported-action, and stale-proposal refusals while retaining the last usable view and accepted records.

## Blackboard studio (generative workspace)

`studio.html` is the generative, persistent, bidirectional workspace from session 01 (`docs/build/GENERATIVE-EXPERIENCE-SESSION-01.md`). It runs in fully synthetic mode: no model route, no network calls.

Verification now requires a disposable Linux sandbox and proof of server ownership. Direct invocation of the browser evidence scripts refuses before launching Chromium. Never point a harness at an existing dev/Pilot server. The older optional institutional workbench route above is outside this verification scope and is not authorised by these instructions.

Prerequisites: installed workbench dependencies, `/usr/bin/{node,chromium,bwrap,timeout}`, and approved namespace/browser execution. No dependency download, credentials or provider is required. Commit the candidate before using `run-export.py`: it intentionally tests the named committed revision, not uncommitted files.

```sh
# From this workbench directory. Replace /path/to/node_modules with the installed dependency tree.
# systemd bounds the whole export/sandbox process group; use a unique unit/log per run.
systemd-run --user --unit=blackboard-verify-UNIQUE \
  --property=RuntimeMaxSec=1800 --property=KillMode=control-group \
  --property=StandardOutput=append:/tmp/blackboard-verify-UNIQUE.log \
  --property=StandardError=append:/tmp/blackboard-verify-UNIQUE.log \
  /usr/bin/python3 "$PWD/scripts/verify/run-export.py" studio \
  --node-modules /path/to/node_modules -- --stages check,dev,prod --harness acceptance,ux,shots
```

The validated sandbox wrapper is frozen separately so later checkout edits cannot alter a running shell. The output gives the source receipt and fresh evidence directory. Read `summary.json` and individual reports; a missing summary, timeout, failed guard or nonzero status is not a pass. `gallery`, `motion` and `journeys` can be selected as additional guarded harnesses. No reusable host server or fallback port is allowed.

For one legacy case, use the same supervisor with `run-export.py legacy --node-modules … --npm-root /path/to/lib/node_modules/npm -- p0` (cases: `p0`, `p1`, `p2`, `v0.3`–`v0.13`, `browser-all`, `v0.6-portable`, `v0.9-portable`–`v0.12-portable`). The installed npm package is copied into the disposable export; the system shasum at `/usr/bin/core_perl/shasum` is required. Every runtime case first executes the negative guard suites. `guards` runs only non-browser negatives; `browser-guards` runs only the browser negatives. `--legacy-baseline <SHA>` before `--` selects a paired unchanged-tree comparison. Legacy scripts only see a disposable `pilot/app`; test-only CDP/CSP overlays and the separately labelled GNU-sed rerun are recorded. Raw legacy failures remain failures. The v0.9–v0.12 portable variants replace only exact Git content-diff clauses with recorded full file-set/SHA256/owner-executable-bit comparisons, preserving other conjuncts; they do not test Git index semantics. Their additional nine fixture-integrity negatives must pass. The unchanged CLI schema is exported from the pinned revision, never borrowed from a host checkout. See [integration record](../../docs/build/SESSION-015-INTEGRATION.md).


Start from one of the four starters (Architektur, Budget, Forschung, Lernplan), or ask about PostgreSQL vs SQLite to see a replayed model-format reply. Select objects on the Blackboard; the tray above the composer offers the matching action. State is kept in `localStorage` under `blackboard.studio.v1`; **Labor zurücksetzen** in the rail clears it.

## Microsoft 365 Copilot profile

Run `npm run observatory` to open the separate private conversation profile on loopback. Fixture mode works offline. The [observatory runbook](observatory/README.md) covers business-tenant registration, telemetry, evaluation and rollback.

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

```sh
cd pilot/foldkit-workbench
npm ci
npm run check                        # typecheck, unit/behaviour tests, build
npm run dev -- --port 4330           # then open http://127.0.0.1:4330/studio.html
```

### Verification (browser harnesses)

The three browser harnesses — `studio-acceptance.mjs` (existing regression, 47 checks), `studio-ux.mjs` (Session 01.5, 58 checks: 51 + 7 phone-loop checks; 11 axe states) and `studio-shots.mjs` (screenshot matrix) — **only run inside the verification sandbox**. Each one calls `scripts/verify/guard.mjs` before it launches a browser or opens a URL and exits 3 (`REFUSED …`) unless the runner proved isolation and ownership of the server behind that exact origin. There is no bypass flag; on macOS or a plain host shell they refuse.

```sh
# from the repository root, with browser execution authorised (starts isolated servers and Chromium)
W=$(mktemp -d /tmp/bb-studio-src.XXXXXX); EV=$(mktemp -d /tmp/bb-studio-evidence.XXXXXX)
# tracked + intended untracked files of the working tree (not node_modules, not ignored files);
# use `git archive <rev> pilot/foldkit-workbench | tar -x -C "$W"` for a committed revision instead
git ls-files -z --cached --others --exclude-standard pilot/foldkit-workbench | tar --null -T - -cf - | tar -x -C "$W"
rm -rf "$W/pilot/foldkit-workbench/dist"                             # tracked dist is not used; build goes to the sandbox /tmp
bash pilot/foldkit-workbench/scripts/verify/sandbox.sh studio "$W" "$PWD/pilot/foldkit-workbench/node_modules" "$EV" \
  --stages check,dev,prod --harness acceptance,ux,shots
echo "exit $?"
```

- `sandbox.sh` — bubblewrap: fresh user/pid/net/ipc/uts namespaces, only `lo`, `/usr` read-only, tmpfs `/tmp`, no `/home`, no `/run` sockets, cleared environment, node_modules read-only, the disposable export writable, evidence written to `$EV`. The export must contain only directories and regular files (link count 1); `$EV` must be a fresh private (0700) empty dir disjoint from the export, node_modules and the repository. Fails if bwrap cannot create the namespaces; no host-network fallback. Exits with the runner's status. `sandbox.sh legacy` is disabled (refuses).
- `runner.mjs` — inside the sandbox: isolation proof → **mandatory guard tests** (always first; any failure aborts before check, server or browser) → `check` (tsc, vitest, `vite build --outDir /tmp/verify/dist`, native config loading so nothing is written to node_modules) → `dev` / `prod` (owned server, then harnesses). `check`/`dev`/`prod` and the harnesses are selectable; the guard is not.
- `owned-server.mjs` — Vite dev server or Vite preview of the temporary build from `vite.isolated.config.mjs` (the `unibas` model plugin is not imported), `strictPort` (exit 23 when the port is taken), ready report over IPC; the runner matches the listening socket inode to the child pid in `/proc` before any HTTP request. Browser contexts may reach only `http://127.0.0.1:<port>`, `data:`/`blob:`/`about:`, and WebSockets at `ws://127.0.0.1:<port>`.

Design, verified results and remaining limitations: `docs/build/SESSION-015-CLOSURE.md`.

Start from one of the four starters (Architektur, Budget, Forschung, Lernplan), or ask about PostgreSQL vs SQLite to see a replayed model-format reply. Select objects on the Blackboard; the tray above the composer offers the matching action. State is kept in `localStorage` under `blackboard.studio.v1`; **Labor zurücksetzen** in the rail clears it.

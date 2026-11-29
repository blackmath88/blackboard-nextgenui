# Integration 02 — legacy builder checkpoint

Status: **source edits only, nothing executed.** No test, application code, browser, npm or shell command was run by
the builder. Every statement below about behaviour is a reading of the source, not a receipt. Baseline failures
(v0.5 stale-hello source race, v0.12-portable drawer, v0.13 seven UI assertions) stay historical until the parent
records isolated receipts.

Follow-up 1 (also source-only, nothing executed): awaited scenario closes, fail-closed `/json` listing,
`physicalClick` foregrounds before measuring, full pending re-validation before `register()`, seven
corrupt-then-release controls.

Brief: `INTEGRATION-02-LEGACY-REPAIR.md`. Review input: `REVIEW.md` first section, plus the parent's pre-review of the
first pending-guard draft (stale-intent reclamation removed, `/proc` read errors made fatal, listener snapshot retaken
after the intent read).

## Files changed (exact scope)

| File | Change |
| --- | --- |
| `pilot/foldkit-workbench/scripts/verify/legacy-guard.cjs` | pending registration (intent before listen), `waitOwned` retry on a verified intent |
| `pilot/foldkit-workbench/scripts/verify/legacy-probe.cjs` | optional gate file + `defer`/`block` mode for deterministic startup windows |
| `pilot/foldkit-workbench/scripts/verify/legacy-negative.mjs` | 27 new controls; 3 existing controls tightened, none removed |
| `pilot/app/dev/verify-v0.5.sh` | fresh, bounded SSE subscriber readiness |
| `pilot/app/dev/browser-check.js` | owned-target close, foregrounding, required readiness, diagnostics |

Read but not edited: `legacy-curl.cjs`, `legacy-chrome.cjs`, `legacy-proxy.cjs`, `legacy-browser.cjs`,
`legacy-overlay.mjs`, `legacy-runner.mjs`, `guard.mjs`, `sse-probe.js`. No product file (`app.js`, CSS, `server.js`) touched.

## 1. Guard: pending registration

Order in the listening process: occupied-port check (unchanged, fatal) → publish intent `pending-<port>.json` → kernel
listen → `listening` event → full proof (tmp + rename, as before) → withdraw intent.

- Intent fields: `kind`, run `token`, `netns`, `pid`, `/proc` start time, canonical `role` + `script`, `port`,
  `generation`, `createdAt`, `deadline = createdAt + 5000 ms`. The full proof reuses the intent's generation.
- Published with `link()` (atomic, exclusive). **Any** existing intent for the port is a fatal collision: no stale
  reclamation, no replacement. Recovery is a new isolated run.
- `verify()`: listener snapshot, then intent, then proof. With an intent present the listener snapshot is retaken
  after the intent read and the intent is fully validated. The only non-fatal result is a refusal carrying
  `pending: true`; it never returns a proof, so it cannot authorise a connection. Fatal: malformed/non-object JSON,
  wrong kind/token/netns/port/role/script, `chrome` role, bad generation, TTL not exactly 5000 ms, future
  `createdAt`, expired, dead or non-descendant PID, start-time mismatch, wrong process script, any listener inode
  not owned by the intent's PID, and any `/proc` read error while checking identity.
- No intent present: the previous logic is byte-for-byte the same (no listener = normal refusal; unregistered,
  invalid, stale, wrong-role, replaced/foreign = fatal).
- On `listening`, before `register()`: the exact own-ownership check stays (same in-flight intent, on-disk `pid` and
  `generation` equal this process's, in-memory deadline not passed), and then the on-disk intent is re-validated in
  full with `checkPending(cur, port, listenInodes(port))`. Before follow-up 1 a corrupted token/port/role/netns/deadline
  with intact pid+generation was silently accepted unless a client happened to probe; now the producer goes fatal
  (writes `fatal.json` with its own PID), writes no proof, exits 97.
- Failed listen (`error` event) and failed proof withdraw the process's own intent; `EADDRINUSE/EACCES/EADDRNOTAVAIL`
  stay fatal + exit 97. A process `exit` handler withdraws own unfinished intents.
- `waitOwned` retries only on `pending: true`; every other error propagates as before.

### New controls in `legacy-negative.mjs` (written, not executed)

Expected total if all pass: 41 existing + 27 new = 68 `PASS` lines; the 6 browser negatives are untouched.

1. normal startup withdraws its intent; proof carries a 24-hex generation
2. delayed initial publication: intent denies `fetch` and `legacy-curl` with zero TCP and no fatal; after the gate the proof has the intent's generation and HTTP succeeds
3. delayed restart over an old proof: deny with zero TCP, `waitOwned` waits through the intent without a fatal, new generation
4. –18. fifteen invalid intents, each fatal before TCP on a live gated listener: expired, extended deadline, forged token, wrong role, wrong role with matching script, chrome role, dead PID, wrong live PID, start mismatch, wrong port, wrong namespace, bad generation, wrong kind, truncated JSON, non-object JSON
19. foreign listener under a verified intent is fatal with zero TCP; the owner's real `EADDRINUSE` then exits 97 and removes its intent, no proof written
20. an existing intent (live owner, then dead owner) is never reclaimed: later starters exit 97, the intent file is byte-identical, a client is refused fatally
21. –27. (follow-up 1) corrupt-then-release on port 5915, `defer` gate: the on-disk intent is corrupted with pid and
    generation kept (forged token, wrong port, wrong role, wrong role with matching script, wrong namespace, extended
    deadline, expired), no client probes, the gate is released. Asserted: the producer exits 97 within 5 s,
    `fatal.json` exists and names the producer's PID, no `port-5915.json` proof, `verify` refuses, zero TCP. The
    fifteen earlier tamper controls never release the gate, so they could not show this.

Tightened existing controls: the three occupied-port cases also assert no intent was left; the two restart waits
(5900, 5904) also wait for the intent to be withdrawn.

Determinism comes from `legacy-probe.cjs` only: `defer` holds the `listening` event (kernel listener exists, proof
does not) and `block` blocks synchronously after `listen()` was requested (intent exists, bind not attempted) until
the test creates the gate file. The guard has no test hook.

## 2. v0.5 SSE readiness

`listen()` empties `ev.jsonl` synchronously before the spawn (`sse-probe.js` only truncates once node is running),
then `sse_ready` waits at most 5 s for `"event":"hello"`, and records a `FAIL` if the subscriber exits first or the
deadline passes. The second subscriber (`ev2.jsonl`, previously an unbounded `until` loop) and the demo subscriber
(`dev.jsonl`, previously a loop that fell through silently) use the same helper. No assertion was changed; the
broken-state `rev:null` + `not valid JSON` check is untouched. Pass count on success is unchanged (63); the new
lines appear only as failures.

## 3. Browser harness

- `close()` is async and closes the DevTools target (`Page.close`), verifies via `/json` that the target is gone,
  falls back to `/json/close/<id>`, and reports a `FAIL` if the tab is still listed. The first tab skips the listing
  check because the browser is killed immediately after. Every scenario close is awaited (follow-up 1 added v05
  `b`/`c` and v11 `tab2`; v12/v13 `tab2` and the main loop already were), so the close verdict lands inside its
  scenario.
- Follow-up 1: the `/json` listing fails closed. Only a successful HTTP response that parses to an array and lacks the
  target proves closure. A fetch, HTTP or parse error counts as "still listed"; after the bounded retries that is a
  `FAIL` reading "closure unproven, listing failed: …". Before, any such error returned "closed".
- Every tab sends `Page.bringToFront` before any `Input.*` command or `Emulation.setDeviceMetricsOverride` when it
  is not already the foreground tab.
- `requireReady` replaces the ignored v13 animation wait and follows each 820/1280 px resize in v12 and v13: a
  timeout is a `FAIL` with page state. "Settled" means the tab is visible and no finite animation is running.
- `diagnose` (read-only) reports viewport, horizontal overflow, tab visibility/focus, media queries, running
  animations and per selector the hidden/display chain, box, centre and actual hit target. It is attached to the
  v12 drawer checks and the v13 collapse/drawer checks only when they fail.
- `physicalClick` is the same move/press/release at the element centre; it adds a `NOTE` line when the point does
  not hit the element. No DOM `.click()` was introduced, no assertion expression was changed or removed.
  Follow-up 1: it sends `Page.bringToFront` before measuring, so the centre and `elementFromPoint` come from the
  foreground layout, not only the later `Input.*` dispatch.
- The six exact strings `legacy-overlay.mjs` substitutes are still present and still first occurrences.

## Limits and uncertainties (unverified)

- Residual race, unchanged: ownership is verified before the connection is made (in-process `connect`, and more
  widely for spawned `curl` in `legacy-curl.cjs`). The intent does not close that.
- Chrome's CDP port is registered by `legacy-chrome.cjs` after the listener appears and publishes no intent; that
  file is outside this scope. Callers are gated by `waitOwned`; an early direct connection would still be fatal.
- A starter killed between intent and proof leaves an intent that poisons its port for the run (fatal for later
  starters and clients). Deliberate per pre-review; a legitimate kill inside that window would fail the run.
- 5 s TTL is a guess for a loaded sandbox; a slower legitimate startup is fatal.
- `block` mode assumes Node defers the bind of `listen(port, '127.0.0.1')` past the current tick; control 19 asserts
  "no listener yet" and will fail visibly if that is wrong.
- A full restart between the two reads of the no-intent path can still produce a false "replaced listener" fatal
  (pre-existing).
- Foregrounding as the cause of the v12/v13 failures is a hypothesis. If it is wrong, the same assertions fail again,
  now with diagnostics, and possibly with additional `ready:` failures.
- `Page.close` on a page session and the `/json` listing are assumed to behave as documented under headless Chrome
  and the overlay. With the fail-closed listing, an unreachable `/json` while a secondary tab closes is now a `FAIL`
  (intended); under the overlay the in-process guard can also refuse that fetch, which would show the same way.
- Follow-up 1 read the whole of `browser-check.js`: there are no other `.close()` calls. v11's local `box()` + raw
  `Input.dispatchMouseEvent` drag also measures before the dispatch foregrounds it; it runs on the only tab at that
  point, and it was outside this follow-up's scope, so it is unchanged.
- The six overlay anchors (`const APP =`, `  let target;`, the `new WebSocket` line, `const j = JSON.parse(m.data);`,
  `setFocusEmulationEnabled`, `async goto(url)`) were checked against `legacy-overlay.mjs` after follow-up 1; none
  was edited.

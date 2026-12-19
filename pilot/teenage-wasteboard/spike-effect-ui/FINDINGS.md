# Findings · Mission 01 · composable workspace

Labels used here: **observed** (measured or tested in this repository), **inferred** (reasoned from what was
observed) and **proposed** (not yet tried). All data is synthetic, and every assistant answer comes from the replay
assistant.

## 1 · What the build shows

| Claim | Status | Evidence |
|---|---|---|
| Conversation can be an independent Effect UI module | **observed** | `Conversation.ts`; it holds only the draft and the context selection; 10 tests (`conversation.*`). It never calls the assistant. |
| The assistant is replaceable without touching the workspace | **observed offline** | `Assistant` service; replay, 11 fault fixtures and a proxy adapter selected by URL. Live is **not** exercised. |
| Accepted state survives any recomposition | **observed** | `scales.test.ts`: the fingerprint of decisions is identical at all six scales. A decision made at scale 05 survives the return to 06. |
| Model proposals cannot introduce code, grant rights or overwrite accepted state | **observed against the attacks I wrote** | `governance.test.ts` (17 cases) covers forged ops, extra keys, stale layout or board, wrong request id, duplicate delivery, late reply after cancel, unauthorized module, and tampered snapshot. Not a security review. |
| One catalogue serves three experiences with no component changes | **observed, with caveats** | 0 component lines changed. Replay intents and the engine's template provider needed or showed domain wording (§4). |
| Effect UI makes this simpler than Foldkit | **not shown** | See §2. The governance lives in plain TypeScript, not in Effect UI. |
| A model can compose governed workspaces | **not shown** | Only a deterministic keyword assistant composed anything. A real model's compliance with the workspace channel is unknown. |

## 2 · Measured cost and where the complexity went

Line counts are from `wc -l`. Lines are long, so treat these as rough sizes.

| Part | Lines | Framework-bound? |
|---|---|---|
| 8 modules (components + schemas) | ~950 | yes (Effect UI views) |
| Workspace host (`Workspace.ts`) | 273 | yes |
| Journal, derive, validate, actions, props, catalogue, experiences | ~780 | **no**: pure TS over plain data |
| Engine bridge | 226 | no |
| Assistant (contract, service, replay, faults, proxy) | ~265 | Effect services, not UI |

**Inferred:** the parts that make the workspace governable (one record, replay, the validator, mandates and
receipts) are framework-independent functions. Effect UI contributes component lifetime, typed child events, slots,
command ownership and interruption, layers per subtree, and a solid test harness. Those are real, but they are the
smaller half. A Foldkit host over the same `derive` would likely work. That has not been tried.

**Observed costs specific to Effect UI 4.2.1 (preview):**

- **TS2589** when filling a slot from a host with a large message union. Worked around with `as never`.
- A parent `HtmlScene` does not run child views, so host tests use `childEmit` and must resolve every pending
  command (`Save`) or the test fails.
- `Command.Service` args and success values must be Schemas, which pushes `Schema.Unknown` onto the request and
  reply.
- Experimental API; this is not production guidance.

## 3 · Reversible composition (Section 8)

Six scales are expressed **only** as layout entries on one record (`src/workspace/scales.ts`, `?view=scales`).

| Question | Answer (observed) |
|---|---|
| Does accepted state survive? | Yes, at all six scales (`scales.test.ts`). |
| What resets? | Hover, the unsent draft and context selection, and the evidence instance's inspected option. These are presentation state, on purpose. |
| Two independent instances? | Yes. Two comparisons with distinct ids show one record (test). |
| Shared authoritative record? | Yes. The journal is the only one, and the standalone app writes to the same saved record (`ComparisonApp.ts`, 49 lines of host). |
| Different service implementations? | Yes. The assistant can be swapped per URL, and the store per scale (memory vs localStorage). |
| Permissions change without replacing the module? | Yes, per experience. Not tested mid-session (no revocation flow). |
| Domain duplication? | `props.ts` maps each module once. The workspace and the standalone app share it. |
| Code changed between scales | 0 lines. A scale is data. |

## 4 · Three experiences (Section 10): what needed customization

- **Data only:** fixture, module list, mandates, assistant policy, starters (`experiences.ts`).
- **Code that turned out domain-coloured:** replay keywords ("venues", "approaches"), and "prioritise X" matching
  by label prefix.
- **Engine limits, recorded and not patched:**
  - Template prose assumes the learning-platform domain.
  - Option names are matched exactly.
  - The packet trim drops a named option's claims late in a journey (reported by the fixture author).
  - Durations are whole weeks only.
  - There is no owner field.
- **A real bug the screenshots found:** the scale seed carried technology-selection atom ids into event planning,
  where `en-3` is a different venue, so a "selection" appeared that nobody made. It was fixed, and a test records
  why records are board-local.

## 5 · Architecture evaluation A–E (Section 12)

Full method and numbers are in `research/eval-weighting/RESULTS.md`. The unforeseen requirement was locked weights
with who locked them, plus not-applicable criteria. All five variants were built twice, standalone and embedded.

| | A independent | B shared primitives | C shared logic | D capability | E configurable |
|---|---|---|---|---|---|
| src lines touched | 71 | 81 | 77 | **44** | 67 |
| new failing runs | 0 | 0 | 0 | 0 | 1 (real bug caught by shared spec) |

- **Observed:** D, a typed controlled component, cost least on this change, about 34% fewer lines than E.
- **Inferred:** most of the gain over A and B comes from having **one implementation**, which E also has.
- **Where E wins:** a 9-line page.
- **Traps:**
  - A's two copies diverge on edge input, and the spec misses it.
  - C's default parameters let a caller silently ignore locks.
  - E's custom scorer must handle "not applicable" itself.
- **The largest single lever was the shared behavioural spec**, which applies to every variant.
- **Bias:** one author wrote everything and knew the requirement in advance.

## 6 · Verification (Section 13)

| Check | Result |
|---|---|
| Typecheck (src) | passes. Tests are **not** typechecked (no `@types/node`). |
| Unit + integration | 61 / 61 (`node --test`) |
| Production build | passes (477 kB JS, 152 kB gzip) |
| Browser journey | Headless Chromium via a local Playwright install; 13 screenshots in `shots/`; **0 console errors** |
| Keyboard | Tab reaches the composer, and Enter sends (scripted). No full keyboard audit. |
| Accessibility | Roles and names are asserted in scene tests; live regions are on the log and receipts. **No axe run, no screen reader.** |
| Responsive | 1440 px @2x and iPhone 13 emulation inspected. No real devices. |
| Deliberate failures | invalid proposals, duplicate messages, stale decisions, unauthorized actions, delayed reply after removal, reload mid-request, broken services: all covered by tests; `hang` + close-conversation also checked by hand in the browser |

**Bugs found and fixed during the build:**

- Stale-layout check compared the wrong revisions; caught by a test.
- The catalogue cited a non-existent file; caught by `catalogue.test.ts`.
- The scale seed leaked across experiences; caught in a screenshot.
- Three CSS specificity bugs, including button text invisible on navy; caught in screenshots.

## 7 · Candidate grimoire lessons

Scope: effect 4.2.1 + `effect/ui` preview, synthetic data. Marked *synthetic*. Not written to the catalogue.

| Trigger | Candidate rule | Counterexample or limit | Evidence (≥2 observations) |
|---|---|---|---|
| A workspace where instruments come and go | Keep accepted state in one append-only record and derive every view by replay; persistence is "save the list". | Replay cost grows with the journal; it is memoized per journal, but long sessions are untested. | `scales.test.ts` survival; `store.test.ts` round trip; reload restore in the browser |
| An assistant that may change the UI | Proposals are data in a closed vocabulary, decoded strictly; validate each op against a revision read at send time; apply by policy only where the experience lists the op. | Only a keyword assistant was tested. | forged-op (per-op refusal), escalate (whole reply refused), stale-layout; discovery vs selection policy |
| Restoring a saved record | Bind the record to its board and experience; ids are board-local. | — | snapshot experience guard (`store.test.ts`); the scale-seed leak bug (§4) |
| A control outside the user's rights | Do not render it; show the value read-only. A disabled control can still change state the host never accepted. | Breaks the "same layout for everyone" expectation. | first spike (keyboard moved a locked slider); comparison and timeline mandates here |
| Removing a module with work in flight | The owner of the record issues the long command; removal of the UI that asked sends an explicit cancel. | Effect UI would interrupt automatically if the module issued it, but then the record would not know. | `hang` + close-conversation (browser); `workspace.scene` cancel test |
| Sharing code between surfaces | Prefer one controlled component plus a shared behavioural spec; configurability pays only for very thin pages. | Single author; requirement known in advance. | eval A–E (D 44 vs E 67 lines); E's bug caught by the shared spec |
| Effect UI slot from a big host | Expect TS2589; isolate slot content or cast it, and record the escape. | Might be fixed upstream. | Workspace slot; reproducible on `tsc` |

## 8 · Limitations

- **No live or local model was exercised.** No local endpoint was running; paid calls were out of scope.
- Replay prose for unrecognised intents is a template, not reasoning. Earlier turns in a saved record keep the prose
  they were recorded with.
- No mid-session permission revocation (generation rotation, as studied in the effect-ui M08 branch).
- Context selection excludes atoms from the packet only, not from the engine's own focus heuristics beyond that.
- `localStorage` only. There is no sync, and none is implied.
- Evidence, tasks and decision record have compact faces, but only comparison and timeline have rich compact
  visuals.
- No undo in the workspace. The engine has `undo`, but it is not wired.
- Version pin conflict: the grimoire pins Effect 4.1.4, and this workspace uses 4.2.1 by the owner's direction. The
  engine stays on 4.1.4 behind the bridge.

## 9 · Handoff

```
Mission / slice: CLAUDE MISSION 01 · Teenage Wasteboard composable AI workspace
Repository @ commit (branch): blackmath88/blackboard-nextgenui @ (see PR) (claude/wasteboard-composable-workspace)
Changed: pilot/teenage-wasteboard/spike-effect-ui/** (workspace replaces the spike host); fixtures/event-planning.json,
  fixtures/project-discovery.json (new); docs/software-as-an-activity/README.md (evidence table)
Checked: npm --prefix spike-effect-ui run check → typecheck ok, 61/61 tests, build ok;
  research/eval-weighting → 101/101 (see its RESULTS.md); Playwright journey → 13 shots, 0 console errors
Failed or abandoned: live/local model (none available, not commissioned); axe; screen reader; real devices
Learned: §7 (7 candidates)
Proposed for the grimoire: §7 table rows 1, 2, 5 as method candidates; trial each with one change + metric
Unresolved: does a real model follow the workspace channel? does replay scale to long sessions? Foldkit host over
  the same derive (would isolate what Effect UI itself contributes)
```

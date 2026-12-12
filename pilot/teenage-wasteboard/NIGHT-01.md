# NIGHT-01 · Teenage Wasteboard: from scripted re-enactment to a real engine, at north-star quality

Builder: **Claude Opus 5.5** (main thread + subagents). Adversarial judge: **Codex** (`codex exec -s read-only`).
Wall clock: **4:00**. Building stops at **3:30**; then wrap-up, which must be finished by **3:50**.
Branch: **`teenage-wasteboard/night-01`**. It was created from `teenage-wasteboard/integration` @ 712b086, with `main` @ dbad60b (the Claude review outcome) merged in.
Folder: `pilot/teenage-wasteboard/` only. Run log: `pilot/teenage-wasteboard/RUN-LOG-NIGHT-01.md`. The owner is asleep: log decisions, take the conservative option and keep going.

**This run replaces the two prepared T3 threads (`teenage-wasteboard/interaction`, `teenage-wasteboard/provider`) for tonight.** Do not touch those branches, `pilot/panel-canvas`, or any other pilot.

## 0 · The milestone, and the trap

**Milestone:**
- The five-turn learning-platform journey of the north star (`research/surround-16/16-blackboard-surround.html`) runs in Foldkit **at the original's visual and interaction quality**.
- It must be driven by a **real engine**, not a re-enactment.
- The north star is the acceptance reference for the look; the engine is the acceptance reference for the truth.

**The trap (from `CLAUDE-REVIEW.md`):** at 712b086 the demo looks intelligent without interpreting anything.
- `fixture.respond()` switches on `step`.
- `domain.ts` hard-codes Harbor, Kiln and Lumen and a scenario-shaped `Board` (`weights[4]`, `delay`, `training`, `early`, `columns[9]`).
- `restore()` validates the *script* (at most 5 turns; a project exists if and only if turn 5 is done).
- The turn number picks the instrument.

**Tonight's first job is to make that impossible. Polish comes after.**

**Read, in this order:**
1. the north-star HTML (play all five turns in a browser)
2. `research/surround-16/{README,DESIGN,MORPHOLOGY,ENGINE}.md`
3. `pilot/teenage-wasteboard/{README,HANDOFF,CLAUDE-REVIEW,T3}.md`
4. the 712b086 source and tests
5. the prior art below
6. `FOLDKIT.md` (copy it from `pilot/foldkit-workbench` if missing) and `node_modules/effect/AGENTS.md`

**Prior art: reuse its semantics; don't re-invent and don't run the old runtimes.**

| Need | Source (code + tests) |
|---|---|
| View patch contract, `basis` revision checks, human-owned values (`HumanValue`), pins, history | `pilot/foldkit-workbench/src/studio/{spec,catalogue,context,model,update}.ts` + `studio.test.ts`, `experience.test.ts` |
| Context packet (6000-byte cap, selection, human edits, revisions) | `studio/context.ts` `buildPacket` |
| Fail-closed fact proposals: quote must be a normalised substring of the turn, `proposed`/`author`/`fromMessage`, at most 3 items, malformed reply = reject | `pilot/app/project.js:584-668`, `schemas/extraction.schema.json`, `dev/verify-v0.4.sh` |
| ID-only proposals (no UI string from model text) | `pilot/foldkit-workbench/src/generation/{proposal,validate}.ts`, `src/project/records.ts` |
| **Host-computed why + "not shown"** (no model, cites recorded facts) | `pilot/app/why.js`, `pilot/foldkit-workbench/src/generation/turn.ts` (`omittedRecordIds`) |
| Sharing toggle (accepted records only, capped, omissions listed) | `pilot/foldkit-workbench/src/workbench/*` + `workbench.test.ts:91,304,326` |
| Consent classes (presentation automatic + undo; draft automatic + undoable; commitment needs explicit consent) | `docs/assessment-2026-10.md` §3B |
| Eval runner with injected transport, budget caps, frozen set | `pilot/foldkit-workbench/src/studio/eval/*`, `docs/build/evidence/session-02/eval-set.json` |
| PANEL components (comparison, gantt, graph, conversation, form frame, why, origin) | `blackmath88/foldkit-teenage-wasteland` @ `panel/tiers` 898e8c9, `foldkit/src/panel/` (reference only; copy a file only if it saves time, and cite the SHA) |

## 1 · Owner decisions for tonight

- **Two channels, one turn** (C0 below). The **view channel** follows Studio's patch. The **fact channel** follows the pilot's quote rule plus app-minted IDs.
- **Chat stays in the centre** (Surround layout) for this milestone. "Chat as margin" (assessment §3C) is a later, separate experiment. Do not build it tonight.
- **Live model:** `LIVE_ROUTE: NONE`.
  - The owner may replace that line before starting with `LIVE_ROUTE: http://127.0.0.1:<port> (owner-run proxy) · BUDGET: <n> calls`.
  - If it still says NONE: **no live calls at all.** Everything runs on the mock transport.
  - If a route is set: only that loopback URL, at most the stated budget, and no credentials ever in the repo, the browser or the logs.
- **Hard limits:**
  - no new dependencies beyond the pinned `effect`, `foldkit` and `@effect/platform-browser` 4.1.4 / 0.170.0 (copying source files is fine)
  - no merge, no push to `main`, no PR, no deploy
  - the north-star HTML stays immutable (blob `bc6717730b9edcff9d96654a7ce85c0deff0035b`); reuse its CSS, and never iframe it or execute its script
- **Sound and the G1–G5 ladder:** optional polish, last.

## 2 · Setup (≤ 15 min)

```bash
git fetch origin && git switch teenage-wasteboard/night-01
date   # START → RUN-LOG-NIGHT-01.md
cd pilot/teenage-wasteboard && npm ci --ignore-scripts && npm run check
```

1. **Baseline must be green.** If Python Playwright is missing, create `.venv` in a scratch dir (not in the repo) or reuse an existing one. Run `npm run build && python tests/browser.py` for the baseline walkthrough.
2. **Screenshot the north star** at 1440×900, at the end of each of turns 1–5, into `judge/ref/` (git-ignored; add `judge/` to `.gitignore`). These are the parity references for the whole night.
3. **Check tooling:** `codex exec --help`. Run `date` before every slice.

## 3 · C0 · The contract (write it first, ≤ 20 min, judged)

Write `pilot/teenage-wasteboard/CONTRACT.md` and `src/contract/*.ts` (Effect Schema). Keep it small:

- **Atoms (domain-free kinds):**
  - entity (option)
  - criterion
  - claim (with `source`)
  - quantity
  - task (with stable id + subject + status)
  - relation
  - assumption (human-owned value)
  - decision
  - event

  The **app mints every id**. A scenario's facts load from a **data file** (`fixtures/learning-platform.json`), never from code.
- **State layers:**
  - `facts` (claims with source and time)
  - `accepted` (commitments: selected option, accepted proposals, tasks)
  - `scenarios` (hypothetical overlays on a base revision)
  - `focus` (ephemeral selection)
  - `views` (specimen + atom refs + local view state)

  Every change is an **event** `{ id, actor: human|model|system, baseRevision, subjects[] }`. Adoption is an explicit event. **No model event can write `accepted`.**
- **Turn request (packet):**
  - the question
  - **the board** (accepted state + current scenario + focus + recent human events such as "pilot +4 wks")
  - the revisions
  - sharing state, redacted at the boundary

  Base it on Studio `buildPacket`. Sharing off ⇒ no board facts, ids, changes or derived hints.
- **Turn reply (from provider, untrusted):**
  - `reply` (prose)
  - `mode: prose | update | new_view | proposal | clarify`
  - `views[]`: a specimen from the host's **legal set**, plus atom refs and params
  - `factProposals[]`: kind, text, **quote** that must verify against the turn, at most 3
  - `proposals[]`: e.g. "parallel training −3 wks", which are drafts and inert until accepted
  - `suggestions[]`
  - `basis` (the revisions it read)
- **Host checks, in order:**
  1. decode
  2. revision / stale
  3. references to known ids only
  4. specimen ∈ legal set for the referenced atoms (legality computed from atom kinds: options × criteria → comparison; claims with conflicting sources → evidence; tasks with durations/dependencies → timeline; proposals with consequences → decisions; tasks with status → tasks; accepted facts → summary)
  5. quote rule
  6. consent class

  Any failure ⇒ reject + log + the last good board stays.
- **Why:** each view's "why / not shown" is **computed by the host** from events and the fact store (port `why.js` / `turn.ts` logic). The model's `reply` is never presented as the why.
- **Computation:** scores, dates, margins and the critical path are pure host functions. Use **one** deadline date (14 Sep 2027) and derive everything from it. Expected values: 30 Aug baseline (15 days early) → 27 Sep with pilot +4 (13 days late) → 6 Sep after parallel training is accepted.

**Architecture judge** (§6) before S1.

## 4 · Build plan (cut from the end)

| Slice | Time | Content | Done when |
|---|---|---|---|
| **S1 · Engine core** | 0:35–1:35 | 3 subagents on disjoint folders. **A · store** (`src/store/`): events, layers, revisions, scenarios, adopt, undo (including undo of an accepted proposal), persistence + restore that validates **schema and invariants, not the script**. **B · turn loop** (`src/provider/`, `src/turn/`): packet + redaction, a `Provider` Effect service, `MockProvider`, loopback `LiveProvider`, decode → checks → apply/reject, cancel and late-completion ignore. **C · why** (`src/why/`): host-computed why and not-shown per view. Main thread: C0 types, wiring in `model.ts`, and a **new fixture** that is *model replies as JSON*. | Unit tests per layer. **The mock picks its reply from the packet's content** (question intent + board), not from `step`; an unknown question returns `prose` or `clarify`. A test asserts that no code path reads a turn index to choose a reply or a view (grep check + test) |
| **S2 · Views on atoms** | 1:35–2:30 | Rewire the six instruments (summary, comparison, evidence, timeline, decisions, tasks) from the `Board` struct to atoms + views. Inline birth → board placement chosen from the reply's views, **not from the turn number**. Linked highlighting by atom id across prose, ranking, evidence and timeline. Task identity stays stable when the selection changes. | The five turns pass end to end through the engine: expected numbers (Harbor 75 / Lumen 70 / Kiln 65; TEACH ×3 → Lumen 80; dates as in C0). **Changing-my-mind** passes across reload: complete "Request Lumen sandbox", ask to reconsider Harbor → Harbor is a **scenario preview**, the accepted Lumen dates and tasks are unchanged, discard works, adopt is deliberate. **Vendor sixth question** ("vendor now says the pilot takes 2 weeks"): a new claim with source, the old estimate kept, the consequence shown as a proposal, the accepted date not rewritten |
| **S3 · North-star parity** | 2:30–3:30 | The signature movement: measured lift from the inline rect to the board rect (keys + rect measurement in a Mount), a return token left in chat, compact ↔ full on the same object without losing weights or focus, the "?" sheet with origin / reason / not-shown, the dot display, the segment scores, the draggable pilot with a visible handle + keyboard, reduced motion (placement + announcement instead of travel), a focus path, and narrow widths (1280: no clipping; 390: chat/board tabs). | Side-by-side screenshots (ref | port) for turns 1–5 at 1440×900, plus 1 mid-lift frame, 1280 and 390. Browser suite extended and green. **Visual judge** |
| *(cut first)* **S4 · Second domain smoke** | — | A small second fixture (e.g. choosing a typeface family: 3 options × 4 criteria, 2 conflicting claims, 5 tasks) through the **same** engine and views with zero domain code. | Only if S1–S3 are committed green |
| *(only with a live route)* **S5 · One live turn** | — | One unscripted question over the owner's route within budget. Capture the request, record the reply, validity and latency in the run log, and label the output as live. | Only if `LIVE_ROUTE` is set |

**Never cut:**
- no turn-index dependency
- the two channels with host checks
- host-computed why
- changing-my-mind
- the five-turn numbers

**If S3 runs short:** keep the parity screenshots and log the gaps.

## 5 · Wrap-up (3:30–3:50)

1. **Checks:** `npm run check` and `python tests/browser.py`; paste the outputs.
2. **Docs:** update `HANDOFF.md`, covering:
   - what is engine vs fixture
   - the parity table per turn (matches / differs)
   - the scripted-detection evidence
   - changing-my-mind and sixth-question evidence
   - what is unverified
   - the next three slices (live route; chat-as-margin comparison; second domain live)
3. **Push** `teenage-wasteboard/night-01`. **No merge, no PR.** If issue #27 exists, do not comment on it; the owner will.

## 6 · Adversarial judge protocol (Codex)

Always run `codex exec -s read-only -C "$PWD"`. Attach screenshots with `-i`, save with `-o judge/<slice>/verdict.md`, and copy final verdicts to `pilot/teenage-wasteboard/reviews/night-01-<slice>.md`. Codex's job is to **break** the work.

- **Architecture judge (C0, then again after S1):**
  > Read CONTRACT.md, src/contract/**, src/store/**, src/provider/**, src/turn/**, src/why/**, and the prior art listed in NIGHT-01.md §0. Attack:
  > (1) any path where a turn index, a fixed script order or hard-coded domain names choose a reply, a view or a layout;
  > (2) any way a model reply can write accepted state, set a computed value, mint an id or present its prose as the why;
  > (3) a stale, late, cancelled or malformed reply that changes the board;
  > (4) a packet that leaks board facts, ids or derived hints with sharing off;
  > (5) changing-my-mind: can a selection or a preview alter a completed task or an accepted date?
  > (6) places that re-invent prior art instead of reusing its semantics.
  > Max 7 BLOCKING issues. Last line exactly: VERDICT: PASS or VERDICT: REVISE
- **Parity judge (S3):** ref | port pairs for turns 1–5, mid-lift, 1280 and 390.
  > Attack: spatial composition, reading measure, type, legends, faders, segment scores, dot display, restraint and empty space, whether the object can be followed through the lift, compact/full continuity, focus visibility, and anything that reads as a dashboard or website instead of the north star.
  > Max 6 BLOCKING issues, same last line.
- **Loop:** at most 2 revise rounds per slice. **Always fix** authority, identity, leakage and scripted-path findings, even after the loop. Taste findings are logged. If codex fails: self-critique with the same prompt and mark the slice **unjudged**.

## 7 · Stop and log instead of continuing

- Any live call without `LIVE_ROUTE` set; any credential; any external network; any new dependency.
- A change outside `pilot/teenage-wasteboard/`, or to the north-star HTML.
- The engine refactor breaks the five turns and can't be repaired within 20 minutes. Keep the engine on a sub-branch, restore the last green state, and log it.
- 3:50 elapsed: commit what is green, write the handoff and stop.

# CONTRACT · Teenage Wasteboard engine (NIGHT-01 · C0)

One turn, two channels. The **view channel** follows Studio's patch semantics (specimen + refs + basis). The **fact channel** follows the pilot's quote rule, with app-minted ids. Types: `src/contract/{atoms,state,turn}.ts` (Effect Schema; the same schemas decode replies and can generate the provider's JSON Schema). Prior-art semantics this ports: `PRIOR-ART.md`.

## 1 · Atoms and identity
- **Kinds (domain-free):** `entity` (option), `criterion`, `claim` (with `source`, optional `contradicts`), `quantity` (subject × measure/criterion, with source), `task` (stable id + subject + status, optional duration/dependencies), `relation`, `assumption` (human-owned value), `decision` (with a consequence), `event` (dated milestone).
- **The host mints every id** (`<prefix>-<n>`, counters in `State.nextId`). A scenario's facts load from a **data file** (`fixtures/learning-platform.json`) that uses local `key`s only; the loader maps keys to minted ids. **No code names a domain object** (no "Harbor", "Lumen", "pilot" literals outside fixtures and tests).
- A model can never mint an id. Every id in a reply must already exist in `State.atoms` (or `State.views` for `target`).

## 2 · State layers and authority
| Layer | Holds | Who may write |
|---|---|---|
| `atoms` (facts) | every atom; claims keep `source`, time, `status`, `quote`, `fromMessage` | system (load); model only as `status: proposed` via checked fact proposals |
| `accepted` | selected option, accepted decisions, human assumption values, project task status, adopted project | **human or system events only** |
| `scenarios` | hypothetical overlays `{baseRevision, patch, tasks}` | human (open/discard/adopt); a model reply may *suggest* one only as a proposal |
| `focus` | ephemeral selection | human |
| `views` | specimen + atom refs + compact/pinned + history | model (presentation, auto + undo), human |

- Every change is an **event** `{id, actor, type, baseRevision, subjects[], fromMessage}`; `revision` = applied event count.
- **Adoption is an explicit event** (`scenario-adopted`, `decision-accepted`, `project-adopted`, `selected`). `applyEvent` throws away any event with `actor: model` whose type writes `accepted` (enforced in the store, tested).
- **Changing my mind:** a scenario is an overlay. Views render `accepted` and, when a scenario is open, the scenario **beside** it, labelled PREVIEW. A preview never changes an accepted date, a task status or a task label. Scenario-only tasks get fresh ids. Discard deletes the overlay; adopt is a human event that rewrites `accepted` and keeps completed tasks (status by task id).
- **Undo** reverts the last undoable event by actor-appropriate inverse (including an accepted decision → `decision-withdrawn`).
- **Persistence/restore** validates the **schema and invariants** (ids resolve; accepted refs exist; no model-authored accepted writes in the log; revision = events length; at most one open scenario). It never checks a turn count or a script order.

## 3 · Turn request (packet)
Built like Studio `buildPacket`: `{messageId, question, recent[], sharing, board?}`.
- `board` = accepted state + open scenario + focus + recent **human** events (host-written lines such as "Pilot +4 wks", "TEACH weight ×3.0") + atoms (id, kind, label, subject; capped, `omitted` listed) + views (id, specimen, refs, revision).
- **Sharing off ⇒ the `board` key is absent** (not empty): no atoms, ids, changes, view refs or derived values (no dates, no scores). `recent` carries only chat text the user already sent.
- ≤ **6000 UTF-8 bytes**; trimming drops `recent` oldest first, then atoms beyond the cap (listed in `omitted`).
- The packet is stored on the user turn so the UI can show "what the model saw".

## 4 · Turn reply (untrusted)
`{reply, mode: prose|update|new_view|proposal|clarify, views[], factProposals[≤3], proposals[], projectDraft, suggestions[], basis}`.
- `views[]`: `{specimen, refs[], target}` — specimen must be in the host's **legal set** for the referenced atoms.
- `factProposals[]`: `{kind, subject, point, text, quote, sourceWho, measure, value, unit, supersedes}` — becomes a `proposed` claim/quantity (status, quote, `source.reportedBy`, fromMessage); `supersedes` keeps the old fact (it becomes `superseded` only when a human accepts the new one). **Accepting a fact never rebinds a computation**: schedule durations come only from `accepted.bindings`.
- `proposals[]`: `{label, task, effect, deltaWeeks, basedOn}` — drafts, inert until a human accepts (`decision-accepted`). `effect: start` shifts the task by `deltaWeeks` (a proposal parameter). `effect: duration` rebinds the task to the `basedOn` quantity on acceptance; `deltaWeeks` must be null (the host computes and displays it — the model never sets a computed value).
- `projectDraft`: `{subject, titles[]}` — draft tasks; the host mints task ids, status `todo`; adoption is a human event.
- The reply's prose is shown as the answer only. **It is never shown as the why.**

## 5 · Host checks (in order; first failure rejects the whole reply, logs `reply-rejected`, board unchanged)
1. **decode** strictly (`decodeReply`: `onExcessProperty: 'error'`; fact proposals and proposals are discriminated unions — `claim|quantity`, `start|duration` — with no nullable maybe-fields)
2. **request identity + stale**: the reply applies only if `state.inFlight` exists and `reply.requestId === inFlight.requestId` (the host's own captured id; cancelled/superseded/late replies are dropped silently, board unchanged). Stale is judged against the **host-captured** revision, not the provider's claim: `state.revision === inFlight.capturedRevision` (no human or system change since sending), checked when the reply arrives **and again at apply**; additionally `basis.revision` must equal `capturedRevision` when sharing was on and must be `null` when it was off
3. **known ids only**: every `refs`, `target`, `subject`, `task`, `supersedes`, `basedOn`, `projectDraft.subject` resolves to an existing atom/view, or is a **reply-local ref** (`p#i` proposals, `t#i` project titles, `f#i` fact proposals) whose index exists in this reply. **Typed**: `task` must be a task atom; `effect: duration` needs `basedOn` = a quantity atom or `f#i` of kind quantity whose measure is `duration` (or the task's `durationFrom`) for that task's subject; `supersedes` must be the same kind, subject (and measure); `subject` of a fact must exist; view `target` must be a view of the same specimen. After all checks pass the host mints ids for the drafts and rewrites local refs atomically; a model never supplies a persistent id for a new object
4. **legality**: specimen ∈ `legal(atoms referenced)`, computed from kinds:
   - entities ≥2 × criteria ≥1 with score quantities → `comparison`
   - claims on one subject with ≥2 different sources and a `contradicts` link → `evidence`
   - tasks with durations/dependencies → `timeline`
   - decisions (proposals) with consequences → `decisions`
   - tasks with status → `tasks`
   - accepted facts / any non-empty set → `summary`
5. **quote rule**: `norm(t) = t.replace(/\s+/g,' ').trim().toLowerCase()`; `norm(turnText).includes(norm(quote))` against the user's question first, then the reply; `fromMessage` = the message where it matched; miss ⇒ reject
6. **consent class**: presentation (views) automatic + undo; draft (fact proposals, proposals, project draft) automatic as draft + undoable; **commitment** (select, accept, adopt, task done) only from a human event — a reply that would need one is rejected
Sharing off ⇒ only `prose` or `clarify` with no views, refs, proposals or fact proposals is legal (anything else is rejected); `basis.revision` must be `null`.

## 6 · Why (host-computed)
Per view: **why shown** (the event that placed it, the question's message id, the human events it reflects, the facts it projects with sources) and **not shown** (atoms of a legal kind for this specimen that the view omits, and why: not referenced, superseded, proposed-only, outside the scenario). Ported from `why.js` / `turn.ts` (`omittedRecordIds`). No model text.

## 7 · Computation (pure host functions)
- **Score** = round(20 × Σ score·w / Σ w) per entity over criterion scores; weights are assumptions (human values). Equal weights: Harbor 75 / Lumen 70 / Kiln 65; TEACH ×3 → Lumen 80.
- **Schedule**: anchored at the `event` atom with role `start` (2027-03-01) — persisted in the fact layer, not in code; each schedule task starts at max(end of dependencies) + lag; lag = the shift assumption whose subject is that task (pilot shift) + Σ accepted decisions with `effect: start` on that task; duration = the quantity named by `accepted.bindings[task]`, or for a `durationFrom` task `accepted.bindings[task@selectedOption]` (one binding per option, seeded at load). Bindings change **only** through an accepted `duration` decision; accepting or superseding a fact never rebinds. Launch = max end over **all** tasks (dependency sinks), never array order. Proposed quantities never feed the accepted schedule. With no selected option the schedule for a `durationFrom` task is undefined and the timeline is not legal (the mock answers `clarify`). Launch = end of the last task. **One deadline** (the `event` atom, 14 Sep 2027): margin in days.
  - Vendor sixth question: the user's report becomes a `proposed` quantity (pilot duration 2, source vendor, reported by user, quote verified) that `supersedes` the 6-week estimate, which stays; the reply's proposal "Use the vendor's 2-week pilot" (pilot, −4, duration, basedOn) is inert; the accepted date does not move until a human accepts.
  - Expected: **30 Aug** (15 days early) → pilot +4: **27 Sep** (13 days late) → parallel training (training −3) accepted: **6 Sep** (8 days early).
- A preview computes the same functions on `accepted ⊕ scenario`; accepted results are always computed from `accepted` alone.

## 8 · Provider and mock
- `Provider` is an Effect service (`Context.Service`), `reply(packet) → Effect<unknown, ProviderError>`; the host decodes. `MockProvider` reads **only the packet**: question intent (keyword classes over the question text) + board contents (which atoms/views/human events exist). It never reads a step, a turn count or a chat length. Unknown intent ⇒ `prose` or `clarify`. Replies are templates in `fixtures/mock-replies.json` resolved against packet ids. `LiveProvider` posts to a loopback route only if one is configured (tonight: none).
- **No code path may use a turn index to choose a reply, a view or a layout** (test + grep check in `tests/`).

## 9 · S1 folder ownership
A · `src/store/` (events, layers, revisions, scenarios, adopt, undo, persistence/restore) · B · `src/provider/`, `src/turn/` (packet + redaction, Provider service, MockProvider, LiveProvider stub, decode → checks → apply/reject, cancel, late-completion ignore) · C · `src/why/` + `src/compute/` (score, schedule, legality, why/not-shown). Main thread: `src/contract/`, `fixtures/`, `src/model.ts` wiring.

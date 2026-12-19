# Teenage Wasteboard · composable workspace (Effect UI)

**[Product vision](../../../VISION.md) · [Current implementation brief](../../../DYNAMIC-WORKSPACE.md) · [Effect UI workspace PR](https://github.com/blackmath88/blackboard-nextgenui/pull/35)**

Start with a conversation. Let the right instrument appear when it becomes useful. Move a control and ask “Why did that change?” The answer should reflect the edit. Close the instrument and keep the decision. This two-way interaction is the product goal. Guided replay is one test of it.

The Wasteboard rebuilt as a workspace of governed functional modules on **Effect UI** (`effect@4.2.1`, `effect/ui`,
experimental preview). A conversation and a catalogue of instruments (comparison, timeline, decision record,
evidence, tasks, summary, activity) compose around one decision. Instruments join and leave as the activity
changes. **Accepted state lives in one record, never in the instruments.**

Status (Mission 01C): the default route is now an **open conversation** that starts empty. Both directions of the
loop work end to end with an **offline rule-based provider** (`src/open/rules.ts`), which is not a model and is
labelled so in the UI. axe reports 0 violations at 390, 768 and 1440 px. **No live model was reachable**, so live
language understanding is unverified. See [§ Open conversation](#open-conversation-mission-01c) and
[research/01c/FINDINGS-01C.md](research/01c/FINDINGS-01C.md).

## Run it

Requires Node ≥ 24, run from `pilot/teenage-wasteboard/`. The parent package supplies `tsc` and `vite`:

```bash
npm install && npm --prefix spike-effect-ui install
```

```bash
npm --prefix spike-effect-ui run dev
```

That serves the app on a loopback port only: http://127.0.0.1:4342/. There is no tailnet preview, because this
mission found no authorized preview infrastructure to use.

```bash
npm --prefix spike-effect-ui run check
```

`check` runs typecheck (src and tests), 84 tests (`node --test`) and a production build.

| URL | What |
|---|---|
| `/` | **Open conversation**: empty, instruments emerge from what you say (offline rule-based provider) |
| `?experience=technology-selection` | Guided example A: choose a learning platform (replay) |
| `?experience=event-planning` | Workspace B: repair café festival (weights fixed by the committee) |
| `?experience=project-discovery` | Workspace C: library tool lending (evidence-led; nothing auto-applies) |
| `?app=comparison&experience=…` | The comparison as a standalone app over **the same saved record** |
| `?view=scales` | Section 8: six scales of one activity, with live checks |
| `?view=matrix` | Section 7: the abstraction matrix, generated from the catalogue |
| `&assistant=fault:<kind>` | A controlled failure (see below) |
| `&scale=1..6` | Open a scale on an in-memory copy (your saved record is untouched) |

The record is saved per experience in `localStorage`. **Reset** in the footer clears it after a confirm.

## Open conversation (Mission 01C)

Open `/`. Nothing is preloaded. Try this, in your own words if you like (the rules match families of phrasing, not
these sentences):

1. *We have three places for a neighbourhood concert. Can we talk it through?* It asks which places. No instrument
   appears yet.
2. Name them, then say what matters (*the last train matters more than price*). The comparison emerges on the right,
   and **Established** appears on the left. The weight it suggests waits for your click.
3. Rate each place by pressing the segments, or say *Harbour Hall is great for the last train*. Ratings from
   your words carry your quote.
4. Drag a weight. Nothing is sent while you drag. On release, a chip appears above the composer:
   `WEIGHT LAST TRAIN ×1 → ×3 · SENT WITH YOUR NEXT MESSAGE`. Press the chip to withhold it.
5. Ask *Why did that one move up?* The answer names the change, the before and after ranks and scores, and the
   ratings that caused it. These are the engine's numbers, recorded when you moved the fader. Change a different
   weight, ask again, and you get a different answer. If nothing moved, it says so.
6. *Let's just talk for a moment.* Unpinned instruments recede. Established keeps the record and offers
   **Bring back comparison**. *Bring back the comparison* restores it with the same state. Pin it first, and it stays.
7. Close an instrument yourself and it won't be re-placed on an unrelated turn, only when you ask for it.
   **New conversation…** is the only delete, and it asks first.

Live models use the same protocol through the proxy's `/open` route (see [Commissioning](#commissioning-a-live-model)).

## What to try first (guided example A)

1. Open `/` and pick **Help me choose a learning platform**. The comparison joins on the right. The answer shows the
   proposal `add comparison … applied`, because this experience lets layout proposals apply by policy.
2. Click **Lumen**, then ask **Include the consequences for our timeline**.
3. Ask **What happens if we prioritise teaching?** It proposes `set TEACH to 3` and **waits**: scenario changes never
   apply without your click. Apply it and watch the ranking move.
4. Ask **How could we compensate for that?** The board receives two decisions as *proposals*. Accept one right in
   the conversation; the decision record shows it with its source message.
5. Ask **Remove the planning tools and return to our discussion**, then **Apply all**. You are back to the
   conversation alone. Reopen any instrument from **Add module**: every decision is still there.
6. Reload the page. Everything comes back by replay.
7. Open **Comparison app** in the top bar. It is the same selection and the same weights, with no conversation and no
   assistant. Change a weight there, then go back to the workspace.
8. Try `?assistant=fault:forged-op`, `fault:escalate` and `fault:hang`. For `hang`, close the conversation while it
   waits.

## Shape

```
                   ┌──────────── Workspace host (src/workspace/Workspace.ts) ────────────┐
 user ── module ──▶│ request → mandate (experience) → engine check → journal entry        │
                   │ Ask command ─▶ Assistant service (replay | fault | proxy)            │
 assistant reply ─▶│ decode envelope → engine checks board channel → validator checks      │
                   │ workspace ops → open | applied by policy | refused (with reason)     │
                   └──────────────┬──────────────────────────────────────────────────────┘
                                  │ derive(experience, journal)  — pure replay, memoized
              board (engine, effect 4.1) · transcript · instances · receipts · proposals
                                  │ props.ts → plain props + mandate
        Conversation · Comparison · Timeline · Decisions · Evidence · Tasks · Summary · Activity
```

- **One authoritative record.** `src/workspace/journal.ts` defines entries: human decisions, questions, raw replies,
  failures, cancels, layout ops and dismissals. Everything shown is derived by `derive.ts`. Persisting means saving
  the list, and restoring means replaying it. Every entry is re-checked on replay, so a tampered snapshot is refused
  entry by entry (tests: `governance.test.ts`, `store.test.ts`).
- **Modules are controlled views.** They receive props and a mandate and emit requests. Their own state is only what
  should die with them: hover, the unsent draft and context selection, or which option an evidence instance shows.
  The catalogue lists this per module (`src/workspace/catalogue.ts`), and `tests/catalogue.test.ts` checks that every
  file and test it cites exists.
- **The conversation is a module like the others.** It does not call the assistant; the host does, through the
  `Ask` command (`src/workspace/Ask.ts`). Removing the conversation while a request is pending appends `cancelled`
  and interrupts the command. A late reply is refused by id.
- **The engine is untouched.** It still runs Effect 4.1.4. The Foldkit app next door still uses it, and
  `src/bridge/engine.ts` is the only file that imports it, passing plain data only.

### Assistant service (Section 5)

`src/assistant/Assistant.ts` is one `Context.Service`. The workspace never knows which implementation answers, and
the footer always says which one does.

| Implementation | Selected by | What it is |
|---|---|---|
| `replay` (default) | nothing | The engine's existing template provider for the board, plus keyword intents for workspace proposals (`replay.ts`). It reads only the request and is labelled `replay` everywhere. **Not a model.** |
| `fault:<kind>` | `?assistant=fault:…` | `unavailable`, `timeout`, `budget`, `malformed`, `stale-board`, `stale-layout`, `forged-op`, `escalate`, `wrong-request`, `slow` (2.5 s) and `hang` (`faults.ts`). |
| `live` | `?assistant=live&provider=<adapter>&model=<model>` | Posts the engine packet to the pilot's existing loopback proxy (`../proxy/server.mjs`). The proxy speaks the existing board contract; the views a model places become *mount proposals*, validated like any other. |

#### Commissioning a live model

Not commissioned. No key was read, no paid request was sent, and the proxy was not started. On 2026-12-19 a probe of
loopback ports 11434, 1234, 8080, 8000, 5001 and 4350 found nothing listening, and no `ollama` or `lms` binary was
installed. The documented host `nebuchadnezzar:11434` doesn't resolve from this machine and isn't a tailnet peer.
Network configuration was not changed. To commission a local model (no key, no cost), from `pilot/teenage-wasteboard/`:

```bash
OPENAI_COMPAT_URL=http://127.0.0.1:11434/v1 node proxy/server.mjs
```

```bash
curl -s http://127.0.0.1:4350/health
```

Then open `http://127.0.0.1:4342/?assistant=live&provider=openai-compat&model=qwen3:14b` (any model name the
endpoint serves). Open sessions post to `/open`, which has its own prompt (`proxy/open-prompt.md`) and schema
(`proxy/open.schema.json`). Guided experiences post to `/reply`. In general, the owner would:

1. Choose an adapter and set its environment in the shell that runs the proxy.
   - **Local model (Ollama or LM Studio), no key, no cost:** set `OPENAI_COMPAT_URL`, for example
     `http://127.0.0.1:11434/v1`.
   - **Paid provider:** set `MISTRAL_API_KEY` or `OPENAI_COMPAT_API_KEY`, following `../proxy/credentials.mjs`.
     These count against the owner's budget.
2. Run `node proxy/server.mjs` from `pilot/teenage-wasteboard/`. It binds port 4350 on loopback and refuses other
   Host headers. `GET /health` shows which adapters are ready without revealing values.
3. Open `?assistant=live&provider=openai-compat&model=<name>`. Add `&proxy=http://127.0.0.1:<port>` if the proxy
   runs on a different port.

What has been tested is the contract: envelope unwrapping, the error mapping and the mount-proposal path. It has not
been tested against a real model, so model compliance with the workspace channel is unknown.

### Proposals (Section 9)

The model can propose `mount`, `unmount`, `present`, `adjust`, `select` and `review`, and nothing else
(`src/assistant/contract.ts`). Decoding is strict: an extra key such as `grant` or `script` refuses the whole reply.

`validate.ts` checks each operation in this order: stale basis (layout revision at send = claimed = now), then
experience policy (may it propose this at all?), then known module or existing instance or existing atom, then typed
bounds, then layout rules.

A valid proposal is still a proposal:

- `mount` and `present` apply automatically only where the experience lists them in `autoApply`. That is
  technology selection and event planning, never discovery.
- `adjust`, `select` and `unmount` always wait for a click.
- Board proposals (decisions, facts) are accepted as human decisions, so the engine judges them again.

## Three experiences, one catalogue (Section 10)

| | Technology selection | Event planning | Project discovery |
|---|---|---|---|
| Fixture | existing `learning-platform.json` | **new** `event-planning.json` (venues) | **new** `project-discovery.json` (approaches) |
| Modules | all 8 | no evidence | no timeline, no tasks |
| Rights changed | — | `comparison.weigh = false` | `timeline.shift = false` |
| Assistant may | everything | everything | no `adjust`; nothing auto-applies |
| Component code changed | 0 | 0 | 0 |

**What needed customization beyond data:**

- **Replay intents** (`replay.ts`) needed the words "venues" and "approaches". The "prioritise X" matcher matches
  criterion labels by prefix, which is fragile.
- **The engine's template provider** speaks the learning-platform domain. In other domains it suggests "Adjust the
  weights" where weighting is not granted, and draft tasks begin with "Request trial access". It matches option
  labels exactly ("lending shelf" does not find "Lending shelf pilot"). These are engine limitations. They are
  recorded here and not patched.
- **Fixtures** have no owner field (owners live in task titles) and only whole-week durations.
- **A record is board-local.** Atom ids mean different things in different fixtures. The scale seed initially leaked
  a technology-selection selection into event planning; this was found in a screenshot and fixed, with a test added.

## Effect UI, as used here

| Concern | How | Note |
|---|---|---|
| Controlled modules | props + `events` + `onEmit` | Same pattern as the spike, now for 8 modules |
| Compact in chat | `slots: ['attached']` on Conversation; the host fills it | `slots: { attached }` hit **TS2589** ("excessively deep") against the host's message union, so it is cast `as never`. This is a type escape and is flagged. |
| Assistant call | `Command.Service` `Ask` + `Command.map` + `Command.interrupt(Ask)` | The run belongs to the host instance, so removing the conversation does not kill it; the host cancels explicitly |
| Persistence | `Command.Service` `Save` over a `Store` service (localStorage or memory) | Strict `Schema` decode on restore |
| Provider choice | `Component.provide(Ask.layer.pipe(Layer.provide(assistant)))` at the root | Swapped by URL; nothing below knows |
| Failure isolation | `onFailure` + `fallback` per instance | A failing module shows one line; the rest keeps working |
| Tests | `Story` (logic), `HtmlScene` + `childEmit` + `resolve(Ask/Save)` (wiring) | A parent Scene does not run child views; every pending `Save` must be resolved or the test fails |

## Files

```
src/bridge/engine.ts        the only door to the 4.1 engine (projections, send/receive, template provider)
src/assistant/              contract, service, replay, faults, proxy, select
src/workspace/              journal, derive (replay), validate, catalogue, experiences, actions, props,
                            Ask, store (persistence), scales, Workspace (host)
src/modules/<8 modules>/    each a self-contained Effect UI component with its schema
src/apps/ComparisonApp.ts   standalone host (scales 01 and 06)
src/research/               Matrix, Scales, levels.ts (sub-module pieces, honestly marked shared/duplicated/missing)
research/eval-weighting/    Section 12 architecture evaluation (own tests; see its RESULTS.md)
tests/                      61 tests (see FINDINGS.md for what each group proves)
shots/                      screenshots of the offline journey (desktop @2x, mobile)
```

The first spike, two modules in two experiences side by side, is in git history at commit `6099449`. This
workspace replaces its host.

See **[FINDINGS.md](FINDINGS.md)** for results, measured costs, candidate grimoire lessons, limitations and the
handoff.

# Mission 01D: give Blackboard a brain (findings)

Date: 2026-12-19. Branch `claude/wasteboard-model-brain`, draft PR blackmath88/blackboard-nextgenui#40 (base `claude/wasteboard-two-way-chat`).

## Headline

**No real model was run, so there is no evidence of live adaptation.** The host can now carry a model safely:
- a governed Morrow adapter;
- a richer protocol with history, plans, removal and undo;
- interpretation safeguards;
- an evaluation harness that runs the same journeys through any provider.

The only provider exercised end to end is the offline rule-based baseline. On unseen conversations it is weak, as expected (see below).

Evidence levels, recorded separately as VISION.md requires:

| Level | What it shows | Status |
|---|---|---|
| Deterministic replay | 01C journeys plus 16 unseen conversations through the rule baseline | done (`research/eval-01d/results-rule.json`) |
| Simulated provider | Morrow contract, token handling, failure mapping (fake Morrow over loopback HTTP) | done (`tests/provider/proxy.morrow.test.ts`) |
| Host safeguards with injected replies | a model's readings, forged plans, undo of withheld changes | done (`tests/open.brain.test.ts`) |
| Actual model on unseen turns | | **not run: blocked** |

## P1 · Real model connectivity

Investigation used only documented configuration and the existing tailnet peer list. No scanning, no network changes, no token lookup.
- `blackmath88/fleet` inventory: nebu = `nebuchadnezzar`, reported hostname `nzxt`, Intel Arc Pro B60. Morrow, llama-sycl and the Ollama rollback all run there. bruh is this Mac mini. linuc is an office worker with no inference service.
- `tailscale status`: **nzxt has been offline for 42 days.** linuc is active.
- On this Mac, `/usr/local/bin/ollama` points to a removed app and `~/.ollama` is absent. Loopback 11434, 1234, 8080, 8000 and 5001 refuse connections.
- Morrow's contract (`morrow-local-llm/docs/control-plane-v0.md`) allows clients only through `POST /v1/compute` with a bearer token. The raw model server stays loopback-only on nebu.

Built: `proxy/adapters/morrow.mjs`.
- Sends `field/morrow-compute/v1`, `compute.infer`, profile `workbench`, a scope, `temperature 0`.
- Adds no unknown fields, which Morrow rejects. Enforces Morrow's message limits.
- Takes `MORROW_URL` and `MORROW_SERVICE_TOKEN` from the proxy's environment only. The token is scrubbed from logs, errors and replies.
- Treats a policy refusal as an error, never as an answer.
- Refuses `result.synthetic: true` (Morrow's mock backend), so mock output can never be shown as a model reply.
- Plain capability: the reply schema goes in the prompt and the proxy's single repair retry applies.

**Exact blocker and commissioning:**
1. Power on nebu so it rejoins the tailnet, and confirm Morrow with `curl http://<nebu-tailnet-ip>:8766/health`.
2. Start the proxy with `MORROW_URL=http://<nebu-tailnet-ip>:8766` and the owner's client token copy in `MORROW_SERVICE_TOKEN`.
3. Open the app with `?assistant=live&provider=morrow&model=<model>`, or run `EVAL_PROVIDER=morrow EVAL_MODEL=<model> node research/eval-01d/run.ts live`.

Alternative, which needs the owner's permission to install and download: reinstall Ollama on this Mac, pull a small model, and set `OPENAI_COMPAT_URL=http://127.0.0.1:11434/v1` with `provider=openai-compat`.

## P2 · Evaluation

`research/eval-01d/run.ts` drives any provider through the same host path as the UI: ask, reply, the policy's auto-apply, derive.
- Journeys: the 01C journeys replayed **from their recorded steps**, so the original scripts are unchanged and blind and parser-aware stay separate, plus `unseen.json`: 16 conversations by an independent author who did not read `src/`.
- Machine metrics: schema validity, refused ops, ops awaiting the person, unnecessary activation, unsupported requests declined, canned fallbacks, unexplained numbers, latency.
- Judgement metrics: scored by an independent reader in `JUDGED-RULE.md`.

Rule baseline, machine metrics (after the fixes below):

| Set | Turns | Canned fallback | Ops waiting for person | Mounts | Unnecessary activation | Unexplained numbers |
|---|---|---|---|---|---|---|
| blind-01c | 69 | 30 | 13 | 12 | 0 | 0 |
| parser-aware-01c | 40 | 8 | 7 | 9 | 0 | 0 |
| unseen-01d | 88 | 35 | 4 | 5 | 0 (of 9 checks) | 0 |

Independent judgement (`JUDGED-RULE.md`, rule baseline):
- **01C original rubric:** pass 1 (blind) 144/178 against 103/178 at 01C; relevance 9/28 against 3/28. Pass 2 (parser-aware) 102/120 against 93/120.
  - Caveat: 01C auto-accepted rating proposals; 01D leaves interpreted ones waiting, so the runs are not strictly like-for-like.
- **Unseen:**

| Measure | Result |
|---|---|
| Goal expectations met | 15/170 (8.8%); 31 met or partly met |
| Fully relevant turns | 9/88 |
| Correct instrument | 5/18 |
| Context understanding | 1/35 |
| Numbers in prose matching the board | 8/8 |
| Specific refusals of unsupported requests | 4/6 |
| Recovery from wrong proposals | 0/4 |
| False statements about its own actions | 4 (no invented outside facts) |

**Model vs rule:** the model column is *not run*. Schema validity alone would prove nothing here: the rule provider is 100% schema-valid and still misses 91% of goal expectations on unseen turns.

## P3 · Interpretation and authority

- A rating taken from words **applies by itself only when the words state the number for that cell**: "a 4", "4/5", "4 on price", "price: 4".
- Waits for the person:
  - negation;
  - hedges ("maybe", "I guess");
  - alternatives ("a 3 or a 4");
  - corrections ("I meant 2, not 4");
  - adjectives ("not bad", "great food but awful service");
  - measurements ("a 2.5h flight", "45 a head").
- The judge found one real failure before the fix: "2.5h flight" was applied as a stated 2/5. It is now fixed and covered by regression tests.
- A hand edit **supersedes** every open board suggestion: it stays visible but can no longer be accepted.
- Weights, choices, removals and undo always wait for the person. `plan` is applied by policy only when every task label and duration appears in the person's own words. This is re-checked on replay, so a tampered journal cannot slip a plan in.

## P4 · Vocabulary

The open session now offers timeline, tasks, decisions and evidence, using the existing modules. Each is fed **only by the session**:
- **Timeline:** the stated plan, with the engine's own dates and margin.
- **Tasks:** cards for the stated plan, movable under the `move` mandate.
- **Decisions:** what the person decided (choices, removals, weight changes) and its effect on the leader.
- **Evidence:** where each rating came from (the person's words or the instrument).

New protocol ops: `drop`, `plan`, `revert`. Scenario tests cover starting without a comparison, comparison → schedule, a new constraint, a changed assumption that is undone, removing an alternative, a reopened decision and a change of subject.

## P5 · Conversational memory

Every request now carries:
- `history`: the last 12 hand changes before the pending window, each with its board revision, plus `omitted.olderEvents`;
- `plan`.

Any event the person withheld at any question is excluded from every later request, `events` and `history` alike, and cannot be targeted by `revert`.
- Fixes the 01C limitation (F8): "why did the ranking change?" asked after an unrelated question now finds the change and says it came before the last message.
- Supports "what was it before", "undo my last adjustment", "go back to what I changed earlier" (the change before the latest) and "compare with the previous scenario".

## P6 · Product

- Each comparison row has a ✕ remove control. Removal recalculates deterministically. A recorded choice of another alternative follows its label across the rebuild; choosing the removed one lets the choice lapse.
- The Established panel lists **your recent changes** with Undo. Undo is a new change; history is never rewritten.
- Phone layout: the comparison no longer scrolls sideways (no "vs equal" column or score bar under 720 px). The conversation scroller is keyboard-focusable.
- axe: 0 violations at 390, 768 and 1440. No console errors.
- Visual identity is NIGHT-02 unchanged.
- Evidence: `docs-shots/01D/` (11 steps at each width) and `01d-journey-1440.webm`.

## Remaining blockers and gaps

1. **No model available** (see P1). Every claim about live adaptation remains unverified.
2. The rule baseline's framing misses common shapes ("shortlist: …", "compare X and Y on Z"), half-frames, swapped options and criteria, and one clause per sentence. This was deliberately not extended, per the mission.
3. A removed alternative comes back on undo **without** its old ratings. This is said plainly but is still a loss.
4. Plans are sequential only: no dependencies, no parallel tasks, no task removal.
5. Shots and the recording come from the rule provider; there is no live-model recording.

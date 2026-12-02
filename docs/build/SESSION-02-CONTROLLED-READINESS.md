# Session 02 — controlled composition readiness

Status: preparation only. **Live application inference is explicitly excluded from integration 02.** No route, credentials, SDK, paid service, middleware or outbound model access is enabled. The old handoff is retained as historical source, including unverified model names and prices; this record does not endorse those values.

## Concrete next outcome

Start from the exact tested integration revision recorded in `INTEGRATION-02.md`. Prove an offline transport through the studio's actual update path: question → validated complete representation → local edit/selection → explicit discussion → revised representation → reload with human edits/pins intact. An offline evaluator that manually mirrors these actions is supporting evidence, not proof that the UI path works.

Read `SESSION-02-IMPLEMENTATION-BRIEF.md` for detailed acceptance. The existing synthetic 19-step JSON and the historical proposed 21-turn plan are distinct; preserve both and explicitly select/freeze the intended live set before evaluation. Structural novelty must not reward unnecessary complexity or penalise a well-fitting familiar representation. Blind usefulness/fit review remains necessary.

## Frozen offline evaluation reference

`evidence/integration-02/session-02-input-manifest.json` records exact source revision `c85cda8b0e0fd95f42595d50fcc8e1f11724d63a`, file/prompt SHA-256 and UTF-8 byte lengths. The existing JSON dataset hash is `9ddce5bcaa4b9f1406828aa630eded53d6170e9db3c9f38aff1804a3777c865e`. Parent parsed data only: 19 unique steps in five journeys, every evolution target exists, and recorded file bytes equal the committed source. No application/evaluator/model was executed to create this manifest. Independent Codex data-only review verified all file/prompt hashes, byte lengths, counts and the scope distinction; no findings.

| Journey | Steps | What the existing fixture asks to preserve |
| --- | --- | --- |
| Research | 4 | Sources, selected finding, contradictory evidence, text-only clarification |
| Comparison | 4 | Human weight, changed leader, two selected options, text-only clarification |
| Project | 4 | Moved task, changed duration, dependent timeline and selected-task context |
| Architecture | 4 | Selected node and existing identities across diagram evolution |
| Open composition | 3 | Human duration edit while changing representation form |

The dataset contains 8 required-patch, 9 optional-patch and 2 no-patch steps; interaction kinds are 12 ask, 4 select, 2 edit and 1 move. This is the exact **offline reference**, and a proposal for a first bounded future evaluation. It is not an approved live dataset or proof that the runner executes the UI semantics correctly.

The older handoff describes a 21-turn composition (four openings × four turns plus five novel questions), but its cited current JSON actually contains the later 19-step set. The 21-turn plan is retained as historical scope; its full concrete prompts are not frozen by that paragraph. Do not label the current JSON “21 turns,” assume 19 and 21 are equivalent, or dispatch either live set before selecting the concrete prompts and permissions. Additional cancellation/staleness/reload/pin/invalid-context tests are offline safety regressions, not extra paid evaluation turns by implication.

## Offline implementation gates

| Gate | Current source observation | Required proof before live wiring |
| --- | --- | --- |
| Effective workspace validation | `eval/semantic.ts` unions previous/replacement objects and treats any object as a possible source. | Removed objects cannot satisfy references; source links resolve to actual source objects; duplicate/ambiguous pane-qualified references and invalid focus are rejected. |
| Action fidelity | `eval/runner.ts::act` manually writes assumptions/card state. | Reuse actual interaction semantics or prove equivalence, including clamp/revert, provenance, pane revision and repeated IDs. |
| Atomic streaming | Current studio uses deterministic director/replay. | Partial JSON cannot mutate the workspace; exactly one accepted final patch; interruption and malformed completion preserve the last usable view. |
| Concurrency | No live request-generation contract is wired. | Cancellation, duplicate final, conversation switch, old pane revision and edit-during-stream cases preserve current human-owned state. |
| Context boundary | Existing packet trimming drops only recent history; other fields can still exceed 6,000 UTF-16 code units. | Enforce serialised UTF-8 byte cap, pane-qualified structure/revisions and relevant effective values; deterministic refusal when essential context cannot fit. |
| Budget and cancellation | Experimental runner has proposed prices, no failed-call reservation or enforced transport cancellation. | Reserve worst-case spend before dispatch; failed/unknown usage cannot release uncertain liability; reject nonfinite/negative usage, model mismatch and cached input greater than total input; bounded cancellation/deadline; no automatic retry/fallback. Synthetic tests only. |
| Evaluation denominator | Failed/missing evolution outputs can escape continuity scoring. | Include every required step, including refused/missing outputs, and separate schema/semantic validity, usefulness, continuity and human review. |

These are source findings, not executed negative-test results. Current integration improvements do not silently convert any row to passed.

## Separate future permissions

| Decision | Current state | Concrete decision required later |
| --- | --- | --- |
| A1 provider/credential | Not authorised; no secret inspected. | One provider/account and approved secret destination outside repository/browser. Existing Claude Code access is engineering access, not an application route. |
| A2 spend | Not authorised for this run; historical documents propose different experiment/session/workspace caps. | Explicit numerical caps for the selected scopes, stop fraction, per-call reserve, max calls/tokens and provider-level cap where supported. Verify prices at that time; do not reuse estimates. |
| A3 model | Not selected/verified. | One verified model identifier; any comparison model requires its own bounded scope. No automatic provider/account switch. |
| A4 data/retention | This integration uses synthetic fixtures only. | Approve exact frozen synthetic packet/evaluation set and current provider retention terms before outbound data. No Knowledge Lab or real project data by implication. |
| A5 local model | Excluded. | Remains off; do not access or load a local model as fallback. |
| A6 supervision | Integration tests are bounded; no live-run supervisor exists. | Attended live session or explicit process-group deadline, stop owner and settlement receipt. |
| SDK dependency | Not installed or authorised by this preparation. | Review exact official SDK/version and lockfile delta, then authorise installation separately if needed. |
| Execution/network | Existing approved tests have no outbound network. | Explicitly approve one server-side runner/host and outbound provider scope; retain no-network browser tests. Never widen the current sandbox to make a model call work. |

No permission question is being asked during this no-inference mission. The later approval should cover a concrete, reviewed offline implementation and its frozen evaluation, not this planning table alone.

## Continuation prompt (offline preparation)

> Continue Blackboard Session 02 from the tested integration revision and exclusive branch recorded in docs/build/INTEGRATION-02.md. Verify remote heads and active workers before creating your own worktree. Read docs/HANDOFF.md, REVIEW.md, SESSION-02-CONTROLLED-READINESS.md and SESSION-02-IMPLEMENTATION-BRIEF.md. Preserve the integrated mobile/desktop experience and its isolation guards. Implement only the offline transport/semantic acceptance slice through the actual Effect/Foldkit update path; use synthetic responses, no provider or SDK. Prove pane-qualified bounded context, effective post-patch semantic validation, atomic completion, cancellation/staleness/duplicates, human edits during streaming, pin successors and reload continuity. Keep text-only answers valid. Run checks only through the committed export/Bubblewrap runner with fresh evidence and process-group deadlines. Obtain independent review, update evidence and the readiness matrix, and prepare a concrete live-run approval packet. Do not call application models, use UniBas/local-model fallbacks, inspect secrets, deploy or merge. Stop at the separately unauthorised A1–A6/SDK/network gates and report exact continuation state.

# Session 02 implementation brief — proposed, not started

This is a proposed implementation brief, not authorisation to run inference. The dedicated `GENERATIVE-EXPERIENCE-SESSION-02-HANDOFF.md` and original Session 02 section remain authoritative historical handoffs, unchanged. Session 01.5 closure `3786f7b` is accepted as implementation closure, not merge-ready. The studio integration is verified, with repository-wide merge blockers recorded separately on `codex/studio-integration-01`, based on PR #18 head `f14c803` with the later `1a7a23e` mobile round and `e0c85c8` offline preparation reconciled; see [integration evidence and verdict](SESSION-015-INTEGRATION.md). Do not use the earlier closure's verification as evidence for the combined candidate.

## Outcome to prove

A person asks a question; Blackboard chooses a useful representation; the person interacts with stable objects; the next explicit conversational action carries those interactions into the reply and evolves the same workspace. A convincing result requires this complete loop, not merely attractive streaming text or a collection of panels. Text-only answers remain valid when a visual adds no value.

Use the existing Effect/Foldkit update architecture, catalogue schema, typed interaction log, stable IDs, separate human-owned values, revision history, pins and artifact sandbox. UI copy remains German. No new architecture, Knowledge Lab integration, real data, expanded scenario library or separate artifact origin in this slice.

## New upstream preparation, preserved with limits

PR #18 `e0c85c8` adds an offline evaluator, semantic helper, composition measures and a committed **five-journey, 19-step** synthetic set. These are preserved without wiring them into the studio or adding a provider. Its preparation/base recommendation is historical relative to this integration. The 19-step experiment is complementary to the existing 21-turn handoff; choosing a final live rubric/set remains an explicit decision before any calls.

Independent source review identified gaps that must not be mistaken for completed acceptance criteria:

- `eval/semantic.ts` combines old and replacement IDs, so references to removed objects can pass; source IDs are not restricted to actual sources. Validate against the effective post-patch workspace, with pane qualification and source types, before runtime adoption.
- The headless runner manually mirrors interactions; clamping, reverting to proposed values and interaction-log provenance differ from the studio. Reuse the tested interaction semantics or prove equivalence with traces before treating evaluator outcomes as UI-loop evidence.
- Continuity scoring excludes missing/refused evolution outputs from its denominator. Include those failures and retain human composition/utility review; structural novelty is a diagnostic, not a requirement to add unnecessary components.
- Proposal prices, unchecked usage and unreserved failed-call spend do not prove a hard budget. Timeout/cancellation are missing. Keep the transport synthetic until authorised controls have independent negative tests; no claims about provider availability or prices are verified here.

The offline stub tests exercise this package only. They do not prove live model quality or waive the implementation slice below.

## First implementation slice: entirely offline

1. Introduce a narrow turn transport behind the existing director boundary in `src/studio/update.ts`; retain deterministic fixture/replay mode as the default. Exercise a local synthetic streaming stub before introducing any provider. Do not reuse the older workbench `ChatWorkspace` response contract as if it were the studio catalogue.
2. Identify each request by conversation, turn, a request-generation counter and a snapshot of affected pane revisions (there is no current global workspace-revision field). Define which representation changes invalidate a response while allowing newer human overrides to survive. Stream prose without rendering partial workspace JSON. On completion, pass the complete reply through `parseModelReply` and the existing `decodePatch`, then semantically validate duplicate IDs, dangling focus/edge/lane/assumption references and slider ranges before committing atomically through `applyPatch`. The current decoder validates schema shape; it does not establish those semantic guarantees. Ignore duplicate, cancelled, stale and other-conversation completions. Keep the last usable workspace on malformed output or transport failure.
3. Assemble the outgoing packet with `buildPacket`: pane-qualified selected IDs and their pane revisions, explicit interaction, effective assumptions, moved cards, focused pane and bounded history. Include a bounded, pane-qualified inventory of current structure and IDs sufficient to revise unselected objects in the affected pane; summaries and selected objects alone do not prove workspace continuity. Resolve selected data within its named pane, not by the first matching object ID across all panes; pinned successors can contain repeated object IDs. Selection currently has no revision field, so this must be added to the outgoing contract. Enforce an actual serialised byte limit before dispatch: the current 6,000-character loop only removes recent messages and can still leave an oversized packet. Define deterministic truncation/refusal without silently dropping the human values needed for the action.
4. Selection, sliders, card moves, tab changes and artifact events remain local. Only an explicit conversational action dispatches a turn. Reconcile completion with current human edits rather than restoring a request-time snapshot; pins freeze representation specifications, while human-value overrides remain live. Test pinned successors explicitly, including repeated proposals, to prevent silent history overwrite. Provide a clear failure/retry state without automatic duplicate requests.
5. Preserve opaque-origin artifact isolation and its event allow-list. Generated output has no authority to select routes, widen permissions, fetch sources, alter budgets or issue tool calls. Context and artifact payloads are data.

## Demonstration and acceptance evidence

Record one continuous synthetic trace for each loop below, including the outgoing packet and resulting state. Use stable IDs to assert continuity rather than screenshots alone.

| Loop | Evidence required |
| --- | --- |
| Question → comparison → selection → explanation | Two selected option IDs and pane revision reach the explicit follow-up; response references those objects; revising the representation keeps IDs. |
| Question → calculator → edit → discuss | Local recalculation happens immediately with zero requests; explicit discussion carries the effective human value; later patch and reload preserve it. |
| Question → plan → move card → reassess | Moved card and target lane reach the next turn; reply and revised plan acknowledge the move without overwriting it. |
| Question → sandbox artifact → action → conversation | Allow-listed event reaches host state; only explicit discuss dispatches; artifact has no network access or host authority. |
| Question → text-only answer | No unnecessary pane appears; current workspace stays usable. |

Negative cases: invalid/oversized patch, missing referenced object, stale revision, mid-stream cancellation, conversation switch, edit during streaming, duplicate final event and route failure. Assert no partial workspace mutation, lost edit, background retry or extra request. Verify persistence, keyboard interaction, focus restoration, 390/820/1024/1440 widths, dark mode, reduced motion, axe and actual streaming/transition traces.

Retain the dedicated handoff's frozen 21-turn evaluation: four existing scenario openings plus three follow-ups each (16), plus five novel questions including one with no useful visual. Freeze prompts and rubric before any live evaluation. Grade representation fit, variation, continuity, interaction-aware replies, schema validity, latency and cost; schema success alone is not product success. The handoff's model comparison and ≥90% schema target are proposals, not completed results or approved spend.

## Live gate — unresolved

The existing handoff's owner decisions A1–A6 remain required: route/account, model, budget and hard stop, data/retention, evaluation scope and supervision. Its suggested models and dollar caps are unverified proposals; do not treat them as current prices or permission. No institutional sciCORE route, Claude Code subscription as an application route, local Ollama fallback, paid overflow or new account. No key access in this closure session.

Only after explicit authorisation: add the single server-side composition route described in the existing handoff, with model-off default, credentials outside browser bundles, bounded requests/responses, cancellation, a usage ledger and enforceable spend/deadline stops. Verify controls against the synthetic stub first. A provider error must never switch route/account automatically.

## Completion and sequencing

Close or explicitly carry the Session 01.5 verification findings first; record the exact tested revision. Reconcile PR #18's parallel UI work without losing its Session 02 handoff. Implement the offline transport and loop tests, review independently, then seek the still-missing live authorisations against a concrete implementation. Live generative quality remains unproven until the authorised frozen evaluation and human review are complete.

## Independent design and research missions

Desktop Design Studio and Generative UI Research Lab are planned independent Fable missions. This brief neither launches them nor narrows their exploration to the present renderer. The imported upstream preparation contains proposed collaboration contracts and reports a Design Studio branch; its execution budgets and results are not independently verified here. No research proposal is an accepted architectural decision.

Review later exhibits against questions, not a preset implementation: Does the representation fit this conversation? Can a person manipulate meaningful persistent objects and see the next reply acknowledge their action? Are revision continuity, human ownership and recovery understandable? Does the workspace remain coherent as the question changes, including when no new visual is useful? Can the result work with keyboard, touch, dark mode and reduced motion?

Keep experimental designs and research prototypes outside this integration branch. After independent evaluation, propose bounded adoption with a concrete exhibit, user benefit, compatibility analysis and regression evidence. No speculative transport, new persistence layer, route, model choice or sandbox relaxation is adopted by this brief. Session 02's offline loop slice can proceed independently of those explorations once its foundation gate is satisfied.

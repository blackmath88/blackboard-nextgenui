# Instrument library · build plan

[Concept](CONCEPT.md) · [Long-running mission](AGENT.md) · [Research #44](https://github.com/blackmath88/blackboard-nextgenui/issues/44)

HTML 02 at `5252413` is the baseline. Phases 03–05 are built in HTML 03 on this branch (see RUN.md and Coverage in the Studio). Human review is pending, so the status is built, not accepted.

## 01 · HTML review loop (done)

Two tools across Basic, Teenage and Apple give six compositions. The working surface is a guided conversation with either a weighted comparison or a task status list. The current style treatments share markup. The fixture uses round((price + weight × train) / (1 + weight)). Choice is a session snapshot. The flow is simulated. No live inference or Effect runtime.

## 02 · Browse and critique (built in HTML 02, human review pending)

Build a real index with three rows (Conversation, Comparison, Tasks) and three language columns. Each of the nine cells opens a working specimen, then its surround composition. Preserve the current deep links. Expose inline, compact and full placements where applicable. Show unsupported combinations explicitly. Share stable fixture IDs across all specimens. Add a checklist and Kanban with keyboard status controls for the same tasks. Preserve task IDs, drafts, decision snapshots and source links across view changes.

Basic uses neutral white, system sans and the Effect UI Basics control anatomy. No paper or texture. Teenage uses fitted plates, recessed meters and tactile controls. Apple uses a stable reading column, inline expansion, opaque data and translucent controls with a reduced-motion path. Compare form, spacing, typography, colour, material, motion, input behaviour and focus. Move beyond CSS when the interaction changes.

Keep both note fields. Extend the reference with representation, placement, component ID, revision and an optional focused control. Allow a second observation of the same component at a different state without overwriting the first. Test multiline text, no storage, denied clipboard, note isolation and deep links. Treat pasted notes as quoted observations. Triage by reference, reproduce, record accepted or deferred with reason, change one variable and return the same review link. Preserve the original example.

HTML 02 status: nine cells, six representations and three placements are browsable. Shared state, task IDs, drafts, decision snapshots and source links survive language and view changes. Notes carry control targets and multiple observations. Open after review: whether Apple should keep the side sheet on desktop, whether Teenage needs sound or a power-on, and which Basic controls need clearer labels. See README and EFFECT-UI.md.

## 03 · Reconcile the catalogue and make it navigable (built in HTML 03)

Build the six linked destinations below from shared data. Keep Library the default. Let people move from a question to a live example to Surround and back without losing their place. Keep the research controls outside the conversation. Preserve all HTML 02 routes and unsupported-placement explanations.

| Destination | What a reviewer can do |
| --- | --- |
| Library | Compare live Basic, Teenage and Apple examples by instrument. Change representation, placement and fixture. Open at full size. |
| Atlas | Browse all 18 families by human question, inspect use and avoid guidance, then try an appropriate form. |
| Patterns | Explore all 24 numbered entries and their primitive mappings, separating six behavioural rules. Explain encoding and limitations with examples. |
| Compositions | Work in a quiet conversation with memory, instruments and a focus view. Try both domains and compare languages on identical state. |
| Adaptation Lab | Replay the same task under three policies, inspect changes and undo. |
| Coverage | Inspect theory, pattern, primitive support, working HTML, native implementation and model-selection evidence separately. Every positive claim links to evidence. |

Start with the current nine cells. Reconcile the seven documented gaps plus partial Network and Correlation. Prove the new catalogue with Entity, Hierarchy and Evolution before expanding it. Add the fictional handover fixture now. Run a reference-integrity test and show unresolved mappings explicitly.

## 04 · Adaptation Lab (built in HTML 03)

Replay the same seeded events with resets between conditions. A is manual, B automatically applies eligible reversible layout changes, C proposes disruptive changes. All honour pins, preserve work and require explicit commitment for decisions. Use a correct suggestion and a plausible wrong suggestion in each comparable trial. Include a topic change, a pinned comparison, an edited task, a rejected proposal and a stale proposal.

Expose a small “Why this view?” explanation tied to the trigger and evidence. Make layout history inspectable. Use one announcement per meaningful change. Preserve selection, focus and source turn on return. Record local trial observations separately from design comments. Compare completion, errors, time to recover the prior view, incorrect suggestions caught, and a short explanation in the person's own words. Counterbalance order in human sessions. A scripted replay tests mechanics only. Do not report user trust or infer success from acceptance alone.

## 05 · Complete the HTML study (built in HTML 03)

Cover each family with at least one working example. Reuse instruments and data. These are proposed examples, not new canonical pattern numbers.

| Human question | Family | Working HTML target |
| --- | --- | --- |
| What is this? | Entity | Venue or work-package fact sheet with source |
| What do we have? | Collection | Filterable table with summary and drill-down |
| What belongs under what? | Hierarchy | Expandable project outline |
| What makes up this object? | Anatomy | Labelled stage plan with selectable parts and text equivalent |
| What contributes to the whole? | Composition | Budget shares with values, total and missing-data handling |
| Which option fits? | Comparison | Ranking and weighted matrix |
| Who works with whom? | Network | Stakeholder connections and relationship list |
| What must happen first? | Dependency | Prerequisite chain with blockers |
| Where is it? | Spatial | Fictional venue layout with locations and accessible list |
| Do two measures vary together? | Correlation | Paired observations with table and no causal claim |
| When does it happen? | Sequence | Shared schedule as timeline, calendar, agenda and milestones |
| How does the review proceed? | Process | Handover steps with current stage and requirements |
| What changed over time? | Evolution | Dated trend with activity history and prior values |
| What is still open? | State | Status list, checklist and Kanban |
| What happens if we delay? | Simulation | Reversible schedule scenario against a fixed baseline |
| What would reverse the result? | Sensitivity | Weight sweep showing when the leader changes |
| What did we agree? | Decision | Proposal, explicit save, immutable snapshot and source turn |
| Why believe this? | Argumentation | Evidence inspector with conflicting estimates and unresolved claims |

Apply the three languages to each supported instrument. Reuse simple controls where their behaviour is identical. Give each family at least one meaningful interaction and a legible fallback. Keep one source for dates, IDs, evidence and calculations. Label all synthetic facts, keep undated work visible and never manufacture missing values. Support mixed languages per instrument in Compositions after the single-language paths work. Keep the same task ID and conversation across the switch.

Exit when a reviewer can complete both journeys in [AGENT.md](AGENT.md), see evidence for every working example, export feedback and return to a stable preview. Record any shortfall explicitly. Preserve outstanding human review questions.

HTML 03 status: all 18 families have a working instrument (21 instruments, 357 specimen views across both fixtures and three languages). Both journeys and the three adaptation conditions are covered by tests/studio.cjs. Shortfalls: the Lab replays one seeded concert trial (no HERMES trial yet); a second set of unfamiliar questions exists only as the fallback and prose cases in script.js; pattern demos for 1 and 20–24 use language fonts but not full language styling; the sensitivity view is one-dimensional.

## 05C · Next visual study — Neutral

Follow the [Neutral design brief](NEUTRAL.md) for the next visual pass. Preserve Basic as the kit reference, park Teenage for human art direction and reserve Apple for a dedicated mission. Start with a matched conversation, comparison, tasks and one HERMES evidence case. Review hierarchy and discoverability before expanding the fourth language. This is a design plan. The existing three-language preview remains the baseline.

## 06–08 · Later, outside this HTML mission

6. **Native parity.** Begin with Basic Tasks using the [Effect UI mapping](EFFECT-UI.md). Compare against the same fixtures and event traces. Inspect the latest pilot before choosing a branch.
7. **Model selection.** Evaluate a closed catalogue with host-validated requests. Include prose, clarification and refusal cases. No generated executable code.
8. **Independent evaluation.** Use unseen questions and unfamiliar data, blind the expected form where practical and compare live selection against the earlier scripted baseline. Keep research, observed behaviour and owner decisions distinct.

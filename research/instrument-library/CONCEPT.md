# Blackboard Instrument Studio · From a question to a working view

[Plan](PLAN.md) · [Build brief](AGENT.md) · [Research #44](https://github.com/blackmath88/blackboard-nextgenui/issues/44) · [Apple study #41](https://github.com/blackmath88/blackboard-nextgenui/issues/41)

## The experience

Someone planning a concert asks whether everyone can catch the last train. A short answer can suffice. When several venues compete, a small comparison becomes useful. The person opens it beside the answer, adjusts the train weight, asks why the order changed and saves a decision. Later, a schedule can occupy the same space. The decision still points to the original calculation and turn.

Now repeat the interaction for a fictional HERMES handover. A disputed estimate should reveal its sources. Unresolved disagreement must survive a change of view. The second domain tests whether a form fits the question or merely happens to fit the concert demo.

The Studio lets a designer examine each part in isolation, then return to the working conversation with the same data. The finished HTML study should let us judge three things independently. Did we choose a useful form? Did we preserve the person's bearings? Did the visual language make the action easier to understand?

## Four layers and two independent choices

| Layer | Question | Example |
| --- | --- | --- |
| Intent and morphology | What is the person trying to learn? | State — what is still blocked? |
| Specimen | Which instrument and representation fit the available facts? | Tasks as status list, checklist or Kanban |
| Primitives | What carries the information? | Group, task label, status text, move control |
| Behaviour contract | What may change, who initiates it and what survives? | Move one task, retain its ID, keep the pinned board visible |

Design language (Basic, Teenage, Apple) and placement (inline, compact, full) vary independently where supported. A task is a record. Kanban is a representation. A board on the right is an instance. Its status picker is a control. Changing any one should preserve unrelated work.

Keep the [18 families](../surround-16/MORPHOLOGY.md), [24 patterns](../generative-ui-01/docs/02-pattern-catalogue.md) and [33 node types](../generative-ui-01/lab/src/compose/schema.ts) as separate, linked inventories. Treat patterns 1 and 20–24 as behaviour guidance. Keep the original IDs for 2–19 even where a pattern spans several families. A missing dedicated node does not preclude composition. The existing Tasks board demonstrates this. The 33 lab nodes describe one composition protocol. They are not a list of native Effect UI controls.

## One catalogue, several readers

Use an offline data file with stable IDs and explicit relationships, consumed by navigation, live examples, explanations, coverage and tests. Keep state transitions in the host. Never parse Markdown or fetch repository files at runtime. A specimen entry might look like this (illustrative, not a new runtime protocol).

```json
{
  "id": "tasks.kanban",
  "families": ["state", "collection"],
  "instrument": "tasks",
  "question": "What is waiting, active or done?",
  "useWhen": "Several tasks share named stages",
  "avoidWhen": "Only the next action matters",
  "requires": ["task.id", "task.status", "allowedStatuses"],
  "encoding": ["column position and visible status labels"],
  "preserve": ["task.id", "task.status", "draft", "sourceTurn"],
  "local": ["focus", "openMenu"],
  "requests": ["RequestedMove"],
  "placements": ["compact", "full"],
  "why": "Grouping by stage shows where work is accumulating."
}
```

Add source links, pattern and primitive mappings with explicit gaps, domain support, working/compact/answer forms, candidate context, failure states, default transition policy and test references. Validate IDs, foreign keys, supported routes, missing data, and real evidence for coverage claims. Never infer native parity from an HTML screenshot. Keep coverage dimensions independent.

## Adaptation is a transition

A specimen can recommend a default. Only the host can resolve it using the current instance, origin, pin, pending work, placement and available space.

| Case | Host response |
| --- | --- |
| Fixed | Protect a pinned or user-positioned instance from implicit displacement. A narrow display may reflow while keeping identity, order and a way back. |
| Predictable | A familiar explicit trigger opens its known target. A score updates in place. Keep focus and expose the result once on commit. |
| Proposed | Explain a surprising move or change of form before applying it. Preview the change, offer accept and dismiss, remember dismissal, allow undo. |

A pin protects placement. It does not freeze the facts. A direct user edit and a suggested rearrangement are different events. Check authority and base revision again before accepting. An obsolete proposal cannot overwrite a newer edit. Undoing a view change restores layout and focus while preserving intervening domain work. Switching languages is never consent to save, send or share.

Keep project records, workspace history, ephemeral gestures and private review notes separate. The next reply sees only permitted committed context. Do not send drafts, hover state, private notes or every drag tick. In the HTML lab that reply is explicitly simulated.

## What we are testing

Issue #44 supplies hypotheses. Avoid hard limits based on chunk counts, a fixed number of anchors, mandatory animation or universal chart rankings. Prefer comparable scales for precise comparisons, pair colour with text or shape and show unknowns explicitly. Check mechanical errors automatically. Judge readability, useful adaptation and appropriate trust with people. Preserve a plain-text answer when the evidence cannot support a graphic.

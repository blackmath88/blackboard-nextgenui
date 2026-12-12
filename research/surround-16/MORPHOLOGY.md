# A grammar of knowledge representation

[Surround 16](README.md) · Proposed design vocabulary

**What is the smallest set of reusable visual and interactive forms with which a model can help someone understand and manipulate knowledge?**

## From facts to form

Design tokens set spacing, type, colour, depth and motion. Primitives give us a region, label or input. Components give us a matrix, chart or timeline. A **morphology** describes the structure of the knowledge and what the person wants to do with it. A **specimen** demonstrates one concrete way of showing that structure. A composition places several specimens together for the current question.

Two comparisons can have different forms. A person reading about three unfamiliar options may want three narrative columns. A procurement team auditing their scores may want the full matrix. Someone asking what would reverse the recommendation may need a sensitivity plot. The facts, alternatives and human-entered weights survive each change.

The following 18 families are a working hypothesis for Blackboard. Their boundaries overlap. They are independent of any vendor's internal UI inventory.

| Family | What must be true of the knowledge | Examples |
| --- | --- | --- |
| Entity | One identifiable object has attributes | Profile, fact sheet |
| Collection | Several objects can be browsed together | Gallery, list |
| Hierarchy | Parent and child relations are meaningful | Tree, outline |
| Anatomy | Components occupy identifiable parts of a whole | Annotated illustration, exploded view |
| Composition | Quantities share a meaningful total | Stacked bar, treemap |
| Comparison | Alternatives share interpretable attributes | Reading columns, matrix, ranking |
| Network | Entities connect through named relationships | Node-link diagram, knowledge graph |
| Dependency | The direction of a relationship matters | Prerequisite graph, critical path |
| Spatial | Position or proximity carries meaning | Map, coordinate plane |
| Correlation | Paired observations can be compared | Scatterplot, heatmap |
| Sequence | Events have an order | Stepper, chronology |
| Process | Inputs pass through operations | Flowchart, pipeline |
| Evolution | A measure or object changes over time | Trend, replay |
| State | Entities occupy states with meaningful transitions | State diagram, Kanban |
| Simulation | Defined inputs drive a known calculation | Scenario calculator, schedule |
| Sensitivity | Varying inputs can reverse a conclusion | Tipping map, parameter field |
| Decision | Choices have criteria and consequences | Trade-off view, review and confirm |
| Argumentation | Claims have sources, support or conflict | Evidence inspector, argument map |

## Every specimen needs a lifecycle

| Object | In the answer | Working view | Compact view | Candidate context |
| --- | --- | --- | --- | --- |
| Summary | Emerges alongside the first answer | Findings indexed by turn | Project, date, status | Focused finding |
| Comparison | Options and score preview | Weighted matrix and selection | Ranked alternatives and scores | Changed weights and selected option ID |
| Evidence | Claim and counterclaim | Arguments and disputed pair | Risk and conflict counts | Selected claim and sources |
| Timeline | Schedule preview | Draggable pilot and proposed overlaps | Launch date and margin | Shift, baseline revision, accepted changes |
| Decisions | Linked consequences | Relationships and proposal status | Decision and acceptance counts | Focused decision and revision |
| Tasks | Extracted work | Status columns and movable tasks | Counts by status | Task ID and status transition |

Some compact views and interactions are design targets. The original fixture only reaches five layouts. Compact views should preserve the information needed for the next question, with a direct way to restore detail.

## A specimen description a model could use

```yaml
family: comparison
purpose: expose differences and trade-offs
requires: [stable_option_ids, comparable_criteria]
choose:
  reading_columns: unfamiliar alternatives need their own narratives
  weighted_matrix: the person needs to inspect the scores
  verdict_first: the person wants the leading option and its decisive factors
avoid:
  - criteria have incompatible meanings
  - precision of the ranking would exceed the evidence
state: [criteria_weights, selected_option_id, revision]
local: [recalculate, focus, reorder_by_score]
share_on_request: [changed_weights, selected_option_id]
can_open: [evidence, sensitivity, decision]
preserve: [option_ids, criteria_ids, sources, human_edits]
```

This is a design example. A real model receives only the schema and capabilities supported by the host. A valid display description cannot grant a new operation.

## Composition and transformation

Start with one fact document. The app determines which queries and views fit its shape. A model can choose a named specimen, compose a new arrangement of approved elements or respond in prose. Custom interactive code warrants a separate isolated path. Keep business calculations and side effects in the host.

Test three distinct transitions. A compact comparison expands as the same object. A timeline and a matrix share a platform identity while answering different questions. A proposed alternative creates a separate scenario with a common baseline. Preserving identity means knowing which of these operations occurred.

The [17 hand-authored specimens](../generative-ui-01/lab/src/specimens/library.ts) use one synthetic dataset. The [24 patterns](../generative-ui-01/docs/02-pattern-catalogue.md) discuss when to use a form and when to avoid it. The [composition schema](../generative-ui-01/lab/src/compose/schema.ts) defines 33 node types. These are three different inventories. Test selection with unfamiliar questions and a second domain before treating this atlas as complete.

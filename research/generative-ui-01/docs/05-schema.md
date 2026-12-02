# Proposed component and action schema

**Status: research contract, not adopted.** The source of truth is `lab/src/compose/schema.ts`; the JSON Schema for a model route is generated from it (`surfaceJsonSchema()`, `opJsonSchema()`, about 21k characters each).

## Surface

```jsonc
{
  "id": "work",                       // stable identity; same id = same workspace object, evolved
  "title": "Varianten im Vergleich",
  "purpose": "Rangfolge nach Ihren Gewichten.",
  "facts": "kp27-1a2b3c4d",           // digest of the fact document it was composed against
  "root": "root",
  "state": [ { "name": "weights", "kind": "numbers", "initial": {}, "share": true, "label": "Gewichte" } ],
  "nodes": [ { "id": "root", "type": "stack", "gap": "loose", "children": ["lead", "ranking"] }, … ]
}
```

Limits: ≤160 nodes · ≤24 state variables · depth ≤10 · ≤96 kB · estimated render work ≤40,000 · expression ≤48 terms and depth ≤6. Ids match `[A-Za-z0-9][A-Za-z0-9._-]{0,63}`. Excess properties are errors.

## Wire form (streaming)

One JSON object per line:

| op | fields | meaning |
|---|---|---|
| `begin` | `surface, title, purpose?, root, basis?, facts?` | Open a draft. `basis` = the revision this was composed against; must equal the current revision when evolving. |
| `state` | `decl` | Declare or replace a state variable |
| `unstate` | `name` | Remove a declaration |
| `node` | `node` | Upsert a node by id |
| `remove` | `id` | Delete a node |
| `done` | — | Close; only now is the draft validated and possibly accepted |

When evolving a surface, unspecified nodes and state are kept; unreachable nodes are pruned.

## Values

| Form | Example | Meaning |
|---|---|---|
| literal | `"Woche"`, `12`, `true`, `null` | A literal *number* in a `metric` is marked "nicht aus den Fakten" by the host |
| `path` | `{"path":"/project/deadlineWeek"}` | RFC 6901 pointer into the fact document; must resolve at validation |
| `state` | `{"state":"weights"}` | A declared state variable |
| `item` | `{"item":"label","of":"o"}` | A field of the enclosing collection item (`$` = innermost) |
| `op` | `{"op":"concat","args":[…]}` | One of: add sub mul div min max round abs eq neq gt gte lt lte and or not if coalesce concat fmt len has get find pick sum unique count empty |
| `query` | `{"query":"leader","args":{"weights":{"state":"weights"}}}` | A host-registered pure function: schedule, projectEnd, criticalCount, weightedTotal, maxTotal, ranking, leader, cost, cheapest |

## Nodes (33)

- **Layout:** `stack`, `row` (align, justify, wrap), `grid` (columns 1–6), `split` (ratio 1:1 1:2 2:1 1:3 3:1), `region` (title, note, rule), `tabs` (bind:number), `disclosure` (bind?:flag), `when` (test), `each` (from, as, where, sortBy, desc, limit, layout).
- **Text:** `heading` (level 1–3), `prose` (size small|body|lead, tone; inline grammar `**strong**`, `*em*`, `` `code` `` only), `label`, `badge`, `metric` (size normal|large), `callout` (tone), `keyvalue`, `cite` (source ids → host-resolved provenance), `divider`.
- **Data:** `table` (columns: text|number|meter|badge; select), `bars`, `matrix` (rows × cols × cell; number|dots|heat; selectRow/selectCol), `graph` (layered by a field, links), `gantt` (start, length, lane, deadline), `dots` (x/y plot), `field` (2-D sweep over two state variables), `steps`.
- **Controls:** `slider` (bind, key?, base), `segmented`, `choice` (multiple → ids), `toggle`, `search`, `button` (action, emphasis quiet|default|primary).
- **Embedding:** `custom` (artifact id, input) — a registered surface only.

Tones: `neutral | positive | caution | critical | accent`. Gaps: `none | tight | normal | loose`. There are no colours, sizes, fonts, classes, URLs, styles or markup in the vocabulary.

## State

`kind`: `number | text | flag | id | ids | numbers` (record of numbers by key). Writes are coerced to the kind or refused. `share: false` keeps a variable out of the context packet (an open tab, a disclosure). When a surface is revised:

| Human touched it? | Still declared, same kind | Result |
|---|---|---|
| no | — | the new revision's `initial` (the proposal may improve) |
| yes | yes | kept |
| yes | kind changed or removed | dropped **and reported** |

## Actions

| `do` | Fields | Effect | Turn? | Approval? |
|---|---|---|---|---|
| `set` | `state, key?, value` | write declared state | no | no |
| `toggle` | `state, value?` | flip a flag, toggle an id in `ids`, or set/clear an `id` | no | no |
| `ask` | `prompt` | put a visible question into the conversation, marked "from the surface" | **yes** | no |
| `invoke` | `name, args` | request a host-registered action | — | if the action is `consequential` |

Registered actions (lab): `decision.record` (consequential; args decision ∈ /decisions, option ∈ /options, reason?), `plan.adopt` (consequential), `note.pin` (local). Argument names are checked statically; argument *values* are checked against the facts at press time.

## Context packet (next turn)

```jsonc
{ "request": "Was spricht dagegen?",
  "surface": { "id": "work", "title": "…", "revision": 1, "facts": "kp27-…" },
  "changed": [ { "name": "option", "label": "Gewählte Variante", "value": "opt.hosted", "proposed": null } ],
  "untouched": ["…"],
  "recent": [ { "node": "ranking", "kind": "toggle", "detail": { "state": "option", "value": "opt.hosted" } } ],
  "truncated": false }
```

≤4,000 UTF-8 bytes; the oldest interactions go first, then untouched names. It contains ids and the human's values, **never displayed fact text**. A consumer must present it to the model as quoted data.

## Relation to the studio contracts (`SESSION-02-CONTRACTS.md`)

This changes all four fixed contracts: `spec.ts`, the reply format in `catalogue.ts`, `context.ts`, and the interaction and value model in `model.ts`. It is offered as an alternative to measure on the same 19 steps, not as a change request. Answers to the three questions that note asks of this lab:
- **Composition approaches other than one JSON patch after the prose:** JSONL ops, streamed, with an inert preview. Not yet measured on the 19 steps; that needs recorded model replies.
- **Catalogue gaps found by authoring:** a bindable slider unit; collection counts and distinct values (`count`, `unique`); a 2-D sensitivity field; reading columns; filters combined in one `where`; a step navigator. In the studio catalogue each of these would be a new leaf.
- **Whether novelty and linkage agree with human judgement:** not tested. The lab offers 4 families of same-facts alternatives that could serve as a labelled set for that question.

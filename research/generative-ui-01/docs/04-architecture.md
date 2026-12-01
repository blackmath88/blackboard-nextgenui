# Architecture: selection, composition, custom surfaces

## The three approaches, measured on the specimens

| | A. Selection | B. Declarative composition | C. Custom surface |
|---|---|---|---|
| Model output | view name + data | flat node list + bindings + declared state | code (HTML/JS) |
| Can express the 12 requested specimens | about 8 with the studio's views; not the tipping map, the reading columns, the verdict-first comparison, or the synthesis tabs | all 12 (17 compositions built) | all, in principle |
| Same facts, different architecture | only by switching views | yes: 2 summaries, 3 comparisons, 4 plan views, 2 evidence views over one digest | yes |
| Visual consistency | by construction | by construction: the host draws every primitive | by guideline only; host CSS variables at best |
| Accessibility | by construction | by construction for primitives: roles, labels and keyboard come from the host renderer | the author's responsibility; unverifiable by the host |
| State continuity | the host owns view state | declared typed state, reconciled by name and kind (tested) | opaque; only bridge events are visible |
| Streaming | after the whole object | node by node, inert preview (tested) | partial HTML is unsafe to show; ChatGPT shows only finished widgets |
| Validation | schema | schema + graph + bindings + contract + honesty (partly heuristic) + cost | none meaningful; isolation instead |
| Contract size for the model | small | about 21k characters of JSON Schema (lab) vs about 12k (studio) | small prompt, large output |
| Failure mode | a wrong view | **plausible-but-wrong expressions**; a misleading arrangement | anything that fits in the sandbox |
| Infrastructure | none | renderer + validator + expression evaluator (about 2k lines in the lab) | separate origin, CSP, bridge, review process |

## Recommendation: a hybrid, in this shape

```
                 ┌──────────── conversation turn ────────────┐
 model reply  →  │ prose  +  JSONL ops (B)                   │
                 └──────────────┬────────────────────────────┘
                                │ untrusted
                    stream.ts: draft → inert preview
                                │ on `done`
                    validate.ts: size · shape · graph · bindings · contract · honesty · cost
                                │ accepted
     host state ─── reconcile (name + kind) ─── Surface (typed) ─── renderer (Foldkit, host-owned primitives)
          ▲                                                       │                        │
          │      typed Effect (re-checked against stored surface) │          custom(artifact: id)  (C, registered only)
          └───────────────────────────────────────────────────────┘                        │
                                │                                       sandboxed iframe, separate origin, deny-all CSP
                     buildPacket (bounded, shared state only)           events checked against the artifact contract
                                │
                         next conversational turn
```

1. **B is the normal channel.** A model composes from primitives, binds to facts by path, and declares the state it wants the human to own.
2. **A survives as named starting compositions.** A library like `specimens/library.ts`, given to the model as examples ("for a weighted comparison, start from this"). Selection becomes *few-shot composition* rather than a closed menu. This is how the studio's view-shaped leaves (`matrix`, `timeline`, `board`) map over. They become documents, or one primitive each where the drawing is genuinely special (`gantt`, `graph`, `field`).
3. **C is reachable only by reference.** `custom(artifact: id, input)` places a *registered* surface. Registration is a reviewed code change, not a model output. A future "model writes an artifact" flow should go through the same registration step, with human review, and never inline in a composition (`custom.inline-html` is refused).

### Why not let the model write C directly, as ChatGPT, Gemini and Claude artifacts do?

Those products generate code *inside a message*. Blackboard keeps surfaces *persistently*, re-renders them across revisions, reconciles human state into them, and feeds their state back into the conversation. A code surface is opaque to all four of those operations: the host cannot reconcile what it cannot read. Google's own generative-UI study (Appendix C) also reports minute-scale generation for full pages. Code generation stays a research track behind the registration gate.

## How it coexists with Foldkit and Effect

Nothing here replaces the application framework. The lab's layering:

| Layer | File | Foldkit/Effect role |
|---|---|---|
| Contract | `compose/schema.ts` | Effect `Schema`; the same schema generates the model's JSON Schema (`surfaceJsonSchema`, `opJsonSchema`) |
| Validation | `compose/validate.ts` | Pure; uses `decodeUnknownResult(…, {onExcessProperty:'error'})` |
| Evaluation | `compose/expr.ts`, `facts/queries.ts` | Pure, total, budgeted |
| Host state machine | `host/host.ts` | Pure `(Host, HostEvent) → Host`; embeddable in any Foldkit Model as data |
| Renderer | `render/render.ts` | A function `(h: HtmlBuilder<M>, surface, opts) → Html`, generic in the app's Message type via `emit` |
| Application | `lab/*.ts` | Ordinary Foldkit app: Messages, update, Subscriptions (stream ticks, artifact postMessage) |

**Integration into the studio** would be:
- add one leaf, `{ type: 'composition', surface: Surface }`, or replace `Representation.root` with a surface;
- keep `applyPatch` semantics (pins freeze, history kept, `basis` stale check);
- move human values from `conversation.assumptions` and `cards` into per-surface declared state.

The studio's context packet already has the right shape; `buildPacket` here is a narrower version of `context.ts`.

**Submodels.** Each surface could become a Foldkit Submodel with `OutMessage` for `ask` and `invoke`. The lab keeps it as plain data plus a pure step function instead, because that makes replay, persistence and testing trivial. Recommend keeping it that way.

## Open design questions (honest list)

1. **Recursive expressions.** The flat node graph removes recursion from the *tree*, but `Expr` is still recursive (`$ref` in the generated schema). Two options for providers without recursive strict mode:
   - (a) unroll `Expr` to a fixed depth of 3 in the provider schema only;
   - (b) make expressions strings in a tiny grammar, parsed by the host.
   (a) is safer. This must be measured with real models.
2. **Expression language vs host queries.** Every complex computation in the specimens ended up as a host query (`schedule`, `ranking`, `cost`, `leader`). The expression language is used for formatting, filtering and choosing tones. Consider shrinking `ops` to what the specimens actually use (about 20 of 30).
3. **Who diffs?** Hand-authoring incremental patches was error-prone in this session (see `09-failed-experiments.md`, item 5). Recommend that models may resend whole surfaces; the host diffs by id and keeps identity. Patches stay an optimisation.
4. **Validator stage ordering masks causes.** A graph error stops validation before the contract stage, so the refusal reason sent back to a model may be the less important one. Validate all independent stages and return every error.

# Framework and protocol comparison

Facts come from Appendices B–D (accessed 2026-11-30). "Fit" is my judgement for a host that keeps its own Foldkit/Effect renderer and must work with several model providers, including small ones.

## Generative UI wire formats

| System | Licence · maturity | What crosses the wire | Tree | Binding | Actions | Incremental | Fit for Blackboard |
|---|---|---|---|---|---|---|---|
| **A2UI** | Apache-2.0 · v1.0 stable 2026-11-11 · Google-led | JSONL envelopes: `createSurface`, `updateComponents`, `updateDataModel`, `deleteSurface` | Flat list, ids, `root` | `{"@path"}` JSON Pointer into a per-surface data model; `{"@call"}` named functions | `action.event{name, context}`; inputs local until an action fires | Yes; render after `root` | **High as a model.** Closest to this lab's wire format. Adopt as an *export* target, not as the internal contract (see below). |
| **json-render** | Apache-2.0 · 0.23 (Nov 2026) · <1 yr | Spec `{root, elements:{id:{type,props,children}}, state}`, or JSONL RFC 6902 patches | Flat map | `$state`, `$bindState`, `$item`, `$cond`, `$template`, `$computed` | `on.press{action, params, confirm, onSuccess}` | Patches | **High as prior art.** Its validator issue codes (`missing_child`, `orphaned_element`, `repeat_item_outside_scope`) match this lab's graph and bindings stages almost one to one. The dynamic `elements` map conflicts with `additionalProperties:false`. |
| **OpenUI Lang** | MIT · 1.x · Thesys | Line DSL `id = Component(args)` | Flat by reference | `$vars` | `@ToAssistant`, `@Set`, `@Run` | Line by line | **Low.** Vendor claims about 50% fewer tokens than JSON. A DSL cannot be grammar-enforced by provider strict modes and is unfamiliar to small models. |
| **Adaptive Cards** | MIT · 1.6 · very mature, slow | One nested JSON card | Nested, recursive | Templating `${}`, `$data`, `$when` (separate step) | `Action.Execute{verb, data}`, Submit, ShowCard, ToggleVisibility | Whole-card replace | **Medium as a model.** HostConfig (semantic `spacing: medium`, `color: attention` mapped by the host) is exactly right. Its nesting and lack of local state are not. |
| **ChatKit widgets** | OpenAI · in production | Widget JSON: Card, ListView, Box/Row/Col, Text, Chart, Form, inputs | Nested | Template `{{ }}` at build time | `onClickAction{type, payload, handler}` | `stream_widget` diffs; only Text/Markdown stream | **Low as a dependency, useful as calibration:** an industrial catalogue of about 25 nodes. |
| **AI SDK tool parts** | Apache-2.0 · v7 | Tool-call arguments per component | None | — | Tool results and approvals | `input-streaming` DeepPartial | **Complement only.** Selection, not composition (approach A). |
| **Studio catalogue (repo)** | — · PR #18–#21 | Markdown + `<workspace>` + one JSON `WorkspacePatch` | Nested `section`/`grid` + 15 view-shaped leaves | `derived` closed algebra; assumptions by id | `action` (prompt), `artifact` events | Whole patch at end | Baseline. Solid host semantics; view-shaped leaves limit composition. |
| **This lab** | — · research | JSONL ops: `begin`/`state`/`node`/`remove`/`done` | Flat, ids, `root` | `{path}`, `{state}`, `{item}`, closed `{op}`, named `{query}` | `set`, `toggle`, `ask`, `invoke(name)` | Node upserts; inert preview | Candidate. See `04-architecture.md`. |

## Runtime and transport protocols

| Protocol | Licence · status | Role | Fit |
|---|---|---|---|
| **AG-UI** | MIT · 1.0 (Sept 2026, secondary sources) | Event stream: text, tool calls, `STATE_SNAPSHOT`/`STATE_DELTA` (JSON Patch), activity, interrupts | **Good as an adapter later.** It carries A2UI and MCP Apps and maps onto Foldkit Messages. Its `@ag-ui/client` is not React-bound. The repo already decided "possible runtime adapter, not the project store" — confirmed. |
| **MCP Apps** | Apache-2.0 · stable 2026-01-26 | `ui://` HTML resources in a sandbox proxy iframe; JSON-RPC bridge (`ui/message`, `ui/update-model-context`, `tools/call`) | **The standard for approach C**, and for *third-party* surfaces inside Blackboard. Its sandbox requirements (separate origin, deny-all CSP, host may only tighten) are the bar for custom surfaces. |
| **Apps SDK** | OpenAI · now MCP Apps compatible (2026-02-22) | `window.openai` aliases + design guidelines | Guidelines useful; aliases irrelevant. |
| **mcp-ui** | Apache-2.0 · superseded by MCP Apps | rawHtml / URL / remote-dom | remote-dom (host-owned look, guest-authored script) is conceptually interesting but legacy. |
| **CopilotKit** | MIT · mature | React hooks over AG-UI | **Not usable directly** (React, Angular, Vue only). Use its protocols instead. |

## Renderers and frameworks

| Framework | Licence · maturity | Relevance |
|---|---|---|
| **Foldkit** 0.170 (0.171 current) | MIT · pre-1.0, breaking minors | Host. Pure views, typed Messages, Commands, Subscriptions, `Runtime.embed` with Schema-typed ports, keyed and lazy nodes. Trusted sinks are documented (`InnerHTML`, `Srcdoc`, `Href`/`Src`, raw `on*`). Breaking changes almost every minor are a maintenance cost. |
| **Effect** 4.1.4 | MIT · 4.0 stable 2026-09-30 | `Schema.decodeUnknownResult(…, {onExcessProperty:'error'})` is the gate; `Schema.toJsonSchemaDocument` generates the model contract from the same schema. `effect/unstable/ai` `generateObject` exists but is unstable and has no `streamObject`. |
| **GPUI** | Apache-2.0 · 0.2.2 crates, pre-1.0 | Reference only (repo decision, confirmed). A spec that avoids CSS, HTML and raw values, using semantic gaps, tones, roles, ids and named intents (as this lab's does), could be rendered by a GPUI host. Nothing JSON-driven exists on GPUI yet beyond `gpui-toolkit`. |
| **Rune** (anomalyco/rune) | MIT · pre-release | GPU Rust UI with headless render-to-PNG and element-tree dumps. It is pitched at agents testing UIs, not at rendering generated specs. Worth borrowing: headless tree dumps as test evidence. |
| **elm-ui** | BSD · 1.1.8 | The best model for a layout vocabulary without CSS (`row`, `column`, `el`, spacing). The lab's `stack`/`row`/`grid`/`split` + `gap` follow it. |

## Should Blackboard adopt A2UI?

**Not as its internal contract yet; design so it could export to it.** The lab's format is deliberately close: flat list, ids, `root`, JSON Pointer paths, named actions, local-until-action inputs. Differences that are deliberate:

1. **Facts are not in the surface.** A2UI ships a data model *with* the surface. Blackboard's facts are host records with provenance; a surface only binds to them. This is what stops a model from fabricating the numbers a chart shows.
2. **Declared, typed state** (`number | text | flag | id | ids | numbers`) with reconciliation across revisions. A2UI has an untyped data model.
3. **Host queries** (`schedule`, `ranking`, `cost`) instead of renderer functions. This keeps computation in reviewed host code.
4. **An honesty stage and consequential-action gating** are host policy, outside any protocol.

An A2UI export would mean: translate `{path}` bindings against a facts snapshot into an A2UI data model, and map node types onto a custom catalog. That is a few hundred lines, and worth doing only when an external A2UI consumer exists (the repo's own rule).

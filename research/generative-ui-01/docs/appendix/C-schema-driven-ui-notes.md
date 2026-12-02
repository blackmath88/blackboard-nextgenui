# Appendix C — AI SDK, json-render, Adaptive Cards, OpenUI and neighbours; structured output limits: research notes (accessed 2026-11-30)

Research-agent notes, lightly structured. Items marked [unverified] come from memory or secondary coverage.

# Generative-UI approaches: implementation-level survey (as of 2026-11-30)

Everything below was read on 2026-11-30 from the linked primary sources unless marked **[unverified]** (from memory or secondary coverage). Star counts and push dates are from the GitHub API today; versions are from the npm registry today.

Three things differ from your brief:
- **AI SDK is now v7** (`ai` 7.0.185, published 2026-11-30), not 5/6. The tool-part model is unchanged.
- **Thesys C1 docs now redirect to OpenUI** (`docs.thesys.dev` → `openui.com/docs`), so I could not read C1's own wire format.
- **Tambo Cloud is closed**: the README says new signups are closed and the hosted API stops responding after 2026-10-31. tool-ui (assistant-ui) was archived 2026-09-26.

## 1. Vercel AI SDK and json-render

**RSC (`streamUI` / `createStreamableUI`).** The docs say "AI SDK RSC is currently experimental. We recommend using AI SDK UI for production." The migration guide lists the defects: streams cannot be aborted from server actions, components remount and flicker on `.done()`, many suspense boundaries can crash, `createStreamableUI` can cause quadratic data transfer. Neither page uses the word "paused" (**[unverified]** as an official status), but `@ai-sdk/rsc` 3.0.185 is still published. The mechanism streams server-rendered React nodes, so it is React/Next-only by construction.

**Current approach: typed tool parts.**
- The model calls a tool; the client switches on `part.type === 'tool-<name>'` and `part.state`.
- `ToolUIPart` states in the reference: `input-streaming` (input is `DeepPartial`), `input-available`, `approval-requested`, `approval-responded`, `output-available`, `output-error`. `output-denied` is not in the type on that page.
- The UI is whatever client component you map to the tool. The model chooses which component and its props, not layout.
- v7 moves `needsApproval` to a `toolApproval` setting.

**Data parts.** `writer.write({type:'data-weather', id, data})`. Re-writing the same `id` reconciles (replaces) the part on the client; `transient: true` parts reach only `onData` and are not stored. This is the transport json-render uses (`data-spec` parts).

**Structured output.** `output: Output.object({schema})` on `streamText` gives `partialOutputStream`. The docs state partial outputs "cannot be validated against your provided schema". `Output.array` gives `elementStream`, where each element is complete and validated — the useful primitive for a flat element list. The v7 guide does not say `generateObject`/`streamObject` were removed.

**json-render** (`vercel-labs/json-render`): Apache-2.0, 19.9k stars, created 2026-01-14, `@json-render/core` 0.23.2 (2026-11-19), sole dependency `zod` ^4. It is pre-1.0 and under a year old.

- **Spec shape.** Flat: `{ "root": "card-1", "elements": { "card-1": { "type", "props", "children": ["button-1"] } }, "state": {...} }`. Elements may also carry `slots`, `visible`, `on`, `repeat`, `watch` as siblings of `props`.
- **Catalog.** `defineCatalog(schema, { components: { Card: { props: z.object(...), description } }, actions: { export_report: { description } } })`. `catalog.prompt()` generates the system prompt.
- **Binding** (JSON Pointer paths):
  - `{"$state":"/path"}` reads; `{"$bindState":"/path"}` is two-way.
  - `{"$item":"field"}`, `{"$index":true}`, `{"$bindItem":"field"}` work inside `repeat: {statePath, key}`.
  - `{"$cond":…,"$then":…,"$else":…}`, `{"$template":"Hello, ${/user/name}!"}`, `{"$computed":"fn","args":{…}}`.
- **Visibility.** `{"$state":"/x","eq":…}` with `neq/gt/gte/lt/lte/not`; an array is implicit AND; `{$and:[…]}`, `{$or:[…]}`.
- **Actions** (from `actions.ts`): `on: { press: { action, params?: Record<string, DynamicValue>, confirm?: {title, message, confirmLabel?, cancelLabel?, variant?: "default"|"danger"}, onSuccess?: {navigate}|{set}|{action,params}, onError?, preventDefault? } }`. `setState` is built in. `watch` fires actions when a state path changes.
- **Streaming ("SpecStream").** JSONL, one RFC 6902 op per line (`add/remove/replace/move/copy/test`), e.g. `{"op":"add","path":"/elements/metric-1","value":{…}}`. Compiled by `createSpecStreamCompiler().push(chunk)` → `{result, newPatches}`.
- **Enforcement.** The AI SDK integration page describes plain `streamText` plus the prompt; it mentions no constrained decoding.
- **Validation.** `validateSpec` issue codes: `missing_root`, `root_not_found`, `empty_spec`, `missing_child`, `orphaned_element`, `repeat_without_children`, `invalid_visible`, `visible_in_props` / `on_in_props` / `repeat_in_props` / `watch_in_props`, `repeat_item_outside_scope`, `repeat_state_mismatch`. `autoFixSpec` repairs and `formatSpecIssues` formats issues for feeding back to the model. Core also has a nested-to-flat converter that generates `el-N` keys.
- **Renderers.** react, vue, svelte, solid, react-native, react-three-fiber, remotion, react-pdf, react-email, ink, image, plus codegen, yaml, mcp, and state adapters (redux/zustand/jotai/xstate). Core is framework-agnostic.

## 2. Microsoft Adaptive Cards

- **Maturity and licence.** MIT, `microsoft/AdaptiveCards` 2.0k stars, pushed 2026-11-27. Schemas in the repo go up to `1.6.0`; JS renderer `adaptivecards` 3.0.6 (2026-04-07). In production since 2017 across Teams, Outlook and Windows. `adaptivecards-templating` is 2.3.1 from 2022-09-20, i.e. effectively frozen.
- **Shape.** One nested, recursive JSON document (`Container.items → Element → Container`; `Action.ShowCard.card → AdaptiveCard`), confirmed from the 1.6.0 schema.
- **Elements.** TextBlock, RichTextBlock/TextRun, Image, ImageSet, Media, FactSet, Table, Container, ColumnSet/Column, ActionSet. Inputs: `Input.Text/Number/Date/Time/Toggle/ChoiceSet`.
- **Actions.** `Action.OpenUrl`, `Action.Submit`, `Action.ShowCard`, `Action.ToggleVisibility`, `Action.Execute`. There is no general client state; Submit/Execute gather all input values by `id` and merge them with `data`.
- **Universal Action Model (1.4+).** `Action.Execute {verb, data}` produces an `adaptiveCard/action` invoke; the bot replies with a replacement card. `refresh: {action, userIds}` (max 60) re-fetches on display. `fallback` and `requires` give graceful degradation.
- **Templating** (separate SDK): `${expr}`, `$data` scope (binding `$data` to an array repeats the element), `$root`, `$index`, `$when`, and Adaptive Expressions functions (`if()`, `json()`).
- **HostConfig.** The card says `"spacing":"medium"` or `"color":"attention"`; the host maps those to pixels and colours, and sets `maxActions` and `supportsInteractivity`.
- **For LLMs.** Strengths: models know it well from training data; a semantic rather than pixel vocabulary; fallback; the action/verb round trip. Limits: recursive nested tree; no streaming or patch story (a whole-card replace is the update model); no local state or expressions without the templating step; fixed element set; dotted type names.

## 3. Thesys C1 / Crayon / OpenUI

- `thesysdev/openui`: MIT, 15.6k stars, pushed today, `@openuidev/lang-core` 1.2.0 (2026-11-24). `thesysdev/crayon` now redirects there. `@thesysai/genui-sdk` 0.10.3 (licence field "see LICENSE.md") depends on `@openuidev/react-lang`.
- **OpenUI Lang 1.0** is a line-oriented DSL, not JSON. Each line is `identifier = Expression`, with positional args mapped to props in schema key order:
  ```
  root = $compact ? compactView : fullView
  fullView = Card([TextContent("3 open tickets")])
  saveBtn = Button("Save", Action([@Run(save), @Run(orders), @Reset($note)]))
  ```
- Forward references are allowed (root first, children later), so it is effectively a flat, id-referenced tree in text form. `$vars` are state; `Query`/`Mutation` are statements; actions are `@ToAssistant`, `@Set`, `@Reset`, `@Run`.
- Error handling is specified per code: `unknown-component` → dropped; `type-mismatch` → default or dropped; `excess-args` → dropped; `parse-failed` → fatal.
- Runtimes: React, Vue, Svelte, Angular. A hosted "Gateway" does "Autofix" on the stream.
- **Token claim.** "Up to 67% fewer tokens than JSON". Their own benchmark (tiktoken, GPT-5 encoder, 7 scenarios) totals 4,800 tokens vs 10,180 for json-render (−52.8%) and 9,948 for C1 JSON (−51.7%); 67% is the best single case. This is vendor-run and I did not reproduce it.
- **Caveat for you.** A custom DSL cannot be enforced by any provider's JSON-schema strict mode; it relies on prompt adherence plus a tolerant parser.

## 4. Others (one mechanism each)

- **A2UI** (Google; `a2ui-project/a2ui`, Apache-2.0, 19.1k stars, v1.0 "current", last updated 2026-06-08). Not in your list, but the closest prior art to your design. JSONL envelopes: `createSurface`, `updateComponents`, `updateDataModel`, `deleteSurface`. Components are a flat array with `id`; children are id references; `root` anchors the tree. The spec says "This model allows the agent to send component definitions in any order." Binding is `{"@path":"/formData/email"}`. Actions are `action.event {name, context}`, with context values bound to paths. Inputs update the local model and nothing is sent until an action fires. v0.9 moved from structured-output-first (v0.8) to prompt-first with a validate-and-retry loop (`VALIDATION_FAILED` with JSON Pointer path and message). Renderers: Lit, Angular, React, Flutter, SwiftUI.
- **Flutter GenUI** (`flutter/genui`, BSD-3, 1.8k stars). A2UI v0.9 over a Flutter widget catalog. "Highly experimental"; `genui` is deprecated in favour of `a2ui_core` / `a2ui_flutter`.
- **Tambo** (MIT, 11.2k stars, `@tambo-ai/react` 1.4.0). Registers `{name, description, component, propsSchema}`; schemas become tool definitions; props stream (it depends on `partial-json`). `withInteractable` components persist and are updated by the model. React-only and needs their backend (self-host via Docker).
- **assistant-ui** (MIT, 13.5k stars, `@assistant-ui/react` 0.15.38). Per-tool `render` via `defineToolkit`, with `args/argsText/status/result/addResult/resume`. `useToolArgsStatus` gives a per-field `streaming|complete` map. Its newer generative UI (`@assistant-ui/generative-ui` ^0.0.13) has two modes: a "spec mode" (flat spec streamed as JSON Patch lines, `on` bindings, validation issues returned to the model) and a `present` tool (nested tree with `_type`). Its docs note the model writes `_` instead of `$` "because some providers reject `$` in property names".
- **Hashbrown** (MIT per npm; 735 stars; `@hashbrownai/core` 0.8.3, 2026-10-26; Angular and React). `exposeComponent({name, description, props, children})`; the model returns a "structured UI tree" resolved against the catalog. Skillet (`s.object`, `s.streaming.string/array/object`) marks which nodes may be exposed while incomplete. Core depends on `@ag-ui/*` and `@cacheplane/json-stream`, unpacked 20 MB, so it is not small. The exact wire shape is **[unverified]**.
- **llm-ui** (MIT, 1.7k stars, last release 0.13.3 on 2024-06-01 — dormant). React; splits the stream into markdown and custom blocks, strips broken markdown, throttles for smoothness.
- **Google Generative UI** (research blog 2025-11-18; paper "Generative UI: LLMs are Effective UI Generators"). Gemini 3 Pro plus tools (image generation, search), a long system instruction, and post-processors emit a complete HTML/CSS/JS page. Raters preferred expert-made sites most, generative UI close behind, with a large gap to markdown and plain text. Speed was excluded, and generation can take "a minute or more". Shipped as Gemini "dynamic view" / "visual layout" and Search AI Mode.
- **Claude artifacts / Imagine with Claude.** Artifacts are model-written HTML/React run in a sandboxed iframe, with optional per-artifact storage (help centre). Imagine with Claude (Sept 2025 preview) had the model drive the DOM through tools (press reports name tools such as window-create and DOM-replace-HTML) rather than write an app up front. All implementation detail here is **[unverified]**, from secondary coverage.
- **MCP Apps** (`modelcontextprotocol/ext-apps`, spec 2026-01-26). A tool declares `_meta.ui.resourceUri` pointing to a `ui://` HTML resource, rendered in a sandboxed iframe with JSON-RPC over postMessage. The UI is authored by the server, not model-generated.

## 5. Schema-driven neighbours and constrained decoding

**Neighbours.** No LLM-specific evidence was gathered for these; treat as background **[unverified]** except where noted.
- **DivKit** (2.7k stars; the README badge says Apache, the API returns no SPDX id): nested JSON with templates, variables, URL-style actions and patches, for iOS/Android/Web.
- **Vega-Lite** (BSD-3): the best example of a small closed grammar that models emit reliably; worth treating a chart as one leaf component with a constrained spec.
- **JSON Forms** (MIT) and **RJSF** (Apache-2.0): a data schema plus a separate UI schema; a good split for forms.
- **Mermaid** (MIT): text DSL to diagram.
- **markdown-ui / mdocUI**: widgets in fenced blocks or Markdoc tags inside prose (found via search, not inspected). They degrade to readable text when a model gets it wrong.

**Strict structured output and recursion** (provider docs read today):

| Provider | Recursive schemas | Other limits |
|---|---|---|
| OpenAI | Supported (`$ref: "#"` or `$defs`) | Max 10 nesting levels; 5,000 properties; root must be a non-`anyOf` object; all fields required; `additionalProperties: false` everywhere |
| Anthropic | Listed under "Not supported" (`$ref`/`$defs` fine otherwise) | No `minimum`/`maxLength` etc.; `additionalProperties` must be `false`; grammar cached 24h |
| Gemini | Allowed if the recursive reference is optional/nullable | Undisclosed caps on "total states, branching paths, and nesting depth" → `400 INVALID_ARGUMENT`; docs suggest flattening |
| Mistral | Not documented | Docs say a schema instruction is prepended to the system prompt; no limits stated |
| llama.cpp | "Nested `$ref`s are broken" (issue #8073) | Unsupported features are "skipped silently" |
| vLLM/xgrammar, Ollama | No primary statement found — test directly | — |

**What a flat adjacency list buys you:**
- The schema is non-recursive and of constant depth (about 3–4) whatever the UI depth, so it fits every provider above, including Anthropic strict mode and llama.cpp.
- Each element is a complete, independently validatable unit, which suits `elementStream`-style streaming and per-element repair.
- Ids give stable targets for later patches.

**What it costs:**
- Referential integrity (children exist, no orphans, no cycles) is not grammar-enforceable, so you need a json-render-style validator.
- Under strict mode use an array of `{id,…}` (A2UI style), not json-render's `elements` map: dynamic keys conflict with `additionalProperties: false`.
- A JSONL patch stream cannot be the root of a strict schema; wrap it as `{ops:[…]}` or leave it unconstrained.

## 6. Streaming / partial JSON parsers (npm registry)

| Package | Version / date | Licence | Deps | Unpacked | Notes |
|---|---|---|---|---|---|
| `partial-json` | 0.1.7 / 2024-05-14 | MIT | 0 | 22 kB | `parse(str, Allow.STR \| Allow.OBJ …)` bitmask of which types may be partial. Re-parses the whole buffer each call. Stale but tiny; used by Tambo. |
| `incomplete-json-parser` | 2.0.0 / 2026-11-17 | MIT | 0 | 31 kB | Not inspected beyond metadata. |
| `best-effort-json-parser` | 1.5.1 / 2026-06-26 | BSD-2-Clause (not MIT) | 0 | 73 kB | |
| `@streamparser/json` | 0.0.26 / 2026-08-21 | MIT | 0 | 490 kB | True incremental SAX-style tokenizer with path selectors. |
| `jsonrepair` | 3.15.0 | ISC | 0 | 583 kB | Repair, not streaming. |
| Hashbrown parser | in `@hashbrownai/core` | MIT | 3 | 20 MB | Not separable. |

With a JSONL wire format you need none of these: each line is a complete `JSON.parse`.

## (a) Comparison

| System | Wire format | Tree | Binding | Actions | Incremental | Validation | Renderer coupling | Licence | Maturity |
|---|---|---|---|---|---|---|---|---|---|
| AI SDK tool parts | Tool-call JSON args | None (one component per tool) | None | Tool result / approval | `input-streaming` DeepPartial | Zod on final input | React/Vue/Svelte hooks | Apache-2.0 | High (v7) |
| AI SDK RSC | RSC stream | React tree | — | Server actions | Yes, flawed | — | Next/React only | Apache-2.0 | Experimental |
| json-render | JSONL RFC 6902 | Flat map + `root` | `$state`, `$bindState`, `$item`, `$cond`, `$template`, `$computed` | `on` → named action, `confirm`, `onSuccess` | Patches | Zod catalog + `validateSpec`/`autoFixSpec` | Agnostic core, many renderers | Apache-2.0 | 0.23, <1 yr |
| A2UI | JSONL envelopes | Flat array + ids | `{"@path"}` + functions | `action.event{name, context}` | `updateComponents` / `updateDataModel` | JSON Schema + error loop | Agnostic; 5 renderers | Apache-2.0 | v1.0 |
| Adaptive Cards | Single JSON | Nested, recursive | `${}`, `$data`, `$when` (pre-expanded) | Submit / Execute(verb) / Toggle / ShowCard | Whole-card replace | JSON Schema | Agnostic; HostConfig | MIT | Very high, slow-moving |
| OpenUI Lang | Line DSL | Flat by reference | `$vars`, Query | `@ToAssistant/@Set/@Run` | Line by line | Parser with per-error rules | Agnostic core; 4 runtimes | MIT | 1.x, new |
| Tambo | Tool calls | None | — | Tool / interactable | Partial props | Zod | React + backend | MIT | Cloud closed |
| assistant-ui spec mode | JSON Patch lines | Flat | State bindings | `on` | Patches | Issues fed back to model | React | MIT | 0.0.x |
| Hashbrown | Structured-output JSON | Nested **[unverified]** | — | Tools | Streaming-marked nodes | Skillet | Angular/React | MIT | 0.8 |
| Google GenUI / artifacts | HTML/JS | DOM | Arbitrary code | Arbitrary code | Whole doc | None (sandbox) | Browser iframe | n/a | Product |

## (b) What to borrow

For a native TypeScript / Elm-architecture renderer with Effect Schema that must work on small models:

1. **Flat element list with string ids and a designated `root`** (A2UI, json-render, OpenUI all converge on it). It is the only tree shape that every provider's strict mode handles and it removes depth as a failure mode. Emit it as an array of `{id, type, props, children: string[]}`.
2. **JSONL: one self-contained element or patch per line.** No partial-JSON parser is needed, each line can be decoded with Effect Schema independently, and one bad line can be dropped without losing the rest. Buffer until `root` exists, as A2UI does. Whole-element upserts are a safer primary op for small models than fine-grained RFC 6902 paths; keep `replace`/`remove` for edits.
3. **Actions as named messages with bound params.** json-render's `{action, params, confirm}` and A2UI's `{event:{name, context}}` are the same idea and map directly onto an Elm `Msg`. Adopt A2UI's rule that inputs mutate only the local model until an action fires, and Adaptive Cards' `verb` plus gathered inputs. Keep `confirm` declarative.
4. **A tiny, closed binding vocabulary.** JSON Pointer read, two-way bind, repeat/item, and one comparison-based `visible` form. Avoid `$`-prefixed keys (assistant-ui documents provider rejections) and avoid an expression language; `$computed` and template strings are where small models are most likely to err (my inference, not measured).
5. **Semantic tokens with host-owned styling** (HostConfig): the model says `tone: "attention"`, `gap: "md"`; your renderer decides pixels.
6. **Validate, auto-fix, then feed back.** Copy json-render's structural issue list and OpenUI's per-error degradation table (drop unknown component, default a bad prop, ignore excess). Send path-addressed errors back only when a retry is affordable.
7. **Per-provider enforcement.** Derive one JSON Schema from the Effect Schema catalog; use strict mode where available and prompt-plus-validate elsewhere. Put the `type` discriminator first, and keep the union of component variants shallow.

**Not recommended as the primary path:**
- A custom DSL (OpenUI Lang): the token saving is real on their numbers, but it is unenforceable by grammar and unfamiliar to small models. Worth revisiting only if output tokens dominate latency.
- Full HTML/JS generation: Google's result depends on a frontier model and minute-scale latency.
- Tool-per-component: good as a complement for a few high-value widgets, with no composition.

## Sources (all accessed 2026-11-30)

- AI SDK RSC overview — https://ai-sdk.dev/docs/ai-sdk-rsc/overview ; migration — https://ai-sdk.dev/docs/ai-sdk-rsc/migrating-to-ui
- AI SDK generative UI — https://ai-sdk.dev/docs/ai-sdk-ui/generative-user-interfaces ; UIMessage reference — https://ai-sdk.dev/docs/reference/ai-sdk-core/ui-message ; data parts — https://ai-sdk.dev/docs/ai-sdk-ui/streaming-data ; structured data — https://ai-sdk.dev/docs/ai-sdk-core/generating-structured-data ; v7 migration — https://ai-sdk.dev/docs/migration-guides/migration-guide-7-0
- json-render — https://github.com/vercel-labs/json-render ; `types.ts`, `actions.ts`, `spec-validator.ts` under https://raw.githubusercontent.com/vercel-labs/json-render/main/packages/core/src/ ; docs: https://json-render.dev/docs/streaming , /docs/specs , /docs/data-binding , /docs/visibility , /docs/validation , /docs/ai-sdk
- Adaptive Cards — schema https://raw.githubusercontent.com/microsoft/AdaptiveCards/main/schemas/1.6.0/adaptive-card.json ; templating (ms.date 2020-05-18, updated 2025-12-18) https://learn.microsoft.com/en-us/adaptive-cards/templating/language ; Universal Action Model (updated 2023-08-28) https://learn.microsoft.com/en-us/adaptive-cards/authoring-cards/universal-action-model ; HostConfig (updated 2021-03-10) https://learn.microsoft.com/en-us/adaptive-cards/rendering-cards/host-config
- OpenUI — https://github.com/thesysdev/openui ; Lang 1.0 spec https://www.openui.com/docs/openui-lang/specification ; overview https://www.openui.com/docs/openui-lang/overview ; C1 redirect observed at https://docs.thesys.dev/guides/what-is-thesys-c1
- A2UI — https://a2ui.org/specification/v1.0-a2ui/ (updated 2026-06-08) ; https://a2ui.org/specification/v0.9.1-a2ui/ (2025-12-03) ; https://raw.githubusercontent.com/a2ui-project/a2ui/main/specification/versions.json
- Flutter GenUI — https://github.com/flutter/genui
- Tambo — https://github.com/tambo-ai/tambo
- assistant-ui — https://www.assistant-ui.com/docs/guides/tool-ui ; https://www.assistant-ui.com/docs/tools/generative-ui ; https://github.com/assistant-ui/tool-ui (archived 2026-09-26)
- Hashbrown — https://github.com/liveloveapp/hashbrown ; https://hashbrown.dev/docs/react/concept/schema , /components , /streaming
- llm-ui — https://github.com/richardgill/llm-ui
- Google Generative UI — https://research.google/blog/generative-ui-a-rich-custom-visual-interactive-user-experience-for-any-prompt/ (2025-11-18) ; paper https://arxiv.org/abs/2604.09577
- Imagine with Claude (secondary) — https://www.testingcatalog.com/anthropic-experiments-with-an-agent-for-gereating-ui-on-the-fly ; https://heise.de/-10699104 ; artifacts — https://support.claude.com/en/articles/9487310-what-are-artifacts-and-how-do-i-use-them
- MCP Apps — https://modelcontextprotocol.io/extensions/apps/overview (spec 2026-01-26)
- DivKit — https://github.com/divkit/divkit ; markdown-ui — https://markdown-ui-landing-page.pages.dev ; mdocUI — https://mdocui.github.io/
- Structured outputs — OpenAI https://developers.openai.com/api/docs/guides/structured-outputs ; Anthropic https://platform.claude.com/docs/en/build-with-claude/structured-outputs ; Gemini https://aistudio.google.com/docs/structured-output ; Mistral https://docs.mistral.ai/capabilities/structured_output/custom ; llama.cpp https://raw.githubusercontent.com/ggml-org/llama.cpp/master/grammars/README.md
- Parsers — https://github.com/promplate/partial-json-parser-js ; npm registry entries for `partial-json`, `incomplete-json-parser`, `best-effort-json-parser`, `@streamparser/json`, `jsonrepair`, `@hashbrownai/core`
- Repo metadata — `https://api.github.com/repos/<owner>/<repo>` ; package metadata — `https://registry.npmjs.org/<pkg>`

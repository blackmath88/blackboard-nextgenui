# Appendix B — A2UI, AG-UI, MCP Apps, CopilotKit, mcp-ui: research notes (accessed 2026-11-30)

Research-agent notes, lightly structured. Pages were read through a summarising fetch tool; field names should be spot-checked against the primary pages before being relied on.

# Agent-to-UI protocols: implementation-level findings (as of 2026-11-30)

Method note: every page was read through a fetch tool that summarises, so field names are as reported from the primary pages, not copied by me from raw text. Items I could not confirm are collected in "Unverified" at the end.

## 1. Google A2UI

**Versions.** `specification/versions.json` lists v1.0 as current, v0.9.1 and v0.9 as previous, and v0.8 as deprecated. The v1.0 spec page is marked "Current", created 2025-11-20, last updated 2026-06-08. Google's blog announced 1.0 as "the first stable version" on 2026-11-11. The repo now lives in the `a2ui-project` GitHub org; `google/A2UI` shows the same content.

**Messages by version.**

| | v0.8 (deprecated) | v0.9 / v0.9.1 | v1.0 |
|---|---|---|---|
| Agent to renderer | `surfaceUpdate`, `dataModelUpdate`, `beginRendering`, `deleteSurface` | `createSurface`, `updateComponents`, `updateDataModel`, `deleteSurface` | same four, plus `callRendererFunction` and `agentFunctionResponse` |
| Renderer to agent | `userAction`, `error` | `action`, `error` | `action`, `error`, `callAgentFunction`, `rendererFunctionResponse` |
| Component shape | `{id, component: {"Text": {...}}}` | `{id, component: "Text", ...props}` | same, plus `@catalogId`, `@accessibility`, `@metadata`, `@checks` keys |
| Binding | `{literalString}` / `{path}` | plain literal or `{path}` | plain literal, `{"@path"}` or `{"@call", args}` |

- **v0.8 detail:** `beginRendering` carries `root`, `surfaceId` and optional `catalogId`. `dataModelUpdate.contents` is a key/typed-value array (`valueString`, `valueNumber`, `valueBoolean`, `valueMap`).
- **v0.9.1 detail:** `createSurface` requires `surfaceId` and `catalogId`, with optional `theme` and `sendDataModel`. `updateDataModel` takes a JSON Pointer `path` (default `/`) and `value`.
- **v1.0 detail:** every message carries `"version": "1.0"` and exactly one key. `createSurface` can carry `components` and `dataModel` in a single message. Theme properties were removed, and identifiers must follow UAX #31 (`userCard`, not `user-card`).

**Component model.** A flat list forms an adjacency list. Each entry has an `id` and a `component` discriminator; exactly one must have id `root`. Children are arrays of IDs (`children`, or `child` for single-child containers). Renderers buffer until `root` exists, then render progressively and skip unresolved references.

**List templates.** In v0.8 a container used `explicitList` or `template: {componentId, dataBinding}`. From v0.9 it is `{componentId, path}`, with one instance per array item. Relative pointers resolve in the item scope (`name` becomes `/employees/0/name`).

**Data binding.** RFC 6901 JSON Pointers into a per-surface JSON data model. Input components are two-way bound locally; edits reach the agent only when an action fires. With `sendDataModel: true`, the full model rides in transport metadata on each action.

**Basic catalog (v1.0, 18 components).** Text, Image, Icon, Video, AudioPlayer, Row, Column, List, Card, Tabs, Modal, Divider, Button, TextField, CheckBox, ChoicePicker, Slider, DateTimeInput. The catalog ID is `https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json`. In v0.8 ChoicePicker was called MultipleChoice.

**Functions and checks.** No code crosses the wire; functions are named catalog entries. The 14 are `required`, `regex`, `length`, `numeric`, `email`, `formatString`, `formatNumber`, `formatCurrency`, `formatDate`, `pluralize`, `openUrl`, `and`, `or`, `not`. `@checks` is a list of `{condition, message}`; a Button with failing checks is disabled. In v1.0 functions declare `returnType`, `allowedCallers` (`rendererOnly`, `agentOnly`, `rendererOrAgent`) and `requiresUserActivation`.

**Catalog negotiation.** The renderer sends `supportedCatalogIds` (required) and optional `inlineCatalogs`. This sits in `a2uiRendererCapabilities` in v1.0 and `a2uiClientCapabilities` in A2A metadata earlier. The agent advertises `supportedCatalogIds` and `acceptsInlineCatalogs`. Resolution is component `@catalogId`, then surface default, then error, with no fallback.

**Actions.** A component's `action` is either `event` (sent to the agent) or `functionCall` (local). The wire message has `name`, `surfaceId`, `sourceComponentId`, `timestamp`, `context`, and in v1.0 optional `userMessage` and `metadata`. Errors use `{code: "VALIDATION_FAILED", surfaceId, path, message}` and feed a generate-validate-correct loop.

**Streaming.** JSONL, one envelope per line. The spec is transport-agnostic and requires ordered delivery, framing and metadata. Named bindings are A2A, AG-UI, MCP, SSE with JSON-RPC, WebSockets and REST.

**LLM-friendliness argument.**
- v0.8: a flat ID-referenced list is easier to produce piece by piece than a nested tree, and "the client doesn't have to wait for a single, massive JSON payload."
- v0.9: moved from "structured output first" to "prompt-first". The flat discriminator is described as "much easier for LLMs to generate consistently."
- v1.0: adds swappable inference formats ("A2UI Express"), and server-side binding so "sensitive values never reach the model."

**Renderers and SDKs.**
- Official renderers: Lit, Angular, React, Flutter, SwiftUI and Jetpack Compose (Compose is still on v0.9.1).
- Framework-agnostic core: `@a2ui/web_core` (TypeScript), plus Python, Dart, Swift and Kotlin cores. It handles parsing, catalog validation, surface and data-model state, and expression evaluation.
- Custom renderers: the docs point authors to `blueprints/modules` and conformance suites.
- Community: Svelte, Vue, Lynx, Compose Multiplatform and Go terminal renderers.

**Licence and maturity.** Apache-2.0, about 19.1k stars and 2,005 commits. No foundation or GOVERNANCE file is visible; it is Google-led under the `a2ui-project` org. Package releases landed in batches on 11, 17 and 23 November (year not shown on the page).

## 2. AG-UI

**Status.** MIT, about 22.2k stars, created and maintained by CopilotKit. The README describes 1.0 as a stable, frozen spec backed by JSON Schema and compatible with 0.x in both directions. Secondary sources date 1.0 to 2026-09-30.

**Events (31, eight families).**
- Lifecycle: RunStarted, RunFinished, RunError, StepStarted, StepFinished.
- Text: TextMessageStart, TextMessageContent, TextMessageEnd, TextMessageChunk.
- Tool: ToolCallStart, ToolCallArgs, ToolCallEnd, ToolCallResult, ToolCallChunk.
- State: StateSnapshot, StateDelta (RFC 6902 patch array), MessagesSnapshot.
- Activity: ActivitySnapshot (`messageId`, `activityType`, `content`, `replace`), ActivityDelta (JSON Patch).
- Reasoning: ReasoningStart, ReasoningMessageStart, ReasoningMessageContent, ReasoningMessageEnd, ReasoningMessageChunk, ReasoningEnd, ReasoningEncryptedValue.
- Subagent: SubagentStarted, SubagentFinished, SubagentError.
- Special: Raw, Custom (`name`, `value`).
- The `THINKING_*` events were removed in 1.0. MetaEvent is draft.

**Shared state.** One structured object. Snapshots replace it; deltas are JSON Patch applied in sequence, and the client re-requests a snapshot on inconsistency. The docs' reference code uses `fast-json-patch`.

**Frontend tools and human-in-the-loop.** The client passes `{name, description, parameters}` (JSON Schema) in `RunAgentInput.tools`. The agent streams ToolCallStart, Args and End; the client executes and returns a `role: "tool"` message with the `toolCallId`. Human-in-the-loop is a tool whose result is the user's decision.

**Interrupts.** There is no interrupt event. `RUN_FINISHED` carries `outcome: {type: "interrupt", interrupts: [...]}`. Each interrupt has `id`, `reason` (`tool_call`, `input_required`, `confirmation`), and optional `message`, `toolCallId`, `responseSchema`, `expiresAt`. The next `RunAgentInput` carries `resume: [{interruptId, status: "resolved" | "cancelled", payload}]`, and partial resumes are not allowed. The events page marks the extended RunFinished fields as draft.

**Positioning.** AG-UI says it is not a generative UI spec but the "bi-directional runtime connection" that carries A2UI, MCP-UI/MCP Apps and Open-JSON-UI. The taxonomy in CopilotKit's docs and its `generative-ui` repo is:
- Controlled: prebuilt components, agent picks one (AG-UI tools).
- Declarative: A2UI, Open-JSON-UI.
- Open-ended: MCP Apps, "Open Generative UI".

The sources say "Controlled", not "static".

**SDKs and transport.** Official SDKs are TypeScript, Python and .NET, generated from the spec. Community SDKs cover Kotlin, Go, Java, Dart, Rust, Ruby, C++ and Swift. Transports are HTTP with SSE and a binary protobuf binding.

## 3. MCP Apps (SEP-1865)

**Status.** Stable, spec version 2026-01-26, created 2025-11-21. The extension ID is `io.modelcontextprotocol/ui`. The repo is Apache-2.0 with about 3.2k stars.

**Declaration.**
- Tool `_meta.ui.resourceUri` points to a `ui://` resource. The older `_meta["ui/resourceUri"]` is deprecated.
- `_meta.ui.visibility` is an array of `"model"` and/or `"app"`, defaulting to both. App-only tools are hidden from the model.
- The only MIME type is `text/html;profile=mcp-app`.
- Resource `_meta.ui` carries `csp` (`connectDomains`, `resourceDomains`, `frameDomains`, `baseUriDomains`), `permissions` (`camera`, `microphone`, `geolocation`, `clipboardWrite`), `domain` and `prefersBorder`.

**Bridge (JSON-RPC over postMessage).**
- View to host: `ui/initialize`, `ui/notifications/initialized`, `ui/open-link`, `ui/message`, `ui/request-display-mode`, `ui/update-model-context`, `ui/notifications/size-changed`, plus standard `tools/call`, `resources/read`, `notifications/message`, `ping`.
- Host to view: `ui/notifications/tool-input`, `ui/notifications/tool-input-partial` (optional streaming), `ui/notifications/tool-result`, `ui/notifications/tool-cancelled`, `ui/notifications/host-context-changed`, and the `ui/resource-teardown` request.

**Host context.** `theme`, `styles.variables` (CSS custom properties such as `--color-background-primary`, `--color-text-primary`, `--font-sans`, `--border-radius-*`, `--shadow-*`; spacing is excluded), `styles.css.fonts`, `displayMode` (`inline`, `fullscreen`, `pip`), `containerDimensions`, `locale`, `timeZone`, `platform`, `safeAreaInsets`, `toolInfo`.

**Sandbox.** Web hosts must use a proxy iframe on a different origin from the host. The proxy signals `ui/notifications/sandbox-proxy-ready`, receives `ui/notifications/sandbox-resource-ready` (`html`, `csp`, `permissions`), and loads the view in an inner frame. CSP is deny-all by default (`default-src 'none'`), and hosts must not loosen what was declared.

**Hosts.** The MCP docs list Claude, Claude Desktop, VS Code GitHub Copilot, Microsoft 365 Copilot, Goose, Postman, MCPJam and Archestra. The ext-apps README adds ChatGPT, mcp-use Inspector and Alpic Playground. mcp-ui's list adds LibreChat and Smithery.

**SDK.** `@modelcontextprotocol/ext-apps` with `/react`, `/app-bridge` (host side) and `/server`. Starter templates exist for React, Vue, Svelte, Preact, Solid and vanilla JS.

## 4. Interoperability: what concretely exists

Google's blog of 2026-06-17, co-authored with the MCP Apps co-creators, and three a2ui.org guides describe three patterns. All are backed by community samples, not a standard; the authors say they are "considering making a MCP extension to support A2UI."

1. **A2UI over MCP.**
   - Static layouts are MCP resources at `a2ui://...` with MIME `application/a2ui+json` (v0.9 used the legacy `application/json+a2ui`).
   - Tool results carry a text fallback plus an EmbeddedResource of that type.
   - Capabilities go in `initialize` `params.capabilities.a2ui`, or `_meta.a2ui` per call.
   - Actions return by the host calling an `a2ui_action` tool, or directly via a `callMcpTool` function. `annotations.audience` controls whether the model sees the JSON.
   - The host renders natively, with no iframe.
2. **MCP Apps inside A2UI.** A `McpApp` component from `@a2ui/catalog-mcp` (catalog `.../v1_0/catalogs/mcp/catalog.json`) with `htmlContent`, `allowedTools`, `csp`, `permissions`, in a double iframe.
3. **A2UI inside an MCP App.** The `ui://` HTML bundles the A2UI renderer. Actions go back via `tools/call` on `visibility: ["app"]` tools, and the response is fed to the processor.

**Other carriers.**
- A2A: an official A2UI extension spec exists in `specification/v1_0/extensions/a2a`.
- AG-UI and CopilotKit, A2UI: a runtime `a2ui` config injects a `render_a2ui` tool, and operations travel as activity messages. The docs I read show the `a2ui` prop on v0.9, while the README claims A2UI 1.0 support.
- AG-UI and CopilotKit, MCP Apps: `@ag-ui/mcp-apps-middleware` (MIT) discovers MCP tools and emits `ACTIVITY_SNAPSHOT` with `activityType: "mcp-apps"` and content `{result, resourceUri, serverHash, serverId, toolInput}`. The frontend proxies `resources/read` and `tools/call` through `forwardedProps.__proxiedMCPRequest`.

## 5. CopilotKit

**Status.** MIT, about 39.1k stars. React and Next.js are GA; Angular, Vue and React Native are listed as supported. Current APIs import from `@copilotkit/react-core/v2`.

**Hooks.**
- `useFrontendTool`: Zod `parameters`, a handler, optional `render`.
- `useComponent`: wraps `useFrontendTool` to register a component as a tool.
- `useRenderTool`, `useDefaultRenderTool`, `useRenderToolCall`: render-only, the last for headless chat.
- `useHumanInTheLoop`: a tool that pauses for the user.
- `useInterrupt`: handles AG-UI interrupts.
- `useAgentContext`: publishes context to the agent.
- `useAgent({agentId, updates})`: returns `agent.state` and `agent.setState`. The agent side emits state through `AGUISendStateSnapshot` and `AGUISendStateDelta` tools.

`useCoAgent` and `useCopilotAction` still appear in AG-UI's docs but not in the current CopilotKit pages I read.

**Non-React use.** There is no vanilla CopilotKit client. The framework-neutral layer is `@ag-ui/client`.

## 6. mcp-ui

**Status.** Apache-2.0, about 5.3k stars, in the MCP-UI-Org GitHub org. It pioneered the pattern that became MCP Apps, and the `@mcp-ui/*` packages now implement that standard. The MCP docs recommend `@mcp-ui/client` (`AppRenderer`, `AppFrame`; React) for hosts.

**Legacy protocol.** Content types were `rawHtml`, `externalUrl` and `remoteDom`. Search results report the legacy MIME types as `text/html`, `text/uri-list` and `application/vnd.mcp-ui.remote-dom`.

**Remote DOM.** The server ships a script that builds a remote tree, and the host maps it to its own component library using Shopify's remote-dom. This is the middle path: host-owned look, but server-authored JS. MCP Apps explicitly deferred external URLs and remote DOM, so remote-dom works only on the legacy path.

**Legacy actions and their MCP Apps mapping (adapter).**

| Legacy action | MCP Apps method |
|---|---|
| `tool` | `tools/call` |
| `prompt` | `ui/message` |
| `intent` | `ui/message` |
| `link` | `ui/open-link` |
| `notify` | `notifications/message` |

## Comparison

| Protocol | On the wire | Who renders | State model | Action mechanism | Streaming | Security | Licence | Maturity | Fit for Foldkit/Effect host |
|---|---|---|---|---|---|---|---|---|---|
| A2UI v1.0 | Declarative flat component list plus JSON data model (JSONL) | Host, natively, from a catalog | Per-surface JSON model, JSON Pointer bindings, local two-way | `action` with context; function RPC both ways | Yes, progressive after `root` | No code; catalog allow-list; schema validation | Apache-2.0 | 1.0 stable since 2026-11-11, Google-led | **Best.** Messages map to Msgs, surface plus data model to Model, View from own catalog; can reuse `@a2ui/web_core` |
| AG-UI 1.0 | Typed event stream | Host entirely | Snapshot plus JSON Patch shared state | Frontend tools, tool-result messages, interrupt/resume | Yes (SSE or protobuf) | None of its own; transport only | MIT | 1.0 frozen, wide framework adoption | **Very good as transport.** Events fold into `update`; `@ag-ui/client` is not React-bound |
| MCP Apps | HTML/JS bundle plus JSON-RPC over postMessage | Server's app, in host iframe | App-owned; host pushes tool input and result | `tools/call`, `ui/message`, `ui/update-model-context` | `tool-input-partial` | Double iframe, declared CSP and permissions | Apache-2.0 | Stable 2026-01-26, broad host support | **Poor for native rendering**, but feasible as an opaque iframe effect via `app-bridge` |
| mcp-ui legacy | HTML, URL, or remote-dom script | Iframe, or host library for remote-dom | App-owned | postMessage `tool`/`prompt`/`intent`/`notify`/`link` | No | Iframe sandbox | Apache-2.0 | Superseded by MCP Apps; client is React | **Low.** remote-dom is conceptually close but legacy |
| CopilotKit | AG-UI events plus tool calls | Host React components | `useAgent` state over AG-UI | Hooks: frontend tools, human-in-the-loop, interrupts | Yes | Inherits A2UI and MCP Apps models | MIT | Mature | **Low directly** (React, Angular, Vue only); use its protocols instead |

**Reading for your host.** A2UI is the only option here where the host keeps rendering and receives pure data. AG-UI is the natural stream to carry it, alongside state and tools. MCP Apps would be an optional sandboxed-iframe escape hatch for third-party servers.

## Unverified or conflicting

- The full v0.8 standard catalog list was not on the pages I read. Only Text, Image, Button, TextField, MultipleChoice, Slider, Row, Column, List, Card, Modal and Tabs were named.
- A2UI 1.0 status conflicts across sources. `versions.json` and the blog say current and stable; a search snippet said some repo text still called 1.0 a "candidate" with v0.9.1 for production. I did not see that wording myself.
- The year on the A2UI release batches and whether `google/A2UI` formally redirects are not confirmed.
- The AG-UI 1.0 date comes from secondary blogs only. Interrupt stability is ambiguous (events page says draft; interrupts page gives no label).
- AG-UI's specs page attributes MCP-UI to "Microsoft and Shopify", which looks wrong, and names MCP-UI where the README names MCP Apps.
- The MCP client matrix checkmarks did not survive fetching, so per-client support (ChatGPT, Cursor, Claude Code) is not confirmed from it. ChatGPT appears in the ext-apps README but not in the MCP docs overview list.
- CopilotKit: the A2UI activity type string, how A2UI actions return, the exact renderer package name and the latest release version were not found. Docs (v0.9) and README (1.0) disagree on A2UI version.
- mcp-ui: the legacy MIME types are from search snippets, not the current docs. Whether `@mcp-ui/client` v7 still renders remote-dom, and its current version, are not confirmed.
- No latest release tag or date was visible for ext-apps, AG-UI, CopilotKit or mcp-ui.

## Sources (accessed 2026-11-30)

- A2UI v1.0 spec (updated 2026-06-08): https://a2ui.org/specification/v1.0-a2ui/
- A2UI v0.9.1 spec (closed, 2025-12-03): https://a2ui.org/specification/v0.9.1-a2ui/
- A2UI versions.json: https://raw.githubusercontent.com/google/A2UI/main/specification/versions.json
- A2UI v0.8 protocol: https://raw.githubusercontent.com/a2ui-project/a2ui/main/specification/v0_8/docs/a2ui_protocol.md
- A2UI v0.9 evolution guide: https://raw.githubusercontent.com/a2ui-project/a2ui/main/specification/v0_9/docs/evolution_guide.md
- A2UI v0.9.1 evolution guide: https://a2ui.org/specification/v0.9.1-evolution-guide/
- A2UI basic catalog: https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json and https://a2ui.org/specification/v1.0-basic-catalog-implementation-guide/
- A2UI SDKs: https://a2ui.org/concepts/sdks/
- A2UI docs index: https://a2ui.org/llms.txt
- A2UI repo and releases: https://github.com/a2ui-project/a2ui, https://github.com/google/A2UI, https://github.com/google/A2UI/releases
- A2UI 1.0 blog (2026-11-11): https://developers.googleblog.com/en/a2ui-1-0-generative-ui
- A2UI + MCP Apps blog (2026-06-17): https://developers.googleblog.com/en/a2ui-and-mcp-apps/
- A2UI MCP guides: https://a2ui.org/guides/a2ui-over-mcp/, https://a2ui.org/guides/a2ui-in-mcp-apps/, https://a2ui.org/guides/mcp-apps-in-a2ui/
- AG-UI docs: https://docs.ag-ui.com/concepts/events, /concepts/state, /concepts/tools, /concepts/interrupts, /concepts/generative-ui-specs
- AG-UI repo: https://github.com/ag-ui-protocol/ag-ui
- AG-UI 1.0 date (secondary): https://byteiota.com/ag-ui-1-stable-spec/, https://nerdleveltech.com/ag-ui-1-0-migration-tested
- MCP Apps spec (stable 2026-01-26): https://raw.githubusercontent.com/modelcontextprotocol/ext-apps/main/specification/2026-01-26/apps.mdx
- MCP Apps repo and docs: https://github.com/modelcontextprotocol/ext-apps, https://modelcontextprotocol.io/extensions/apps/overview, https://modelcontextprotocol.io/extensions/client-matrix
- CopilotKit: https://github.com/CopilotKit/CopilotKit, https://docs.copilotkit.ai/concepts/generative-ui-overview, https://docs.copilotkit.ai/concepts/which-hook, https://docs.copilotkit.ai/shared-state, https://docs.copilotkit.ai/generative-ui, https://docs.showcase.copilotkit.ai/built-in-agent/generative-ui/a2ui, https://github.com/CopilotKit/generative-ui
- MCP Apps middleware README: https://cdn.jsdelivr.net/npm/@ag-ui/mcp-apps-middleware/README.md
- mcp-ui: https://github.com/MCP-UI-Org/mcp-ui, https://mcpui.dev/guide/introduction, https://mcpui.dev/guide/protocol-details, https://mcpui.dev/guide/mcp-apps, https://mcpui.dev/guide/server/typescript/usage-examples, https://raw.githubusercontent.com/MCP-UI-Org/mcp-ui/main/docs/src/guide/supported-hosts.md

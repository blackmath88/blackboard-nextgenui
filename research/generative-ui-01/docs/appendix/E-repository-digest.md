# Appendix E — What the repository had already decided and built (read 2026-11-30)

Research-agent digest of the repository's branches. Nothing was executed; test counts are as documented in the repository.

# Blackboard digest: what is already decided and built

Repo `blackmath88/blackboard-nextgenui`. "REF" = `/Users/admin/Developer/blackboard-research/ref-persistent-readonly` (branch `fable/persistent-experience-01`, head `f31dfa3`). "SRC" = `/Users/admin/Developer/blackboard-research/source` (main `8be2227`). Everything was read from source or docs; nothing was run and no git state was touched.

Three things to know first:
- **Main has no studio code.** Main holds only the older explainers and pilot plus the vision doc. All Foldkit studio code lives on stacked draft PR branches.
- **The newest branch does not use the precision-canvas tokens.** The "precision canvas" palette exists only on `fable/desktop-design-studio-01b`; Integration 02 adopted its layout but explicitly kept the older token set (section 4).
- **A "Generative UI Research Lab" is already anticipated.** `SESSION-02-CONTRACTS.md` names it and offers it a contract.

## 1. Product vision in the repo's words

Sources: SRC `docs/persistent-intelligent-ui-and-design-studio.md` (main, 2026-11-29, "owner-directed product vision"), and `docs/product-vision.md` plus `docs/bruh-four-hour-build-runbook.md` on `origin/codex/blackboard-vision-bruh-runbook-20261128` (PR #17).

Load-bearing sentences:
1. "**Chat is the conversation. Blackboard is the persistent, evolving representation of what we are thinking about together.**"
2. "The problem was not generating a useful interface: it was losing access to the useful interactive objects as the conversation continued and scrolled past them."
3. "Do not reduce this to a fixed dashboard or an assistant that switches between a handful of whole-page templates. Equally, do not interpret every answer as requiring a new artifact."
4. "Inline rendering and right-pane rendering are **two presentations of the same underlying object**, not independent applications or duplicated editable state."
5. "Our architectural hypothesis: model reasoning chooses and describes appropriate compositions; a trusted renderer handles layout and known behaviour; local deterministic changes do not need a model round trip."
6. "The model proposes what to show, not what it is authorised to do. Host determines semantic truth, allowed actions and effects."
7. "Do not introduce a new competing surface store, protocol, renderer, custom DSL or persistence layer unless concrete evidence shows a gap requiring it."
8. "never let partial JSON, interrupted streams or partial effects mutate accepted workspace state. Preserve the last working view until the complete patch passes validation and its request/revision is current."
9. From product-vision.md: "The model should compose useful visual forms rather than only rearrange a fixed set of cards." It defines three levels: Projection (existing views), Composition (validated component spec, host-owned native catalogue), and Generative artifact (bespoke HTML in isolation with a narrow validated bridge).
10. North star in the preserved source answer: "everything that ChatGPT can visually express inside a conversation should have a meaningful equivalent in Blackboard's persistent workspace".

Other points from the vision doc:
- **Dataflow (§6):** conversation + interaction context → proposed composition/patch → Effect Schema plus semantic/scope/revision validation → host-owned Model → native Foldkit catalogue → inline / right pane / focus-compare.
- **Lifecycle goals:** create, open/pin, update (revision-checked typed patch), morph, snapshot/fork, restore, archive.
- **Two loops (§7):** generative (intent → proposal → validate → commit), and local (gesture → typed Message → pure update, no provider call).
- **Scope of the next slice:** "This is an additive offline slice, not a new generic generative UI framework."
- **Language:** UI copy is German; engineering docs are English.

## 2. Architecture decisions by technology

| Topic | Status | Where |
|---|---|---|
| **Effect + Foldkit** | Decided direction. Foldkit / `@foldkit/ui` 0.170.0 and Effect 4.1.4 are pinned exactly in `pilot/foldkit-workbench/package.json`. One pure update, typed Messages, Commands for effects. | `docs/foldkit-dynamic-workbench-concept.md` on `origin/docs/foldkit-dynamic-workbench-concept` (PR #14); product-vision.md |
| **GPUI / Zed** | Reference only: "Rune and GPUI are architectural references, not dependencies". Adopted idea: parent Model owns pane placement, Submodels own pane interactions, typed drag payloads; start with centre + side + tabs and add a recursive split only "when a second independent split earns it". | PR #14 concept doc |
| **Rune** | Reference only. Adopted: matched identity across transitions (stable record IDs plus Foldkit View Transitions), named fixture scenes, and the host boundary from the Luau panel and agent-UI research (schema-constrained catalogue, separate data, stable element IDs). "A native companion would be a separate experiment". Open reviewer question in the doc: "Which GPUI or Rune technique has been carried over too literally". | PR #14 concept doc |
| **tldraw / Wardic** | Design references only. A freeform drawing engine is explicitly excluded from the first experiment. | product-vision.md; PR #14 |
| **Foldworks generative-ui** | "Closest concrete candidate for a richer native catalogue. Test reuse before extending it". Not adopted as a dependency. Borrowed: host-owned registry, inert action intents, JSON Schema generated from the runtime Effect Schema. Deliberate difference: a nested tree instead of foldworks' flat `elements` graph ("a deliberate, reversible simplification"). The vision doc notes it lacks mutable form state, streaming patches and agent HTML. | REF `docs/build/GENERATIVE-EXPERIENCE-SESSION-01.md` line 43; `catalogue.ts` header |
| **A2UI** | A lead, not adopted. "No A2UI migration without an actual independent UI consumer". Borrowed naming: action = name + source component + context; local two-way binding for inputs. | `docs/workspace-ui-protocol-plan.md` on `origin/docs/workspace-ui-protocol-plan`; Session 01 record |
| **AG-UI** | "a possible runtime adapter, not a visual design system or the project store". To be tested as a removable adapter only after a useful loop works (Phase 4). Snapshot-vs-delta semantics noted "as a future sync target". | workspace-ui-protocol-plan.md; `pilot/cli-pilot-v1/03-prior-art.md` |
| **MCP Apps** | "Optional embedding/integration boundary; not a substitute for Blackboard's own persistent right-hand workspace". Already borrowed for the artifact bridge: JSON-RPC method names, default CSP, sender check. Known gap: artifacts use `srcdoc` in the same top-level origin; a separate artifact origin would add defence in depth and is out of scope. | product-vision.md; REF `src/studio/artifact.ts` |
| **LibreChat** | Proposal dated 2026-11-17: use LibreChat as host and integrate Blackboard as an MCP App; "Do not fork now". Open WebUI rejected on licence; assistant-ui and Tambo are references only. Effectively superseded by the direct Foldkit path (issue #13 / PR #14), but never formally withdrawn. | `docs/BLACKBOARD-CHAT-UI-FORK-RESEARCH-2026-11-17.md` on `origin/docs/chat-ui-host-mcp-apps-research-20261117` |
| **WebMCP, CopilotKit** | WebMCP is an optional entrance; "Do not require CopilotKit, an agent framework, hosted service". | workspace-ui-protocol-plan.md |
| **json-render, Adaptive Cards** | Not mentioned on any remote branch (grep across all branches returned nothing). | — |
| **OpenAI Intelligent UI / Apps SDK / ChatKit / Structured Outputs** | Quality reference leads only: "We do not know or claim to reproduce ChatGPT's private rendering format". | vision doc §2 |
| **foldkit-ui-agent** (companion design lab) | Do not vendor it, import branch code, or modify that repo. "avoid a dependency cycle and premature shared package". | vision doc §4 |

Open questions the project itself lists:
- Reply channel: `<workspace>` marker versus a strict tool call, and whether the recursive `Node` union fits strict-schema limits (Session 02 handoff §4).
- Streaming partial structure / staged inert preview: not built.
- Whether the novelty and linkage measures agree with human judgement.
- Catalogue gaps ("things a model wanted to build and could not express"). The last three are explicitly asked of the Research Lab in `SESSION-02-CONTRACTS.md`.

## 3. Current studio implementation (REF `pilot/foldkit-workbench/src/studio/`)

**Schema the model or director emits** (`spec.ts`):
```ts
WorkspacePatch = { upsert: Representation[≤4], focus?: Id, basis?: {id, revision}[≤4] }
Representation = { id, title, purpose?, root: Node, derived?: Record<string, Expr> }
```
- `Id` matches `/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/`.
- `Expr` is a closed algebra: `{ref}`, `{num}`, or `{op: add|sub|mul|div|min|max, args}`. It is evaluated by `evaluate()`, which never throws.
- Reply format (`catalogue.ts`): Markdown, then a line `<workspace>`, then one JSON patch. Text references objects as `[[id]]`.
- `catalogPrompt(packet)` embeds `Schema.toJsonSchemaDocument(WorkspacePatch)`, so instructions and validator cannot drift. It was measured at 13,458 characters, 11,825 of them schema.

**All catalogue nodes** (15 leaves, 2 containers):
- Containers: `section` (title?, note?, ≤16 children), `grid` (columns, ≤12 children).
- Leaves: `text`, `callout` (tone, optional `showIf` range on a live value), `metric` (literal or `derived`), `table` (≤8 columns, ≤40 rows, `selectable`), `matrix` (≤6 options × ≤8 weighted criteria, weight bindable to an assumption), `bars` (value or assumption-bound), `diagram` (layered nodes ≤24, edges ≤48), `timeline`, `board` (≤5 lanes, ≤30 cards), `records` (variant finding|decision|question|risk|option), `sources`, `assumptions` (human-owned sliders), `action` (button that sends an explicit prompt), `artifact` (≤60k HTML, `allowedEvents` ≤8), `specimen` (Experience 01: 1–4 headline lines, kicker, figure, meta, hierarchy calm|strong, 1–3 variants with ground paper|signal|ink, ≤6 params with role accent|scale|composition, hex-only colours).
- `Tone` = neutral|positive|caution|critical|accent.
- Each node type has exactly one host renderer in `view.ts` (the `render` switch, lines ~419–694). `specimen` renders through `view-specimen.ts`, with geometry and contrast in pure `specimen.ts`.
- Host-derived panes with no model involved (`derive.ts`): `overviewOf` (the standing "Überblick") and `promoteBlock` (lifts a chat table or list into a native pane).

**Validation:**
- `parseModelReply` (`catalogue.ts`) splits at the marker, caps the body at 120k, parses JSON, and runs `decodePatch`. It returns `Text | WithPatch | Refused`.
- `beginTurn` (`update.ts`) decodes again and runs `staleBasis`, which refuses the whole patch if a basis pane is missing or its revision is not current.
- `finishStream` re-checks `staleBasis` at commit.
- A refusal keeps the previous view and marks the chat entry `refused`.
- Known gap: validation is shape-only. The semantic checks (dangling edges, lanes, bindings, slider ranges) exist only in `eval/semantic.ts` and are not on the commit path (BACKLOG S1).

**Interaction → next turn** (`context.ts`, `buildPacket`):
- Selection, sliders, card moves and pins are local Messages and never start a turn. Only a submitted draft or an explicit action calls `beginTurn`.
- Explicit actions (`ExplicitAction`): ask-why, compare, investigate, inspect-source, edit-assumption, move-card, artifact-event.
- Packet fields: `request` (clipped to 600), `interaction {type, pane, paneRevision, payload}`, `selection[{id, kind, label, pane, data}]`, `humanEdits[{id, label, proposed, value}]`, `movedCards`, `values`, `workspace[{id, title, revision, pinned}]`, `focus`, `surface` (pane id, title, revision, pinned, plus the specimen's variants and per-param value/proposed/owner), and `recent` (last 6 messages, clipped to 280).
- Bound: `MaxPacketBytes = 6000` UTF-8 bytes; only `recent` is dropped to fit.
- The packet is stored on the user `ChatEntry.packet` and shown as "Was die KI sieht".

**Identity, reconciliation and replay:**
- Human values live in `conversation.assumptions[id] = {value, at, proposed}` and `conversation.cards[cardId] = lane`, beside the representations and keyed by stable id.
- `placePatch`:
  - New id → new pane at revision 1.
  - Existing unpinned pane → replaced, revision +1, old representation pushed to `history` (max 5).
  - Pinned pane → frozen; the new version goes to successor `base.vN` (ids never nest).
- Inline preview: an assistant message's `touched` pane ids render the live pane while `pane.turnId` equals that message; otherwise it shows a row "inzwischen Fassung n".
- Persistence: `Persisted` v1 in localStorage key `blackboard.studio.v1`, decoded through the schema on boot; a broken document is ignored.
- `replay.ts` holds raw authored model-format replies matched by regex. `replay-design.ts` composes the raw reply purely from the packet. Both go through `director.fromRaw` → `parseModelReply` → `decodePatch` and are labelled "Wiedergabe".

**Scripted versus model-generated:** nothing is model-generated.
- `director.respond()` routes to (a) the design replay, (b) regex replays, or (c) scripted scenario turns (`scenarios.ts`: archMap, archOptions, archPlan, budgetPlan, researchFindings, researchEvidence, learnPlan, plus the `onboardingSimulator` artifact).
- Streaming is a deterministic 28 ms tick subscription that reveals text; the patch commits atomically at the end.

**Older workbench** (`src/generation/*`, on `index.html`, separate from the studio):
- `FrameProposal` (`proposal.ts`): `kind: 'blackboard.frame.proposal'`, `schemaVersion: 1`, `baseRevision`, panes with `component ∈ groupedList | dependencyView | evidenceInspector`, groups of record IDs, action IDs from `AllowedActionIds`. It carries no prose.
- `validate.ts`: schema decode plus reference proof, with rejection kinds unknownRecord, crossProjectReference, unsupportedAction, unknownGroup, staleProposal, wrongProject, malformedOutput.
- `provider.ts`: `ProgramProvider = Context.Service<ProgramProvider>('blackboard/ProgramProvider')` with a fixture `Layer` (default) and a runtime provider limited to a loopback URL.
- `turn.ts`: bounded `BoardSnapshot` (8 records per kind, 3,600 characters).
- `fixtureProposals.ts`: frozen proposals plus probe variants.
- The Session 02 brief says: "Do not reuse the older workbench `ChatWorkspace` response contract as if it were the studio catalogue."

**Foldkit idioms actually used** (0.170.0 / effect 4.1.4):

Imports seen in the code:
```ts
import { Runtime, Command, Subscription, Mount } from 'foldkit'
import { defineMessageUnion } from 'foldkit/message'
import type { Return } from 'foldkit/update'
import type { Document, HtmlBuilder } from 'foldkit/html'
import { Effect, Schema, Stream, Queue, Option, Result, Context, Data, Layer } from 'effect'
```

Messages, update and Commands (`message.ts`, `update.ts`):
```ts
export const Message = defineMessageUnion({
  ChangedAssumption: { paneId: Schema.String, id: Schema.String, value: Schema.Number },
  StoppedStream: {}, /* … */ })
export type Message = typeof Message.Type

export const SaveStudio = Command.define('SaveStudio', {
  args: { payload: Schema.String },
  messages: [Message.Saved, Message.FailedSave],
  execute: ({ payload }) => Effect.try({ try: () => { localStorage.setItem(StudioStorageKey, payload); return Message.Saved() }, catch: String })
    .pipe(Effect.catch((cause) => Effect.succeed(Message.FailedSave({ message: String(cause) })))),
})

export const makeStudioUpdate = (deps) => (model: Model, message: Message): Return<Model, Message> =>
  Message.match(message, { ToggledRail: () => ({ model: { ...model, railOpen: !model.railOpen } }),
    ChangedDraft: ({ value }) => ({ model: next, commands: [SaveStudio({ payload: encodeStudio(next) })] }), /* … */ })
```

View builder (`view-specimen.ts`, `view.ts`): attribute array, then children array.
```ts
type H = HtmlBuilder<Message>; type Html = ReturnType<H['div']>
h.input([h.Type('range'), h.Min(String(p.min)), h.Value(String(v)), h.AriaLabel(p.label), h.Style({ '--p': `${share}%` }),
  h.OnInput((v) => Message.ChangedAssumption({ paneId, id: p.id, value: Number(v) }))])
h.button([h.Type('button'), h.Class('link'), h.OnClick(Message.ResetAssumption({ id }))], ['Zurücksetzen'])
h.OnKeyDownPreventDefault((key, mods) => key === 'Enter' ? Option.some(Message.SubmittedDraft()) : Option.none())
h.keyed('div')(`${pane.rep.id}/${pane.revision}`, [h.Class('pane-body')], [/* … */])   // also h.Key(id), h.OnMount(AutoGrow()), h.DataAttribute, h.svg/h.rect/h.text/h.tspan, h.InnerHTML
```

Subscriptions and bootstrap (`subscriptions.ts`, `main.ts`):
```ts
export const studioSubscriptions = Subscription.make<Model, Message>()((entry) => ({
  stream: entry({ streaming: Schema.Boolean }, {
    modelToDependencies: (model) => ({ streaming: model.streaming !== null }),
    dependenciesToStream: ({ streaming }) => streaming ? Stream.fromAsyncIterable(ticks(), () => null).pipe(Stream.catch(() => Stream.empty)) : Stream.empty }),
}))
Runtime.run(Runtime.makeApplication({ Model, init: () => ({ model, commands: [LoadMath({})] }),
  update: makeStudioUpdate({ now }), view: (m, h) => studioView(m, h, deps), subscriptions: studioSubscriptions, container: document.getElementById('app') }))
```

Other idioms:
- The Model is an Effect `Schema.Struct`.
- DOM lifecycle uses `Mount.define('Name', { messages: [...], execute: ({ element }) => Effect.acquireRelease(...) })`.
- DOM event sources use `Stream.callback` with `Queue.offerUnsafe`.
- Decoding uses `Schema.decodeUnknownResult(X)(json)`, which returns `{_tag: 'Success', success} | {_tag: 'Failure'}`.
- Recursive schemas use `Schema.suspend((): Schema.Codec<Node> => Node)`.
- Checks use `Schema.String.check(Schema.isPattern(...), Schema.isMaxLength(n))`.
- Tests are vitest and drive `update` directly: `messages.reduce((m, msg) => update(m, msg).model, model)`. No Story or Scene usage was found.

## 4. Design language

**"Precision canvas"** is defined in `docs/design/DESIGN-LANGUAGE.md` and `docs/design/concepts/README.md` on `origin/fable/desktop-design-studio-01b` (PR #19). It combines "A's shell, B's centre of gravity, C's object model" from three desktop concepts.

Three rules:
- "The workspace gets the room."
- "One object, two places."
- "Lines, not boxes."

Specifics:
- **Layout:** rail 216, thread 480 (420 at ≤1320, 500 at ≥1800), Blackboard takes the rest; one 40 px top band; no title or status bar (both were built and removed).
- **Type:** `"Inter", "Adwaita Sans", system-ui`; conversation 15/1.6, UI 13/1.45, artifact title 20/600, minimum 12 px; no heading above 20 px; no uppercase tracked labels.
- **Space and shape:** 4 px grid (4·8·12·16·24·32); radius 0 / 4 / 6 "never more".
- **Colour:** one accent, where blue means selected or linked only; semantic tones only as a 6 px dot, a 2 px rule or text colour.
- **Motion:** 120 ms for state, 180 ms for panes, ease-out.
- **Conversation:** no bubbles; a "produced row" per representation.
- **Anti-patterns:** "Card stacks · pill-shaped anything · gradients, glows, glass · more than one accent · tone-filled panels · … decorative icons · emoji."
- **Tokens (light / dark):** `--bg` #ffffff / #17181a; `--bg-side` #f7f7f6 / #1c1d20; `--bg-raise` #efefed / #26282c; `--line` #e4e4e1 / #2c2e33; `--line-strong` #cfcfcb / #3a3d43; `--fg` #1b1b1a / #e8e8e6; `--fg-2` #5c5c58 / #a3a4a0; `--fg-3` #6b6b65 / #8f908b; `--accent` #2559c0 / #6ea0ff; `--accent-wash` 9 % / 16 %.

**What the newest branch actually ships** (REF `src/studio/studio.css`): `docs/build/INTEGRATION-02-BUILDER.md` records "Not adopted from PR #19: its palette/tokens, title/status bars, auto companion pane." Only the thread widths, sizing ownership, tabs and the single action tray were adopted.

Actual tokens (light / dark, via `prefers-color-scheme`):

| Token | Light | Dark |
|---|---|---|
| `--bg` | #ffffff | #1b1b1c |
| `--rail` | #f7f7f6 | #161617 |
| `--canvas` | #fbfbfa | #1e1e20 |
| `--raised` | #ffffff | #262628 |
| `--sunken` | #f2f2f0 | #222224 |
| `--fg` | #1b1b1d | #ededee |
| `--fg-2` | #46464b | #c7c7cb |
| `--muted` | #5f5f66 | #a8a8af |
| `--faint` | #6e6e74 | #909097 |
| `--line` | #ebebe8 | #2c2c2f |
| `--line-2` | #dcdcd8 | #3a3a3e |
| `--accent` | #0b63ce | #78b0ff |
| `--accent-ink` | #0a58b8 | #8fbdff |
| `--positive` | #1d7f47 | #5bc786 |
| `--caution` | #7a4700 | #f0ad4e |
| `--critical` | #c1352c | #ff7a6e |
| `--human` | #1b1b1d | #ededee |

Non-colour tokens:
- Soft variants: `--accent-soft`, `--accent-line` and `*-soft` tones as rgba.
- Radii: `--r-s` 6px, `--r` 10px, `--r-l` 16px.
- Shadows: `--shadow-1/2/3`.
- Fonts: `--ui` 'SF Pro Text', -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', system-ui; `--display` 'SF Pro Display', …; `--mono` 'SF Mono', ui-monospace, 'JetBrains Mono', Menlo.
- Motion: `--ease` cubic-bezier(0.22, 0.8, 0.24, 1); `--ease-io` cubic-bezier(0.45, 0, 0.25, 1); `--t-fast` 120ms; `--t` 200ms; `--t-slow` 320ms.
- Layout: `--rail-w` 252px; `--chat-min` 420px; `--thread-w` 480px (420 / 500 at breakpoints); `--read` 41.5rem.
- Body: 14px/1.5; pane title 600 21px.

Specimen constants (`specimen.ts`): Paper #ffffff, Ink #111113, InkGround #161618, artboard 400×500 with margin 32.

Tone and taste:
- Restrained shell framing expressive content: specimens "may have a larger display scale **inside** a specimen without rewriting the application shell typography".
- Taste strands in the vision doc §4: NASA / Sutnar / Gerstner graphic systems; Muriel Cooper / Imhof / Bret Victor information environments; Teenage Engineering / Emil Kowalski motion ("frequency decides": frequently used controls get no transition).
- No copying of NASA marks or unlicensed fonts.

## 5. Execution restrictions (quoted)

**Browser harnesses and isolation:**
- REF `pilot/foldkit-workbench/README.md`: "Verification now requires a disposable Linux sandbox and proof of server ownership. Direct invocation of the browser evidence scripts refuses before launching Chromium. Never point a harness at an existing dev/Pilot server."
- `scripts/verify/sandbox.sh`: "Fail-closed bubblewrap sandbox … NOT run during preparation; each invocation needs explicit approval. No host-network fallback exists". It is Linux-only and requires `/usr/bin/{bwrap,node,timeout,chromium}`. It runs `bwrap --unshare-all --die-with-parent --new-session --clearenv`, with the work root as a disposable export under /tmp and node_modules read-only.
- `scripts/verify/guard.mjs`: "There is no bypass switch: a harness started outside `runner.mjs` (no proof, wrong token, host network) refuses to launch a browser." Forbidden env names include `/^BLACKBOARD_UNIBAS/`, `/^ANTHROPIC_/`, `/^OPENAI_/`, `/proxy$/i`, `/^PW_/`, `/^PLAYWRIGHT_/`, `NODE_OPTIONS`.
- Runs go through `run-export.py` on a committed revision, under `systemd-run … RuntimeMaxSec=1800 KillMode=control-group`.
- `docs/HANDOFF.md`: "Do not launch harnesses against host listeners. Reproduction needs the same approved isolation mechanism, not direct host browser commands."
- Vision doc §9: "Linuc's namespace runner is documented; Mac may not support it. Do not replace it with unapproved host browser execution, bypass refusals, or probe unrelated services. If approved isolation is unavailable, record missing browser evidence and stop that part."
- History:
  - A Session 01.5 tablet verification was denied by "explicit user rejection".
  - The three desktop concepts were at first not rendered because "browser execution was not authorised in this session".
  - A legacy regression run once "accidentally reached a pre-existing local Pilot process".
  - BACKLOG V4 notes PR #18's macOS browser checks ran outside the sandbox.
- `INTEGRATION-02.md`: "Never execute application code outside the existing export/sandbox boundary"; "never bypass a pending or denied approval or silently widen permissions".

**Live model and UniBas:**
- `unibas.ts` is a Vite `apply: 'serve'` plugin, active only when `BLACKBOARD_UNIBAS=1`. It serves `/api/unibas/chat|frame`, checks origin, and shells out to `~/.local/bin/pi-scicore --print --mode json --no-tools --no-mcp …`. It targets the older workbench contract, not the studio.
- `SESSION-02-CONTROLLED-READINESS.md`: "**Live application inference is explicitly excluded** … No route, credentials, SDK, paid service, middleware or outbound model access is enabled."
- Unresolved gates A1–A6 (provider/credential, spend, model, data/retention, local model off, supervision), plus SDK install and outbound network: "Never widen the current sandbox to make a model call work."
- `SESSION-02-IMPLEMENTATION-BRIEF.md`: "No institutional sciCORE route, Claude Code subscription as an application route, local Ollama fallback, paid overflow or new account."
- Session 02 handoff: the agent "never reads, prints, logs or commits" a key; do not load models into the Ollama instance at 127.0.0.1:11434.

**Other prohibitions (vision §9, runbook):**
- "No live inference, provider API calls, subscriptions as app transport, tokens, real university/project data, arbitrary new artifact execution, expanded permissions, unrelated repo changes, package upgrades, deployment or tailnet modifications."
- No merge, and do not close prior PRs: "Never interfere with another worker or rewrite its history."
- Deliver on a separate branch/worktree as a draft PR: "Human accepts taste, not the agent."
- Do not modify `foldkit-ui-agent`.
- "Do not run the legacy verification suite against a real checkout's data" (it wipes `pilot/app/.pilot/`).
- "Do not auto-chain sessions, create cron jobs or schedule recurring work".
- All fixtures must be visibly synthetic or replay.
- "No research proposal is an accepted architectural decision."

## 6. Weaknesses the project lists about the current approach

- **Authored fixtures, not composition.** Session 01 record: "Generative richness (20) | 2 | … compositions are authored fixtures — no real model chooses them yet"; "the work sits between a scripted demo and the vision"; "Still a recognisable shared pane template (title / purpose / Rev.)". The source answer in product-vision.md calls `FrameIntent` "too restrictive for the full vision".
- **No evidence of expressiveness.** `INTEGRATION-02-VISION-REVIEW.md`: "no current evidence establishes ChatGPT-level visual expressiveness or live composition quality"; the "Useful generative composition" criterion is "Not authorised; unverified".
- **Template-choice risk is acknowledged.** `SESSION-02-PREPARATION.md` §6 ("Does the model compose, or choose a template?") adds `eval/composition.ts`: novelty is 1 minus Jaccard similarity to the 7 shipped fixtures, plus linkage. Journey 5 needs novelty ≥ 0.5, at least 3 component kinds and at least 2 links. The author's own "novel" example was "structurally the budget fixture".
- **Contract findings (BACKLOG):**
  - S1: shape-only validation.
  - S2: the request is clipped to 600 characters.
  - S3: the bound can still be exceeded (partially addressed with UTF-8 bytes).
  - S4: selection resolves by first matching id across panes.
  - S5: no request generation counter.
  - S6: human values are keyed by id across the workspace, so id reuse collides.
- **Experience 01 gaps:** no staged inert preview; `basis` is optional and not tied to the upserted ids; no fork with independent values; only one new leaf was added by hand (a "small typed leaf" per need rather than a general primitive grammar).
- **UI backlog:**
  - B1: "Objects fade in as one composition, not built up piece by piece".
  - B2: the arrival animation replays.
  - M1–M12: mobile items.
  - A1–A4: accessibility items.
  - V1–V6: verification gaps, including "V3 No person has used any build."
- **PR #19:** "The 9/10 target is not met" (Codex about 7); "the scoring machinery outranks the conclusion"; a deferred object inspector with backlinks.
- **Older assessment** (`docs/assessment-2026-10.md`): "The pilot quietly reversed the project's own best argument … a chat with side panels that the chat model never reads"; Direction D proposes an interaction grammar but warns that "Grammars extracted before two real surfaces exist tend to be wrong."

## 7. Session 02 and the PRs

**Session 02** is the "live model-generated workspace composition" session: can a real model, given only `catalogPrompt(packet)`, compose valid, fitting, edit-respecting workspaces through the existing schema and runtime? Status: not started, and blocked on owner authorisation (A1–A6).

Where its documents live:
- `GENERATIVE-EXPERIENCE-SESSION-02-HANDOFF.md`, `SESSION-02-PREPARATION.md`, `SESSION-02-CONTRACTS.md`, the `src/studio/eval/*` code and the frozen 19-step / 5-journey eval set originate on `claude/generative-experience-01` (PR #18).
- `SESSION-02-IMPLEMENTATION-BRIEF.md` originates on `codex/studio-ux-polish-01`.
- `SESSION-02-CONTROLLED-READINESS.md` is on `codex/studio-integration-02` (PR #20).
- All of them are carried forward into `fable/persistent-experience-01`.

Details:
- The agreed first slice is entirely offline: a synthetic streaming transport through the real update path.
- The 19-step set and the historical 21-turn plan are distinct ("Do not label the current JSON '21 turns'").
- `SESSION-02-CONTRACTS.md` lists what Session 02 treats as fixed: `spec.ts`, `catalogue.ts`, `context.ts`, `model.ts` and the `applyPatch` semantics. "Everything else — shell, layout, stylesheet, motion, how each component is drawn — is free." Research missions "may explore other contracts and architectures; adoption remains a separate bounded decision."

PRs (all open drafts, fetched with `gh`):

| PR | Head → base | Contents |
|---|---|---|
| #17 | `codex/blackboard-vision-bruh-runbook-20261128` → main | Docs only: product-vision.md and the bruh four-hour runbook. |
| #18 | `claude/generative-experience-01` → main | Session 01 studio baseline: 16-primitive catalogue, typed interactions, packet, pins/history, sandboxed artifact, model contract and replay. 53 tests, 46/46 acceptance. Later commits add the mobile round and the Session 02 preparation (`e0c85c8`). |
| #19 | `fable/desktop-design-studio-01b` → `claude/generative-experience-01` | Precision-canvas desktop and design docs, rendered in the sandbox. 65 units, 71/71 acceptance. "Do not merge". |
| #20 | `codex/studio-integration-02` → `codex/studio-integration-01` | WIP integration of #18 + UX/isolation `3786f7b` + selective #19, plus legacy harness repairs and Session 02 readiness. Studio frozen at `2d146c2`, head `2b61100`. The PR body still says verification is pending; the Experience 01 record says the final run passed except one prod scroll-anchoring check, later found intermittent. |
| #21 | `fable/persistent-experience-01` → `codex/studio-integration-02` | Experience 01: `specimen` leaf, inline + pane as one surface, `basis` stale refusal, pinned successors, UTF-8 packet bound, packet-only design replay, version comparison. 144/144 units, experience harness 69/69 on dev and prod at `901de2a`. Independent Codex review pending. |

PR #22 does not exist.

**Not verified:**
- Nothing was executed; all test counts are as documented in the repo.
- The contents of the `foldkit-ui-agent` repo.
- Whether PR #20's body was updated after `HANDOFF.md` was written.
- The LibreChat build-plan document was only skimmed.

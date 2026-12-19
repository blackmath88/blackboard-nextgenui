# Discussion · from Foldkit to Effect UI, read through the thesis

*Session of 2026-12-19, between the owner and Claude, about Teenage Wasteboard. It follows the owner's essay [Why I'm fascinated by Effect UI](01-why-effect-ui.md).*

## 1 · Where Teenage Wasteboard stood

Milestone 01 ([#27](https://github.com/blackmath88/blackboard-nextgenui/issues/27)) is to run the five-turn Surround 16 journey in Foldkit. The turns are options, objections, timing, recovery and project, plus a "sixth question" that changes the decision.

- **NIGHT-01** turned the scripted replay into a real engine. Every turn runs packet → provider → strict decode → host checks → atomic apply. Tests prove that no output is chosen by turn index. A second domain (typeface) runs on the same engine.
- **NIGHT-02** added a local proxy with Mistral and openai-compat adapters, a budget, key redaction, an eval harness (9 scenarios, 32 asks, record/replay) and every live UI state.
  - 198 tests pass.
  - Board integrity was 100% across 192 offline replies and 9 synthetic attacks.
- **Not done:** no real model has ever been called, because there was no key on either night. The next slice is **L1 · Live baseline**.
- **Nothing is merged or deployed.** Work lives on `teenage-wasteboard/night-02`, plus the drafts #33 (equal-weight deltas) and #30 (contextual views, docs only).

The app was a Foldkit 0.170 application on effect 4.1.4. Foldkit sat only in the shell: `main.ts`, `app.ts`, `model.ts` and `ui/*`, about 1,000 lines. The engine (`contract`, `store`, `turn`, `compute`, `why`, `engine`, `provider`, `project`) is framework-free.

## 2 · Foldkit is being succeeded by Effect UI

The owner: *"Foldkit is retiring and we are moving to Effect UI."* Here is what the official sources say, as read on 2026-12-19:

- **Foldkit 0.x is in maintenance.** New projects are not recommended. Critical fixes continue "at least until Effect UI ships with an upgrade guide". Foldkit itself becomes Effect's full-stack framework (data, auth, sync, deployment), with Effect UI as its frontend.
- **Effect UI ships inside `effect` from 4.2.0.**
  - Core imports: `effect/ui`, `effect/ui/html`, `effect/ui/kit` (headless components) and `effect/ui/testing`.
  - Separate packages: `@effect/ui-opentui` (terminal), `@effect/ui-native` and `@effect/ui-devtools`.
  - The earlier `@effect/ui*` npm names and the `Effect-TS/ui` repository are archived.
- **Status:** experimental public preview.
- **No Foldkit → Effect UI upgrade guide exists yet.** The promise is "an upgrade, not a rewrite", but with substantial API changes.

### The conceptual shift

Foldkit treats the app as **one** Elm program and nests parts with Submodels and OutMessages. Effect UI makes **every component** its own Elm program, and the app is their composition.

| Foldkit 0.x (as Wasteboard used it) | Effect UI |
|---|---|
| `Runtime.makeApplication({ Model, update, view, subscriptions })` | `Html.component({ name, props, model, message, events }).make({ init, update, view })`, mounted with `BrowserHost.mount` |
| `defineMessageUnion` with one `update` returning `{ model, commands }` | `UiSchema.TaggedEnum` with one handler per tag: `($, msg) => $.evolve(...).run(Cmd)` |
| `modifyFields` | `$.evolve` |
| `Command.define` | `Command.make` / `Command.Service`. The view can see running state (`h.isRunning`), and overlapping runs can be concurrent, switch or queue. |
| Submodel + OutMessage | A child component. Props go down and **events** go up (`$.emit`, `onEmit`). **Providers** share state at any depth. |
| `Subscription` | `Subscription.make(key, Stream)` |
| `foldkit/mount` | Mounts, `Html.customElement` |
| story / scene tests | `Story` (update only), `HtmlScene` (the real view, by role), `HtmlPlay` (mounted on `TestHost`, with `TestClock`) |
| — | New: Queries, typed routing, SSR and hydration, DevTools with time travel and an MCP server, and several hosts for one component's logic |

## 3 · Why the move matters here: the thesis

The owner shared the essay that explains why Effect is in this repository at all: *software as an activity*. Alchemy brings infrastructure into the application's definition, and Effect UI does the same for interaction. Governed **functional modules** can be installed into an experience, provisioned when an activity starts and retired when it ends, while what matters survives.

Read against that essay, Wasteboard already gives evidence for several of its claims, at the scale of facts on one board:

| Thesis claim | Already in Wasteboard |
|---|---|
| "AI proposes, a deterministic system validates" (§08) | The model contract. The model proposes. The host decodes and checks identity, refs, legality, quote and consent, then applies atomically. 100% board integrity across 192 replies and 9 attacks. |
| Traceability and receipts (§05) | Every refused reply appends `reply-rejected` with proof that the board did not change. Proposals carry their source and a verified quote. |
| "Reuse the capability, re-establish the authority" (§07) | Sharing is enforced at the request boundary, and acceptance is a human event. A reply can never accept anything. |
| The same module consumes different capabilities (§10) | One engine runs two domains (a test keeps domain words out of the engine). Swappable provider adapters. |
| Composition rules (§05) | The Surround: chat stays in the centre, memory docks left, instruments dock right. |

**The gap is the unit of composition.** In Wasteboard the AI composes *facts on one board*, while the thesis composes *workspaces from modules*. A single Foldkit program, with one `update` and a 601-line `view.ts`, cannot demonstrate modules installed into an experience. Effect UI's per-component model is what makes that testable.

## 4 · The spike, framed as a test of the thesis

The owner agreed to a spike that tests claims rather than just porting code. The code and the measured findings are in [`pilot/teenage-wasteboard/spike-effect-ui/`](../../pilot/teenage-wasteboard/spike-effect-ui/README.md). The questions it answers:

1. Can the weighted comparison be a **functional module**? That means its own model and messages, controlled props, and requests that leave as events.
2. Can **one module be installed into two experiences** (learning platform, typeface) with different mandates and no fork?
3. Does **governance** hold? The module only asks; the host decides by mandate first and engine legality second; every request leaves a receipt.
4. Is Effect UI **less complex**? This is the essay's one "unproven" row. Measure it, and write "no" if the answer is no.

Out of scope on purpose:
- `Experience.define` as a real abstraction. It needs several modules first. The spike holds a small data stand-in.
- Alchemy wiring.
- A full port of the app.

## 5 · Caveats agreed in the discussion

- Effect UI is a preview. Its docs already show two view styles (`h.div.class(...).children(...)` and `h.div(...)`). Port the whole app only after an official upgrade guide exists, or after the spike shows the shape is stable enough.
- **L1 (the live baseline) does not depend on the UI framework.** It can and should run first.
- The essay cites Mission 08A evidence. If that work already has a module pattern, later slices should reuse it rather than invent another.

## Sources

- [Introducing Effect UI](https://ui.effect.website/) · [Effect blog: Effect UI](https://effect.website/blog/effect-ui)
- [Foldkit](https://foldkit.dev/) · [Foldkit joins Effect](https://foldkit.dev/blog/foldkit-joins-effect)
- [Effect UI AI docs](https://github.com/Effect-TS/effect/blob/main/ai-docs/src/90_ui/index.md), also shipped in the package at `effect/ai-docs/src/90_ui/`
- [Effect-TS/ui (archived)](https://github.com/Effect-TS/ui) · [awesome-effect-ui](https://github.com/checkfu/awesome-effect-ui)
- Wasteboard state: [`pilot/teenage-wasteboard/HANDOFF.md`](../../pilot/teenage-wasteboard/HANDOFF.md) on `teenage-wasteboard/night-02`

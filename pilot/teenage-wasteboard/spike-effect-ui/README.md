# Spike · the comparison as an Effect UI functional module

Part of [Software as an activity](../../../docs/software-as-an-activity/README.md). Branch `teenage-wasteboard/effect-ui-spike`, cut from `teenage-wasteboard/night-02`. Not merged, no PR, nothing deployed. The Foldkit app next door is untouched.

**The question:** can Wasteboard's weighted comparison become a *functional module* that is installed into more than one experience, asks for changes instead of making them, and leaves receipts? And what does Effect UI actually cost?

## Run

Node 24+. The spike has its own `effect@4.2.1`. It borrows `tsc` and `vite` from the parent app's `node_modules`, so install there first.

```bash
cd pilot/teenage-wasteboard && npm ci --ignore-scripts
cd spike-effect-ui && npm install --ignore-scripts
npm run check    # tsc + 12 node:test tests + vite build
npm run dev      # http://127.0.0.1:4342/
```

## Shape

```mermaid
flowchart TD
    D[experience/definition.ts<br/>purpose · fixture · mandate per module] --> X1[Experience: learning platform<br/>comparison may select, weigh]
    D --> X2[Experience: typeface<br/>comparison may select]
    X1 -- props: board projection + mandate --> C1[Comparison module]
    X2 -- props --> C2[Comparison module]
    C1 -- events: RequestedWeight / RequestedSelect --> X1
    C2 -- events --> X2
    X1 --> E[experience/engine.ts<br/>the one door to the Wasteboard engine]
    X2 --> E
    X1 --> R1[Receipts]
    X2 --> R2[Receipts]
```

| File | Role | Thesis term |
|---|---|---|
| `src/modules/comparison/schema.ts` | Props, messages and events of the module: plain data, no engine types | The module's contract |
| `src/modules/comparison/Comparison.ts` | Faders, segment scores, ranking, delta against equal weights. Owns only hover state. Weights and selection are **controlled props**. | Functional module |
| `src/experience/definition.ts` | Two experiences as data: purpose, fixture, and what the comparison may do in each | A small, honest stand-in for `Experience.define` |
| `src/experience/Experience.ts` | Installs the module, checks each request against the mandate and then the engine, records decisions and receipts | Governance, receipts |
| `src/experience/engine.ts` | The only file that imports the Wasteboard engine. The board is `replay(fixture, acceptedDecisions)`. | Domain layer, unchanged |

## What was shown (offline)

`npm run check` passes: 12 tests and the build. It was also checked in the browser pane at 1440 and 375 px, with 0 console errors.

- **The module asks and the host decides.** A fader move or a click leaves the module as `RequestedWeight` / `RequestedSelect`. Weights and selection stay host-owned props (`comparison.story.test.ts`).
- **One module, two experiences, no fork.**
  - Learning platform: TEACH ×3 puts Lumen at 80 and first place, +10 against equal weights. That matches the NIGHT-01 journey and #33.
  - Typeface: the same module shows FAMILY, may select, and its faders are read-only (`experience.story.test.ts`, browser).
- **Governance holds at two levels.**
  - The module stays inside its mandate: no request is emitted, and a locked fader snaps back to the host's value in the browser.
  - The host refuses anything outside the mandate anyway, as `REFUSED · outside the module's mandate`, with the board unchanged.
  - Inside the mandate, the engine still has the last word: an unknown option is refused with the engine's reason.
- **Receipts:** every request becomes `APPLIED` or `REFUSED`, with what was asked and why. The wiring from module event to host decision to visible receipt is proven through the host's real view (`experience.scene.test.ts`).
- **The board is a pure replay** of accepted decisions. There is no second copy of state to drift.
- **Accessibility basics:** options are `button`s with `aria-pressed`, faders are named sliders, receipts are `aria-live`. Without a select mandate an option is text, not a button (`comparison.scene.test.ts`).

## Is it less complex? (the essay's "unproven" row)

Measured honestly, **not shown**:

| | Foldkit (`src/ui/view.ts`, comparison full face, lines 49–95) | Effect UI module (`Comparison.ts` + `schema.ts`) |
|---|---:|---:|
| Lines for the panel | ~47 | 145 |
| Tests of the panel on its own | 0. It is tested only through the whole app. | 6 (4 Story, 2 Scene), with no engine and no app |
| What it can touch | The whole app's messages and model (shared `ctx`) | Only its own props; it can only *ask* |
| Feature parity | Also has scenario preview and a compact face | Adds a delta against equal weights; **no** preview or compact face yet |

So the module costs more lines, mostly in declaring Schemas for props, messages and events. In return it gets an enforced boundary and tests that need no app. That is a trade, not a reduction. Whether the trade pays off shows only once there are several modules and a host composes them. Re-measure after the second module.

## Effect UI, learned by doing (4.2.1)

- The docs ship inside the package at `node_modules/effect/ai-docs/src/90_ui/`. Read them before the web, because they match the installed version.
- `tsconfig` needs `strict` and `exactOptionalPropertyTypes`, which the parent already had.
- DOM events are a typed allow-list: `pointerenter` / `pointerleave` exist, `mouseenter` does not.
- **A `Story` renders no view, so children declared in the view are not bound.** Test a parent's decisions in a Story by sending the messages its `onEmit` maps to. Test the wiring in an `HtmlScene` with `childEmit(Child, event)`. In a Scene a child is a leaf, and its own view does not run.
- `Locator.text` comes from `effect/ui/testing`. `HtmlLocator` (from `effect/ui/html/testing`) has `role`.
- `Story` and `HtmlScene` run under plain `node:test`. Wrap scoped steps in `Effect.runPromise(Effect.scoped(...))`. `@effect/vitest` is not needed.
- The "controlled prop" pattern from the docs (*the caller sets the value or can refuse a change*) **is** the thesis's governance rule, in Effect UI's own words. A controlled component's Model holds only interaction state.
- **Two Effect versions, one page.** Foldkit 0.170 pins effect `~4.1`, so the engine stays on 4.1.4 and the spike runs 4.2.1. They meet only in `experience/engine.ts`, and only plain data crosses it. Build size is 102 kB gzipped, including both copies.

## Not done, and next

- **Not done:** scenario preview, compact face, sound, the lift animation, an `HtmlPlay` with real Commands, any live model, Alchemy.
- **Next, in order:**
  1. **L1 · Live baseline** on the Foldkit app. It is independent of the UI framework, and the evals need it.
  2. **A second module:** evidence or timeline, emitting requests to the same host. Then re-measure complexity, and let modules share the board through a Provider rather than props.
  3. **Move the engine to effect 4.2** once nothing else needs Foldkit, so the two-version bridge goes away.
  4. Follow the official Foldkit → Effect UI upgrade guide when it ships, before porting the whole shell.

# Spike · Wasteboard modules on Effect UI

Part of [Software as an activity](../../../docs/software-as-an-activity/README.md). Branch `teenage-wasteboard/effect-ui-spike`, cut from `teenage-wasteboard/night-02`. Not merged, no PR, nothing deployed. The Foldkit app next door is untouched.

**The question:** can Wasteboard's instruments become *functional modules*? That means each one is installed into more than one experience, asks for changes instead of making them, leaves receipts, and composes with the others without wiring. And what does Effect UI actually cost?

Two slices so far:
1. **The comparison module:** weights, scores, ranking and the delta against equal weights.
2. **The timeline module:** bars, deadline, margin and the pilot-shift handle. It follows whatever the comparison's host accepted.

## Run

Node 24+. The spike has its own `effect@4.2.1`. It borrows `tsc` and `vite` from the parent app's `node_modules`, so install there first.

```bash
cd pilot/teenage-wasteboard && npm ci --ignore-scripts
cd spike-effect-ui && npm install --ignore-scripts
npm run check    # tsc + 21 node:test tests + vite build
npm run dev      # http://127.0.0.1:4342/
```

## Shape

```mermaid
flowchart TD
    D[experience/definition.ts<br/>purpose · fixture · modules · mandate per module] --> X1[Experience: learning platform<br/>comparison: select, weigh · timeline: shift]
    D --> X2[Experience: typeface<br/>comparison: select · timeline: read only]
    X1 -- props --> C1[Comparison]
    X1 -- props --> T1[Timeline]
    C1 -- RequestedWeight / RequestedSelect --> X1
    T1 -- RequestedShift --> X1
    X2 -- props --> C2[Comparison]
    X2 -- props --> T2[Timeline]
    X1 --> E[experience/engine.ts<br/>the one door to the Wasteboard engine<br/>board = replay of accepted decisions]
    X2 --> E
    X1 --> R1[Receipts]
    X2 --> R2[Receipts]
```

Modules never talk to each other. The timeline follows the comparison only because both are projections of the same board, which the host owns.

| File | Role | Thesis term |
|---|---|---|
| `src/modules/comparison/` | Faders, segment scores, ranking, delta against equal weights. Model: hover only. | Functional module |
| `src/modules/timeline/` | Bars, deadline, go-live margin, shift handle. No Model at all. | Functional module |
| `src/experience/definition.ts` | Two experiences as data: purpose, fixture, the modules installed and the mandate for each | A small, honest stand-in for `Experience.define` |
| `src/experience/Experience.ts` | Installs the modules. `triage` names which module asked and whether its mandate covers the request; then the engine checks legality. Records decisions and receipts. | Governance, receipts |
| `src/experience/engine.ts` | The only file that imports the Wasteboard engine. It projects the board into each module's props. | Domain layer, unchanged |

## What was shown (offline)

`npm run check` passes: 21 tests and the build. It was also checked in the browser pane at 1440 and 375 px, with 0 console errors and every deadline label inside its card.

- **Modules ask and the host decides.** Weights, selection and shift are controlled props. Every user change leaves as a request event (`comparison.story`, `timeline.story`).
- **The journey's real numbers, through two modules:**
  - TEACH ×3 puts Lumen at 80 (+10 against equal weights).
  - Selecting Lumen gives go-live **30 Aug, 15 days early**.
  - Shifting the pilot +4 weeks gives **27 Sep, 13 days late**, the same numbers as NIGHT-01 and the README's turn 3 (`experience.story`, browser).
- **Composition with no wiring:**
  - Until something is selected, the timeline says "Select an option to see its timeline."
  - Switching the selection from Lumen to Harbor changes the bars.
  - No module knows the other exists.
- **One module set, two experiences, different mandates:** typeface installs the same two modules. Weights and schedule are fixed by the host, and selection is allowed.
- **Governance at two levels:**
  - A module does not *offer* what its mandate excludes. In the typeface experience there is no fader and no shift slider, only read-only values.
  - The host refuses out-of-mandate requests anyway (`REFUSED · outside the module's mandate`), and the board is unchanged.
  - Inside the mandate, the engine has the last word: an unknown option is refused with the engine's reason.
- **Receipts** record each request: which module asked, what it asked for, APPLIED or REFUSED, and why. The wiring from module event to host decision to visible receipt is proven through the host's real view for both modules (`experience.scene`).
- **Accessibility basics:**
  - Options are `button`s with `aria-pressed`.
  - Faders and the shift handle are named sliders.
  - The go-live margin is a `status`, and dates are text, not only bar geometry.
  - Receipts are `aria-live`.

## Is it less complex? (the essay's "unproven" row)

Measured after two modules: **still not shown**, but the shape of the trade is clearer.

| | Foldkit (`src/ui/view.ts`) | Effect UI spike |
|---|---:|---:|
| Comparison panel | ~47 lines (full face) | 149 (`Comparison.ts` 97 + `schema.ts` 52) |
| Timeline panel | ~45 lines (gantt + full face; also has proposals, ghosts and scenario preview) | 141 (`Timeline.ts` 83 + `schema.ts` 58); no proposals or preview yet |
| Host cost of adding the **second** module | A new case in the shared message union, a new `update` branch, the view call | +30 lines in `Experience.ts`, +30 in `engine.ts` (projection) |
| Tests per panel, without the app | 0 | comparison 6, timeline 5 |
| What a panel can touch | All of the app's messages and model | Only its own props; it can only ask |

- **Per module:** about 3× the lines. The extra is almost all Schema declarations for props, messages and events.
- **What that buys:**
  - An enforced boundary.
  - Tests with no app.
  - Composition that needed **zero** module-to-module code.
  - A host whose governance step (`triage`) is one small, readable switch.
- **The honest read:** Effect UI moves complexity out of a central `update` and view into many small, declared contracts. Whether that is *less*, or just *better placed*, depends on reuse. A module pays for itself the second time it is installed somewhere new, and here each is installed twice. Re-measure when a module is reused in a third, unrelated experience.

## Effect UI, learned by doing (4.2.1)

- The docs ship inside the package at `node_modules/effect/ai-docs/src/90_ui/`. Read them before the web, because they match the installed version.
- `tsconfig` needs `strict` and `exactOptionalPropertyTypes`, which the parent already had.
- DOM events are a typed allow-list: `pointerenter` / `pointerleave` exist, `mouseenter` does not.
- **A `Story` renders no view, so children declared in the view are not bound.** Test a parent's decisions in a Story by sending the messages its `onEmit` maps to. Test the wiring in an `HtmlScene` with `childEmit(Child, event)`. In a Scene a child is a leaf.
- `Locator.text` comes from `effect/ui/testing`, `HtmlLocator.role` from `effect/ui/html/testing`.
- `Story` and `HtmlScene` run under plain `node:test`. Wrap scoped steps in `Effect.runPromise(Effect.scoped(...))`. `@effect/vitest` is not needed.
- The docs' "controlled prop" rule (*the caller sets the value or can refuse a change*) **is** the thesis's governance rule in Effect UI's own words.
- **Found in the browser:** if a controlled range input's change is ignored (`update` returns the same Model), nothing re-renders, so the DOM slider keeps the value the user dragged to. That is a lie on screen. Rule adopted: **do not offer a control outside the mandate.** Render a read-only value instead of a control that ignores input. The first version used `aria-disabled` and was keyboard-movable.
- **Two Effect versions, one page.** Foldkit 0.170 pins effect `~4.1`, so the engine stays on 4.1.4 and the spike runs 4.2.1. They meet only in `experience/engine.ts`, and only plain data crosses it.

## Not done, and next

- **Not done:**
  - Decision proposals in the timeline. They are minted by model replies, which don't exist yet.
  - Scenario preview, compact faces, sound, the lift animation.
  - An `HtmlPlay` with real Commands.
  - Any live model. Alchemy.
- **Next, in order:**
  1. **L1 · Live baseline** on the Foldkit app. It is independent of the UI framework and needs the owner's Mistral key.
  2. **The chat as a module.** The turn loop (packet → provider → checks → apply) becomes a module whose *requests* are model proposals and whose host is the same experience. That is where §08 of the essay ("AI proposes, a deterministic system validates") meets module governance. Proposals then reach the timeline.
  3. **Move the engine to effect 4.2** once nothing else needs Foldkit, so the two-version bridge goes away.
  4. Follow the official Foldkit → Effect UI upgrade guide when it ships, before porting the whole shell.

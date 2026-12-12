# Can we run Surround in Foldkit?

[Surround 16](README.md) · Engineering assessment · 12 December 2026

**Yes for the interaction design. The pieces for a model-driven workspace exist in several experiments. They have yet to run together.** Baseline [17c7607](https://github.com/blackmath88/blackboard-nextgenui/commit/17c76077b56d639ecc067a5b2ea62e07c076caf0). No inference, credentials or deployment were used for this assessment.

## What runs today

| Path | Evidence and reusable parts | Limit |
| --- | --- | --- |
| [Pilot](../../pilot/app/README.md) | Local Node service, streaming, project and chat identity, proposals, accepted records, provenance and task moves | Separate implementation and persistence. Reuse the semantics and regression cases. |
| [Foldkit Workbench](../../pilot/foldkit-workbench/STATUS.md) | Earlier live trial grouped six blocked tasks. A later test accepted a task, changed it to Done, reloaded, jumped to the originating message and got a live follow-up about its state. | Historical narrow evidence. No current service availability check. |
| [Provider](../../pilot/foldkit-workbench/src/generation/provider.ts) and [development adapter](../../pilot/foldkit-workbench/unibas.ts) | Effect service for frame proposals. The separate local chat path streams text and can return a small workspace using summary, map or Kanban. | The runtime frame provider still assigns its reply method to the fixture. The development chat adapter speaks a different contract. |
| [Studio](../../pilot/foldkit-workbench/src/studio) | Foldkit model, typed interactions, bounded context, local restoration, pins, human-owned values and revision checks. [The catalogue](../../pilot/foldkit-workbench/src/studio/catalogue.ts) derives model instructions from the Effect schema. | [The update function](../../pilot/foldkit-workbench/src/studio/update.ts) calls a deterministic director. Playback is labelled. The live transport is still an integration task. |
| [Evaluation runner](../../pilot/foldkit-workbench/src/studio/eval/runner.ts) | Injected transport, validation, scoring, usage limits and replay of human actions. | A headless rehearsal cannot establish what the browser actually submits. See [controlled readiness](../../docs/build/SESSION-02-CONTROLLED-READINESS.md). |
| [Generative UI Lab](../generative-ui-01/lab/src/host/host.ts) | Streamed operations, declarative bindings, deterministic queries, validation, action checks, approvals and replay. [Loop test](../generative-ui-01/lab/src/host/loop.test.ts) covers edits influencing a revised view. | Scripted generator and fictional data. The flat node stream and Studio's nested patches are different protocols. |
| [Panel canvas mission](https://github.com/blackmath88/blackboard-nextgenui/blob/d067c40fc74428868a6b05e97d01b7f3d2edc4de/pilot/panel-canvas/MISSION.md) | Existing plan for stable objects, legal forms, an Effect provider, mock transport and PANEL controls. | At the inspected commit it is a brief. Its left chat and single canvas differ from Surround. Check for new branch work before implementing. |

## What was checked again

In disposable working copies using Node 24 and locked dependencies at the baseline, Studio's five test files passed **120/120** including the committed evaluation set. The lab passed type checking, **88/88** tests, production build and gallery generation with 17 specimens and 26 rejected inputs. These separate runs are reproducible from the root in an isolated checkout.

```sh
(cd pilot/foldkit-workbench && npm ci --ignore-scripts && npm test -- src/studio)
(cd research/generative-ui-01/lab && npm ci --ignore-scripts && npm run check)
```

A separate local comparison study reimplemented the reference's ranking, four faders, selection, segment digits, explanation and context preview in Foldkit. It uses the reference stylesheet, typed updates and new DOM/SVG rendering. It executes none of the reference JavaScript. At 1440 × 900 in Chromium, comparing the settled panel interior at (1095, 60), 322 × 448 CSS pixels, 422 of 144,256 pixels differed initially and 355 after TEACH ×3 and Lumen selection. The test reused the same browser and fonts. That checks a single control group at rest. It does not test the lift, complete layout, inference, timing or cross-browser rendering.

## Implementation decisions to test

- **Foldkit 0.170.0** renders the shell and instruments with the existing CSS vocabulary, HTML, SVG and a host-owned dot-matrix drawing routine. Use keys for object identity and measure the inline and destination rectangles for the lift. Keep focus stable. One view can collapse without losing its values.
- **Effect 4.1.4** owns schemas, provider interfaces, persistence, cancellation and errors. Keep scoring and date arithmetic in pure functions. Events include stable subject IDs and base revisions. Split the current selection, hypothetical scenarios, pending changes and accepted facts.
- **Alchemy** belongs in an optional infrastructure entry point, following the [Effect/Foldkit/Alchemy starter](https://github.com/blackmath88/effect-foldkit-alchemy-template). Keep the first client local and independent of infrastructure credentials. Introduce a real resource only for a chosen host, model gateway or persistent service. No infrastructure was created.
- **One turn contract first.** Start with the Studio patch and context path. Give Surround a small vocabulary of approved views and reference IDs. Borrow tests, bindings and deterministic queries from the lab. Keep the lab's more expressive protocol behind an explicit adapter if a later specimen needs it. Do not keep two competing stores for one board.

## Build order and acceptance

1. **Prove the signature interaction.** A real Foldkit turn produces a comparison inline, moves it to the right and leaves a working return token. Reopen the compact matrix. Keep origin and focus. Compare the original and port at rest and mid-transition. Test reduced motion.
2. **Close one feedback loop.** Adjust TEACH to ×3, select Lumen, then ask “What speaks against that one?” Inspect the actual outgoing request at a local mock. Verify ID, weights, revision and permission scope. With context off omit hidden board facts, changes, identifiers and derived hints. Explain what earlier chat text still contains. A stopped, stale, malformed or unauthorised reply must leave the last usable board intact.
3. **Complete the six views.** Preserve the left summary, decisions and tasks alongside comparison, evidence and timeline. Evaluate visibility by content and usable dimensions. A shift changes the forecast. A proposal stays a preview until accepted. Persist the board, retain immutable decisions and pass [Changing my mind](DESIGN.md#changing-my-mind) across reload.
4. **Connect a model behind the same service.** Use the controlled evaluation plan with a bounded, approved route. Keep credentials server-side. Capture latency, cost, refusal reasons and whether the chosen form helps. Fixture and live output must be visibly distinct. Test a surprise follow-up and a second domain. A prose-only answer can be correct.
5. **Consider deployment separately.** Keep Alchemy outside the browser graph and the offline test command. Decide hosting, identity, retention and permissions before connecting a real project.

The first milestone should be one trustworthy round trip. Six visually accurate screens alone would still leave the hardest question open.

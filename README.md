# Blackboard

> **Paused since 30 December 2026.** Read [STATUS.md](STATUS.md) before anything else. Don't build, launch runs or merge until the owner lifts the pause. It overrides every "next step" in other documents and branches.

Start with a conversation. When a comparison would help, bring it into view. Move a weight, ask what changed and keep the decision after closing the comparison. [The product vision](VISION.md) describes the full loop. [Genesis](GENESIS.md) explains why a comparison that scrolled out of sight mattered.

**Build here** · [Teenage Wasteboard on Effect UI](pilot/teenage-wasteboard/spike-effect-ui/README.md) is the current frontend. The historical directory name is `spike-effect-ui`. Its journal records conversation, proposals, human actions and layout changes per experience in browser storage. Comparison, timeline, evidence, decisions, tasks, summary and activity read that record. A standalone comparison can reopen it.

At `/` the workspace starts empty. The local rule-based assistant can turn named options and criteria into a comparison, explain weight and rating changes, and bring instruments back with their accepted state. It can show a stated plan, tasks, decisions and evidence. **Examples** opens the guided replays. Both modes use synthetic data and work offline. [Mission 01D's evaluation](pilot/teenage-wasteboard/spike-effect-ui/research/eval-01d/JUDGED-RULE.md) scored the rule baseline at **15 of 170** goal expectations on unseen conversations. The real-model column was unrun.

## Run the workspace

Use Node 24. The parent supplies TypeScript, Vite and the Effect 4.1.4 engine. The nested application uses Effect UI 4.2.1. Install both lockfiles from a fresh checkout.

```sh
cd pilot/teenage-wasteboard
npm ci --ignore-scripts
npm --prefix spike-effect-ui ci --ignore-scripts
npm --prefix spike-effect-ui run check
npm run check
npm --prefix spike-effect-ui run dev
```

Open [the local workspace](http://127.0.0.1:4342/). Try *Help me choose between Old Mill and Harbour Hall based on price and noise.* Set ratings on both alternatives, move a weight, then ask *Why did the ranking change?* Use **Established** to undo a change or reopen an instrument after reload. In **Examples → Guided · Technology selection**, TEACH ×3 moves Lumen from 70 to 80. [Run the standalone guided comparison](http://127.0.0.1:4342/?app=comparison&experience=technology-selection).

The [proxy setup](pilot/teenage-wasteboard/spike-effect-ui/README.md#commissioning-a-live-model) requires an explicitly configured adapter. Morrow credentials belong in the proxy environment. The governed path was tested with a synthetic loopback service. Broad interpretation, live inference and cross-device persistence remain open.

## What to read next

| Question | Start here |
|---|---|
| What should it look like? | [Surround 16](research/surround-16/README.md) and its [frozen HTML](research/surround-16/16-blackboard-surround.html), then [NIGHT-02 desktop](pilot/teenage-wasteboard/docs-shots/N2/after-preview-1440.png) and [phone](pilot/teenage-wasteboard/docs-shots/N2/after-preview-timeline-390.png). Keep the bright central conversation, graphite field and precise physical controls. The [NIGHT-01](pilot/teenage-wasteboard/reviews/night-01-C0.md) and [NIGHT-02](pilot/teenage-wasteboard/reviews/night-02-C1.md) reviews explain the design progression. |
| Where are the rules? | [Engine contract](pilot/teenage-wasteboard/CONTRACT.md), [Effect UI findings](pilot/teenage-wasteboard/spike-effect-ui/FINDINGS.md), [functional modules](docs/software-as-an-activity/README.md) and [five ways to share scoring](pilot/teenage-wasteboard/spike-effect-ui/research/eval-weighting/RESULTS.md). |
| Which ideas are proposals? | [Contextual workspaces](pilot/teenage-wasteboard/CONTEXTUAL-WORKSPACES.md) covers daily, project, HERMES and PRINCE2 work. [Panel canvas](pilot/panel-canvas/MISSION.md) is an alternative design brief. Neither grants access or implements collaboration. |
| What was tested? | [Consolidation 02](docs/consolidation/02/REPORT.md), [verification](docs/consolidation/02/VERIFICATION.md), [01C findings](pilot/teenage-wasteboard/spike-effect-ui/research/01c/FINDINGS-01C.md) and [01D findings](pilot/teenage-wasteboard/spike-effect-ui/research/01d/FINDINGS-01D.md). |
| What was retired? | [Mission 01B](pilot/teenage-wasteboard/spike-effect-ui/research/retired-01b/RETIRED.md), the [historical 01C brief](DYNAMIC-WORKSPACE.md) and the [original consolidation proposal](docs/consolidation/CLEANUP-PLAN.md). |

## Earlier implementations and experiments

- **Foldkit migration reference** · From the same parent directory, `npm run dev` serves the [five guided turns](pilot/teenage-wasteboard/README.md) at [4341](http://127.0.0.1:4341/). The [matrix proof](research/surround-16/matrix-proof/README.md) isolates scoring and context preview.
- **Workbench and Studio** · In [pilot/foldkit-workbench](pilot/foldkit-workbench/README.md), run `npm ci --ignore-scripts`, `npm run check` and `npm run dev`. Use [4320](http://127.0.0.1:4320/) or [studio.html](http://127.0.0.1:4320/studio.html). The [Observatory](pilot/foldkit-workbench/observatory/README.md) is a separate, optional fixture experiment. No Microsoft login is needed for its offline tests.
- **Generative UI lab** · In [research/generative-ui-01/lab](research/generative-ui-01/README.md), run `npm ci --ignore-scripts` and `npm run check` for the scripted gallery and validator.
- **Local Pilot** · [pilot/app](pilot/app/README.md) is the earlier Node server with accepted records. It has no package dependencies. Use a fresh checkout for `npm run verify` because legacy tests write disposable state and need dedicated ports. [Version history](pilot/app/CHANGELOG.md) includes tagged iterations. Older experiments remain under `archive/*` tags.
- **Origins** · Open [index.html](index.html) directly for the four original explainers. They simulate model behaviour and fall back to system fonts offline. [Earlier product thinking](docs/persistent-intelligent-ui-and-design-studio.md) and the [research chronology](pilot/teenage-wasteboard/CLAUDE-REVIEW.md) trace the path to Wasteboard.

The original explainers and [first build plan](pilot/cli-pilot-v1/) grew from a design conversation between [blackmath88](https://github.com/blackmath88) and Claude.

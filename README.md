# Blackboard

Start with a conversation. When a comparison would help, bring it into view. Move a weight, ask what changed and keep the decision after closing the comparison. [The product vision](VISION.md) describes the full loop. [Genesis](GENESIS.md) explains why a comparison that scrolled out of sight mattered.

**Build here** · [Teenage Wasteboard on Effect UI](pilot/teenage-wasteboard/spike-effect-ui/README.md) is the current frontend. The historical directory name is `spike-effect-ui`. Its journal records conversation, proposals, human actions and layout changes per experience in browser storage. Comparison, timeline, evidence, decisions, tasks, summary and activity read that record. A standalone comparison can reopen it.

**Active brief** · [Mission 01C](DYNAMIC-WORKSPACE.md) asks for unscripted two-way interaction. The [newest development build in draft #38](https://github.com/blackmath88/blackboard-nextgenui/pull/38) starts in open conversation and interprets edits with local rules. It is under separate review. This checkpoint demonstrates controlled composition, approvals and restoration with fictional data. Replay matches keywords and uses templates. Fault modes simulate failures. A live assistant and cross-device persistence remain unverified. Use synthetic data only. [Mission 01B is retired](pilot/teenage-wasteboard/spike-effect-ui/research/retired-01b/RETIRED.md). Its meeting prototype and second evaluation round stay outside the running app and test suites.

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

Open [the local workspace](http://127.0.0.1:4342/). Choose the learning-platform prompt. Set TEACH to 3 and select Lumen. Its score rises from 70 to 80. Ask for the timeline, shift the pilot four weeks and ask how to compensate. Accept a proposal, remove the planning tools, then reload and add the decision record again. The choice should survive. No proxy or key is needed.

Try [the same comparison alone](http://127.0.0.1:4342/?app=comparison), [project discovery](http://127.0.0.1:4342/?experience=project-discovery), [the abstraction matrix](http://127.0.0.1:4342/?view=matrix) or [six scales of one activity](http://127.0.0.1:4342/?view=scales). The scale demos use temporary copies.

## What to read next

| Question | Start here |
|---|---|
| What should it look like? | [Surround 16](research/surround-16/README.md) and its [frozen HTML](research/surround-16/16-blackboard-surround.html), then [NIGHT-02 desktop](pilot/teenage-wasteboard/docs-shots/N2/after-preview-1440.png) and [phone](pilot/teenage-wasteboard/docs-shots/N2/after-preview-timeline-390.png). Keep the bright central conversation, graphite field and precise physical controls. The current split layout is work in progress. |
| Where are the rules? | [Engine contract](pilot/teenage-wasteboard/CONTRACT.md), [Effect UI findings](pilot/teenage-wasteboard/spike-effect-ui/FINDINGS.md), [functional modules](docs/software-as-an-activity/README.md) and [five ways to share scoring](pilot/teenage-wasteboard/spike-effect-ui/research/eval-weighting/RESULTS.md). |
| Which ideas are proposals? | [Contextual workspaces](pilot/teenage-wasteboard/CONTEXTUAL-WORKSPACES.md) covers daily, project, HERMES and PRINCE2 work. [Panel canvas](pilot/panel-canvas/MISSION.md) is an alternative design brief. Neither grants access or implements collaboration. |
| What was tested? | [Verification](docs/consolidation/VERIFICATION.md), [decisions](docs/consolidation/DECISIONS.md), [source inventory](docs/consolidation/INVENTORY.md) and [operator plan](docs/consolidation/CLEANUP-PLAN.md). |

## Earlier implementations and experiments

- **Foldkit migration reference** · From the same parent directory, `npm run dev` serves the [five guided turns](pilot/teenage-wasteboard/README.md) at [4341](http://127.0.0.1:4341/). The [matrix proof](research/surround-16/matrix-proof/README.md) isolates scoring and context preview.
- **Workbench and Studio** · In [pilot/foldkit-workbench](pilot/foldkit-workbench/README.md), run `npm ci --ignore-scripts`, `npm run check` and `npm run dev`. Use [4320](http://127.0.0.1:4320/) or [studio.html](http://127.0.0.1:4320/studio.html). The [Observatory](pilot/foldkit-workbench/observatory/README.md) is a separate, optional fixture experiment. No Microsoft login is needed for its offline tests.
- **Generative UI lab** · In [research/generative-ui-01/lab](research/generative-ui-01/README.md), run `npm ci --ignore-scripts` and `npm run check` for the scripted gallery and validator.
- **Local Pilot** · [pilot/app](pilot/app/README.md) is the earlier Node server with accepted records. It has no package dependencies. Use a fresh checkout for `npm run verify` because legacy tests write disposable state and need dedicated ports. [Version history](pilot/app/CHANGELOG.md) includes tagged iterations. Older experiments remain under `archive/*` tags.
- **Origins** · Open [index.html](index.html) directly for the four original explainers. They simulate model behaviour and fall back to system fonts offline. [Earlier product thinking](docs/persistent-intelligent-ui-and-design-studio.md) and the [research chronology](pilot/teenage-wasteboard/CLAUDE-REVIEW.md) trace the path to Wasteboard.

The original explainers and [first build plan](pilot/cli-pilot-v1/) grew from a design conversation between [blackmath88](https://github.com/blackmath88) and Claude.

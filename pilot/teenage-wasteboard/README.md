# Teenage Wasteboard

**[Product vision](../../VISION.md) · [Current implementation brief](../../DYNAMIC-WORKSPACE.md) · [Effect UI workspace PR](https://github.com/blackmath88/blackboard-nextgenui/pull/35)**

Start with a conversation. Let the right instrument appear when it becomes useful. Move a control and ask “Why did that change?” The answer should reflect the edit. Close the instrument and keep the decision. This two-way interaction is the product goal. Guided replay is one test of it.

## Earlier Foldkit milestone

**Milestone 01 · Run the complete Surround 16 experience in Foldkit.**

[Design review for Claude](CLAUDE-REVIEW.md) · [Tracking issue #27](https://github.com/blackmath88/blackboard-nextgenui/issues/27) · [Original HTML](../../research/surround-16/16-blackboard-surround.html) · [Design](../../research/surround-16/DESIGN.md) · [Morphologies](../../research/surround-16/MORPHOLOGY.md) · [Engine audit](../../research/surround-16/ENGINE.md) · [Parallel execution](T3.md) · [Effect UI spike](spike-effect-ui/README.md) · [Software as an activity](../../docs/software-as-an-activity/README.md)

Begin with a question and finish with a working project. The conversation keeps its place in the centre. The left side remembers the work. The right side holds the instruments for exploring it. Keep the original reading measure, generous empty space, restrained colour, small legends, faders, segment scores, dot display and optional sound. Let the eye follow each answer onto the board.

## Beyond milestone 01 (concept scope)

[Contextual workspaces](CONTEXTUAL-WORKSPACES.md) and [#29](https://github.com/blackmath88/blackboard-nextgenui/issues/29) describe selectable daily, knowledge, project, Blackboard and method-specific HERMES / PRINCE2 surfaces, shared role-aware work and the paired HTML study in Wasteland. This is a design extension, not a change to milestone 01 acceptance or a claim of implemented collaboration.

## What counts as working

The whole journey is the target. The [matrix proof](https://github.com/blackmath88/blackboard-nextgenui/tree/68db2bfe76995725d17dcbe317c1ca181a2702ce/research/surround-16/matrix-proof) is a starting point. Keep the reference immutable. Its Git blob is bc6717730b9edcff9d96654a7ce85c0deff0035b. Reuse CSS, build native DOM and SVG, never mount the original as an iframe or execute its script.

| Turn | Interaction | Evidence |
| --- | --- | --- |
| 1 · Options | A streamed answer creates an inline weighted comparison. It lifts right, leaving a token. A living summary appears left. | Harbor 75, Lumen 70, Kiln 65. TEACH ×3 puts Lumen at 80. Select it. Both changes appear in the composer. |
| 2 · Objections | “What speaks against this one?” uses selection. Compact comparison keeps its ranking. Evidence shows the disputed migration time. | Select the six versus fourteen week conflict. Inspect reason, source, omissions. Reopen the comparison independently. |
| 3 · Timing | Ask about semester start, drag the pilot four weeks. | Lumen launches 30 Aug, then 27 Sep. Use one 14 Sep 2027 deadline. The accurate margins are 15 days early and 13 late. |
| 4 · Recovery | “How could we compensate for that?” adds a decision map and two provisional overlaps. | Parallel training saves three weeks, bringing launch to 6 Sep. Early migration saves two. Accept and undo independently. |
| 5 · Work | “Turn this into a project plan” creates nine tasks with source turns and empty owners. | Drag a task and move another by keyboard. Reload. Inspect historical snapshots and return to live. |

## The sixth question

Complete “Request Lumen sandbox”, then reconsider Harbor. Retain the original task identity, status and origin. Preview the alternative as a separate scenario. Adopting it requires a deliberate decision.

- Preserve identities across inline, full, compact, focused and historical views. Keep human edits, drafts and focus through transitions.
- A selection stays local. Preview the next turn's context, allow removal and enforce sharing at the request boundary. Never insert a withheld name in a suggested prompt.
- Reject invalid references, stale revisions and late completions. Stopping a reply must leave the last accepted board intact.
- Compare all stages at 1440 × 900 and 1920 × 1080. Check a narrow laptop, 390 px phone, keyboard, reduced motion, clipping, contrast and visible focus.
- Record offline demo parity separately from model acceptance. The live gate adds an unfamiliar question, a prose-only response and a second domain over an approved bounded route. Label fixtures, mock transport and model output honestly.

## Stack and scope

Effect 4.1.4, Foldkit 0.170.0, Effect Schema and typed updates. Keep calculation, identity, persistence and authority in the application. Model proposals reference known IDs. Reuse Studio context and evaluation work where it fits. Keep Alchemy in the optional infrastructure layer following the [existing starter](https://github.com/blackmath88/effect-foldkit-alchemy-template). Local use requires no credentials or provisioning.

Work only in Blackboard. Preserve the separate canvas experiment and Teenage Wasteland. Add the chat genre there later once the experience runs. No merge, deployment or paid inference is implied.

## Run the Foldkit migration reference

From this directory with Node 24 run `npm ci --ignore-scripts`, `npm run check`, then `npm run dev`. Open http://127.0.0.1:4341/ and follow the suggested turns with fictional data. See the [NIGHT handoff](HANDOFF.md) for historical coverage. For current development use the [Effect UI workspace](spike-effect-ui/README.md).

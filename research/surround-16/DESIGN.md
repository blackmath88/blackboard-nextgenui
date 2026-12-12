# Why the conversation stays in the middle

[Surround 16](README.md) · Product direction and observations from the five-turn walkthrough

## The problem

In a design conversation, a useful colour comparison, type specimen or motion control can appear inside an answer. Several questions later the user has to remember where it was. A transcript preserves the order of a discussion. Ongoing work also needs places for the things the discussion produced.

**Chat is the conversation. Blackboard is the evolving representation of what we are thinking about together.** An answer can be short. Give an object space only when it is worth inspecting, changing or returning to. Keep it findable when the conversation moves on.

The design lineage in the file runs from Blackboard through canvas, split and orbit to Surround. Its most important change is a stable centre. The conversation keeps a comfortable reading measure while the two sides evolve independently.

| Place | Question it answers | In the example |
| --- | --- | --- |
| Left | What do we know and what have we committed to? | Summary, decisions, tasks |
| Centre | What do we want to understand next? | Conversation, references, composer |
| Right | What can I inspect or vary? | Criteria, evidence, schedule, alternatives |

This is a spatial convention to test. It should remain predictable across projects. The centre stays bright, the dark dotted field leaves room for what may come next. An empty side is legitimate.

## The signature movement

1. **Appear where the question was asked.** Show an inline comparison while the answer takes shape.
2. **Lift into the workspace.** Let the eye follow the object to its working position. Its origin becomes a small, named reference. A return link points to the originating turn.
3. **Keep it recognisable.** The same alternative has the same identity in the prose, ranking, evidence and schedule. Hover, focus and explicit selection should reveal the correspondence.
4. **Yield space.** A compact view should answer the most important remaining question. Let users reopen it directly, edit, pin or dismiss it without rewinding other work.
5. **Listen in both directions.** A fader alters local scores immediately. A selected conflict or changed assumption can become a removable chip. “What would that change?” then has a precise referent. Selection alone makes no inference request.
6. **Explain the frame.** Every view has an origin, a reason for its shape and an account of relevant omissions. Inspecting a view should disclose why the system chose to show these facts. That explanation is distinct from a model's private reasoning.

The lift is functional animation. In reduced motion, replace travel with an immediate placement, matching labels, focus continuity and a concise announcement. Keep the same relationship accessible by keyboard and touch.

## How the interface grows

The prototype's G1–G5 strip is an exhibition guide. Static controls give way to conversation, then a generated visual, then representations that change with the facts, then direct manipulation that informs the next question. In a working version the user need never learn these labels.

The precedent is [ChatGPT Intelligent UI](https://help.openai.com/en/articles/20001598-intelligent-ui-in-chatgpt). [OpenAI describes](https://openai.com/index/gpt-6-for-everyone/) a component library and progressive compilation. [OpenUI's reconstruction](https://www.openui.com/blog/how-chatgpt-intelligent-ui-works) describes an additional embedded HTML path. Its internal details are third-party observations. GPUI was a Zed workspace reference. The target here is the quality of interaction and continuity. There is no dependency on ChatGPT internals.

The core thesis from [Paratext](https://github.com/blackmath88/paratext-demo/blob/main/docs/vision-semantic-ui-systems.md) is that the work owns its state and each view chooses a form. [Observstory](https://github.com/blackmath88/observstory/blob/main/docs/ui/semantic-ui-playground.md) shows how a changed relationship can make a different view useful without another prompt. [Growing Workbench](../../explainers/04-growing-workbench) adds consent. [Morph](../../explainers/02-morph) asks who controls framing. [br-ai-nstorm](https://github.com/blackmath88/br-ai-nstorm) separates suggestions from accepted knowledge.

## Visual direction

Preserve the paper-like reading surface, measured type, generous empty space, tiny mono legends, recessed faders, dot-matrix status, segment scores and restrained navy and ochre. Let the peripheral controls carry the character of [PANEL's construction principles](https://github.com/blackmath88/foldkit-teenage-wasteland/blob/main/docs/02-principles.md). Avoid bolting instrument decoration onto every paragraph. Sound stays optional and off by default.

The screenshot-only design critique scored 15/24 against the original twelve PANEL laws. It is a subjective comparison, not a usability score. Permanent floating sheets deliberately depart from PANEL's shallow planes and temporary-only floating layers. Preserve the useful spatial separation and try quieter resting shadows. The lower-left decision map in turn four is the weakest specimen. Its labels are tiny and connectors faint. Give the movable pilot a visible handle. Reserve orange for a clear job, pair colour with text or shape, remove the generation ladder from everyday use and give the task board room to expand.

## Where the prototype stops

| Observed behaviour | Production requirement |
| --- | --- |
| Any submitted question advances the next of five scripted steps. The layout table allocates fixed rectangles. | Choose a view from the facts and intent. Permit a prose-only answer, an update to an existing view or a genuinely new one. |
| The inline preview is a visual copy. The board owns the working controls. | Use one identity and one state across presentations. Preserve selection, edits, drafts and focus through the lift. |
| Some compact views require changing the whole board layout to recover detail. | Expand locally and restore the surrounding layout on close. |
| Board 1 can show information from turn 5. Reload starts empty. | Label layout recall separately from historical snapshots. Persist accepted work and human edits. |
| With Board context off the script still consulted the selection. Stop could still land a timeline. | Build a redacted request at the boundary. Cancel pending work and ignore late completions. No external disclosure occurred in the local demo. |
| The scenario uses 1 March 2027 plus 28 weeks while labelling semester start 14 September. That offset gives 13 September. | Use one calendar date for the deadline and derive the rule, margin and text from it. Preserve the original example as evidence. |
| At 1280 × 800 the compact comparison clips, at 390 × 844 side sheets cover chat. Reduced motion still triggers travel and hidden controls can receive focus. | Test at 1920, 1440, 1280, 1152 and 390 px, plus zoom. Switch to a focused sheet or chat/board tabs when space runs out. Restore focus, disable hidden controls and offer keys for every drag. |

## Changing my mind

The next experiment starts **after** the project exists. Complete the Lumen sandbox request, then ask “Actually, let's reconsider Harbor. What would change?”

Keep the Lumen project visible. Reopen the comparison, show Harbor as an alternative, compare schedules and identify affected commitments. A completed task keeps its subject, status, provenance and time. A new sandbox request needs its own identity. Let the user discard the scenario or explicitly adopt a reviewed change. Compare the resulting history after reload.

Separate focus, hypothetical edits, proposals, accepted facts and historical events. A selection can change what we are looking at. It cannot establish that a different task has been completed. This is the most important regression test for the port.

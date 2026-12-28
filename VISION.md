# Blackboard · The conversation shapes the workspace

**Start with an empty conversation. Watch the software take shape around it. Change something on the board and the next answer should reflect what you did.**

Blackboard explores how people and AI can work on the same thing over time. Chat is where we think aloud. The board holds what we are working on. A person can speak, drag a fader, question a source, decline a proposal or return tomorrow. These are turns in one conversation.

Teenage Wasteboard is the working product experiment. Effect UI is our frontend direction. The module catalogue, journal and validator support this experience. A beautiful collection of panels alone would miss the point.

## Software takes the shape of the activity

A conversation has an order. Work also needs places. If a colour comparison scrolls away while we discuss typography, I should still be able to adjust the colours beside the type specimen. That was [the original problem](GENESIS.md). It applies equally to weighing evidence, planning a delivery or revising a draft.

Imagine researching venues, comparing costs, choosing a hall, planning the concert and writing the invitation in one continuous activity. A changed date should be visible wherever it matters. A draft invitation can flag the old date for review. Choosing a hall is a human decision. Sending an invitation is a separate authorised action. The work can span conversations and survive a change of tools.

This is the ambition behind [software as an activity](docs/software-as-an-activity/README.md). Compose independently useful instruments around what the person is doing. Give each one a stable identity, a question it answers at a glance and a way to inspect or change the underlying work. Let the person correct the arrangement. Preserve their bearings as instruments assemble and recede. A project is one useful example. Exploration and ongoing work may have no deadline, progress number or predetermined set of tools.

See [What exists and what remains open](BLACKBOARD.md) before choosing an implementation. The examples here describe the experience we want.

## The moment to build for

Imagine a visitor who has never seen the demo. They type “We have three places for a neighbourhood concert. Can we talk it through?” The assistant asks what matters. The visitor says the last train matters more than price. A small comparison becomes useful. No one has navigated to an app or chosen a template.

They move a weight by hand and ask “Why did that one move up?” The assistant can explain exactly which value changed and how the ranking changed, using the same calculation as the board. The visitor says “Actually, forget the venue for a minute. When do we need to leave?” The instruments adapt. A pinned comparison stays. A rejected suggestion stays dismissed. An explicit decision can be traced back to its evidence.

Later, the visitor clears the instruments. The conversation stays in place. Reopening the comparison restores accepted work. The software can become small again.

This is a story to design against. The wording, subject, sequence and data are illustrative. Never make them a required script or hard-code the answer.

## The two directions of the loop

1. **Conversation → workspace.** Infer what the person is trying to do from the current turn and relevant earlier work. Offer a known instrument when it would help. Sometimes the best response is a sentence, a clarifying question or no layout change.
2. **Workspace → conversation.** A deliberate interaction becomes a typed event with an origin and revision. Give the next turn the smallest permitted projection of the updated state, including relevant before/after values and stable references. The person should never need to narrate a slider movement back to the assistant.
3. **Workspace → workspace.** Independent instruments reflect the same accepted record. A selected option can update the timeline without either module knowing how the other renders.
4. **Back to conversation.** Reduce or remove instruments without erasing accepted decisions. Distinguish interface lifetime, unsaved session work and persisted facts. Make hiding, clearing and deleting visibly different operations.

## Spatial contract

**Owner direction · 28 December 2026. [Prototype 16 · Surround](research/surround-16/16-blackboard-surround.html) is the north star for how Blackboard should feel.** Keep the AI conversation in the middle. The surrounding space becomes a visual overview of what we know and a place to try out what might change. A person can keep reading and typing while the workspace grows around them.

Watch the [signature movement](research/surround-16/DESIGN.md#the-signature-movement) before designing a new surface. A comparison first appears inside an answer. As it moves out to the right, a named reference stays in the turn. Follow the same option across views, change a priority and ask “Why did that move?” The reply should reflect the permitted edit. Accept a decision and find it on the left even after closing the comparison. On a phone, return to the same turn with the draft intact.

Living Document, Canvas and Project Room can expand the work for focused reading, exploration or review. Preserve the route back into the conversation. Evaluate every study by what it brings to Surround.

| Place | Human question | Behaviour |
| --- | --- | --- |
| Left | What have we established? | Decisions, evidence and tasks stay findable after the conversation moves on. |
| Centre | What are we thinking about now? | Conversation and composer retain their reading width, focus and scroll anchor as the sides change. |
| Right | What can I explore or change? | Comparisons, faders, scenarios and timelines appear in context and can recede, expand or be pinned. |

Empty space is a valid state. Start a fresh session without a compulsory scenario picker. Keep restored work available on return. On narrow screens use an inline instrument or deliberate focus view with a clear return to the same turn. Respect keyboard focus and reduced motion. Never announce every intermediate drag tick.

**Reference appearance.** Study [Surround 16](research/surround-16/DESIGN.md), its [original HTML](research/surround-16/16-blackboard-surround.html) and the [NIGHT-02 desktop capture](https://github.com/blackmath88/blackboard-nextgenui/blob/f888749773bc25493aaaeb042ef6a1cd33a01111/pilot/teenage-wasteboard/docs-shots/N2/after-preview-1440.png). Preserve the central conversation’s visual priority, spatial memory and precise controls across styles. In the Instruments style, retain the bright centre, graphite dotted field, physical panels, fine seams, restrained signal colours and dot display. Neutral and Editorial can use quieter surfaces with the same interaction. Teenage Wasteland supplies the instrument vocabulary. Teenage Wasteboard applies it to conversation. Keep the reference HTML immutable.

## Who decides?

- The assistant may suggest a known module or a typed action. The application checks schema, allowed identifiers, scope, capability, current revision and request identity. Unknown modules, code, arbitrary URLs and self-granted permissions are invalid.
- Low-risk layout changes may follow explicit workspace policy. Respect pins, dismissals and manual layout choices. Make automatic changes explainable and reversible. Never let model prose stand in for an accepted choice.
- An explicit user manipulation and an assistant proposal have different authority. Changes to weights, selections, commitments or external systems requested by the assistant require appropriate human approval. External effects also need service-side enforcement.
- Keep the board authoritative. Reject stale replies after a new edit, cancellation or workspace switch. Persist accepted decisions with provenance. A local journal provides continuity, not proof of identity.
- Use only context the person allowed. If an item is excluded, omit it from model input, focus inference and derived summaries that could reveal it. Disclose relevant omissions. Never silently substitute replay for an unavailable model.

## How we know it works

| Test | What the reviewer must observe |
| --- | --- |
| New conversation | Free text works before any starter or instrument selection. A plain question can leave the workspace empty. |
| Unexpected direction | An unfamiliar supported task or paraphrase produces a relevant proposal. A different order or correction changes the outcome. Unsupported work gets an honest fallback. |
| Reverse direction | Change a control without typing. Ask an elliptical follow-up. Show the relevant event, allowed context, and answer consistent with the current board. Repeat with a different value. |
| Human control | Dismiss one suggestion, pin another, change subject and reject a proposed decision. Demonstrate that each choice holds. |
| Continuity | Close a panel, restore it, reload and inspect an accepted record. A late reply cannot overwrite a newer edit. |
| Visual continuity | Show equivalent before, during and after screenshots at desktop and phone widths. Demonstrate focus and scroll stability. |

**Evidence levels.** A deterministic replay proves a repeatable journey. A simulated provider can prove protocol handling. Only an actual model receiving previously unseen turns can demonstrate live adaptation. Record each level separately. A passing five-turn script alone cannot close the product milestone.

See the [current Effect UI workspace](pilot/teenage-wasteboard/spike-effect-ui/README.md) and its [historical builder brief](DYNAMIC-WORKSPACE.md). Start new work from current `main`.

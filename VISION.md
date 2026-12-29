# Blackboard · The vision

**You talk to the software. The software takes shape. You work directly with it. The conversation continues.**

This is the working version of the [owner's original text](docs/vision/OWNER-VISION-2026-12-29.md). If documents disagree, this one wins. Agents may propose changes. Only the owner approves them.

| Status | Meaning |
| --- | --- |
| **Now** | Build and protect this. It does not mean it already works: see the [current app](pilot/teenage-wasteboard/spike-effect-ui/README.md). |
| **Later** | Wanted, but do not start it. The owner moves it to Now. |
| **Hypothesis** | Unproven. Do not build it into the product. |

## The experience · Now

1. **The conversation is the stable centre and starts almost empty.** It should always feel like home. No dashboard, scenario picker or configuration wizard. A plain answer is often enough.
2. **Left: what we know. Right: what we explore.** Empty sides are fine.
3. **A manual change is a conversational turn.** The next answer knows what changed, unless the person withheld it.
4. **A figure starts inside an answer,** lifts into the workspace and leaves a named reference behind.
5. **A figure moves through seven states,** listed below.
6. **Only the person accepts a decision.** Accepted work survives when a figure closes.
7. **Return tomorrow and continue** the same conversation, with its decisions, figures and open questions.

The moment to build for: you compare places to stay. You drag the maximum distance from 30 to 45 minutes and the comparison changes. You ask “Why is this one suddenly more interesting?” The AI knows what you just changed. This is an example, never a script.

### Where things live · Now

| Left: what we know | Centre: what we think | Right: what we explore |
| --- | --- | --- |
| Accepted decisions, evidence, open questions | Conversation, questions, input | Interactive figures, comparisons, proposed changes |

These are conventions, not three permanently filled columns. The conversation keeps its reading width, focus and scroll position as the sides change.

### The seven states · Now

| State | Behaviour |
| --- | --- |
| Inline | Introduced within an answer |
| Expanded | Available for detailed interaction |
| Surrounding | Remains accessible beside the conversation |
| Pinned | Stays where the person wants it |
| Compact | Shows its most important information |
| Dormant | Available through its original conversational reference |
| Removed | Disappears while accepted work survives |

It is one figure with one state throughout. Motion shows where something came from, where it went and how to retrieve it.

## Rules · Now

### Instruments and layout · Now

- The [owner's instrument table](docs/vision/OWNER-VISION-2026-12-29.md#4-a-much-more-expressive-visual-vocabulary) is a horizon, not a backlog. Add an instrument only when a real conversation needs it.
- Options and facts come from the person or a named source. Never invent them.
- At most one automatic layout change per answer. Never move something the person pinned or placed. Keep automatic changes explainable and reversible. What the person dismissed stays away until they ask for it.
- The assistant may know what the person changed. It must not claim to know why. It may ask.

### Authority · Now

- The assistant proposes. The application checks schema, identifiers, scope, capability, revision and request identity. Unknown modules, model-written code, arbitrary URLs and self-granted permissions are invalid.
- Changes the assistant proposes to weights, selections, commitments or external systems need the person's approval. External effects also need enforcement in the service.
- The board is authoritative. Reject stale replies after a new edit, cancellation or switch. Keep the origin and evidence of accepted decisions. A local journal is not proof of identity.
- Hiding, clearing and deleting are visibly different.

### Privacy · Now

- Send only the context the person allowed, and the least needed. Leave excluded items out of model input, focus inference and revealing summaries. Say when an omission matters.
- Never silently substitute a replay for an unavailable model.

### Keyboard, phones and reduced motion · Now

- Everything works by keyboard, including every drag. Focus returns to where it was. Do not announce every drag step.
- On a phone, show a figure inline or in a focus view with a clear return to the same turn.
- With reduced motion, replace travel with immediate placement and a short announcement.

### Evidence levels · Now

Record these separately. Only the third can demonstrate live adaptation; a passing script never closes the milestone.

1. **Replay:** a scripted journey repeats.
2. **Simulated provider:** the protocol works.
3. **Real model, unseen turns:** live adaptation.

Test with free text, changed subjects, different manual edits, a rejected suggestion, a reload, and desktop and phone widths.

## Visual style

- **Now:** [How Blackboard looks](direction/DIRECTION.md) shows the current look in pictures: the page from Prototype 16, the instruments from Mission 06.
- **Now:** [Prototype 16](research/surround-16/16-blackboard-surround.html) is the reference for layout and movement in every style. Never edit that file. The current app keeps its graphite look until “Why did that move?” works with a real model and the owner moves Neutral to Now.
- **Later:** Neutral is the intended everyday style: generous whitespace, precise typography, muted blue, fine separators, content dominant. Teenage Engineering and Glass / Plum come after it.
- **Now, for any style:** all styles share the same state, behaviour, accessibility and positions. Changing style never resets the work.

## Not yet · Later

Do not start these, even when an older document or issue describes them:

- More instruments, unless a real conversation needs one. The PR must explain that need.
- More visual styles, or a style picker.
- Several conversations per project, and choosing what to carry between them.
- The project overview.
- The personal level: preferences, activity and knowledge across projects.

## Semantic zoom · Hypothesis

Zoom out from an instrument to its conversation, project, projects and personal environment, then back in exactly where you were. The [owner's text](docs/vision/OWNER-VISION-2026-12-29.md#6-how-the-interface-changes-with-scale) describes the levels. Prototype it when the owner asks.

## What Blackboard should never become · Now

- A dashboard permanently filled with widgets.
- A chatbot that generates disposable HTML snippets.
- A collection of unrelated mini-applications.
- An infinite canvas that requires constant manual organisation.
- A system that rearranges itself so aggressively that you lose your bearings.
- An AI that silently decides what you have accepted.
- A workspace where every conversation automatically knows everything about you.

The design challenge is balancing **the flexibility of generated software with the predictability of familiar software.**

You should be able to discover new capabilities without having to relearn the interface every morning.

## The vision in one paragraph · Now and Later

This describes the whole destination, not today's scope. The lists above decide what to build.

> Blackboard is a conversational workspace that gradually assembles the software you need around the activity you are engaged in. The conversation remains the stable centre. Knowledge accumulates around it. Interactive instruments emerge when useful, respond to direct manipulation and inform subsequent answers. The person can rearrange, dismiss, preserve and question everything. As the activity changes, the interface adapts while preserving spatial familiarity, evidence, decisions and continuity across conversations, projects and time.

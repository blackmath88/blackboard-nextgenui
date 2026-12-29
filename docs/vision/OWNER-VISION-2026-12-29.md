Owner's original text, 29 December 2026. Do not edit. VISION.md is the working version.

# Blackboard — The UI vision

**Imagine ChatGPT, except the software you need gradually assembles around your conversation.**

You start with an almost empty interface. A conversation in the centre, a generous amount of space around it, and a quiet input field.

As you begin working, the surrounding space becomes useful.

The interface grows with your thoughts.

## 1. The conversation is the centre of gravity

The most important visual reference remains **[Prototype 16 — Surround](https://github.com/blackmath88/blackboard-nextgenui/blob/main/research/surround-16/16-blackboard-surround.html)**.

I would describe the interface as three regions with different responsibilities.

| Left — What we know | Centre — What we think | Right — What we explore |
|---|---|---|
| Established knowledge | Conversation | Interactive instruments |
| Accepted decisions | Questions | Comparisons |
| Project documents | Explanations | Simulations |
| References | Human contributions | Alternative solutions |
| Open questions | AI responses | Visualisations |
| Personal context | Input | Proposed changes |

These are spatial conventions. The interface doesn't need to display three permanently populated columns.

The conversation should always feel like home.

## 2. The interface emerges gradually

Imagine five moments in the same application.

### Moment 01 — Just a conversation

You open Blackboard.

You write:

> I'm thinking about spending a week in Copenhagen this summer. I would love a small house close to nature, but still relatively close to the city.

The interface is quiet. There is no travel dashboard, calendar or configuration wizard.

The AI asks about your preferences.

### Moment 02 — An instrument appears

The conversation reaches a point where geographical relationships matter.

A small interactive map appears inside an answer.

You can already interact with it there.

As the conversation continues, the map gently moves into the surrounding workspace. A small named reference remains in the original message.

You can keep talking while looking at the map.

### Moment 03 — The workspace grows

You start comparing accommodation.

The map is joined by:

- An interactive comparison.
- A travel-time selector.
- A budget control.
- A small calendar.

You drag the maximum distance to Copenhagen from 30 to 45 minutes.

The map updates. New accommodation options appear. The comparison changes.

You ask:

> Why is this one suddenly more interesting?

The AI knows what you just changed.

**The interaction with the interface was itself a conversational turn.**

### Moment 04 — Something becomes established

You decide on a particular area.

That decision moves into the established knowledge on the left, together with its supporting evidence.

The comparison can collapse. The map can remain pinned.

The conversation moves on to restaurants, cycling routes and activities.

The interface rearranges itself around the new activity.

### Moment 05 — You return tomorrow

You reopen the project.

You find your previous conversation, the accepted area, the map, your open questions and your unfinished itinerary.

You start another conversation within the project.

The useful knowledge remains available. You can choose which previous material to bring into the new conversation.

---

# 3. The signature interaction

For me, this is the defining UI behaviour of Blackboard.

```mermaid
flowchart TD
    A["Figure appears inside an answer"]
    B["Figure lifts into the workspace"]
    C["User manipulates the figure"]
    D["Conversation responds to the change"]
    E["Figure becomes compact"]
    F["Decision is preserved"]
    G["Figure disappears or remains pinned"]

    A --> B --> C --> D
    D --> C
    D --> E --> F --> G
```

An instrument has a lifecycle.

| State | Behaviour |
|---|---|
| Inline | Introduced within an answer |
| Expanded | Available for detailed interaction |
| Surrounding | Remains accessible beside the conversation |
| Pinned | Stays where the person wants it |
| Compact | Shows its most important information |
| Dormant | Available through its original conversational reference |
| Removed | Disappears while accepted work survives |

Motion should communicate these relationships.

You should understand where something came from, where it went and how to retrieve it.

## 4. A much more expressive visual vocabulary

I want Blackboard to move beyond the usual collection of charts, tables and cards.

Imagine a library of instruments for different kinds of thinking.

| When I am thinking about… | The interface could become… |
|---|---|
| Alternatives | An adjustable comparison instrument |
| Relationships | An explorable network |
| Time | A living timeline |
| Geography | An interactive map |
| Mechanical systems | An annotated, exploded representation |
| Software architecture | A traversable system diagram |
| Mathematical relationships | A manipulable equation and visualisation |
| Dependencies | An interactive planning surface |
| Writing | A living document with source connections |
| Organisational change | A dynamic stakeholder landscape |
| Evidence | A linked source and claim inspector |
| Uncertainty | A range and sensitivity instrument |

This is where your interest in **Bret Victor's Dynamic Pictures**, Dear Data, information design and the Engine Atlas becomes particularly relevant.

A visualisation should help you discover something by interacting with it.

## 5. The visual design language

I would preserve three distinct visual interpretations of the same underlying interaction model.

### Neutral — The everyday workspace

- Generous whitespace.
- Precise typography.
- Muted blue.
- Fine separators.
- Restrained controls.
- Minimal visual noise.
- Content remains dominant.

This would probably become the default.

### Teenage Engineering — The thinking instrument

- Bright central conversation.
- Graphite surrounding workspace.
- Physical-looking instruments.
- Precise knobs, selectors and scales.
- Fine mechanical details.
- Restrained signal colours.
- Small numerical displays.

This is where the interface becomes more experimental and tactile.

### Glass / Plum — The personal environment

- Material depth.
- Translucent surfaces.
- Floating instruments.
- Subtle transitions.
- Softer spatial separation.
- Adaptive colours.

All three should preserve the same underlying state, interactions, accessibility and spatial relationships.

Changing the design language should never reset the work.

---

## 6. How the interface changes with scale

There is another dimension that I think is essential to your vision.

You should be able to move between different levels of your personal computing environment.

```mermaid
flowchart TD
    A["Me · Personal environment"]
    B["Projects · Overview"]
    C["Project · Shared knowledge"]
    D["Conversation · Current activity"]
    E["Instrument · Detailed exploration"]

    A <--> B
    B <--> C
    C <--> D
    D <--> E
```

| Level | What the UI emphasises |
|---|---|
| **Me** | Personal context, preferences, activity and accumulated knowledge |
| **Projects** | Relationships, recent activity and unresolved questions |
| **Project** | Shared knowledge, documents, decisions and conversations |
| **Conversation** | The current thought process and relevant instruments |
| **Instrument** | Focused interaction with one particular problem |

My preference would be to explore this through a form of **semantic zoom**.

You zoom out of a conversation and see the project it belongs to. Zoom out further and see your other projects and their relationships.

Zoom back in and continue exactly where you were.

That remains a design hypothesis worth prototyping.

## 7. What Blackboard should never become

- A dashboard permanently filled with widgets.
- A chatbot that generates disposable HTML snippets.
- A collection of unrelated mini-applications.
- An infinite canvas that requires constant manual organisation.
- A system that rearranges itself so aggressively that you lose your bearings.
- An AI that silently decides what you have accepted.
- A workspace where every conversation automatically knows everything about you.

The design challenge is balancing **the flexibility of generated software with the predictability of familiar software.**

You should be able to discover new capabilities without having to relearn the interface every morning.

---

# The UI vision in one paragraph

> Blackboard is a conversational workspace that gradually assembles the software you need around the activity you are engaged in. The conversation remains the stable centre. Knowledge accumulates around it. Interactive instruments emerge when useful, respond to direct manipulation and inform subsequent answers. The person can rearrange, dismiss, preserve and question everything. As the activity changes, the interface adapts while preserving spatial familiarity, evidence, decisions and continuity across conversations, projects and time.

Or even shorter:

**You talk to the software. The software takes shape. You work directly with it. The conversation continues.**

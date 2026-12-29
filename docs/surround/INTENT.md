# Blackboard · A conversation you can work in

**I want to think aloud with an AI and work directly on the thing we are talking about. When I change it by hand, the conversation should understand what I did. When I return tomorrow, I should recognise where I left off.**

This is a proposed formulation of the owner's direction for review, not a quotation or acceptance record. [VISION.md](../../VISION.md) remains the product source. [Surround 16](../../research/surround-16/16-blackboard-surround.html) sets the interaction reference. [Issue #56](https://github.com/blackmath88/blackboard-nextgenui/issues/56) defines the experiment. Keep this explanation alongside the build so the intent survives a handoff.

## The moment that matters

I am choosing a hall for a concert. I start by talking. A small comparison appears in the answer. I want to keep it around, so it moves to the right and leaves a named link in the sentence where it appeared. I continue writing in the middle.

I decide quiet matters more than price. I move the controls and apply. I ask **“Why did that move?”** I haven't repeated the venue, the criteria or the numbers. Blackboard points to Harbour Hall, explains the effect of my change and lets me inspect the survey. If I undo it, the next answer changes too.

I accept a venue, leave the last train home as an open question, and close the comparison. Later, in a logistics chat, a revised survey favours another hall. The new ranking is useful. My earlier decision still has its original reason. In the draft invitation, the place it would affect is marked for review. Nothing quietly rewrites the invitation or sends it.

When I ask for a birthday message for the book club, the comparison stays closed.

## What must survive every design change

| Owner direction | Why it matters | What would make us reconsider the implementation |
| --- | --- | --- |
| Keep the conversation in the centre. | I need to keep my thought, cursor and place while the tools change. | A beautiful panel makes me hunt for my draft or blocks the reply. |
| Keep established knowledge on the left, exploration on the right. | I should be able to distinguish what I agreed from what I am trying. | Users mistake a preview for a decision. On a phone preserve the roles through return links and focus, without squeezing in three columns. |
| Let the work determine the tools. | Some questions need a timeline. Some need a sentence. | A keyword opens a drawer, or a useful figure disappears every time the subject shifts. |
| Make a gesture a meaningful contribution. | Asking me to describe the edit again breaks the exchange. | The next answer can name the current winner but cannot tell me what changed. |
| Let me decide what lasts and who can see it. | Exploration needs privacy. A team decision needs an inspectable reason. | A second chat inherits an unshared draft or a model promotes its own suggestion. |
| Preserve work independently of presentation. | I will close panels, return on another screen and change tools. | A selection is lost when switching from graph to table, or a decision disappears with its panel. |

## The scope grows outwards

Start with one person and a question. A chat can stand alone. A project can gather several chats, shared evidence, decisions, objections and a living document. A person can work across several projects. At the account level, a small inspectable stream of permitted activity can suggest a preference. Show its origin and effect, ask before sharing it and let the person remove it. Repetition is weak evidence of preference and grants no permission. No automatic upload of transcripts into a profile.

The same arrangement should support a holiday, a difficult literature review, an idea with no deadline or a plan with several dependencies. A project tree alone cannot express all of those activities. Preserve free exploration before asking for structure.

## Architecture hypotheses for Claude to challenge

1. **A limited vocabulary can support an open conversation.** Let models nominate registered figures and validated actions. Deterministic code computes rankings and history. This makes edits inspectable. It may feel rigid on unfamiliar questions. Compare it with plain text and manual choice on unseen tasks.
2. **A named reference in the turn may preserve spatial memory.** Test the move from inline to pinned, compact and dismissed against a fixed side panel. Measure lost place, unnecessary openings and manual recovery. Keep the simpler treatment if people resume equally well.
3. **Blackboard could be one client of Weavr.** Blackboard owns presentation, direct manipulation and local drafts. Weavr is a candidate for the durable project record, permissions and accepted revisions. Knowledge Lab can supply permitted source references. Test one reversible exchange before adopting any dependency. A standalone board remains useful. No shared production store exists in this study.
4. **A reviewed change should identify affected documents.** A later departure might invalidate an invitation. Highlight the dependency and offer a diff. Ask the person to accept it. If this creates noisy, unhelpful warnings, narrow the dependency model.

## How to protect the vision

Every handoff must include the person's original question, what appeared or stayed absent, what they changed by hand, the exact permitted change used on the next turn, and what remained on return. Label guided, simulated, live and owner-reviewed results separately. A count of modules or credits cannot answer any of these questions.

Keep owner direction, implementation hypotheses and observed results separate. When proposing a change record the old assumption, contradictory observation, alternative, cost, test and owner disposition. Retain the original references. Do not let a generated review, passing suite or new visual study silently replace the vision.

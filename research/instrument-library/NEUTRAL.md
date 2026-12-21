# Neutral · A reading-first workspace for Blackboard

Design proposal for HTML Studio 05C. [Build plan](PLAN.md) · [Concept](CONCEPT.md) · [Baseline PR #42](https://github.com/blackmath88/blackboard-nextgenui/pull/42)

## The brief

A reader should find the answer first, see what changed and know what they can do next. Once the work is saved, the interface should settle down. Use the restraint of well-edited conversational products such as ChatGPT and Claude as a reference. Develop an original Blackboard treatment.

Keep **Basic** unchanged as the Effect UI Kit reference. It shows the control and its states clearly. **Neutral** is a fourth language that composes those controls around the reader's task. Park Teenage for human art direction. Give Apple its own later brief. Preserve all existing routes, languages and defaults during this study.

## Read the existing screens

The [desktop capture](shots/05-composition-mixed-languages-1440.png) shows a saved Hall decision, a prominent Save Hall button, a proposed Open button and Send together. The assistant answers a question about a decision, then offers to open Decisions by repeating the question. The [phone capture](shots/12-composition-390.png) shows raw event references between turns. These are screen observations. Whether changing them improves comprehension needs testing.

Use the exact same facts and committed events in both languages. For one comparison hold wording constant to isolate layout. For a second pass change the editorial treatment and record the difference.

| Moment | Proposed Neutral treatment | Detail still available |
| --- | --- | --- |
| First reply | **Depot leads with 69 points.** Price and the last train count equally. | “Compare venues” opens the working view. |
| Train weight changes to ×3 | **Hall now leads with 75 points.** The last train counts three times as much as price. | Show the previous leader and the score calculation in “How scores changed”. |
| Selection saved | “Saved · Hall · 75 points” with a source link. Retire the redundant primary action while unchanged. | The saved snapshot keeps its own revision. Editing the working copy reveals a deliberate new save action. |
| User asks what was decided | “You chose **Hall** at 75 points.” Follow with “View decision”. | Open the existing record directly on user action. Avoid a second explanation of the question. |
| Evidence conflicts | “The estimates differ by **8 weeks**.” Keep both six and fourteen weeks, source labels and unresolved status visible. | Inspect each source. Never visually imply one has been accepted. |
| Requested detail is missing | “I don’t have a departure time.” Offer the known concert time separately. | Record unsupported replies as content defects. Do not invent a train schedule or silently change the shared script. |

All examples are fixture-specific editorial targets. Derive numbers, labels and links from state. Keep the guided simulation label visible once per session view.

## Visual decisions to prototype

- **Reading.** Start at 16px/25px system sans, regular body, 600 emphasis, 62–70 characters per line when space permits. Prefer sentence case, short paragraphs and aligned numbers. Use one meaningful emphasis per short answer as a starting point. Preserve semantic speaker labels with accessible names. Differentiate the user's turn with a small neutral surface. Let the assistant's text sit directly on the page.
- **Spacing.** Start with 4, 8, 12, 16, 24 and 32px. Keep related text closer than separate turns. Use whitespace before borders. Reserve surfaces for editing, selection and overlays. White background, dark ink, legible secondary text, no material effects, decorative grids, gradients or branding motifs.
- **Attention.** Use weight, position and wording first. Start with near-black primary actions and one restrained blue for links, selected marks and focus. Keep inactive bars grey and give the selected row a non-colour marker. Distinguish selected, highest-ranked and saved even when they are different venues. A warning can interrupt the hierarchy. Test whether the reader sees the correct fact first.
- **Controls.** Keep the current task's action, recovery and status easy to find. Put language and placement experiments in Studio inspection controls. Keep a labelled, keyboard-accessible route to pin, focus, close and explanations. No hover-only actions. Keep an obvious path to undo a layout change independently of a domain edit.
- **Continuity.** Maintain the reading position when opening an instrument. Keep stable objects keyed by ID. Avoid moving a control under the pointer while dragging. Commit once on release. Use short transitions only to explain continuity. Respect reduced motion. On phones, return to the exact source and focus target. Keep the last line visible above the composer and software keyboard.
- **Honesty.** A short “What changed?” disclosure can hold event IDs and calculations. Keep an unsent change, unresolved disagreement, stale proposal or operation requiring consent visible without expansion. Never hide the consequence behind an ellipsis. Keep the review fields outside the reading surface and accessible from the same view.

## Build sequence

1. **Study the conversation first.** Make an opt-in Neutral route with a clean reading view and a Studio inspection toggle. Compare with Basic using the same concert fixture at 390 and 1440px. Render quiet, long multi-turn, changed, saved and conflicting-evidence moments. First judge screenshots in greyscale. If hierarchy disappears, adjust layout before colour.
2. **Prove the working loop.** Implement Conversation, Comparison and Tasks in Neutral. Include ranking, matrix, checklist and Kanban. Test an unsent draft, a task move and a saved choice that differs from the current leader. Return to Basic and confirm state, permissions, IDs and event semantics are intact. Include one HERMES evidence example so a clean answer cannot disguise uncertainty.
3. **Review before multiplying.** Provide direct links for a single specimen, a conversation without inspection chrome and matched Basic/Neutral compositions. Preserve Copy feedback, multiple observations, manual fallback and existing notes. Add language, presentation state and target ID to references where missing. Keep comments and drafts private. Ask for owner review of typography, action visibility and evidence before extending to all 21 instruments.
4. **After review.** Expand by interaction family, starting with tables, schedules, decisions and evidence. Add Neutral to each supported route only when it has a verified renderer and review evidence. Track incomplete combinations in Coverage. Keep native porting separate.

## Implementation notes for #42

The current language list, layout assumptions and renderers are distributed across public/js/studio.js, kit.js, instruments.js, compose.js and public/studio.css. Audit maps, fallback branches, three-column assumptions, thumbnail renderers, feedback keys and route tests before registering a fourth option. A new language must never fall through to Apple or silently display Basic as a completed Neutral specimen. Use explicit support per instrument. Reuse accessible controls and host transitions. Scope style changes to Neutral, keep policy and storage separate and preserve the CSP and offline entry point.

## Evidence for a decision

Run existing regressions plus the supported Neutral routes at 320, 390 and 1440px. Inspect zoom, keyboard, focus return, touch targets, text contrast, unknown values, long labels, clipboard failure and reduced motion. Check a real phone when available. Record engines tested and any gaps. Preserve same-state captures with and without inspection controls.

In short paired sessions alternate which language appears first. Before clicking, ask the reviewer to name the current leader, the saved choice and the next available action. Ask them to recover a source, explain the ranking change and spot the unresolved estimate. Record wrong answers, missed actions, time to find evidence and quoted observations. If a cleaner layout hides uncertainty or makes recovery harder, revise it. A screenshot or test pass cannot establish human preference.

## HTML study 01 · implementation and sources

The Library puts Neutral directly after Basic. Basic remains the kit reference and startup fallback. Neutral is the first custom option for Conversation, Comparison, Tasks and Evidence. Compare a row at #library/comparison, open #Neutral/Comparison for the concert workspace, switch to Reading mode, or inspect #Neutral/Evidence/inspector/full/hermes. This pass does not offer Neutral in the larger governed composition or Lab. Missing specimens are marked explicitly.

The implementation reuses the HTML controls and state transitions. It adds a scoped stylesheet, an answer-first text treatment, optional calculation and event detail, a quiet saved state, and a reading mode for the concert surround. No React dependency, vendor assets or copied application code. See [neutral.js](public/js/neutral.js) and [neutral.css](public/neutral.css).

### How to write a design note

Use “Why this design?” below a review field. Pick a control first for its ID. The builder writes the decision, the alternative or failure it addresses, what survives a switch and one thing to test. Add an authoritative link with the specific idea it informs. Describe project choices as hypotheses. Do not attribute local values, such as font sizes, to another product. Keep essential information in the component itself. Links open only on request. The field and Copy feedback still work offline.

| Reference | What we used | What remains our decision |
| --- | --- | --- |
| [OpenAI UI guidelines](https://developers.openai.com/plugins/concepts/ui-guidelines) and [Apps SDK UI source](https://github.com/openai/apps-sdk-ui) | Compact in-conversation UI and familiar control anatomy | Emphasis on the opening sentence, control density and typography |
| [Claude Artifacts](https://support.claude.com/en/articles/17153992-what-are-artifacts-and-how-do-i-use-them) | Open the work beside its source conversation | Keep one editable record across the study languages |
| [GOV.UK Details](https://design-system.service.gov.uk/components/details/) | Disclose occasional detail while preserving primary facts | Hide event IDs and the formula, retain score, draft context and saved state |
| [W3C modal pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) | Focus containment, Escape and return to the invoking control | Write feedback moves directly to that field by explicit request |

Run tests/neutral.cjs with the same Node environment and local server as check.cjs. It exercises shared state, target selection, dialog focus, draft preservation and axe at 320, 390 and 1440px. The current language is a design study awaiting human feedback.

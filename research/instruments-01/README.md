# Blackboard

A conversation in the centre, ten instruments that appear on the right when a question is easier to touch than to describe. One file, plain HTML/CSS/JS, no dependencies, works offline: open `index.html`.

There is no AI. Replies come from a local rule engine, labelled "Scripted" in the interface.

## Files
- `index.html` — the whole app. The pure logic (intents and all calculations) sits in `<script id="core">`.
- `test.js` — `node test.js`. Loads that exact core script from `index.html` and runs 185 checks on calculations, intent matching (at least four phrasings per instrument) and phrasings that must not open an instrument.
- `README.md` — this file.

## How it behaves
- Free text opens an instrument by intent. Phrases count 3 points and single words 1; an instrument opens at 3 or more. Simple questions ("what time is it", "hello") get a sentence. Anything else gets "I have no instrument for that", with an offer to keep it as an open question.
- Every change in an instrument becomes a turn ("Moved") followed by a scripted reply. Changes in quick succession on the same control (arrow presses, one drag) merge into one turn.
- "Why?" and "What changed?" answer from the stored before and after values of the last change.
- A new subject swaps the instrument. The old one goes to the shelf unchanged. Pinned instruments stay as tabs. Closed instruments are kept but never return by themselves: a matching question offers a "Reopen" button, and "reopen compare" or the shelf brings them back.
- Only the person accepts. "Accept" (or typing "accept") puts a decision on the left with its instrument and turn. Evidence goes under Evidence. "Keep as open question" works for instruments and unanswered questions.
- Undo (button, Ctrl/⌘ Z outside text fields, or typing "undo") covers instrument changes, opening, closing, pinning, accepting and removing. The conversation itself is never rewritten; undo adds a note.
- Everything is saved in `localStorage` and restored on reload. "New" clears it.
- Each instrument has a Text view, keyboard controls (arrows on handles and nodes, Alt + arrows in Hierarchy, R to turn furniture) and touch targets of about 30 px or more.
- At 1440 px: three columns, and the centre keeps a fixed 640 px width. Below 1360 px, the left column becomes a drawer. Below 1080 px, an instrument opens as a full focus view with "Back to turn N".
- An instrument first appears at its message, then moves to the right. With reduced motion, it is simply placed there.

## The ten instruments (invented data)
1. Compare — weight sliders, a 1–5 score matrix, stacked contribution bars.
2. Relations — a draggable network: tap two people to link them, see shortest paths, find who is unconnected.
3. Time — a backwards timeline from a draggable deadline, with stretchable tasks, a buffer and a "late" zone.
4. Hierarchy — an outline with move, indent and outdent, roll-up hours and an icicle picture.
5. Space — a 20 cm grid room plan with overlap, wall and door-swing checks.
6. Process — capacity columns: drag people between steps to move the bottleneck, with demand and throughput lines.
7. Evidence — a two-pan balance: strength, doubt (half weight), side swaps, several claims.
8. Plan — a capacity container with a draggable line: must-do tasks go first, and an overflow stack shows what no longer fits.
9. Uncertainty — low/likely/high handles, 4,000 seeded draws, a histogram with P10/P50/P90 and a draggable budget.
10. Mechanism — an animated chainring, cog and wheel with a cassette selector, cadence and a ratio ladder showing cross-chaining.

## Known limits
- Intent matching uses keywords and phrases, not language understanding. It is English only, and a single message cannot carry instructions such as "set rent weight to 2". Use the instrument for that.
- Some unusual phrasings will miss, and some sentences will wrongly match, for example "what is this claim worth" gets the general "what is this" answer.
- "Why?" explains only the most recent change, not a whole history.
- Time counts calendar days, not working days. Plan fills tasks greedily in priority order, with no optimal packing. Uncertainty uses triangular distributions and treats parts as independent. Mechanism draws the chain as straight top and bottom lines and assumes a 2.105 m wheel.
- A drag updates the picture live. The conversation and the text view update when you let go.
- The selection state inside Relations, Hierarchy and Space is not saved on reload. The data is.
- Layout was checked in headless Chrome at 1440 and 390 px. It was not tested on real phones, Safari or Firefox, or with screen readers beyond the ARIA labels.

## Local verification
Offline Chromium at [1440 × 900](compare1440.png) and [390 × 844](mechanism390.png) showed no horizontal page overflow. At each width, ask the first question in each SHOULD list in test.js, edit a value, ask “Why?” and “What changed?”, undo, then close. All ten completed that sequence. A separate pass switched directly through all ten subjects without reloading. The phone pass used touch emulation. Replies are scripted throughout.

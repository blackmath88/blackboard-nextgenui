# Blackboard desktop design language — "Precision canvas"

Status: proposed in Desktop Design Studio 01 (branch `fable/desktop-design-studio-01b`). Implemented in
`pilot/foldkit-workbench/src/studio/`. Verified in rendered screenshots at 1280 / 1440 / 1920, light and dark
(`evidence/compare.html`); 71 acceptance checks and axe pass.

## Position

Blackboard is a tool someone works in for hours. The workspace is the visual centre; the conversation is a
thread that accompanies it. The interface gets out of the way: hierarchy comes from type and alignment,
not from containers.

Three rules decide most questions:

1. **The workspace gets the room.** The conversation is a fixed-measure thread column; every extra pixel
   goes to the Blackboard. From ~1180 px of Blackboard width a second representation sits beside the first.
2. **One object, two places.** Anything on the Blackboard that the conversation mentions is the same object:
   it lights on both sides on hover and selection, and actions on it appear where it is selected.
3. **Lines, not boxes.** Structure is drawn with hairlines and alignment. A filled or bordered container
   needs a reason (it moves, it is selected, or it is a warning).

## Layout

One 40 px band runs across the top of all three columns: rail head (mark + name), thread head (rail toggle,
conversation title) and the Blackboard's tabs. There is **no global title bar and no status bar** — both were
built, rendered and removed (see the session record): they repeated what was already on screen and pushed the
application toward a code editor.

| Region | Size | Notes |
| --- | --- | --- |
| Rail | 216 px, collapsible | 28 px rows. Gespräche, Angeheftet; route status and reset in the foot. |
| Conversation | 480 px (420 at ≤1320, 500 at ≥1800) | Thread column, 66ch cap. |
| Blackboard | remaining width | Tabs in the top band, artifact title block, body scrolls. |

Reference widths: 1280 → 216 / 420 / 644 · 1440 → 216 / 480 / 744 · 1920 → 216 / 500 / 1204 (two panes).
The human can drag the separator; a dragged width wins over the defaults (explicit `boardSized` flag).

## Type

One family: `"Inter", "Adwaita Sans", system-ui, -apple-system, sans-serif` (on Linux, `-apple-system` and
`BlinkMacSystemFont` resolve to an Arial-like default *before* later names — keep named faces first).
Mono for shortcuts, ids and code: `"SF Mono", ui-monospace, "JetBrains Mono", monospace`.

| Role | Size / line | Weight |
| --- | --- | --- |
| Conversation body | 15 / 1.6 | 400 |
| Workspace body, UI | 13 / 1.45 | 400 |
| Artifact title | 20 / 1.3 | 600 (15 in a companion pane) |
| Artifact purpose | 14 / 1.5 | 400, secondary colour |
| Section title | 12 / 1.3 | 600, secondary colour |
| Meta, labels, status | 12 / 1.35 | 400–500 |
| Figures (metrics, totals) | 20 / 1.1 | 600, tabular |

No heading above 20 px anywhere in the application except the empty-state question (20 px). No uppercase
tracking labels. Numbers that align use `tabular-nums`. Minimum text size 12 px (11 px only inside SVG).

## Space and shape

4 px grid: 4 · 8 · 12 · 16 · 24 · 32. Row heights 24 (status), 28 (rail, dense rows), 32 (controls), 36 (tabs),
40 (title bar). Radius: 0 on structural surfaces, 4 px on rows and inputs, 6 px on buttons and the composer,
never more. Shadows only on things that float (dragged card, toast, sheet): one soft shadow token.

## Colour

Neutral greys, one accent (blue). Semantic tones (positive, caution, critical) appear only as a 6 px dot,
a 2 px rule or text colour — never as a filled panel, except the warning callout, which is tinted.

| Token | Light | Dark |
| --- | --- | --- |
| `--bg` (workspace) | #ffffff | #17181a |
| `--bg-side` (rail, thread, bars) | #f7f7f6 | #1c1d20 |
| `--bg-raise` (hover, selected row) | #efefed | #26282c |
| `--line` | #e4e4e1 | #2c2e33 |
| `--line-strong` | #cfcfcb | #3a3d43 |
| `--fg` | #1b1b1a | #e8e8e6 |
| `--fg-2` | #5c5c58 | #a3a4a0 |
| `--fg-3` (smallest text tone) | #6b6b65 | #8f908b |
| `--mark` (non-text marks only) | #c9c9c4 | #45484e |
| `--accent` | #2559c0 | #6ea0ff |
| `--accent-wash` | accent at 9 % | accent at 16 % |

All text tokens meet 4.5:1 on their surfaces; placeholders, hints and keyboard hints use `--fg-3`, never `--mark`. Dark is tuned separately (no pure black, no navy).

## States

| State | Treatment |
| --- | --- |
| Hover | `--bg-raise` fill on rows; nothing on text links except underline colour. |
| Linked (the counterpart is hovered) | accent underline / 1 px accent outline; no fill. |
| Selected | 2 px accent rule on the leading edge + `--accent-wash`; text stays `--fg`. |
| Focus (keyboard) | 2 px accent outline, 1 px offset, on every interactive element. |
| Changed in this Fassung | accent dot before the label; a 1.2 s wash on arrival. |
| Yours (human-edited) | small filled dot + "Ihr Wert"; never a separate colour. |
| Pinned | pin glyph in the tab; pane header says "Angeheftet". |
| Busy | 2 px indeterminate line under the tab strip; ghost tabs for arriving panes. |

## Conversation

- No bubbles. A user turn is a block with a 2 px neutral leading rule, label "Sie", weight 500. Assistant
  text is plain and starts at the same left edge.
- Inline references are text with a dotted underline that turns solid accent when linked or selected.
- An answer ends with one **produced row per representation**: glyph · title · kind · "Fassung n" — a row
  that opens the pane, not a badge.
- Message tools (copy, regenerate, context) appear on hover/focus of the turn, right-aligned, icon-only.
- Composer: a 6 px-radius field docked to the bottom of the thread; the selection lives inside it as
  context tokens with the contextual action; hint line shows `↵ senden · ⇧↵ Zeile · / Fokus`.

## Blackboard

- **Tabs**: plain text tabs in the top band — no boxes, no separators; active = `--fg` 600 with a 2 px
  `--fg` bottom rule (not accent). Pin glyph, a dot for "enthält Ihre Änderungen", a quiet "daneben" mark.
  Arrow keys / Home / End move between tabs; Alt+Arrow reorders.
- **Artifact title block**: title 20/600 with icon tools on its line; the purpose beneath in full (14,
  `--fg-2`); a meta line ("Fassung 2 · 3 geändert · Ihre Änderungen · Angeheftet") only when there is meta.
  An artifact is a document surface, not a toolbar row.
- **Companion pane**: when the Blackboard is ≥ 1180 px wide, a second representation is shown beside the
  focused one (the pinned pane if split is on, otherwise the neighbouring pane). Below that width only the
  explicit split shows it. The focused pane stays on `--bg` with the 20 px title; the companion sits on `--bg-side` with a 15 px
  title. Split is 1.25fr / 1fr, or even when the companion is a diagram.
- **Selection bar**: a docked, in-flow bar at the foot of the Blackboard whenever something is selected
  (it never overlays content):
  "n ausgewählt · labels · actions · Fragen · Aufheben (Esc)". Actions happen where the selection is.
- **Components** share one grammar: a 12 px/600 section title, hairline rows, right-aligned tabular figures.
  - *Records / options*: key column (A, B, C) · title 13/600 · detail 13 `--fg-2` · note right-aligned.
  - *Matrix*: a score table — numeral + 3 px bar per cell, weight as `×n` beside the criterion, leader
    column marked "vorn", total row 15/600 with a bar; the selected option's column carries the wash.
  - *Diagram*: layer bands as hairline-separated rows with 11 px labels, nodes 6 px radius, 1 px stroke,
    trust-boundary nodes dashed, emphasised node accent stroke, edges 1.25 px with small arrowheads.
  - *Timeline*: week grid of hairlines, 14 px bars, tones as fill strength (done solid, in work accent,
    planned neutral, risk hatched), milestone diamond, legend below.
  - *Board*: lanes as columns separated by hairlines, cards 4 px radius with 1 px line, no lane fill.
  - *Metrics*: figure 20/600 over a 12 px label, separated by hairlines, tone as a dot.
  - *Assumptions*: 2 px track sliders, value right-aligned tabular, "Ihr Wert" line when edited.

## Colour has one meaning each

Accent blue = selected or linked, nothing else. Emphasis inside a diagram is a heavier neutral stroke.
Green appears only on a conclusion ("vorn", "Empfohlen") and on positive status dots. The leader of a
comparison is carried by size and weight (total 20/600 against 15/600), not by a tinted column.

## Motion

120 ms for state changes, 180 ms for panes; ease-out. Arrival of a new Fassung: content fades up 4 px,
changed objects wash once. Everything collapses under `prefers-reduced-motion`.

## Anti-patterns (rejected on sight)

Card stacks · pill-shaped anything · gradients, glows, glass (hard-stop fills for the slider track and
risk hatching are the only exception) · more than one accent · tone-filled panels ·
headings above 20 px · centred empty space on wide screens · labels that restate their content ·
decorative icons · uppercase tracked labels · emoji.

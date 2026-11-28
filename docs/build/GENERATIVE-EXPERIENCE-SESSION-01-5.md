# Session 01.5: product experience

- **Goal:** raise the studio from a developer prototype to the visual and interaction quality of ChatGPT, Claude and native macOS apps.
- **Scope:** user experience only. Effect, Foldkit, `WorkspacePatch`, the component catalogue and the interaction protocol are unchanged.
- **Constraints kept:**
  - No application inference, no paid API and no real data.
  - Human edits, artifact isolation, stable ids and persistence are preserved.
- **Branch:** `claude/generative-experience-01`, draft PR #18, not merged. Date: 2026-11-28, on bruh.

## What changed

### Typography and reading
- One system type stack: SF Pro Text and Display on macOS, falling back to Inter and system UI. No web-font download.
- The chat reads at 16 px / 1.7 with a 41.5 rem measure. User turns are quiet 15.5 px bubbles.
- Markdown is rebuilt on this type scale:
  - headings (two levels)
  - lists with tabular numbering
  - hairline tables with quiet headers
  - code blocks with a language label (an unclosed fence renders as a block that is still filling)
  - quotations and rules
- Inline workspace references are part of the sentence: underlined text, not filled badges.
- A single de-CH thousands separator (’) is used in all rendered text.

### Streaming
- Deterministic, realistic pacing:
  - a short "Denkt nach" phase
  - 1–4 whole words per tick, from a seeded hash
  - pauses at sentence and paragraph ends
- A half-typed `**` or `[[` never shows.
- A table row appears only once it is complete.
- References whose object is still arriving show their label (dotted underline), never the raw id.
- **Stop** (button or `Esc`) keeps the visible text and does not apply the workspace patch. A half answer never reshapes the Blackboard.

### Composer and message actions
- The composer grows with the text up to 240 px. `⇧↵` adds a line; the hint shows only while composing.
- Context from the Blackboard sits inside the composer:
  - chips with a remove button
  - contextual actions such as Vergleichen, Warum?, Untersuchen and Auswirkungen besprechen, styled as secondary so Send stays primary
- Per message:
  - **Copy:** plain text, with references resolved to labels.
  - **Neu generieren:** on the last answer. It restores the original context and interaction.
  - **Bearbeiten:** on the last question, also reached with `↑` in an empty composer. `Esc` cancels.
  - **Was die KI sieht:** now an icon, not a text link.
- Answers carry one action row: copy, regenerate, promote a table or list to the Blackboard, and links to the touched panes.
- Keyboard:
  - `/` focuses the composer
  - `Esc` stops a stream, then closes the context sheet, then cancels an edit, then clears the selection

### Scroll behaviour
- The chat follows the stream only while you are at the end. Scrolling up holds your position, and a quiet jump button appears.
- Sending a question always brings the end into view.
- The phone keeps your position when switching between Chat and Blackboard.
- A fade above the composer stops text from running under it.

### Blackboard
- Hierarchy:
  - 21 px titles
  - purpose line
  - metadata only when meaningful: "Fassung 2", "Vorherige", "n Elemente neu oder geändert", "enthält Ihre Änderungen"
  - no timestamps or revision 1 labels
- Each representation has its own composition:
  - **Metrics:** typographic figures separated by hairlines, with tone as a small dot.
  - **Matrix:** reads down columns; the leading option's column is lightly lit; weights you changed are underlined.
  - **Bars:** thin tracks.
  - **Records:** a hairline list.
  - **Timeline:** week grid, labelled bars, legend.
  - **Task board:** columns without fill, raised cards, drop highlight, a "von Ihnen verschoben" marker.
  - **Sliders:** custom tracks with a filled portion; your values carry a dot rather than a separate colour.
- **Diagrams:**
  - Real type size with wrapped labels and details, instead of truncation.
  - Systems with four or more layers lay out top-down so they fit a Blackboard column.
  - Selecting a node opens an inspector with its full detail and clickable incoming and outgoing connections.
- **Revisions:**
  - A new representation, or a new version of one, rises in with a staggered reveal.
  - Objects that changed against the previous version get a brief ring or wash.
  - The header counts what changed.
- **Correspondence:** hovering a chat reference lights the object on the Blackboard, and hovering an object lights its references in the chat. Selection is shown on both sides.
- **Tabs:**
  - underline indicator
  - the active tab is scrolled into view (also after the phone view switches)
  - fades at both ends when the strip overflows
- **Split view:** stacks vertically when the Blackboard is narrower than 820 px (container query). Tables in split panes use a smaller size.
- Sideways-scrolling tables, matrices, timelines and diagrams show scroll shadows.
- The Blackboard takes `max(560px, 40vw)` until you resize it, so wide screens give the extra room to the workspace.
- **Überblick:**
  - last question
  - next steps, each pointing at a real object (undiscussed edits, open questions, risks, open tasks)
  - decisions and open questions
  - your changes, with units
  - history, as the question that led to each set of panes
  - what is on the Blackboard
- **Simulator (sandboxed artifact):**
  - switches and a slider matching the host
  - a crisp HiDPI chart with direct labels
  - one quiet line confirming the isolation check, with details kept in a data attribute for the acceptance probe
- Developer material is off the default view:
  - the interaction log is behind an icon button
  - the raw event names in fixtures were replaced with plain German
  - the "isoliert" badge was removed (its explanation is a tooltip)

### Phone (390 px)
- Fixed a layout bug where the rail took a grid cell below 1180 px, leaving part of the screen blank.
- The Chat/Blackboard segmented switch has a dot when the Blackboard changed out of view.
- Selecting on the Blackboard shows a floating selection bar with Aufheben, the contextual actions, and Fragen (which jumps to the composer).
- Pane tools are icon-sized in the header. Option labels stay visible.

### Dark mode
- Its own tuned token set: neutral greys, no navy.
- A selected diagram node is a tinted fill with an accent border, not an inverted block.
- All text tones meet 4.5:1 (checked with axe in dark).

## Evidence

Everything is regenerated from the scripts below against `npm run dev`, using fresh browser contexts with synthetic storage only. The PNGs were converted to JPEG with `sips` to keep the repository small (about 22 MB of evidence in total).

| What | Where |
| --- | --- |
| Before, 82 JPEGs, 15 states at 390/1024/1440/1920 + dark at 390 and 1440 | `docs/build/screenshots/before/` |
| After, 88 JPEGs, the same states plus rich formatting | `docs/build/screenshots/after-premium/` |
| Motion: 6 scenes of real Chrome screencast frames, ~60 ms apart, with a flipbook player | `docs/build/evidence/after-premium-motion/index.html` |
| Acceptance report, trace and shots | `docs/build/evidence/premium-final/` |

The motion scenes are:
1. Answer streams, Blackboard arrives.
2. Hover correspondence, selection, diagram inspector.
3. Live recalculation while dragging a slider.
   - 3b. A moved card leads to reassessment: version 2 with changes marked.
4. Phone switching and the selection bar.
5. Dark mode: stop with `Esc`, then regenerate.

The repository's Playwright needs an ffmpeg build for `recordVideo`. That would have been a new binary download, so I made none. The flipbook shows real rendered frames at their recorded timing. It is not a video file.

**Scripts:**
- `scripts/studio-gallery.mjs` (`LABEL=… WIDTHS=… SCHEME=…`)
- `scripts/studio-motion.mjs`
- `scripts/studio-acceptance.mjs`

## Checks

- **Typecheck:** clean.
- **Unit tests:** 62 pass (53 before). New ones cover:
  - deterministic pacing
  - stop leaves the Blackboard untouched
  - `Esc` stops
  - retry keeps human edits
  - editing replaces the last turn
  - the stream never shows half markers
  - every overview next step points at a real object
  - a stopped answer keeps no references to objects that never arrived
  - the overview raises an active Blackboard warning
- **Browser acceptance:** 65 of 65 pass (46 before). The 19 new checks cover:
  - `/` focuses the composer
  - `⇧↵` adds a line without sending
  - the composer grows
  - thinking state
  - no raw markers and no raw ids while streaming
  - `Esc` stop
  - regenerate
  - copy produces readable text and confirms in place
  - hover correspondence in both directions
  - `↑` edit and `Esc` cancel
  - reading position held during a stream
  - jump button appears, and returns to the end
  - reduced motion collapses animations and transitions
  - phone selection bar
- **axe:** clean in all 7 scanned states (empty, architecture, budget, research, learning, dark architecture, interaction).
  - In the intermediate scans I fixed contrast of the faint text tone, callout titles and a change highlight on a filled bar, and an accessible-name mismatch on the timeline bars.
- **Overflow:** no horizontal overflow at 390, 1024 or 1440.
- **Build:** `vite build` passes. It was built to a temporary folder; the tracked `dist/` is unchanged.

## Fresh-context reviews

Each review was done by a new same-model subagent that saw only the screenshots and frames. None was told an earlier review's scores. These are model reviews, not human acceptance, and not cross-vendor (Codex is not installed on bruh).

| Round | Evidence | Visual | Interaction |
| --- | --- | --- | --- |
| R1 | first after-shots | 6.5 | ~5.5 (stills only) |
| R2 | after R1 fixes; motion incomplete because of a recording bug, since fixed | 7.5 | 6.5 |
| R3 | final shots and all six motion scenes | **7** | **6.5** |

**R1 findings, fixed:**
- too many accent hues (your edits now use a dot, not purple)
- developer metadata
- a bolted-on simulator
- tab clipping
- a fixed-width Blackboard on wide screens
- split view breaking at 1024
- answer actions in three rows
- competing primary buttons
- inverted dark selection
- ghosted dimmed nodes
- grey Gantt bars and filled kanban columns
- a generic skeleton
- the "Landkarte" copy stutter

**R2 findings, fixed:**
- raw ids during streaming
- single-frame arrival
- text under the composer
- mixed thousands separators and a missing unit in the overview
- a thin overview
- faint dimmed nodes
- the permanent "Was die KI sieht" link

**R2 findings, open:**
- The phone matrix still scrolls sideways (with a shadow cue) instead of becoming per-option cards.
- Tab overflow has fades but no chevrons or menu.
- The split view has no handle of its own between its panes.

**R3 findings, fixed after R3 (not re-scored):**
- References in a stopped answer now resolve to labels.
- The overview raises the warnings the Blackboard is showing (for example "Überzeichnet").
- Negative bars are drawn as a hatched deficit.
- Chat tables use the full column.
- The streaming dot stays inside the last list item.
- A fade sits under the header.

**R3 findings, open:**
- The phone matrix and diagram scroll sideways instead of reflowing into per-option cards or a fitted layout. R3 notes the overflow check missed this because the clipping happens inside the pane.
- After "Plan neu bewerten", the fixture's timeline loses its risk tone, and the chat's "etwa 6 Wochen" conflicts with a timeline that still runs to W8. Change rings can overlap on adjacent timeline rows. These are fixture semantics plus highlight styling.
- The Δ cell for Reserve in the Szenarien table is empty (fixture data).
- Blackboard objects still fade in as one composition rather than being built up piece by piece.
- Code blocks have no copy button; the tab strip has no overflow menu.
- The simulator chart's direct labels can still touch the curves at some widths.

**Honest reading:**
- The reviews moved from 6.5/5.5 to 7.5/6.5 to 7/6.5 (visual/interaction). R3 was the strictest and saw the most evidence.
- The 9/10 target is **not reached**. All three reviewers place the chat and composer near benchmark quality. What holds the score down is the Blackboard on phone, and how consistently the representations are finished.

## Limitations
- Every answer is still a fixture; the live model route is session 02.
- The arrival animation replays when you return to a pane produced by the latest answer.
- Hover correspondence is pointer-only. Keyboard focus does not light the counterpart.
- On the phone:
  - the matrix scrolls rather than reflows
  - the diagram scales down to 82 % and then scrolls
- No user test with real people. All quality judgements here are model reviews plus automated checks.

## Launch

```bash
cd pilot/foldkit-workbench
npm ci
npm run dev -- --port 4330
```

Then open `http://127.0.0.1:4330/studio.html`.

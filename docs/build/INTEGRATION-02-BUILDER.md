# Integration 02 — studio builder record

Worktree `/home/nuc/Projects/mcp/.lab/blackboard-studio-integration-02`, branch `codex/studio-integration-02`.
Builder: Claude (sole, bounded studio builder). This record describes the source as it stands after the
continuation on top of commit `c85cda8`. It supersedes the earlier checkpoint proposal.

**Nothing below was executed by the builder.** No typecheck, unit test, build, browser, Git, shell or network
call was made in the continuation — only native file reads and edits. Every behavioural statement is a reading
of the source, not an observed result. The parent runs the isolated suite, reviews and commits.

Paths are relative to `pilot/foldkit-workbench/`.

## Decisions as implemented

| # | Decision | Where |
| --- | --- | --- |
| D1 | Until the human sizes the Blackboard, the thread is a fixed column and the Blackboard takes the rest. Thread: 420 px up to 1320 px viewport, 480 px above, 500 px from 1800 px. From 761 to 1180 px (rail is an overlay) the thread is `clamp(360px, 46vw, 420px)`, which keeps the 820 px layout at its previous proportions. | `studio.css` (`.studio.board-auto`) |
| D2 | Ownership of the width is the explicit, persisted `boardSized` flag — never inferred from a width. (The earlier "derive it from 560/900" proposal was rejected and is not in the code.) A sized Blackboard keeps the previous grid rules: its width wins, the thread takes the rest. Range 380–1600 for drag, keyboard, restore and the separator's ARIA values. | `model.ts`, `update.ts`, `view.ts` (committed in `c85cda8`) |
| D3 | Desktop user turn: "Sie", the context objects, a leading rule, no bubble. The phone keeps the bubble (same DOM; "Sie"/"mit" are hidden there, and the context row is hidden when it carries no object). | `studio.css` |
| D4 | Produced rows (glyph · title · kind · Fassung · pin · your-edits dot) replace the old "Blackboard:" link list in every layout. | `view.ts` (committed), styled in `studio.css` |
| D5 | Tabs: roving tabindex, ←/→/Home/End, `aria-controls` → `tabpanel`, injective tab ids, your-edits dot. Alt+←/→ reorder, drag reorder and the chooser menu are kept. DOM focus now follows the roving tab stop. | `view.ts` (committed), `mount.ts` |
| D6 | One home for contextual actions wherever the Blackboard is on screen: the docked, in-flow `board-tray` at its foot. From 761 px the composer shows the same context as tokens only (its action buttons are `display: none`). In the phone's chat view, where no Blackboard is on screen, the composer tray keeps the actions. | `studio.css` |
| D7 | Conclusion before machinery: the matrix leads with a derived verdict line (all tied leaders, points, gap, whose weighting); the `archOptions` fixture is ordered options → decisions → matrix → weights. | `view.ts` (committed), `scenarios.ts` |
| D8 | Wide matrix: numeral + bar per cell. Narrow matrix-cards with pips, pinned option names and totals are unchanged. | `view.ts` (committed), `studio.css` |

Not adopted from PR #19: its palette/tokens, title/status bars, auto companion pane. Only its thread-width
breakpoints (1320 / 1800) and the idea of the leading rule on the user turn were taken; all colours and type use
the existing token set.

## Changes in this continuation (exact)

### `src/studio/studio.css`
- `:root` gains `--thread-w: 480px`; media rules set 420 px (≤ 1320) and 500 px (≥ 1800).
- New `@media (min-width: 761px)` rules for `.studio.board-auto` (rail open and closed), and a
  `761–1180 px` rule placed after the existing narrow-desktop block. Phone grid rules are untouched.
- `.studio.board-auto:has(.board.split)` drops the thread to 420 px so an unsized split gets the same 768 px
  at 1440 px that the previous `min(900px, …)` rule gave.
- Desktop user turn (`min-width: 761px`), `.who`, `.who-with`, `.ctx.on`; phone rules hiding "Sie"/"mit".
- Produced rows (`.produced`, `.produced-row`, `.pr-*`), `.mine-dot`, `.sr`.
- Matrix: `.matrix` becomes a one-column grid with a gap; `.matrix-verdict`, `.mv-*`, `.score-cell`,
  `.score-v`, `.score-bar`.
- `.board-tray` is now defined once as the docked in-flow bar for every layout (previously an absolutely
  positioned bubble overridden to a dock on the phone). `.bt-row`, `.human-dot` moved from the phone block to
  the base. The phone block keeps only the safe-area padding, tap-target sizes and pane padding.
  `.board-tray-labels` is shown only when the Blackboard container is wider than 560 px.
- `.tab:focus-visible` draws its outline inside the clipped tab strip.
- Removed rules whose elements the view no longer renders: `.touched`, `.touched-label`, `.pane-link*`,
  `.pips`, `.best-col .pip.on`; removed two `.board-tray` leftovers (`box-shadow` in a phone block that a later
  rule already cancelled, trailing `flex-wrap`) and `.board:has(.board-tray) .pane { padding-bottom: 96px }`
  (only needed while the bar overlaid the pane; the phone's 48 px rule stays).

### `src/studio/mount.ts`
- `RevealActiveTab`: a capture-phase `keydown` on the tab strip arms a 500 ms window when ←/→/Home/End
  (with or without Alt) is pressed on a tab; the existing `MutationObserver` then moves DOM focus to `.tab.on`
  if focus is still inside the strip (or was dropped to `body`). Pointer clicks, the chooser menu and streaming
  class changes never arm it.

### `src/studio/update.ts` (review finding on frozen `c85cda8`)
- `MovedResize` and `NudgedBoard` now also clear `widthBeforeSplit`. A width set while the split is open is
  the human's and is kept, with its ownership, when the split closes or the conversation changes. Before:
  auto 560 → split 900 → resize 1000 → close gave 560 marked as sized. An untouched split still restores the
  parked width with its previous ownership. This is a deliberate behaviour change: a resize inside the split
  no longer snaps back to the pre-split width on close.
- Migration comment at `restoreStudio` corrected: a legacy non-560 width has no provenance (it may have been
  parked by an open split); it is kept as a fixed width for compatibility. Behaviour unchanged.

### `src/studio/scenarios.ts`
- `archOptions.root.children`: `arch.decisions` moved from last to second. Content unchanged.

### `src/studio/ux.test.ts`
- Six new unit tests in two groups: flag persistence and reload, shared clamp range and legacy restore,
  the split/ownership regression (both `ToggledSplit` and `SelectedConversation`, drag and keyboard);
  tab-id injectivity, tie leaders and `listDe`, and the fixture order. The file now imports `./view.js`.

### `scripts/studio-journeys.mjs`
- Both action locators use `.board-tray` in every viewport (was `.composer-box` off the phone).
- The "bar does not cover the pane" check now runs in every viewport and also checks the bar stays inside the
  Blackboard. New checks: "Vergleichen" is offered exactly once on screen; off the phone the composer still
  shows the two selection tokens. Net: +1 check per phone viewport, +3 on tablet and on desktop.

### `scripts/studio-ux.mjs`
- Locator: the plan pane is found by its heading; as a `tabpanel` it is named by `aria-labelledby` and no
  longer has `aria-label`.
- New checks: thread 480 px / Blackboard takes the rest at 1440 px; roving tabs (ArrowRight selects the next
  tab, focus follows, exactly one tab stop, `aria-controls` points at a `tabpanel`).
- **Changed threshold (needs the parent's acceptance):** the reading-column check was 520–720 px and is now
  380–720 px, renamed "thread reading column". A 480 px thread cannot contain a 520 px column, so the old
  bound contradicts D1. This is more than a locator change.

`scripts/studio-acceptance.mjs` and `scripts/studio-shots.mjs` are unchanged: their `getByRole` action
locators become unique because the composer's action buttons are not rendered from 761 px.

## Unchecked — to be established by the parent's run

- Nothing was compiled or run. In particular unverified: that `ux.test.ts` can import `./view.js` in the unit
  environment (view pulls in `mount.ts` and `artifact.ts`; no top-level DOM access was seen while reading).
- Whether any other unit test (`studio.test.ts` was not read) indexes `archOptions` children by position.
- Expected check counts change: unit +6; UX +2 per environment; journeys +8 per run (two phones, tablet, desktop).
- Focus following relies on the view's re-render happening within 500 ms of the key press and on the tab
  buttons being patched in place (they carry no key). Alt+←/→ at the end of the strip arms the window without
  a mutation; it expires and is also guarded by "focus still in the strip".
- Axe contrast of the new text was reasoned from token values only (`--positive` on `--canvas` ≈ 4.9:1 at
  12 px is the tightest); not scanned.
- Visual result at 1440/1920 and on phones was not rendered. Risks worth a look: the empty state's two starter
  columns inside a 420–500 px thread; the 44 px row height of the docked bar on desktop; produced-row
  truncation with long titles.
- At 761 px exactly the previous layout overflowed by about 10 px; the new unsized layout does not. A sized
  Blackboard there keeps the old rule.
- `mine-dot` in a tab carries only a `title` (no text alternative inside the tab's accessible name); the
  produced row has screen-reader text. "Daneben" on a split tab has no screen-reader text. Both are left as
  committed.
- Real Safari, devices and screen readers remain unverified, as before.

## Preserved (by reading, not by test)

Mobile graph overview/outline, matrix-cards, lane-pick touch moves, safe Markdown renderer, Stop/retry,
clipboard-success feedback, human edits and pins, split resizer and its a11y. No dependency added. No edits to
`scripts/verify`, `pilot/app`, `REVIEW.md`, `docs/HANDOFF.md` or `INTEGRATION-02.md`.

## Follow-up after `4809f6b`: zero-weight matrix verdict

Review finding: the matrix clamped the possible total to ≥ 1 for the bar division, and the verdict printed that
safety divisor — with every weight at 0 it read "je 0 von 1 Punkten".

- `src/studio/view.ts`: the matrix case keeps the raw `possible` total next to the safe divisor `max`. Bars still
  divide by `max`; the verdict and the cards' "Gewichtete Punkte · von …" header show `possible`. New exported
  pure helper `matrixScoreLine(leaderTotal, possible, tie)`: "17 von 25 Punkten" / "je 12 von 25 Punkten" as
  before; with `possible <= 0` it returns "ohne Gewichtung: alle Gewichte sind 0". Leader/tie labels
  ("Vorn"/"Gleichstand", "vorn"/"gleichauf") are unchanged.
- `src/studio/ux.test.ts`: one new test — ordinary and tied lines, and the all-zero case (all options tie at 0,
  the line is the no-weighting text and never "von 1"). Unit count +1.
- Not executed: no typecheck or test run by the builder (native file edits only). The cards header now reads
  "von 0" when all weights are 0 — a true value, left as is. Negative weight sums also take the no-weighting
  text; no fixture has negative weights. (Superseded below: that text was false for negative or cancelling sums.)

## Follow-up on `cdd62a4`: tab locator, phone-matrix evidence, non-positive weight sums

Parent's isolated run on `4809…`: acceptance 71 and UX 95 pass; journeys fail on tablet-820 when
`openPane('Alternativen')` runs after the weight edit. Cause (parent's diagnosis, consistent with the source): the
tab's `.mine-dot` carries `title="enthält Ihre Änderungen"`, which joins the tab's accessible name, so the exact
name "Alternativen" no longer matches. Phones pass because they open panes through the chooser.

- `scripts/studio-journeys.mjs`: `openPane` finds the tab by its visible `.tab-label`, matched exactly (escaped
  regex, `^…$`), inside `.tabs [role=tab]`; the phone chooser regex is escaped too. The plan tab title is read from
  `.tab-label` (was the whole tab's `innerText`). The accessible name is untouched. New check after the weight edit:
  the Alternativen tab's accessible name contains "enthält Ihre Änderungen" (`includeHidden`, so layout-independent)
  — this guards the edit-state metadata. Journeys +1 check per viewport (+4 per run).
- Other exact-name assumptions inspected: `studio-journeys.mjs` (only `openPane` used an exact tab name; chat/
  Blackboard switch uses `^` regexes) and `studio-acceptance.mjs` (tab names are substring matches, `.tab.on`
  innerText is unaffected because the dot has no text, the `exact` matches are on Kopieren/Kopiert buttons).
  `studio-ux.mjs` and `studio-shots.mjs` were not read (outside this follow-up's ownership).
- `scripts/studio-acceptance.mjs`: after the unchanged `14b-phone-matrix` capture, the matrix totals row and the
  verdict are scrolled into view with `scrollIntoViewIfNeeded`; a check asserts that the verdict (lead, names, score),
  every pinned option name and every total are inside the pane and the viewport and are the topmost element at
  their centre; then `14b-phone-matrix-scrolled` is captured and the pane's scroll is restored before the diagram
  step. Result detail is stored in `report.phoneMatrixInView`. Acceptance +1 check. No product layout change.
- `src/studio/view.ts`: `matrixScoreLine` with `possible <= 0` now reads
  "[je ]<Punkte des Führenden> Punkt(e) · Summe der Gewichte nicht positiv" (typographic minus for negatives). It
  no longer claims every weight is 0, which was false for negative or cancelling (+2/−2) weights. Positive sums
  unchanged; bars still divide by the safe `max(1, possible)`; the cards header still shows the actual `possible`.
- `src/studio/ux.test.ts`: the verdict test now covers the boundary (possible 5 → ordinary line), all-zero tie,
  cancelling sum with a positive leader, negative sum with negative and singular leader totals, and that no
  non-positive line says "von 1", "von 0", "von −" or "alle Gewichte sind 0". Unit count unchanged.
- Not executed: nothing compiled or run by the builder. Known limits: with mixed-sign weights and a positive sum,
  "von <possible>" understates the true maximum (5 × the sum of all weights, while the best score on a negative
  weight is 0, so the real maximum is 5 × the positive weights); the cards header reads "von 0"/"von -15" for non-positive sums. Both left as is (no fixture has negative
  weights). The scrolled check assumes the verdict plus totals fit in the 844 px phone pane.

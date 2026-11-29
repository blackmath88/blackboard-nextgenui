# Integration 02 — builder checkpoint

Worktree `/home/nuc/Projects/mcp/.lab/blackboard-studio-integration-02`, branch `codex/studio-integration-02`,
base `cc638f0`. Builder: Claude (sole, bounded). Nothing committed by the builder. No test, build, browser,
Vite, npm or network call was executed by the builder; only static reads and file edits.

## Checkpoint 1 — sources read and design decisions (before edits)

### Sources (evidence, read-only)

- `docs/build/SESSION-015-INTEGRATION.md`, `docs/build/SESSION-02-IMPLEMENTATION-BRIEF.md` (this worktree).
- PR #19 `f4a42c6` (base `f14c803`): `docs/build/DESKTOP-DESIGN-STUDIO-01.md`, `docs/design/DESIGN-LANGUAGE.md`,
  `src/studio/view.ts`, the small diffs of `model/update/mount`, read via `git show`.
- One rendered PR #19 image: `/home/nuc/projects/bb-desktop-studio-01b/docs/design/evidence/after/1440-light-04-alternativen.jpg`
  (confirms: wide board and numeric scores work; the two proposed decisions sit below matrix and sliders).
- Vision commit `5109310`: `docs/product-vision.md`, `docs/bruh-four-hour-build-runbook.md` located with
  `git ls-tree`; **not read in full** (time) — limitation.
- Current candidate `src/studio/view.ts`, `studio.css`, scripts' locators (`studio-{acceptance,ux,journeys,shots}.mjs`).

### Decisions (proposal implemented in this slice)

| # | Decision | Source | Why |
| --- | --- | --- | --- |
| D1 | **Workspace gets the room**: thread is a fixed column (420 / 480 / 500 px), Blackboard takes the rest, until the human sizes it. | PR19 | Design-language rule 1. |
| D2 | No `boardSized` model flag. "Fills" is derived in the view (`boardFills`): stored width 560, or split parked at 900 from 560. | own | No persistence-schema change; split bookkeeping untouched. |
| D3 | Desktop thread turn: "Sie" + context objects, leading rule, no bubble. **Phone keeps the bubble** (same DOM, CSS only). | PR19 + candidate | Preserve mobile. |
| D4 | **Produced rows** (glyph · title · kind · Fassung · pin · your-edits dot) replace the "Blackboard:" link list, in every layout. | PR19 | A row that opens the pane; bigger touch target on phone too. |
| D5 | Tabs: roving tabindex, ←/→/Home/End, `aria-controls` → `tabpanel`, your-edits dot, sr text for "daneben". Alt+←/→ reorder kept. Menu chooser kept. | PR19 + candidate | PR19's a11y fix; candidate's chooser. |
| D6 | **One home for contextual actions**: the docked in-flow bar at the Blackboard foot (the candidate's phone `board-tray`, now in every layout). On ≥761 px the composer shows context tokens only; its action buttons are hidden. On the phone chat view (no Blackboard on screen) the composer tray keeps them. | resolves PR19 weakness 2 | Never two visible copies of "Vergleichen". |
| D7 | **Conclusion before machinery**: (a) the matrix leads with a derived, live verdict line (leader, points, gap, whose weighting); (b) `archOptions` fixture order becomes options → decisions → matrix → weights. | resolves PR19 weakness 1 | Host-level rule also covers replayed model output. |
| D8 | Wide matrix: numeral + bar per cell (PR19). Narrow matrix-cards with pips, pinned option names and totals: unchanged. | PR19 + candidate | Explicit scores on desktop, touch matrix preserved. |
| D9 | Not adopted: auto companion pane, PR19 palette/tokens wholesale, title/status bars, `TrackRailExpanded`. | — | Split semantics and axe-verified colours stay; bounded slice. |

Preserved untouched: mobile graph overview/outline, matrix-cards, lane-pick touch moves, safe Markdown renderer,
Stop/retry, clipboard-success feedback, split resizer and its a11y, human-state continuity (`.pane-meta .human`, moved cards).

### Planned edits (exact files)

- `src/studio/view.ts` — helpers (`kindOf`, `tabId`, `hasHumanEdits`, `boardFills`, `kindIcon`), user turn, produced rows, matrix verdict + score cells, tabpanel/tabs, separator value text + rendered-width nudge, `board-tray` in all layouts, `board-auto` class.
- `src/studio/mount.ts` — `RevealActiveTab` moves DOM focus after roving keys.
- `src/studio/update.ts` — `clampWidth` upper bound 1100 → 1600 only.
- `src/studio/scenarios.ts` — `archOptions` child order.
- `src/studio/studio.css` — one appended "integration 02" block; font stack order.
- `src/studio/ux.test.ts` — source-based assertions.
- `scripts/studio-journeys.mjs` — desktop action locator `.composer-box` → `.board-tray` (two places).

Status at this checkpoint: **no source edits on disk yet** (first edit batch aborted before writing).

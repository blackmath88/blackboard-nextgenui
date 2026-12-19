# NIGHT-01 · S3 parity judge: UNJUDGED (self-critique)

Codex parity judge failed to run: `ERROR: You've hit your usage limit … try again at Dec 19th, 2026` (log: judge/S3/codex-r0.log, git-ignored).
Per brief §6 ("if codex fails, self-critique and mark the slice unjudged"), the main thread reviewed the ref|port pairs in
judge/S3/pairs/ (turns 1–5, mid-lift, 1280, 390) itself. This slice has **no independent verdict**.

## Self-critique findings (fixed)
1. Chat context chips read as an event log (Accepted / Withdrawn / Undo: Withdrawn / Accepted…). Now collapsed for display to one chip per subject, latest state, max 3; the full log stays under "What the model saw" (src/ui/view.ts `netChips`).
2. Task titles broke mid-word in narrow lanes ("Procuremen t"). Cards now use break-word + hyphens, 12px, tighter gutters (src/ui/board.css `.kb.lanes > .kcard`).
3. Left column order was summary → decisions → tasks; the north star reads summary → tasks → decisions. Layout now orders by specimen, then id (src/project/index.ts `ORDER`).

## Self-critique findings (open, logged)
- Decision map is a card summary, not the reference's node graph.
- Timeline at turn 3 fills the panel height; the reference sizes to content.
- Copy "15 days early" vs reference "14 days before" (host-computed; decision 2).
- Chat body copy is template prose from the mock, not the reference's authored prose (no live route).
- At 390 the port uses chat/board tabs (the reference overlaps panels over the chat). Deliberate.
- The mid-lift reference frame shows "Thinking", so the lift has no ref counterpart; the port shows the panel in flight from the dimmed inline copy.

Evidence: npm run check 118/118 + build; tests/browser.py green 3 runs in a row after the fixes.

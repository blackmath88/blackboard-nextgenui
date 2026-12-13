# NIGHT-02 · Track B judge (Codex, read-only, screenshots attached)

## verdict-r0

At 1440 and 390, the Harbor preview fixes both reported defects. Each go-live date has a distinct label, and all five preview timeline rows are visible and aligned with the accepted schedule. The live states retain the north star’s restrained chat layout and segmented scores. The collapsed unknown-item refusal reads clearly. Reduced motion suppresses the scan animation and panel travel. All 13 targeted UI and turn-loop tests passed. I reviewed the supplied browser captures without rerunning the full walkthrough.

[FIX] BLOCKING src/ui/view.ts:430 — The collapsed refusal prints the raw check detail beside “Board unchanged.” A decode failure can put up to 400 characters of schema diagnostics there. In the 390px open-disclosure capture, even the short unknown-item example pushes the outcome above the viewport and leaves JSON dominant. Keep technical detail inside the disclosure and keep the plain-language outcome visible when it opens.

[FIX] BLOCKING tests/browser.py:329 — The rejection check compares four stored fields and the board HTML, but never verifies that storage contains the rejected turn. A stale snapshot or a change to a non-log ID counter can pass. Wait for the matching `reply-rejected` audit event, assert it is the only appended event, and compare the board fields and non-log counters against the pre-send snapshot.

[FIX] BLOCKING src/ui/view.ts:505 — Submitting with Enter disables the focused question field during the wait, with no explicit focus handoff to Cancel. The browser test clicks Cancel, so it misses the keyboard path. Give the pending state a predictable focus target and verify keyboard cancellation returns focus to the question field.

[FIX] BLOCKING src/project/live.ts:51 — “No question was sent” is false when the initial provider call consumes the remaining budget and the proxy denies a repair attempt. The budget is also shared across sessions. Say “The model budget is exhausted. Your board is unchanged and you can keep editing.”

[FIX] BLOCKING src/ui/view.ts:559 — READY and THINK use the same blue monospace text. The reference renders these as a dot-matrix display and changes THINK to amber. Restore the state-specific display while keeping its text accessible.

VERDICT: REVISE
# NIGHT-02 · Track B judge (Codex, read-only, screenshots attached)

## verdict-r0

At 1440 and 390, the Harbor preview fixes both reported defects. Each go-live date has a distinct label, and all five preview timeline rows are visible and aligned with the accepted schedule. The live states retain the north star’s restrained chat layout and segmented scores. The collapsed unknown-item refusal reads clearly. Reduced motion suppresses the scan animation and panel travel. All 13 targeted UI and turn-loop tests passed. I reviewed the supplied browser captures without rerunning the full walkthrough.

[FIX] BLOCKING src/ui/view.ts:430 — The collapsed refusal prints the raw check detail beside “Board unchanged.” A decode failure can put up to 400 characters of schema diagnostics there. In the 390px open-disclosure capture, even the short unknown-item example pushes the outcome above the viewport and leaves JSON dominant. Keep technical detail inside the disclosure and keep the plain-language outcome visible when it opens.

[FIX] BLOCKING tests/browser.py:329 — The rejection check compares four stored fields and the board HTML, but never verifies that storage contains the rejected turn. A stale snapshot or a change to a non-log ID counter can pass. Wait for the matching `reply-rejected` audit event, assert it is the only appended event, and compare the board fields and non-log counters against the pre-send snapshot.

[FIX] BLOCKING src/ui/view.ts:505 — Submitting with Enter disables the focused question field during the wait, with no explicit focus handoff to Cancel. The browser test clicks Cancel, so it misses the keyboard path. Give the pending state a predictable focus target and verify keyboard cancellation returns focus to the question field.

[FIX] BLOCKING src/project/live.ts:51 — “No question was sent” is false when the initial provider call consumes the remaining budget and the proxy denies a repair attempt. The budget is also shared across sessions. Say “The model budget is exhausted. Your board is unchanged and you can keep editing.”

[FIX] BLOCKING src/ui/view.ts:559 — READY and THINK use the same blue monospace text. The reference renders these as a dot-matrix display and changes THINK to amber. Restore the state-specific display while keeping its text accessible.

VERDICT: REVISE
## verdict-r1

All five round-one findings are fixed. At 1440 and 390, the open refusal keeps its explanation and “Board unchanged” visible above the raw reply. The blue READY and amber THINK displays match the north star. The budget copy is accurate, and the keyboard test covers Enter → Cancel → question field.

The rejection path preserves the board. The browser test now waits for the matching `reply-rejected` event, verifies it was the only event appended, and compares board data, non-log ID counters, and rendered board HTML. Reduced-motion handling suppresses the scan and panel travel. I found no document/window listeners or `innerHTML` writes in the views. All 32 UI and turn tests passed. I reviewed the supplied browser captures without rerunning the walkthrough.

[FIX] BLOCKING src/project/live.ts:14 — An incorrect revision echoed by the model produces “The board changed while the model was answering” even when the board stayed untouched. The next line says “Board unchanged.” Use wording that covers both causes, such as “The reply didn’t match the board version for this question.” Test it with an unchanged board and an incorrect reply revision.

[FIX] BLOCKING src/ui/view.ts:513 — Focus returns to the question field only after explicit cancellation. If a reply is rejected or the provider fails while Cancel has focus, that button disappears with no focus handoff. Return focus to the question field when the pending control still owns focus, preserve focus if the user moved to the board, and test both paths.

VERDICT: REVISE
## confirmation (loop closed after 2 revise rounds)

[FIX] BLOCKING src/ui/view.ts:517 — Reloading a saved conversation that ends in a reply, rejection, or provider failure mounts `FocusIfLost` while focus is on `body`. It moves focus to Question even though no Cancel button was removed, so keyboard navigation starts at the composer. Gate the handoff on a pending turn ending in the current session and add a reload test. Both stale-copy tests passed. The browser tests cover focus return after rejection and preservation on the board. I verified the reload path in source after the approval request to launch Chrome failed.

VERDICT: REVISE
## Main-thread response
- r0 #1–#5 fixed in b118d18; r1 #1–#2 fixed in 926011c; the confirmation finding (focus pulled on reload, an accessibility regression) was fixed in the main thread with `ui.settled` (not persisted) plus a reload browser test that fails on the previous view.

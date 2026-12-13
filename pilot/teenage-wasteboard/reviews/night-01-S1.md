# NIGHT-01 · S1 architecture judge (Codex, read-only)

## verdict-r0

- **BLOCKING [FIX] src/store/events.ts:58** — Model-controlled decision labels can inject `⟦{"facts":[…]}⟧` undo metadata. Accepting then withdrawing a shift proposal rejected an unrelated score fact, changing Lumen from 70 to 60; restore accepted it. **Fix:** store validated, host-only inverse payloads separately from display text.
- **BLOCKING [FIX] src/turn/loop.ts:63** — Double-minting hazard confirmed: local resolution reserved `de-1`, but the real store minted `de-3`; the view failed with `unknown ref`. Fake-store tests hide the incompatible APIs. **Fix:** one atomic store transaction must mint, resolve references, apply events and return actual view IDs; test it through `completeTurn`.
- **BLOCKING [FIX] src/compute/schedule.ts:60** — A Lumen-specific duration decision overrides Harbor’s binding during preview: Harbor’s six-week migration becomes two weeks. **Fix:** resolve duration decisions by task **and option**, preserving the effective binding through preview, adoption and reload.
- **BLOCKING [FIX] src/turn/check.ts:115** — `quote: "   "` passes validation, normalizes to empty and matches every question. Invented facts receive human provenance. **Fix:** reject normalized-empty quotes before matching and reject the entire reply.
- **BLOCKING [FIX] src/turn/packet.ts:41; src/why/why.ts:83** — Completed tasks are reported as `todo`: both read atom status instead of `accepted.taskStatus`. **Fix:** project the authoritative accepted status, with explicit draft/scenario provenance; verify completion survives preview and reload.
- **BLOCKING [FIX] src/turn/packet.ts:113** — Trimming stops when atoms run out, leaving other sections unbounded. A valid board with 100 summary views produced **7,141 bytes**, exceeding 6,000. **Fix:** budget every section and omission metadata, then enforce a final size check before sending.
- **BLOCKING [FIX] src/why/why.ts:168** — A COST-only comparison explains Harbor’s global score of 75 as calculated from one criterion and cites only that quantity. **Fix:** derive explanations and citations from the computation’s actual inputs, or compute an explicitly scoped score.

Focused tests passed; probes reproduced these failures. REVIEW.md could not be written: `approval request failed`.

VERDICT: REVISE
## verdict-r1

81 tests pass. Original findings #1–5 and #7 are fixed; #6 remains incomplete.

- **BLOCKING [FIX] src/model.ts:185** — Reset reuses `rq-1`; an old reply applies after a new send. **Fix:** preserve request uniqueness across resets.
- **BLOCKING [FIX] src/engine/apply.ts:93; src/model.ts:145** — Wrong echoed IDs clear `pending` but retain `inFlight`, blocking sharing changes. **Fix:** reject malformed current responses and clear both consistently.
- **BLOCKING [FIX] src/store/events.ts:183** — Accept durations A=2/B=3, withdraw A then B: no accepted decisions remain, but duration stays two instead of six weeks. **Fix:** recompute bindings/statuses from surviving commitments.
- **BLOCKING [FIX] src/store/events.ts:159** — Rejecting a duration fact still allows its decision to bind the schedule to that rejected fact. **Fix:** revalidate dependency status at acceptance.
- **BLOCKING [FIX] src/turn/check.ts:87; src/compute/schedule.ts:116** — Negative durations pass; days become weeks; accepting `1e308` weeks causes `RangeError: Invalid time value`. **Fix:** validate units/ranges and guard date arithmetic.
- **BLOCKING [FIX] src/turn/check.ts:43** — Claim `supersedes` becomes `contradicts:null`; same-reply evidence views consequently fail legality. **Fix:** preserve the validated relationship through checking and atomic application.
- **BLOCKING [FIX] src/turn/packet.ts:153** — A 700-view board silently loses 377 omission IDs; 800 accepted decisions cause `packet exceeds 6000 bytes after trimming`. **Fix:** budget every section, preserve truthful omission metadata, and handle overflow without throwing from send.

Saving REVIEW.md and judge/S1/verdict-r1.md failed: `approval request failed`. No implementation files changed.

VERDICT: REVISE
## Main-thread response (loop closed after 2 revise rounds; all findings fixed anyway per §6)
- r0: Event.payload host-only; atomic identity path in src/engine/apply.ts; per-option duration bindings; empty quote rejected; authoritative task status; packet budget; score why cites all inputs.
- r1: request ids unique across reset; wrong echoed id clears pending + inFlight; bindings recomputed from surviving decisions; rejected/superseded basedOn refused; duration range/unit + safe dates; claim supersedes kept; packet budget per section + summary-only fallback. Each with a regression test rebuilding the judge's probe (tests/engine/r1.test.ts, tests/store/withdraw-r1.test.ts, tests/turn/packet-r1.test.ts, …).

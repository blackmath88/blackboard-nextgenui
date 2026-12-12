# NIGHT-01 · C0 architecture judge (Codex, read-only)

## verdict-r0

[FIX] BLOCKING `src/contract/atoms.ts:31` — `Quantity` has no status, quote, author or supersession link, so model quantities cannot remain distinguishable as inert proposals. Add fact lifecycle/provenance fields and explicit accepted computation bindings; retain both vendor estimates and require separate acceptance of the schedule consequence.
[FIX] BLOCKING `src/contract/turn.ts:27` — Views may reference only existing atoms, but decisions and project tasks are minted from the same reply afterward. The first decisions/tasks view therefore cannot reference its new drafts. Define reply-local references resolved atomically to host-minted IDs after validation, without permitting model-minted persistent IDs.
[FIX] BLOCKING `src/contract/atoms.ts:37`, `fixtures/learning-platform.json:516`, `src/contract/turn.ts:9` — `durationFrom: "migration"` names a task/measure, while the schema requires a quantity ID; start is absent from State, and packets omit durations, values and dependencies. Define persisted calendar anchors and selected-subject quantity bindings, expose sufficient typed context, and calculate launch from dependency sinks rather than array order. The expected arithmetic passes, but its generic data path is undefined.
[FIX] BLOCKING `CONTRACT.md:42` — Both stale checks compare the provider’s claimed revision with current state, never with the captured request revision. A request sent at revision 10 can claim 11 after a human edit and pass both checks. Bind application to the host-captured revision and active request identity; define sharing-off prose validation without requiring the provider to guess the withheld board revision.
VERDICT: REVISE
## verdict-r1

[FIX] BLOCKING CONTRACT.md:60 — `durationFrom` selects the currently accepted quantity by subject/measure, bypassing `accepted.bindings`. Accepting a replacement migration fact therefore changes the accepted schedule without a duration decision. Bind selected-option durations explicitly; fact acceptance alone must preserve the binding.
[FIX] BLOCKING src/contract/turn.ts:40 — Decoder probes accepted null-valued quantities and duration proposals with no `basedOn`; unknown fields were silently stripped. The documented checks lack complete rejection rules for these malformed replies. Require discriminated payloads, typed reference validation, and rejection of excess properties before any mutation.
VERDICT: REVISE
## Main-thread response (loop closed after 2 revise rounds)
- r0 #1–#4 and r1 #1–#2 fixed in src/contract/** + CONTRACT.md: quantity lifecycle (status/quote/supersedes), reply-local refs `p#/t#/f#` minted by the host, explicit `accepted.bindings` (per option for durationFrom tasks; only an accepted duration decision rebinds), start/deadline milestones, stale vs host-captured revision via `State.inFlight`, strict decode (excess properties = error) with discriminated unions and typed reference checks.

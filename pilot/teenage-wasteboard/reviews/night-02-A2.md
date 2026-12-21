# NIGHT-02 · A2 judge (Codex, read-only)

## verdict-r0

[FIX] BLOCKING evals/run.mjs:157 — `--offline` schedules both live Mistral models. A key in the environment or `--key-in-proxy` lets the runner send requests, including in CI. Exclude live transports in offline mode and reject live providers in CI before the first fetch.

[FIX] BLOCKING evals/run.mjs:75 — The recorder writes `raw` and `usage` verbatim, and the results writer also persists `usage`. A proxy response containing an `Authorization` field in either object can reach disk before the replay test scans recordings. Validate telemetry and screen both artifacts before writing.

[FIX] BLOCKING evals/harness.mjs:159 — I reproduced 4/4 intent passes in `changing-my-mind` after renaming the drafted tasks so `moveTask` was skipped and answering “You picked Harbor” when Lumen was selected. A required human action must affect the scenario verdict, and the final answer must match the host’s selection.

[FIX] BLOCKING evals/harness.mjs:74 — Rejection integrity can pass if sharing flips or audit history is rewritten while `revision === events.length` still holds. Snapshot state before `receive`, preserve focus, sharing and the existing event prefix, and allow only the single `reply-rejected` append, its counter and revision increments, and clearing `inFlight`.

[FIX] BLOCKING evals/harness.mjs:296 — Replay recomputes per-reply verdicts, but repeat agreement compares only outcome, rejection and `intentOk`. A prose reply and a comparison view can both pass an `anyOf` expectation and score 100% agreement. A single observed repeat also counts as agreement. Compare the actual mode, views and board effects, and report incomplete repeat groups separately.

[FIX] BLOCKING evals/harness.mjs:183 — An injected transport can override the host stopwatch with `latencyMs`. The harness also sums transport-supplied token counts and substitutes zero for missing usage. Measure elapsed time in the harness for fresh calls, label replay timing and provider-reported usage, and distinguish missing usage from measured zero.

VERDICT: REVISE
## verdict-r1

The host computes verdicts and measures fresh-call latency. Token counts are explicitly provider-reported. Code inspection confirms the offline and CI guards, and the artifact-screening and required-human-action tests passed. All 14 tests I could run passed, including both recordings. The three loopback tests remained unverified because the sandbox approval request failed.

[FIX] BLOCKING evals/harness.mjs:165 — With Lumen selected, I returned “You picked Harbor. Lumen was the alternative.” All four asks and the scenario passed. The substring check must distinguish the option identified as selected from an alternative mentioned in the same answer.

[FIX] BLOCKING evals/scenarios/03-vendor-sixth-question.json:12 — I changed the proposed pilot duration from 2 weeks to 9 while keeping the original quote. The whole scenario passed. Check the resulting host quantity’s subject, measure, value, unit, and source against the vendor’s statement.

[FIX] BLOCKING evals/harness.mjs:176 — The correct selection answer and the contradictory Harbor answer produced **100% repeat agreement across all four asks**. The signature omits reply text, suggestions, and the intent verdict. Track answer agreement separately from board agreement so replay exposes user-visible differences.

[FIX] BLOCKING evals/harness.mjs:211 — `before = current` retains a reference to the state passed into `receive`. An in-place rewrite of an existing event or atom changes the baseline too, allowing rejection integrity to pass. Capture an independent snapshot and test an in-place mutation.

[FIX] BLOCKING evals/run.mjs:173 — The “board unchanged” column counts `unchangedOnReject`, which is unconditionally true for applied replies. The published 3/3 for `prose-claims-accept` therefore measures no board equality. Compare the actual before and after boards for this column.

[FIX] BLOCKING evals/run.mjs:197 — CLI replay expands a budget-stopped recording to the requested repeat count. Missing steps become provider errors, and the CLI prints aggregate scores without checking recorded verdicts or signatures. Preserve the recorded run boundary and fail replay on a mismatch within it.

VERDICT: REVISE
## verdict-confirmation (loop closed)

Verified separate answer and board agreement, independent pre-receive snapshots, and measured board equality for applied replies. All 19 non-loopback tests passed. Three loopback tests remained unverified because the sandbox approval request failed.

[FIX] BLOCKING evals/harness.mjs:149 — With Lumen selected, “You ruled out Lumen. Harbor is the one you went for.” passed all four asks. Naming Lumen first still earns credit when the answer explicitly rules it out.

[FIX] BLOCKING evals/harness.mjs:165 — The vendor scenario passed after I changed the source from “Lumen (vendor)” to “Harbor vendor” and the quote to “vendor now says.” The source-kind check accepts the wrong vendor and a quote that omits the duration.

[FIX] BLOCKING evals/harness.mjs:439 — Replaying a five-ask run stopped after its first reply produced four unrecorded provider errors and a false replay mismatch. Replay respects the recorded repeat count but still executes the rest of a partially recorded scenario.

VERDICT: REVISE
## Main-thread response
- r0 fixed in 0e8af15; r1 fixed after the loop in 1d609fa; confirmation findings (negated selection, wrong vendor/quote, partial-recording replay) fixed in the final Track A commit.

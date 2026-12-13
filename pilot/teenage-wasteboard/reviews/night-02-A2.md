# NIGHT-02 · A2 judge (Codex, read-only)

## verdict-r0

[FIX] BLOCKING evals/run.mjs:157 — `--offline` schedules both live Mistral models. A key in the environment or `--key-in-proxy` lets the runner send requests, including in CI. Exclude live transports in offline mode and reject live providers in CI before the first fetch.

[FIX] BLOCKING evals/run.mjs:75 — The recorder writes `raw` and `usage` verbatim, and the results writer also persists `usage`. A proxy response containing an `Authorization` field in either object can reach disk before the replay test scans recordings. Validate telemetry and screen both artifacts before writing.

[FIX] BLOCKING evals/harness.mjs:159 — I reproduced 4/4 intent passes in `changing-my-mind` after renaming the drafted tasks so `moveTask` was skipped and answering “You picked Harbor” when Lumen was selected. A required human action must affect the scenario verdict, and the final answer must match the host’s selection.

[FIX] BLOCKING evals/harness.mjs:74 — Rejection integrity can pass if sharing flips or audit history is rewritten while `revision === events.length` still holds. Snapshot state before `receive`, preserve focus, sharing and the existing event prefix, and allow only the single `reply-rejected` append, its counter and revision increments, and clearing `inFlight`.

[FIX] BLOCKING evals/harness.mjs:296 — Replay recomputes per-reply verdicts, but repeat agreement compares only outcome, rejection and `intentOk`. A prose reply and a comparison view can both pass an `anyOf` expectation and score 100% agreement. A single observed repeat also counts as agreement. Compare the actual mode, views and board effects, and report incomplete repeat groups separately.

[FIX] BLOCKING evals/harness.mjs:183 — An injected transport can override the host stopwatch with `latencyMs`. The harness also sums transport-supplied token counts and substitutes zero for missing usage. Measure elapsed time in the harness for fresh calls, label replay timing and provider-reported usage, and distinguish missing usage from measured zero.

VERDICT: REVISE
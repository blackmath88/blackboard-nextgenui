# NIGHT-02 · A0/A1 judge (Codex, read-only)

## verdict-r0

[FIX] BLOCKING proxy/adapter.mjs:65 — Plain mode returns `{}` after one call because it parses as JSON. The host then rejects it for missing fields, but the model never receives the required decode error. Run strict reply decoding before deciding whether to spend the single plain repair, and keep the host checks on the final reply.

[FIX] BLOCKING proxy/reply-schema.ts:5 — The exported value wraps the schema under `schema`. Passing it directly as a tool’s parameters leaves the reply unconstrained. Even the inner schema allows extra properties and omits the ID patterns that the host enforces. Export a provider-ready schema and test its constraints against the strict decoder.

[FIX] BLOCKING proxy/adapter.mjs:94 — `redact()` leaves the credential visible in a serialized `Authorization` header with a bare value and in an `Authorization: Basic …` header. Both cases reproduced with a synthetic credential. Redact the entire header value regardless of quoting or authentication scheme.

[FIX] BLOCKING proxy/adapter.mjs:84 — An adapter error’s message is copied verbatim, and an unexpected error is rethrown unchanged. An upstream diagnostic containing credentials can therefore escape the adapter boundary. Return a fixed public message per failure kind and sanitize diagnostic text before logging.

[FIX] BLOCKING proxy/adapter.mjs:75 — If both plain attempts return malformed JSON, the error carries their combined token usage but drops the attempt count. A caller accounting from the adapter result cannot distinguish this two-call failure from a one-call failure. Include `attempts` on terminal errors as well as successes.

[FIX] BLOCKING src/ui/view.ts:439 — The footer hardcodes “mock provider” even when the URL selects a live model. Render the display label already supplied in `m.ui.provider` so the UI reports the active provider accurately.

VERDICT: REVISE
## verdict-r1

I found no path around strict decode and host checks before a model reply changes the board, and no engine or UI branch on provider identity. The footer uses the selected provider label. The plain repair, two-attempt malformed error, and previously reported Basic and bare-header cases are fixed. HTTP clients receive fixed error text.

Twenty focused tests passed. The sandbox blocked the loopback integration tests, and the approval request to run them failed. The fixture and eval artifact scan found no credential markers.

[FIX] BLOCKING proxy/server.mjs:165 — A successful upstream reply is forwarded verbatim. If the upstream echoes the configured key in reply text, the browser receives it and the live eval recorder writes it to disk. Reject replies containing a configured secret before sending the success envelope.

[FIX] BLOCKING proxy/adapters/chat.mjs:86 — The diagnostic is truncated before `scrub()` checks for the full key. A key crossing the 160-character cutoff can leave its prefix in the proxy log. Scrub the complete message before truncating it.

[FIX] BLOCKING proxy/budget.mjs:47 — Reservation increments only the call count. Concurrent requests can all pass the same remaining token balance, and a restart after dispatch loses unsettled usage. Persist a conservative token reservation before dispatch, bound the upstream request to that allowance, and reconcile reported usage afterward.

[FIX] BLOCKING proxy/budget.mjs:32 — The promise queue is local to one proxy instance. Two processes sharing `judge/budget.json` can both read the last available call and both reserve it. Atomic rename protects the file contents, but the read, cap check, and update need a shared lock or transaction.

[FIX] BLOCKING proxy/budget.mjs:15 — Missing, negative, or wrongly typed counter fields silently become zero. A persisted `{}` therefore reopens the entire budget after restart. Validate the complete counter and refuse reservations when an existing file is invalid.

[FIX] BLOCKING proxy/reply.schema.json:94 — The provider schema accepts two-character fact text, quotes, and proposal labels where the host requires three characters. It also accepts a one-character `sourceWho` where the host requires two. The schema drift test passes because it compares two outputs of the same generator. Correct the generated minima and test boundary values against the strict decoder.

VERDICT: REVISE
## verdict-r2

I found no path from a model reply to a board mutation that skips strict decode or host checks, and no provider or model name in `src/engine/`. Commit `63e4b35` matches CONTRACT.md §5.2. A forged `requestId` on the current ticket is rejected as `stale` at the identity check. A cancelled or superseded ticket is dropped silently.

The r1 schema minima are fixed. The engine, turn, mock, adapter, and schema suites passed 82 tests. The sandbox blocked loopback, and the approval request failed, so I could not verify the live proxy and browser integration end to end.

[FIX] BLOCKING proxy/server.mjs:91 — Dividing input bytes by three can undercount prompt tokens. `max_tokens` bounds only output, so a dispatched call can cross the hard cap before settlement. If usage is missing or the process restarts after dispatch, the underestimate persists. Reserve an upper bound covering the full prompt and output before dispatch.

[FIX] BLOCKING proxy/budget.mjs:63 — Lock age does not establish that the owner has exited. A paused writer can resume after another process has replaced its lock, overwrite a newer counter, and unlink the replacement lock in `finally`. Use a cross-process lock or transaction that preserves ownership through the counter update.

[FIX] BLOCKING proxy/budget.mjs:32 — Counter validation accepts `tokens < input + output`. A persisted counter can therefore report that the entire token allowance was consumed while `tokens` is zero. The next reservation uses zero and reopens the allowance. Reject inconsistent counters before dispatch.

[FIX] BLOCKING proxy/server.mjs:54 — Both adapters accept any nonempty key, but the reply filter and diagnostic scrubber ignore keys shorter than four characters. An echoed short key can reach the browser, logs, and recordings. Apply the same credential-length rule at configuration and at every disclosure boundary.

[FIX] BLOCKING proxy/adapters/chat.mjs:91 — The diagnostic is scrubbed before truncation using only the active adapter’s key. If it contains the other configured key across the cutoff, the proxy logger receives only a prefix and cannot redact it by full-value matching. Scrub all configured keys before truncating, or log only the upstream status.

[FIX] BLOCKING evals/run.mjs:59 — The eval process reads both credential values for artifact screening and separately reads the Mistral key at line 35 for readiness. NIGHT-02 §1 grants credential access only to the proxy process. Use `/health` for readiness and keep exact-value screening inside the proxy before replies leave it.

VERDICT: REVISE
## verdict-confirmation (loop closed)

Five of six r2 findings are fixed in `1d609fa`. Each dispatch now reserves prompt bytes, framing, and maximum output. Inconsistent counters fail closed. Both adapters enforce the same credential minimum. Upstream HTTP error bodies stay out of diagnostics. The eval runner uses `/health` and reads no credential values.

All 19 adapter, schema, and mock tests passed. The approval request for the loopback proxy tests failed, so I verified those paths by inspection.

[FIX] BLOCKING proxy/budget.mjs:121 — Lock ownership can change between `guard()` and the counter rename. A paused writer can resume after another process takes the stale lock and reserves the last call. Both reservations can then succeed while the counter records only one. The ownership test replaces the lock before `guard()`, so it misses this window.

VERDICT: REVISE
## Main-thread response
- r0 fixed in e33497a; r1 fixed in 71f8bfb (schema minima) and 0e8af15; r2 fixed after the loop in 1d609fa (leakage, budget, authority); confirmation lock race fixed in the final Track A commit (break only a dead owner's lock).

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
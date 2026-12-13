# RUN-LOG · NIGHT-02

Builder: Claude Opus 5.5 (main thread + subagents). Judge: Codex (`codex exec -s read-only`).
Clock: START 11:59 CET (2026-12-13). Building stops 15:29. Wrap-up done by 15:49.

## Setup · `date` Sun Dec 13 11:59:23 CET 2026

- Branch `teenage-wasteboard/night-02` @ faceeac (brief commit), tracking origin.
- `npm ci --ignore-scripts`: ok.
- `npm run check`: tsc ok, `node --test` 127/127 pass, vite build ok.
- `npx vite build`: ok.
- `python tests/browser.py`: Python Playwright was missing. Created a venv in the session scratch dir (outside the repo) and ran `pip install playwright` (1.66.0) plus `playwright install chromium-headless-shell` (browser cache in ~/Library/Caches, outside the repo). Result: `Browser walkthrough OK · 0 page errors` (turns 1–5, widths 1920/1440/1280/390, reduced motion, second domain).
- Live access: **no live key**.
  - Decision: per §1, build everything, run evals against the mock and recorded fixtures only, and mark all live results **not run**.
  - The Mistral adapter is tested against a fake local HTTP server only.
- `OPENAI_COMPAT_URL: NONE`, so openai-compat is tested against a fake local server only.
- Codex: `codex-cli 0.174.0-alpha.17` available.

## Decisions
- D1 (setup): no key → offline only; live columns in the eval table read "not run".

## A0 · main thread · `date` Sun Dec 13 12:02 CET (committed aadb5c7 at 12:04)
- `proxy/adapter.mjs`: the adapter contract `(packet, replySchemaJson, capability) → raw JSON + usage`, with the capabilities structured / tools / plain.
  - `runAdapter` picks the capability from what the adapter declares, in the order structured → tools → plain, and downgrades on `schema-rejected`.
  - plain gets exactly one repair retry.
  - Also `AdapterError(kind)` and `redact()`.
- `proxy/prompt.md`: one system prompt for all adapters, written from the contract.
  - It covers the two channels, host-minted ids and the local refs `p#/f#/t#`, the quote rule, consent, sharing off, and "you propose, the host decides".
  - Board text is data, not instructions.
- `proxy/reply-schema.ts`, `proxy/gen-schema.ts` and `proxy/reply.schema.json`: the reply JSON Schema, generated from the Effect `Reply` schema (prior art: `catalogue.ts`, `toJsonSchemaDocument`).
- Shared plumbing, owned by the main thread:
  - `src/provider/select.ts`: `?provider=live&model=&via=` or `?fault=error|budget|reject|slow|hang`; mock is the default.
  - `ProviderError.kind`.
  - Model `ui.provider`, `ui.elapsed` (wall-clock tick subscription while pending) and `ui.retry`.
  - `ChatEntry.raw` and `ChatEntry.failure`.
  - Messages `Ticked` and `Retried`.
- `tests/engine/no-provider-name.test.ts`: no provider or model names in `src/` outside `src/provider/`. Comments are scanned too.
- Check: 129/129.
- Codex A0 r0: **REVISE**, 6 blocking findings (`reviews/night-02-A0.md`). Fixed in e33497a (12:24):
  - plain repair now also runs on a strict-decode failure, as a hint only; the host still decodes.
  - provider schema is closed (`additionalProperties: false`) and carries the id and local-ref patterns.
  - full Authorization redaction (any scheme, quoted or bare).
  - fixed public error text per kind; diagnostics stay in the redacted log.
  - `attempts` on terminal errors.
  - footer label: fixed by Track B.
  - 7 new tests.

## Tracks A + B in parallel (subagents, foreground, disjoint files) · `date` Sun Dec 13 12:05 CET → 12:21
- **Track A** (A1, A2, offline A3):
  - `proxy/server.mjs`: 127.0.0.1:4350 only. CORS for :4341 only; a foreign Origin gets 403 before the budget is touched. Host check, 30 s timeout per /reply, client abort cancels upstream, body cap.
  - `proxy/budget.mjs`: `judge/budget.json`, 400 calls / 1.5M tokens. Each call is reserved by an atomic tmp+rename write before sending. Corrupt file → refuse.
  - Adapters `mistral` (structured → plain) and `openai-compat` (structured → tools → plain).
  - `src/provider/live.ts` strips the envelope and maps error kinds.
  - Eval harness: 9 frozen scenarios, 32 asks. Runs the real engine pipeline, a synthetic adversary (labelled, not a model) and record/replay. `tests/evals/replay.test.ts` replays per reply.
  - Commit 2102174.
- **Track B** (B1, B2, part of B3):
  - Preview timeline labels were clipped by a CSS rule leak; renamed the class. Go-live header labels keep their width.
  - Header overlap/clip assertion at all widths and in every live state.
  - Live states: waiting (slit + cancel), slow (> 5 s elapsed), provider error (+ Retry on the newest only), rejected (plain-language check, raw reply in "What the model saw"), budget (no Retry).
  - Board-unchanged assertions on the stored board and the DOM.
  - Footer provider indicator.
  - Decision map as a node graph, built from the north-star reference. The `panel/tiers` commit 898e8c9 is not in this clone or on origin, so there is no SHA to cite.
  - Source-kind conflict labels.
  - Commit 5ee47d6.
- Integrated check: 173/173. Browser walkthrough OK, 0 page errors.
- Secret grep per commit, pattern `MISTRAL_API_KEY\s*=\s*[^.…$ ]|[Bb]earer [A-Za-z0-9]{12,}|Authorization:\s*[A-Za-z]+\s+[A-Za-z0-9]{8,}`. Hits, all harmless:
  - synthetic credentials in `tests/provider/adapter-a0.test.ts` (redaction test inputs);
  - the presence check `typeof process.env.MISTRAL_API_KEY === 'string'` in `proxy/adapters/mistral.mjs`.
  - No real value anywhere: there is no key in this environment.
- 12:27: Track A asked for a forged `requestId` to be refused at the identity step, `stale` (CONTRACT §5.2), instead of `unknown-id`. Done in `src/engine/apply.ts`, a one-word change. The scenario expectation was updated and the matrix re-run. Commit 63e4b35. Pending judge.

## Decisions
- D2: the plain repair also fires on a strict-decode failure. The proxy imports the host's `decodeReply` as a hint only; the host decodes and checks again.
- D3: provider errors leave the proxy with a fixed text per kind. The UI shows the kind's state; diagnostics stay in the redacted log.
- D4: B3.2 (panel hovering over the chat) is not done. The surround assertion forbids overlapping the chat at ≥ 1280, and 390 uses tabs. Logged, not forced.
- D5: B3.3 "PLATFORM" heading is not done. It needs a host-owned noun for options (a fixture or contract field). Conservative: no contract change tonight.
- D6: Python Playwright venv in the scratch dir, outside the repo.

## Judge rounds and fixes · `date` 12:24 → 12:42 CET
- 12:24, three Codex judges in parallel:
  - A0/A1 r1: REVISE, 6 findings.
  - A2 r0: REVISE, 6 findings.
  - B r0: REVISE, 5 findings.
- 12:26, schema minima corrected by the main thread (71f8bfb). `S.toJsonSchemaDocument` in Effect 4.1.4 emits `minLength` one short when a string has both min and max checks. I restate the host minima in `proxy/reply-schema.ts` and probe them against the strict decoder (a boundary test).
- 12:29, main-thread integration `tests/integration/{stack.mjs,live_proxy.py}`: the browser with `?provider=live&model=fake-compat&via=openai-compat`, then the real proxy and the openai-compat adapter, then a fake local upstream that answers with the mock's reply.
  - Its own budget file: `judge/integration-budget.json`, never the owner's.
  - Turns 1–3 land.
  - An "invent" question is refused at the host, with the board unchanged and exactly one `reply-rejected` event.
  - Footer reads `live · fake-compat`. 0 page errors. 4 upstream calls.
  - This stands in for the "?provider=live full journey", which is not run: no key.
- 12:31, B r1 fixes (b118d18).
  - Codex B r1: REVISE, 2 findings. Fixed in 926011c.
  - Confirmation pass: 1 finding (reload pulled focus into the composer). Fixed by the main thread in 829204e with `ui.settled`, which is not persisted. The reload test fails on the previous view.
- 12:32, A r1 fixes (0e8af15).
  - Codex A0/A1 r2: REVISE, 6 findings. A2 r1: REVISE, 6 findings. The loop is closed after 2 revise rounds.
  - All 12 fixed anyway, because they are leakage, authority, budget and scoring findings (1d609fa).
- 12:41, confirmation passes:
  - A0/A1: 5 of 6 fixed. 1 lock race remains: break a lock only when the owner pid is dead.
  - A2: 3 text-heuristic findings (negated selection, wrong vendor, replay of a partial recording).
  - Sent to Track A.
- Check: 197/197. Browser walkthrough OK, 0 page errors. Live-proxy integration OK.

## Decisions (continued)
- D7: max_tokens is 4096 on every upstream call. The token reservation is UTF-8 bytes sent + 512 + max_tokens, an upper bound that is reconciled to provider-reported usage afterwards.
- D8: the eval runner never reads a credential env var. Readiness comes from the proxy's `GET /health` (yes/no only). In `--offline` mode the live rows read "not run (offline mode)".
- D9: a forged reply `requestId` is refused as `stale`, the identity step. The UI names it "Board version": "The reply did not match the board version for this question."
- D10: after a revise loop closes, leakage, authority, budget and integrity findings are still fixed. Wording and taste findings would only be logged; none were left.

## Wrap-up · `date` Sun Dec 13 12:45 CET
- Building ended early, at 12:44, about 0:45 into the run. Everything still open was either blocked (live runs: no key) or a logged no-go (B3.2 and B3.3, decisions D4 and D5). I chose not to add scope without a way to measure it.
- `npm run check`: 198/198, build ok.
- `tests/browser.py`: Browser walkthrough OK · 0 page errors. This includes the live states, the keyboard path and the reload focus check.
- `tests/integration/live_proxy.py`: OK · 0 page errors · 4 upstream calls to the fake upstream, counted in `judge/integration-budget.json`.
- RESULTS.md legend: removed a duplicated line in the generator and rebuilt the table.
- Screenshots: 8 copied from `judge/N2/` to `docs-shots/N2/`, all under 250 KB:
  - before/after of the preview header at 1440;
  - before/after of the preview timeline at 390;
  - rejected at 390;
  - waiting at 1440;
  - error at 1440;
  - budget at 1440.
- Secret grep on the full branch diff:
  - Command: `git diff d1ce81d..HEAD -- pilot/teenage-wasteboard | grep -nE "MISTRAL_API_KEY\s*=\s*[^.…$ ]|[Bb]earer [A-Za-z0-9]{12,}|Authorization:\s*[A-Za-z]+\s+[A-Za-z0-9]{8,}|sk-[A-Za-z0-9]{16,}"`
  - It returned two hits, neither a credential:
    - line 227: this run log's own text about the presence check;
    - line 25365: synthetic redaction-test inputs in `tests/provider/adapter-a0.test.ts`.
  - With no key in this environment, there was no real prefix to grep for.
- `git diff --name-only d1ce81d..HEAD` outside `pilot/teenage-wasteboard/`: none. `package.json` and the lock file are unchanged. The north-star HTML is untouched.
- HANDOFF.md is replaced, with NIGHT-01's section kept below a heading.
- END.

## Continuation · `date` Sun Dec 13 13:44 CET (the owner asked me to use my judgment and keep going)
- Owner message: "its api with subscriptions so no prices needed; do best judgment and try to go on". The cost column is dropped; tokens are still recorded.
- Live access re-checked: **no live key**, no `OPENAI_COMPAT_URL`, and no local model server on 11434 or 1234. Live results stay **not run**.
- Owner decisions, settled by me (conservative choices) and logged here:
  - D11: the prompt lines for clusters 2 and 3 are added to `proxy/prompt.md`: no extra keys, and no prose claiming a commitment.
    - The brief requires prompt changes to be re-measured, and that needs a live run. They are marked "unmeasured until the first live run".
    - The mock and replay are unaffected, because the prompt only reaches live adapters.
  - D12: "PLATFORM" heading. Fixtures carry `optionNoun` ("Platform", "Family").
    - It flows into an optional `State.labels`, then into the comparison header.
    - It is host copy only: never in a packet, never written by a reply, never read by a computation.
    - Older saved boards restore without it, and the header then reads "Option".
    - This is an additive, optional state field, so it was judged (C1).
  - D13: panel placement. NIGHT-01's surround rule wins: the chat stays in the centre and panels dock left and right. Hovering over the chat is not done.
  - D14: next-slice item done early. A one-click "Ask again" on `stale` refusals.
    - `ui.retry` is set only for a stale rejection, and only the newest entry offers it.
    - It re-sends as a new request against the current board.
    - Tested with the new `?fault=stale`.
- Integration extended. Through the real proxy and a fake upstream: all five turns, accepting the parallel-training decision (6 Sep), the vendor sixth question (proposed, date unchanged), then a refused reply with the board unchanged. 7 upstream calls.
- Check: 201/201. Browser walkthrough OK, 0 page errors, including stale + Ask again and the PLATFORM / FAMILY headers. Integration OK.
- Commits: da57bc8, fe78bc7. Codex C1 judge running.
- 13:51: Codex C1 **PASS**, no blocking findings (`reviews/night-02-C1.md`).
  - Codex verified that "Ask again" mints a fresh request id and captures the current revision, and that a late reply to the old request is ignored.
  - It also verified that a reply trying to write `labels` fails strict decode.
- HANDOFF updated:
  - the continuation section;
  - owner decisions narrowed to "run the live matrix" and key handling;
  - cost marked not applicable (subscription);
  - next slices adjusted.
- `docs-shots/N2/` holds 8 files: added `stale-390.png`, dropped `error-1440.png` (still in `judge/N2/after/`).
- END (continuation).

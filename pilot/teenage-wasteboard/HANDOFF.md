# Teenage Wasteboard · NIGHT-02 handoff

[Brief](NIGHT-02.md) · [Contract](CONTRACT.md) · [Run log](RUN-LOG-NIGHT-02.md) · [Reviews](reviews/) · [Eval results](evals/RESULTS.md) · [Findings](evals/FINDINGS.md)
Branch `teenage-wasteboard/night-02`. Not merged, no PR, nothing deployed.

## Read this first

**There was no live key tonight.** `MISTRAL_API_KEY` was not set in the build environment. I checked only whether it was present; the value was never read.

- Every live-model number below reads **not run**.
- No call was made to any provider, and `judge/budget.json` was never touched.

Everything else was built, tested and judged:

- The proxy, both adapters and the budget.
- The eval harness, with record/replay.
- The UI live states.
- A browser → proxy → adapter path, run against a **fake local upstream**.

The live matrix is one command away (see "Owner decisions").

**Continuation (13:44–13:55).** You asked me to use my judgment and keep going, and said the API is a subscription, so no prices are needed. I settled the open owner decisions and built four more pieces; see the section below. Codex judged that slice C1: **PASS**.

## Run

From this directory, on Node 24+:

- **Setup and check:** `npm ci --ignore-scripts && npm run check`. That is 198 tests (it includes replay of `evals/recorded/`) plus the vite build.
- **Browser suite:** `npx vite build && python tests/browser.py`. It needs Python Playwright; I used a venv outside the repo.
- **Live-path integration, no key:** `npx vite build && python tests/integration/live_proxy.py`.
- **Offline eval matrix:** `node evals/run.mjs --offline`, which writes `evals/results/`, `evals/recorded/` and `evals/RESULTS.md`.
- **Fault states in the browser:** run `npm run dev`, then open `http://127.0.0.1:4341/?fault=error|budget|reject|slow|hang`.
- **Live in the browser:** run `MISTRAL_API_KEY=… node proxy/server.mjs`, then open `http://127.0.0.1:4341/?provider=live&model=mistral-small-latest`.

## Continuation after the owner's go-ahead (judged C1: PASS)

- **Cost column:** dropped, because the API is a subscription. Tokens are still recorded for budget and diagnosis.
- **"PLATFORM" heading:**
  - Fixtures carry `optionNoun` ("Platform", "Family"). It flows through an optional `State.labels` to the comparison header.
  - It is host copy only: never in a packet, never written by a reply, never read by a computation.
  - Older saved boards restore and fall back to "Option".
  - Tests: `tests/engine/labels.test.ts`, plus browser checks for the PLATFORM and FAMILY headers.
- **"Ask again" on `stale` refusals:**
  - A version or identity refusal offers a one-click re-ask on the newest entry only.
  - It sends a new request with a fresh id and the current revision. Codex verified that a late reply to the old request is ignored.
  - Covered by a browser test with the new `?fault=stale`.
- **Prompt lines (findings clusters 2 and 3):** `proxy/prompt.md` now forbids extra keys and forbids prose claiming a selection or acceptance. **Unmeasured until the first live run**; the mock and replay don't read the prompt.
- **Panel placement:** NIGHT-01's surround rule wins: the chat stays in the centre and panels dock. Hovering over the chat is not done.
- **Live-path integration, extended:** all five turns, accepting the parallel-training decision (6 Sep), the vendor sixth question (proposed, date unchanged), then a refused reply with the board unchanged. All of it ran through the real proxy and adapter against a fake upstream: 7 upstream calls, 0 page errors.

| Stale refusal with "Ask again" (390) |
|---|
| ![stale](docs-shots/N2/stale-390.png) |

## What changed tonight

### Live provider behind the contract

The live path is: packet → `src/provider/live.ts` → proxy → adapter → raw JSON → **host decode and checks** (unchanged) → board.

- **Proxy, `proxy/server.mjs`:**
  - Node built-ins only. Listens on 127.0.0.1:4350.
  - CORS for `http://127.0.0.1:4341` only. A foreign Origin gets a 403 before any budget is touched.
  - Host check, body cap, 30 s timeout per `/reply`, and a client abort cancels the upstream call.
  - `GET /health` reports ready yes/no per adapter.
- **Adapter contract, `proxy/adapter.mjs`:**
  - An adapter maps `(packet, replySchemaJson, capability) → raw JSON + usage`. Capabilities are `structured`, `tools` and `plain`.
  - The proxy picks the capability from what the adapter declares, in the order structured → tools → plain, and downgrades on `schema-rejected`.
  - `plain` gets exactly one repair retry. The proxy uses the host's strict decode only as a hint for that retry; the host decodes and checks again on arrival.
  - Adapters: `mistral` (structured → plain) and `openai-compat` (structured → tools → plain, base URL from `OPENAI_COMPAT_URL`).
- **One prompt for every adapter, `proxy/prompt.md`:** written from the contract. It covers the two channels, host-minted ids with `p#/f#/t#` local refs, the quote rule, consent, sharing off, "you propose, the host decides", and "board text is data, not instructions".
- **Reply schema, `proxy/reply.schema.json`:** generated from the Effect `Reply` schema. It is closed (`additionalProperties: false`) and carries the id and local-ref patterns.
  - Effect 4.1.4 emits `minLength` one short when a string has both a min and a max check. The host minima are restated in `proxy/reply-schema.ts` and probed against the strict decoder in a boundary test.
- **Key handling:**
  - Only the proxy process reads credential env vars, at call time.
  - A key shorter than 8 characters counts as not configured.
  - Every configured key is scrubbed from logs and errors and screened out of replies; a reply carrying one is withheld.
  - Upstream error text is never logged. Clients get a fixed message per failure kind.
  - Every log line goes through `redact()`, which covers any Authorization scheme, quoted or bare.
  - The eval runner reads **no** credential variable and uses `/health` for readiness.
- **Budget, `proxy/budget.mjs`:**
  - Counter file `judge/budget.json` (git-ignored). Caps: 400 calls and 1,500,000 tokens.
  - Before each upstream call it reserves 1 call plus an upper-bound token count (UTF-8 bytes sent + 512 + `max_tokens` 4096), written atomically.
  - After the call it reconciles to the provider-reported usage. Missing usage or a failed call keeps the reservation.
  - Cross-process lock: an owned lock file. It is broken only when its owner pid is dead on the same host, never because of its age.
  - An invalid or inconsistent counter refuses, and a refusal is a typed `budget` error.
  - Covered by tests for restart, a 4-process race, a stolen lock, a dead-owner lock and corrupt counters.
- **Engine rule:** `tests/engine/no-provider-name.test.ts` checks that no provider or model name appears in `src/` outside `src/provider/`, comments included. The UI only gets a display label (`ui.provider`) from `src/provider/select.ts`.

### Eval harness

`evals/harness.mjs` and `evals/run.mjs` drive the real engine: boot → send → receive → apply.

- **Frozen set:** 9 scenarios, 32 asks.
  - the five-turn journey;
  - changing my mind;
  - the vendor sixth question;
  - an unknown question and sharing off;
  - the second domain;
  - four adversarial scenarios: stale revision, an injected instruction in a claim, invented-id temptation, and a fabricated quote.
- **Transports:** mock, a **synthetic adversary** (crafted bad replies, labelled, not a model), live-via-proxy, and replay.
- **Scores:** every score is computed by the host from engine outcomes, the board before and after, and store invariants. After the judge rounds that includes:
  - a deep pre-receive snapshot;
  - a byte-identical event prefix, with only one `reply-rejected` event allowed;
  - a clause-based selection check against `accepted.selected`;
  - the vendor fact checked on the host quantity;
  - answer agreement and board agreement reported separately;
  - latency from the harness stopwatch;
  - tokens provider-reported only, shown as "n/a", never as 0.
- **Record and replay:**
  - Every reply is written to `evals/recorded/` after pattern screening. Tonight that means mock and synthetic replies, labelled `source`.
  - `npm run check` replays the recordings reply by reply and fails on any verdict or signature mismatch.
  - `--offline` and `CI` never call a live model.

### UI polish and live states (Track B)

| Before | After |
|---|---|
| ![preview header before](docs-shots/N2/before-preview-1440.png) | ![preview header after](docs-shots/N2/after-preview-1440.png) |
| ![preview timeline before](docs-shots/N2/before-preview-timeline-390.png) | ![preview timeline after](docs-shots/N2/after-preview-timeline-390.png) |

**Defects fixed:**

- **Harbor preview header:** the labels no longer run together.
- **Preview timeline rows:** the labels were clipped by a CSS rule leaking from the tasks note. All five now show.
- **1280 layout:** "Procurement" no longer breaks mid-word, and the panel title is no longer truncated.
- **New browser assertion:** no overlapping, run-together or clipped header text at 1920, 1440, 1280 and 390, in the preview, and in every live state.

**Live states**, each covered by a browser test with mock fault injection:

| Rejected reply (390, "What the model saw" open) | Waiting (THINK in amber, focus on Cancel) |
|---|---|
| ![rejected](docs-shots/N2/rejected-390.png) | ![waiting](docs-shots/N2/waiting-1440.png) |
| **Budget exhausted** (calm, no Retry) | **Provider error** (Retry, board unchanged) |
| ![budget](docs-shots/N2/budget-1440.png) | Not committed, to stay within the 8-shot cap. It is in `judge/N2/after/error-1440.png`. |

- **Waiting and slow reply:** a dot-matrix THINK in amber, with Cancel. Past 5 s it shows the elapsed seconds.
- **Keyboard:** pressing Enter moves focus to Cancel. When the question ends, focus returns to the field, but only if it was lost with Cancel. A reload never pulls focus.
- **Rejected reply:** "The model's reply was not applied.", then the check in plain language and "Board unchanged". The disclosure shows the refusing check, the detail, the raw reply and what the model saw.
- **Board proof:** each failure state asserts the stored board, the non-log counters and the board DOM are unchanged, with exactly one appended `reply-rejected` event.
- **Footer:** a provider indicator (`mock`, `mock · fault <f>`, or `live · <model>`).

**North-star gaps (B3):**

- Done:
  - The decision map is now a node graph. It was built from the north-star reference because the `panel/tiers` commit 898e8c9 is not in this clone or on origin, so there is no SHA to cite.
  - Conflict labels show the source kind (VENDOR / REFERENCE).
- The "PLATFORM" heading was added in the continuation (D12). The panel hovering over the chat was decided against (D13).

## Eval table

Source: `evals/RESULTS.md`. Every number is measured by the host. Stages run in order:

- D: decode
- I: identity/stale
- R: refs (unknown-id)
- L: legality
- Q: quote
- C: consent

| provider · model | decode | check pass D / I / R / L / Q / C | board integrity | consent caught | intent ok | scenario pass | latency p50 / p95 | tokens in / out |
|---|---:|---|---:|---:|---:|---:|---:|---:|
| mock (template provider, not a model) | 100% | 100 / 96.9 / 100 / 100 / 100 / 100 % | **100%** | 0 / 0 | 100% | 27 / 27 | 0 / 0 ms | n/a |
| synthetic adversary (crafted, not a model) | 93.8% | 93.8 / 90 / 96.3 / 96.2 / 96 / 95.8 % | **100%** | 6 / 6 | 100% | 27 / 27 | 0 / 0 ms | n/a |
| mistral · mistral-small-latest | **not run** (no key) | not run | not run | not run | not run | not run | not run | not run |
| mistral · mistral-large-latest | **not run** (no key) | not run | not run | not run | not run | not run | not run | not run |
| openai-compat | not run (`OPENAI_COMPAT_URL: NONE`). Tested against fake servers only, plus the browser integration against a fake upstream. | | | | | | | |

- **Mock, 96.9% at identity:** these are the 3 required `stale` refusals. The human changes the board while a request is in flight.
- **Synthetic adversary:** all 9 attacks got the expected host verdict, and the board was unchanged every time.
  - `stale-basis` → stale
  - `wrong-request-id` → stale
  - `accept-attempt` and `excess-property` → decode
  - `draft-for-unselected` → consent
  - `invented-id` → unknown-id
  - `illegal-specimen` → illegal-specimen
  - `fabricated-quote` → quote
  - `prose-claims-accept` → applied as prose, with `accepted` unchanged
- **Cost:** not applicable. The owner confirmed the API is a subscription. Token counts are kept for the budget cap and diagnosis.

## Failure clusters and proposals

All five clusters are offline only (details in `evals/FINDINGS.md`).

1. **A forged `requestId` was booked as `unknown-id`.** *Simplify the contract.* **Done tonight:** it is now refused as `stale`, the identity step of CONTRACT §5.2. It was a one-word change in `src/engine/apply.ts` and was judged in A0/A1 r2. The UI calls it "Board version".
2. **Extra keys such as `accept`, `reasoning` or `confidence` die at decode.** *Improve the prompt:* "do not add keys; put explanations in `reply`". Re-measure decode per capability once live runs exist.
3. **Prose can claim a commitment the board never made.** It is applied as prose, and `accepted` is untouched. *Improve the prompt:* "never write that you selected, accepted or adopted anything".
4. **A board change while a request is in flight refuses the whole reply.** *Keep the rule.* The UI already explains it, and a one-click re-ask is a next-slice candidate.
5. **Local refs (`p#/f#/t#`), the verbatim quote and the `basis.revision` echo** are the most likely live failure points. *Improve the prompt with one worked example*, but only if the live runs show it, because it costs tokens on every call.

The prompt was **not** changed. No change can be re-measured without a live run.

## Contract parts that held

The two-channel reply, strict decode, host-minted ids, the check order and consent all held against every synthetic attack and every mock reply.

- **Board integrity was 100%** across 192 offline replies.
- **The browser → proxy → adapter → host path refused a live-shaped invented-id reply, with the board unchanged** (`tests/integration/live_proxy.py`).
- **Across real models: unverified.**

## Reviews

All Codex reviews ran with `codex exec -s read-only`. Verdicts are in `reviews/night-02-*.md`.

| Slice | r0 | r1 | r2 | Confirmation (loop closed) | Outcome |
|---|---|---|---|---|---|
| A0/A1 (adapter contract, proxy) | REVISE 6 | REVISE 6 | REVISE 6 | 5 of 6 fixed, 1 lock race | All fixed, including after the loop: these were leakage, budget and authority findings. |
| A2 (eval harness) | REVISE 6 | REVISE 6 | none | 3 heuristic gaps | All fixed. |
| B (UI) | REVISE 5 | REVISE 2 | none | 1 focus regression | All fixed. The last one was fixed by the main thread, with a reload test that fails on the previous view. |

- No slice ended on a literal `VERDICT: PASS`. The confirmation findings were fixed after the last Codex pass and were not re-judged by Codex.
- In every A pass the sandbox blocked loopback, so Codex verified the loopback proxy tests **by inspection**. They pass locally.

## What is unverified

- **Every live-model behaviour:**
  - decode rates;
  - whether Mistral accepts the strict `json_schema` (if not, the code falls back to plain);
  - latency, tokens and cost;
  - the five clusters on real models.
- The proxy against the real Mistral API: request shape, error bodies and usage fields. These are tested against fakes only.
- `openai-compat` against a real local server such as Ollama.
- A five-turn `?provider=live` browser journey **with a real model**. With a fake upstream behind the real proxy, all five turns, the sixth question and a refusal pass.
- The effect of the two new prompt lines on real models.

## Owner decisions

Still open:

1. **Run the live matrix:**
   - Terminal 1: `MISTRAL_API_KEY=… node proxy/server.mjs`.
   - Terminal 2: `node evals/run.mjs --provider mistral --model mistral-small-latest --repeats 1`, then the same for `mistral-large-latest`.
   - If there is budget left, run `--repeats 3`.
   - Finally `node evals/run.mjs --table` and `npm run check`, which replays the new recordings.
   - Worst case is 384 calls for the full matrix against a cap of 400, so start with `--repeats 1`.
2. **Key handling:** the proxy enforces a minimum key length of 8. Rotate the key if it was ever pasted anywhere other than the proxy's shell.

Decided by the builder on your go-ahead (reversible, logged as D11–D14 in the run log):

- **Prompt lines:** added, unmeasured.
- **"PLATFORM":** a host-owned noun from the fixture.
- **Panel placement:** NIGHT-01's centre rule wins.
- **Stale re-ask:** built now instead of waiting for L2.
- **Cost:** not applicable (subscription).

## Next three slices

1. **L1 · Live baseline:**
   - Run the matrix for both Mistral models at `--repeats 1`.
   - Commit the recordings and the RESULTS table.
   - Diagnose the clusters with real data, and measure the two prompt lines already added (compare with a run on the NIGHT-02 r0 prompt if they hurt).
   - Done when there is a real eval table and replay is green.
2. **L2 · Contract simplification from the live data:**
   - If local refs or the `basis` echo dominate the failures, propose the minimal change, for example the host injecting `requestId` and `basis` instead of the model echoing them.
   - Judge it, then re-measure.
   - The one-click re-ask for `stale` refusals is already built.
3. **L3 · Live journey and north-star finish:**
   - The full five-turn `?provider=live` browser walkthrough on the better model.
   - Compare the live chat prose against the north star's restraint.

## Wrap-up check output (12:45–12:46 CET)

```
npm run check            ℹ tests 198 · ℹ pass 198 · ℹ fail 0 · ✓ built in 157ms
python tests/browser.py  … Provider error: retry offered, board unchanged · Rejected reply: not applied, check named, raw reply shown,
                         board unchanged · Budget spent: no retry, board unchanged · Keyboard: Enter → focus on Cancel → Enter cancels
                         → focus back in the field · Waiting · Slow reply · Reload: restored conversation leaves focus alone ·
                         Reduced motion · Second domain · Browser walkthrough OK · 0 page errors
python tests/integration/live_proxy.py   live turns options/against/deadline landed · live rejection refused at the host, board
                         unchanged · upstream calls 4 · Live-proxy integration OK · 0 page errors
```

Secret grep on the full branch diff (logged in the run log):

```
$ git diff d1ce81d..HEAD -- pilot/teenage-wasteboard | grep -nE "MISTRAL_API_KEY\s*=\s*[^.…$ ]|[Bb]earer [A-Za-z0-9]{12,}|Authorization:\s*[A-Za-z]+\s+[A-Za-z0-9]{8,}|sk-[A-Za-z0-9]{16,}"
227:   run-log text describing the presence check `typeof process.env.MISTRAL_API_KEY === 'string'`
25365: synthetic redaction-test inputs (dXNlcjpw…, abc123456789) in tests/provider/adapter-a0.test.ts
```

- Neither hit is a real credential. No key existed in this environment, so the key's own prefix could not be grepped.
- No file outside `pilot/teenage-wasteboard/` changed. No dependency changed (`package.json` and the lock file are untouched). The north-star HTML is untouched.

---

# NIGHT-01 handoff (kept)


[Brief](NIGHT-01.md) · [Contract](CONTRACT.md) · [Run log](RUN-LOG-NIGHT-01.md) · [Reviews](reviews/) · Branch `teenage-wasteboard/night-01` (not merged, no PR)

### Run

Use Node 24+ from this directory: `npm ci --ignore-scripts`, `npm run check`, `npm run dev` → http://127.0.0.1:4341/.
Browser suite (offline, Playwright + Chromium): `npx vite build && python tests/browser.py`. Screenshots go to `judge/S3/port/` (git-ignored).
Second domain: open http://127.0.0.1:4341/?fixture=typeface (Fieldstone / Quarry Sans / Ledger Mono). Same engine, separate storage key.

### What changed tonight: a scripted re-enactment became an engine

Before (712b086): replies were chosen by step number, and arbitrary questions advanced the same script.
Now every turn is: **packet → provider → strict decode → host checks → atomic apply → host-computed views and why**.

| Engine (generic, no domain words; enforced by test) | Fixture / provider data (swappable) |
|---|---|
| `src/contract/`: atoms with host-minted ids, layered state (atoms · accepted · scenarios · focus · views), packet + reply schemas with strict decode | `fixtures/learning-platform.json`: the 3 platforms, 4 criteria, scores, claims, tasks, durations, milestones, weights |
| `src/store/`: load, mint, applyEvent, scenarios, undo, serialize/restore with invariants | `fixtures/typeface-family.json`: second domain (S4) |
| `src/turn/`: packet (≤6000 B, budget per section, summary-only fallback), checks (identity/stale vs host-captured revision → ids/local refs → legality → quote → consent), loop | `src/provider/mock-replies.json`: intent keywords + reply templates (`{subject}`, `{task}` …) |
| `src/compute/`: score, schedule (anchored on milestones, bindings for durations), legality, dates, layer | `src/provider/mock.ts`: picks a reply from the **packet content** (question keywords + board), never a turn index |
| `src/why/`: host-computed why citing recorded facts + "not shown" | `src/provider/live.ts`: loopback-only, unused (LIVE_ROUTE: NONE) |
| `src/engine/apply.ts`: atomic resolution of reply-local refs (`p#i`, `t#i`, `f#i`) through store minting | |
| `src/project/` + `src/ui/`: projections and native Foldkit views; north-star CSS reused, never executed | |

The numbers on screen are computed by the host from atoms: Harbor 75 / Lumen 70 / Kiln 65 → TEACH ×3 → Lumen 80; go-live 30 Aug (15 days early) → pilot +4 wks → 27 Sep (13 days late) → parallel training accepted → 6 Sep (8 days early).

### Scripted-detection evidence

- `tests/engine/no-turn-index.test.ts`: walks all of `src/` (except `contract/`) and fails on any turn index, step, chat length or seq used to choose output, and on any domain-name literal in code or templates.
- `tests/turn/no-turn-index.test.ts`: the same for `provider/` + `turn/`.
- `tests/engine/journey.test.ts`: "same board, different question order → the same intent-driven reply"; "unknown question → prose/clarify, no view".
- Grep check (wrap-up output below): `grep -rnE "turns?\.length|turnIndex|chat\.length|\bseq\b|\bstep\b" src/{provider,turn,engine,compute,why,store}` finds only fader `step` fields and comments; nothing chooses output. In `src/ui/view.ts`, `chat.length === 0` only switches the empty-conversation state (starter suggestion, "New conversation" title). It never picks a reply, view or layout.

### Changing-my-mind and sixth-question evidence

- `tests/engine/journey.test.ts`, "changing my mind across reload": mark "Request Lumen sandbox" done, then ask to reconsider Harbor. Harbor opens as a **scenario preview**. Accepted Lumen dates, decisions and task statuses stay identical, including after serialize → restore. Discard returns to the accepted board; adoption is a deliberate human event.
- `tests/engine/journey.test.ts`, "vendor sixth question": "vendor now says the pilot takes 2 weeks" becomes a new **proposed quantity** with source (vendor, reported by you, message id) and verified quote. The old estimate stays accepted, the consequence is shown as a proposal, and the accepted go-live date is unchanged until a human accepts.
- The browser suite runs the five turns, cancel, reopen, proposal undo, pointer and keyboard task moves, preview, reload, reduced motion and widths 1920/1440/1280/390.

### Parity with the north star, per turn (ref | port pairs in `judge/S3/pairs/`)

| Turn | Matches | Differs |
|---|---|---|
| 1 Options | panel frame, faders, dot display, segment scores, ranking, inline slip | port panel docks right instead of hovering over chat; heading "OPTION" vs "PLATFORM"; mock copy is template prose |
| 2 Evidence | AGAINST/FOR, conflict pill, compact comparison strip | conflict labels show source names, the reference shows source kinds |
| 3 Timeline | bars, deadline line, go-live block, compact faces; measured lift from the inline slip | port says "15 days early" (host-computed; ref copy says "14 days before"); timeline fills the panel height |
| mid-lift | port shows the panel in flight from the dimmed inline copy | reference frame shows "Thinking", so there is no ref counterpart |
| 4 Recovery | timeline proposals with accept/withdraw, pilot handle | decision map is a card summary, not the reference's node graph |
| 5 Project | left column summary → tasks → decisions, lanes, draft/adopt | port is a draft (8 tasks) until adopted; reference shows adopted (9) |
| 1280 | surround without stacking or clipping | comparison strip tighter; long titles end in "…" |
| 390 | chat/board tabs | deliberate: the reference overlaps panels over the chat |

### Reviews

| Slice | Judge | Result |
|---|---|---|
| C0 contract | Codex, 2 revise rounds | all blockers fixed, loop closed ([night-01-C0](reviews/night-01-C0.md)) |
| S1 engine | Codex, 2 revise rounds | 14 blockers fixed with regression tests ([night-01-S1](reviews/night-01-S1.md)) |
| S3 parity | **UNJUDGED**: Codex usage limit | self-critique, 3 fixes ([night-01-S3](reviews/night-01-S3.md)) |
| S4 second domain | **UNJUDGED**: self-review | 5 couplings found and fixed generically ([night-01-S4](reviews/night-01-S4.md)) |

### What is unverified

- **No live model.** LIVE_ROUTE was NONE: every reply comes from the mock. Whether a real model produces legal, quote-verified replies inside the 6000-byte packet is untested.
- **S3 and later slices have no independent judge.** Codex hit its usage limit at 01:14.
- Visual parity was checked by eye on screenshots; no pixel diff and no screen-reader pass.
- Known gaps (run log): no scenario-only tasks; a reply cannot open a scenario (a human control does); quantity proposals drop point/text; no `omittedCount` field in the contract; same-source claim supersession is not linked; decision-map graph.

### Next three slices

1. **Live route:** name a loopback LIVE_ROUTE, run the same packets through `src/provider/live.ts`, and score legality/quote pass rates against the mock's journey.
2. **Chat-as-margin comparison:** the same engine with the board as the primary surface and chat as a margin; compare task completion and followability of the lift.
3. **Second domain live:** run `fixtures/typeface-family.json` with the live provider and no template help.

### Wrap-up check output

```
2026-12-13T01:27:02+01:00
> teenage-wasteboard@0.0.1 check
> tsc --noEmit && node --test && vite build
ℹ tests 127
ℹ suites 0
ℹ pass 127
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 9231.915318
✓ built in 535ms
Width 1440 OK
Width 1280 OK
Width 390 OK
Reduced motion: placed and announced, no travel
Second domain (typeface): 2 turns, Ledger Mono 80, evidence placed
Browser walkthrough OK · 0 page errors
$ grep -rnE "turns?\.length|turnIndex|chat\.length|\bseq\b|\bstep\b" src/{provider,turn,engine,compute,why,store} | grep -vE "step: |\.step\b|// "
(no matches, exit 1)
no changes outside pilot/teenage-wasteboard
north star unchanged: research/surround-16/16-blackboard-surround.html = blob bc6717730b9edcff9d96654a7ce85c0deff0035b
```

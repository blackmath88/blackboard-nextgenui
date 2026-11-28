# Session 02 plan: real composition through a budgeted model route

Status: **plan, waiting for owner decisions** (section 2). Nothing in this document has been run.
Base: branch `claude/generative-experience-01` at `4279278` (draft PR #18).
Prepared 2026-11-28 on bruh.

## 1. Goal

Replace the scripted director with a real model, and keep every host boundary that session 01 built.

The central question is whether a model, given only `catalogPrompt` and the bounded context packet, composes workspaces that are at least as fitting as the hand-authored fixtures. It also has to respect human edits and stay inside the catalogue. All of this has to hold at a known, capped cost.

The scripted director and the replays stay in place as the offline fallback and as the test oracle.

## 2. Decisions only the owner can make (blocking)

The runbook says that implementation access to Claude Code does not authorise application inference. So the session cannot start a live route until these are answered.

| # | Decision | Recommendation | Why |
| --- | --- | --- | --- |
| D1 | **Provider and credential** | A Claude API key in a **dedicated Console workspace** (e.g. `blackboard-dev`) that the owner creates. The owner stores the key in the macOS Keychain or in an env file outside the repo. The agent never sees, prints or commits it. | It keeps spend isolated and revocable. The Claude subscription must not be used (that would be unsupported automation). The UniBas route stays excluded. |
| D2 | **Hard spend cap** | Workspace spend limit of **USD 25** for the session, plus an in-app session cap of **USD 20** that stops calls before the workspace limit is reached. | The estimate in section 5 is about USD 10–15 for the full evaluation. The margin covers retries. |
| D3 | **Models** | Main route: **Claude Sonnet 5.5** (`claude-sonnet-5-5`). Compare it against **Claude Opus 5.5** (`claude-opus-5-5`) and **Claude Haiku 5.5** (`claude-haiku-5-5`) on the same evaluation set. | The aim is to learn which tier composes well enough. A default should be chosen on evidence, not assumed. |
| D4 | **Data handling** | Send only synthetic scenario content and the session state produced by the session (no real project data, no Knowledge Lab content). Use default API retention. | This matches session 01's synthetic-storage rule. |
| D5 | **Local model (optional)** | **Do not** use the running Ollama on `127.0.0.1:11434` unless the owner confirms that it doesn't belong to Knowledge Lab. Its `nomic-embed-text` model suggests it might. | Loading a 4B model on an 8 GB Mac could slow or evict a service that another system relies on. |
| D6 | **External supervisor** | The owner starts one before any unattended run. The alternative is to run session 02 attended. | This is the gate that was still open after session 01. |

If D1–D2 are not granted, session 02 still has useful offline work. Sections 4.1–4.3 and 4.5 can all be built and tested against a **recorded-reply** adapter, so they do not depend on a live route.

## 3. What exists already (from session 01)

- `catalogPrompt(packet)`: German instructions, the component list, the JSON Schema generated from `WorkspacePatch`, and the packet labelled as data. Measured at **13,458 characters**, of which **11,825** are the schema.
- `parseModelReply(raw)`: splits the reply at `<workspace>` into Markdown and a patch, validates the patch with `decodePatch`, and refuses invalid input visibly.
- `buildPacket`: the bounded context packet (≤ 6,000 characters), shown to the user in "Was die KI sieht".
- `applyPatch`: pinned panes are frozen, human edits are kept beside representations, and revision history is kept.
- An HTML artifact sandbox and a JSON-RPC bridge with an allow-list.
- 53 unit tests and 46 browser acceptance checks, with axe scans.

## 4. Work plan

### 4.1 Server-side model gateway (no key in the browser)

- Add a small Node process bound to `127.0.0.1` only, run either as Vite dev middleware or as a standalone script on its own port. Check the port against the Knowledge Lab/TAKT listeners first.
- It reads the key from the environment or Keychain at start, and never logs or returns it.
- It exposes one endpoint, `POST /api/compose`, which takes `{conversationId, packet, userText}` and streams NDJSON back. It reuses the existing `chat-stream.ts` shape: text deltas, then one final `{patch}` or `{refused}`.
- Uses the official `@anthropic-ai/sdk`, streaming, with adaptive thinking and an explicit `effort` setting (`low` for chat, `medium` for composition; to be tuned).
- Prompt caching: the instructions and schema are the stable prefix and get the `cache_control` marker. The packet and the question come after it. Cache reads are confirmed with `usage.cache_read_input_tokens`.
- Guards: a `max_tokens` cap per turn, the session dollar cap from D2 (computed from `usage` against the price table), a per-minute rate limit, and a kill switch (`BLACKBOARD_MODEL=off` falls back to the director).
- Every call appends one line to a usage ledger (`.pilot-model/usage.ndjson`, gitignored): model, tokens, cache hits, cost, latency, and whether the reply was accepted or refused. Prompt and reply text are stored only for the evaluation set, never for free use.

### 4.2 Wiring into the studio

- Add a `Compose` Command that calls the gateway and a stream Subscription that feeds the existing streaming UI.
- The reply goes through `parseModelReply` and then `applyPatch`. This is the same path replays take today, so the boundaries do not change.
- Route selection shows in the header: `Live · Sonnet 5.5`, `Wiedergabe`, or `Skript`. Each chat entry records its origin, which already exists as `ChatEntry.origin`.
- When the patch is refused, the Markdown is kept, a "Darstellung abgelehnt: <reason>" notice is shown, and the board stays unchanged. This already works for replays.
- Add a cost readout in "Was die KI sieht": tokens and CHF/USD for the turn, plus the session total against the cap.

### 4.3 Contract hardening (before spending)

- Use a cheap Haiku pass to check whether the model emits the `<workspace>` marker reliably. If it does not, try a strict tool `update_workspace` as the patch channel instead. Before committing to that, confirm that the recursive `Node` union fits the strict-schema limits.
- Make sure human edits reach the model. The packet must carry `humanEdits` and `movedCards` with their ids. Add a test that a patch overwriting a human value is not applied (the host already keeps the human value; this test proves it).
- Unknown ids in `[[id]]` refs render as plain text, not as broken buttons.

### 4.4 Evaluation (the core of session 02)

The evaluation set is frozen before any live call and committed under `docs/build/evidence/session-02/eval-set.json`:

- The 4 scenario openings (architecture, budget, research, learning plan), each with 3 scripted follow-ups. The follow-ups include an `edit-assumption` turn and a `compare` turn.
- 5 unseen questions the director has no fixture for. Examples: a hiring decision, a literature-review structure, an event schedule, a data-model choice, and a question that needs no visual.
- That gives 4 × 4 + 5 = **21 turns per model run**.

Measures per model:

| Measure | How |
| --- | --- |
| Schema acceptance rate | The share of turns whose patch decodes (target ≥ 90 % on Sonnet). |
| Representation fit | A blind pairwise comparison against the session 01 fixture for the same turn, judged by the owner, plus a second Opus pass labelled as a model judge. The form of the workspace (matrix, timeline, diagram and so on) is recorded per turn. |
| Variety | Whether different questions get different forms. This addresses the session 01 gap where the learning plan reused the architecture plan's form. |
| Human-edit preservation | After an `edit-assumption` turn, the reply must cite the human value and must not try to reset it. |
| Bidirectional use | Whether replies to compare, why or investigate turns reference the selected ids. |
| Latency | Time to first text and time to the patch, reported as median and p90. |
| Cost | Tokens and USD per turn, and the cache hit share. |

Runs: Haiku × 1, Sonnet × 2 (to measure variance), Opus × 1. The browser acceptance suite runs again against one recorded live session, using a recorded-reply adapter so the run is reproducible without new spend.

### 4.5 Artifact origin separation

- Serve generated HTML from a second local origin (a different port on `127.0.0.1`) inside the same sandboxed iframe. The CSP and the bridge sender check are kept.
- Add a model-generated artifact path: the model may emit an `artifact` node. Before it is shown, the host validates its size, its `allowedEvents` and the CSP.
- Repeat the security probes from session 01 against model-generated HTML, including an adversarial prompt asking it to exfiltrate data.

### 4.6 Carry-over UI gaps (only after 4.1–4.4)

- Dependency arrows on the timeline, and timeline bars that move with edits.
- A tab overflow menu.
- A richer Überblick in the first few turns.

## 5. Cost estimate (to be confirmed by the first ledger lines)

These figures assume about 6k input tokens per turn (≈ 4k stable prefix plus ≈ 2k packet and question) and 2–4k output tokens including thinking. Prices are list prices per million input / output tokens.

| Model | Price | Per turn (uncached) | 21-turn run |
| --- | --- | --- | --- |
| Haiku 5.5 | $0.10 / $0.50 | ≈ $0.002 | ≈ $0.05 |
| Sonnet 5.5 | $2 / $10 | ≈ $0.03–0.05 | ≈ $0.65–1.05 |
| Opus 5.5 | $4 / $20 | ≈ $0.06–0.10 | ≈ $1.30–2.10 |

The planned runs (Haiku × 1, Sonnet × 2, Opus × 1, plus the Opus judge) come to about **$5–8**. With development calls and retries the total stays under **$15**, which is why the recommended cap is $20 in-app and $25 at the workspace. Caching should lower these figures. The ledger is the authority, not this table.

## 6. Exit criteria

- With the live route off, all existing tests and the acceptance suite still pass.
- With the route on, the evaluation report exists, covers every model run, and shows the measured cost.
- No key appears in the repo, in logs, in the browser bundle or in screenshots. This is checked with `git grep` and a bundle scan for `sk-ant`.
- The session ends under the cap, and the ledger reconciles with the Console's usage view (the owner checks the Console).
- The session record is written as `docs/build/GENERATIVE-EXPERIENCE-SESSION-02.md`, in the same format as session 01, with independent and self scores kept separate.

## 7. Stop conditions

- Spend reaches 80 % of the in-app cap: stop the evaluation and report.
- Any sign that the key leaves the gateway process: stop and rotate. Rotation is done by the owner.
- A model-generated artifact reaches storage, the network or the parent DOM: stop that path and keep it disabled.
- Knowledge Lab, TAKT or another service shows load or port conflict: stop the gateway.

## 8. Timebox

Attended, about 4 hours:

- 4.1–4.3: 1.5 h
- 4.4: 1.5 h (most of it is evaluation runs and judging)
- 4.5: 0.5 h
- Record: 0.5 h

Section 4.6 is done only if there is time left. As in session 01, no new feature is started in the final 30 minutes.

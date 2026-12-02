# Session 02 handoff: live model-generated workspace composition

**Status: handoff only. Not started. Blocked on owner authorisation (section 3).**

- Base: branch `claude/generative-experience-01`, draft PR #18. Session 01 and the PR are preserved as they are, not merged and not deployed.
- Prepared on bruh, 2026-11-28.

## 1. Scope

**One question:** given only `catalogPrompt(packet)`, does a real model compose fitting, valid, edit-respecting workspaces through the **existing** schema, validator and interactive runtime?

**In scope:**
- a server-side model route
- wiring it into the studio
- one evaluation run against frozen turns

**Out of scope:**
- more scripted scenarios or director polish
- new catalogue components
- UI carry-overs (timeline arrows, tab overflow)
- separating the artifact origin

The scripted director stays as it is, and is used only as the offline fallback and the comparison baseline.

## 2. What to reuse, unchanged

All files are in `pilot/foldkit-workbench/src/studio/`.

| Piece | File | Role |
| --- | --- | --- |
| `WorkspacePatch`, `decodePatch` | `spec.ts` | The catalogue schema and runtime validator. |
| `catalogueJsonSchema`, `catalogPrompt` | `catalogue.ts` | Model instructions, with the JSON Schema generated from the validator so the two can't drift. Measured at 13,458 characters, of which 11,825 are the schema. |
| `parseModelReply` | `catalogue.ts` | Splits the reply at `<workspace>`, validates the patch, and refuses invalid patches visibly. |
| `buildPacket` | `context.ts` | Bounded session context (≤ 6,000 characters), shown in "Was die KI sieht". |
| `applyPatch` | `update.ts` | Freezes pinned panes, keeps human edits beside representations, and keeps revision history. |
| Replay path | `replay.ts` → `update.ts` | Already sends model-format text through `parseModelReply`. A live reply takes the same path. |

## 3. Model route and authorisation requirements

**Status:**
- No route is authorised.
- `ANTHROPIC_API_KEY` is unset on bruh, and no `ant` CLI profile exists.
- The UniBas pi-scicore route is excluded as institutional.
- The Claude subscription and Claude Code access must not be used as an application route.

The owner has to grant all of the following before any live call:

| # | Requirement | Recommended value |
| --- | --- | --- |
| A1 | **Provider and credential** | A Claude API key in a **dedicated Console workspace** (e.g. `blackboard-dev`), created by the owner. It is stored in the macOS Keychain or in an env file outside the repo. The agent never reads, prints, logs or commits it, and the owner rotates it. |
| A2 | **Hard spend cap** | A workspace spend limit of USD 25, and an in-app session cap of USD 20 that stops calls at 80 %. |
| A3 | **Models** | Sonnet 5.5 (`claude-sonnet-5-5`) as the main route, compared once each with Haiku 5.5 (`claude-haiku-5-5`) and Opus 5.5 (`claude-opus-5-5`). |
| A4 | **Data handling** | Synthetic scenario content and the session state the studio generates. No real project data, no Knowledge Lab content. Default API retention. |
| A5 | **Local model** | Not used. The Ollama instance on `127.0.0.1:11434` holds `nomic-embed-text` and may serve Knowledge Lab, so the agent must not load models into it. |
| A6 | **Supervision** | The session is attended, or an external deadline supervisor is started by the owner. |

**Cost estimate.** A turn is about 6k input tokens (a cacheable prefix of about 4k plus the packet) and 2–4k output tokens.

| Model | Per turn | Per 21-turn run |
| --- | --- | --- |
| Haiku | ≈ $0.002 | ≈ $0.05 |
| Sonnet | ≈ $0.03–0.05 | ≈ $1 |
| Opus | ≈ $0.06–0.10 | ≈ $2 |

The full plan, including development calls, should stay under $15. The usage ledger is the authority, not this estimate.

## 4. Work, in order

1. **Gateway.**
   - A Node process bound to `127.0.0.1` on a port checked against the Knowledge Lab and TAKT listeners.
   - Uses the official `@anthropic-ai/sdk` with streaming, adaptive thinking and an explicit `effort`. The stable prefix gets a `cache_control` marker.
   - One endpoint, `POST /api/compose`, which streams NDJSON: text deltas, then `{patch}` or `{refused}`.
   - Guards: a `max_tokens` cap per turn, the dollar cap, a rate limit, and a `BLACKBOARD_MODEL=off` switch that falls back to the director.
   - Writes a gitignored usage ledger.
2. **Wiring.**
   - A `Compose` Command plus a stream Subscription, passed through `parseModelReply` and then `applyPatch`.
   - The header shows `Live · <model>`, `Wiedergabe` or `Skript`.
   - Each turn's cost appears in "Was die KI sieht".
3. **Contract check.**
   - Run one cheap Haiku pass to see whether the `<workspace>` marker is emitted reliably. Only if it isn't, try a strict `update_workspace` tool as the channel, and check first that the recursive `Node` union fits the strict-schema limits.
   - Add a test that a patch cannot overwrite a human-edited value.
4. **Evaluation.**
   - Freeze `docs/build/evidence/session-02/eval-set.json` before the first live call. It holds 21 turns:
     - the 4 scenario openings, each with 3 follow-ups that include `edit-assumption` and `compare`;
     - 5 unseen questions, one of which should need no visual.
   - Run it on Haiku once, Sonnet twice and Opus once.
   - Measures:
     - schema acceptance rate (target ≥ 90 % on Sonnet)
     - fit, judged blind against the session 01 fixtures by the owner
     - variety of form across questions
     - human-edit preservation
     - whether selected ids are used
     - latency (median and p90)
     - cost and cache share

## 5. Exit and stop conditions

**Exit:**
- With the route off, the 53 tests and 46 acceptance checks still pass.
- The evaluation report covers every run, with measured cost.
- `git grep` and a scan of the bundle find no `sk-ant` string.
- The record is written as `GENERATIVE-EXPERIENCE-SESSION-02.md`, with self-assigned and independent scores kept separate.

**Stop:**
- Spend reaches 80 % of the cap.
- There is any sign the key has left the gateway.
- A model-generated artifact reaches storage, the network or the parent DOM.
- Knowledge Lab or TAKT show load or a port conflict.

**Timebox:** about 2.5 hours, attended.

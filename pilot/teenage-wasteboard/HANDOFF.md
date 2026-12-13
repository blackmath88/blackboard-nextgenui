# Teenage Wasteboard · NIGHT-01 handoff

[Brief](NIGHT-01.md) · [Contract](CONTRACT.md) · [Run log](RUN-LOG-NIGHT-01.md) · [Reviews](reviews/) · Branch `teenage-wasteboard/night-01` (not merged, no PR)

## Run

Use Node 24+ from this directory: `npm ci --ignore-scripts`, `npm run check`, `npm run dev` → http://127.0.0.1:4341/.
Browser suite (offline, Playwright + Chromium): `npx vite build && python tests/browser.py`. Screenshots go to `judge/S3/port/` (git-ignored).
Second domain: open http://127.0.0.1:4341/?fixture=typeface (Fieldstone / Quarry Sans / Ledger Mono). Same engine, separate storage key.

## What changed tonight: a scripted re-enactment became an engine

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

## Scripted-detection evidence

- `tests/engine/no-turn-index.test.ts`: walks all of `src/` (except `contract/`) and fails on any turn index, step, chat length or seq used to choose output, and on any domain-name literal in code or templates.
- `tests/turn/no-turn-index.test.ts`: the same for `provider/` + `turn/`.
- `tests/engine/journey.test.ts`: "same board, different question order → the same intent-driven reply"; "unknown question → prose/clarify, no view".
- Grep check (wrap-up output below): `grep -rnE "turns?\.length|turnIndex|chat\.length|\bseq\b|\bstep\b" src/{provider,turn,engine,compute,why,store}` finds only fader `step` fields and comments; nothing chooses output. In `src/ui/view.ts`, `chat.length === 0` only switches the empty-conversation state (starter suggestion, "New conversation" title). It never picks a reply, view or layout.

## Changing-my-mind and sixth-question evidence

- `tests/engine/journey.test.ts`, "changing my mind across reload": mark "Request Lumen sandbox" done, then ask to reconsider Harbor. Harbor opens as a **scenario preview**. Accepted Lumen dates, decisions and task statuses stay identical, including after serialize → restore. Discard returns to the accepted board; adoption is a deliberate human event.
- `tests/engine/journey.test.ts`, "vendor sixth question": "vendor now says the pilot takes 2 weeks" becomes a new **proposed quantity** with source (vendor, reported by you, message id) and verified quote. The old estimate stays accepted, the consequence is shown as a proposal, and the accepted go-live date is unchanged until a human accepts.
- The browser suite runs the five turns, cancel, reopen, proposal undo, pointer and keyboard task moves, preview, reload, reduced motion and widths 1920/1440/1280/390.

## Parity with the north star, per turn (ref | port pairs in `judge/S3/pairs/`)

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

## Reviews

| Slice | Judge | Result |
|---|---|---|
| C0 contract | Codex, 2 revise rounds | all blockers fixed, loop closed ([night-01-C0](reviews/night-01-C0.md)) |
| S1 engine | Codex, 2 revise rounds | 14 blockers fixed with regression tests ([night-01-S1](reviews/night-01-S1.md)) |
| S3 parity | **UNJUDGED**: Codex usage limit | self-critique, 3 fixes ([night-01-S3](reviews/night-01-S3.md)) |
| S4 second domain | **UNJUDGED**: self-review | 5 couplings found and fixed generically ([night-01-S4](reviews/night-01-S4.md)) |

## What is unverified

- **No live model.** LIVE_ROUTE was NONE: every reply comes from the mock. Whether a real model produces legal, quote-verified replies inside the 6000-byte packet is untested.
- **S3 and later slices have no independent judge.** Codex hit its usage limit at 01:14.
- Visual parity was checked by eye on screenshots; no pixel diff and no screen-reader pass.
- Known gaps (run log): no scenario-only tasks; a reply cannot open a scenario (a human control does); quantity proposals drop point/text; no `omittedCount` field in the contract; same-source claim supersession is not linked; decision-map graph.

## Next three slices

1. **Live route:** name a loopback LIVE_ROUTE, run the same packets through `src/provider/live.ts`, and score legality/quote pass rates against the mock's journey.
2. **Chat-as-margin comparison:** the same engine with the board as the primary surface and chat as a margin; compare task completion and followability of the lift.
3. **Second domain live:** run `fixtures/typeface-family.json` with the live provider and no template help.

## Wrap-up check output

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

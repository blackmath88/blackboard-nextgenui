# RUN LOG · NIGHT-01 · Teenage Wasteboard engine

Brief: `NIGHT-01.md`. Branch `teenage-wasteboard/night-01` (worktree `/home/nuc/projects/bb-wasteboard-night-01`, from origin @ a90b5be).

START **2026-12-13T00:11:41+01:00**. Stop building **03:41** (3:30). Wrap-up done by **04:01** (3:50). Hard end 04:11.
`LIVE_ROUTE: NONE` → no live calls; mock transport only. S5 is out.

## Setup (00:12–00:20)
- `npm ci --ignore-scripts && npm run check`: exit 0 · node --test **6/6 pass** · tsc 0 · vite build OK.
- `python tests/browser.py` (Playwright from an existing venv outside the repo): turns 1–5 landed, widths 1920/1440/1280/390 OK.
- North star blob verified `bc6717730b9edcff9d96654a7ce85c0deff0035b`. References in `judge/ref/` (git-ignored via the pilot's `.gitignore`): turn1–5, turn3-midlift, w1280, w390 at 1440×900; 0 console errors. Ref path = clicking the first suggestion each turn.
- `FOLDKIT.md` was in neither this pilot nor `pilot/foldkit-workbench`; copied from `foldkit-teenage-wasteland` @ panel/tiers (same foldkit 0.170.0).
- `codex exec` available (used in previous missions).

## Slices
| Slice | Start | End | Elapsed at start | Verdict | Commit |
|---|---|---|---|---|---|
| setup | 00:11 | 00:14 | 0:00 | green | — |
| C0 · contract | 00:14 | 00:21 | 0:03 | r0 REVISE (4 blocking: quantity lifecycle, reply-local refs, schedule bindings/anchors, stale vs captured revision) → fixed; r1 REVISE (2: per-option bindings, strict unions/excess props) → fixed; loop closed | (C0 commit) |
| S1 · engine core (3 children) | 00:22 | 00:35 | 0:11 | 68 tests; architecture judge (after S1) running | e93d901 |
| S2 · views on atoms (2 children: engine glue + model · projections + views) | 00:36 | 00:51 | 0:25 | 103 tests; browser walkthrough 2/3 runs (keyboard task move flake → S3) | 3ae323f |
| S1 re-judge r1 + fixes (child) | 00:51 | | 0:40 | S1 r1 REVISE (7 new: reset id reuse, inFlight stranding, bindings after withdraw, rejected fact binds, ranges, claim supersedes, packet overflow) | |
| S3 · north-star parity (child) | 00:51 | | 0:40 | | |

## Decisions
1. **15 days, not 14.** The north star prints "30 Aug, 14 days before semester start"; 30 Aug → 14 Sep 2027 is 15 days. The brief fixes the expected values (15 early / 13 late) and says derive everything from one deadline; the host computes 15. Parity table notes the copy difference.
2. **Worktree** instead of switching an existing checkout: three local clones exist and two have other branches checked out; a new worktree from the clean clone avoids touching anyone's state.
3. **S1 started in parallel with the C0 re-judge (r1).** The r0 blockers were fixed at contract level; r1 findings, if any, go to the S1 children as deltas. Saves ~10 min.
4. **Durations are sourced quantities + explicit `accepted.bindings`** (self-found + r0 #1/#3): the vendor sixth question needs the old 6-week pilot estimate to be a fact that can be superseded without rebinding the schedule; only an accepted `duration` decision rebinds.
5. **Stale = host-captured revision** (`State.inFlight`), never the provider's claimed basis (r0 #4); sharing off ⇒ `basis.revision` null and prose/clarify only.
6. **Timeline without a selected option ⇒ clarify** (no hidden default option; the old code defaulted to Lumen).
7. **S1-A store done (00:3x):** tsc 0, tests/store 11/11. Conservative gap choices by the store builder: undo payload carried in `Event.note` after a `⟦json⟧` marker (UI/packet must use `eventLine(e)`, never raw note; a `payload` field is a contract follow-up); accepting a `duration` decision built on a proposed fact also accepts that fact and supersedes the old one (withdraw reverses); scenario patch = overlay; fixture `requirements` ignored (no atom kind); `restore` clears `inFlight`.
8. **Focus is UI state, not a store event** in S2 wiring: every store event raises the revision, and a selection must not make an in-flight reply stale (Studio rule: selection never starts a turn).
9. **S1-C compute + why done:** tsc 0, tests/compute + tests/why 22/22 (75/70/65; TEACH ×3 → 80; 30 Aug → 27 Sep → 6 Sep; vendor 2-week inert, accepted rebind → 2 Aug; preview leaves accepted dates). Why reads `view-placed.fromMessage` (question id) + `View.bornIn` (reply id); never reads model notes.
10. **UI copy stays English**, matching the north star (the acceptance reference for the look); the owner's general "German UI copy" rule is overridden here by parity. Why templates are English.
11. **S1-B done:** tsc 0, tests/provider + tests/turn 29/29. Mock templates in `src/provider/mock-replies.json` (not `fixtures/`: folder ownership). Packet trims by priority to fit 6000 bytes (~30 of 54 atoms), omitted listed. With sharing off, board content in a reply → `unknown-id`; drafting for an unselected option / changing a done task → `consent`.
12. **Identity path (S1 integration hazard):** the store mints in `applyEvent`, the turn loop has `resolveLocalRefs`. S2-A builds one glue path in `src/engine/` that applies drafts through the store first and maps local refs to the store-minted ids; no double minting.
13. **`src/app.ts`** (UI Model + Messages) written by the main thread so S2-A (update) and S2-B (view) can work in parallel against one interface.
14. **S1 architecture judge r0 (00:39): REVISE, 7 blocking** (note-payload injection, double minting, cross-option duration decision, empty quote, task status from atoms, packet budget, scoped score why). All are authority/identity/leakage → all fixed: `Event.payload` (host-only) added to the contract by the main thread; #2 to S2-A (engine glue, now allowed to edit `src/turn/loop.ts`); #1,#3–#7 to a fix child on store/turn-check/packet/compute/why. Re-judge after the fixes land.
15. **S1 fixes landed (00:4x):** fix child closed #1,#3–#7 (60/60 in store/turn/compute/why, 8 new regression tests rebuilding the judge's probes); S2-A closed #2 (`src/engine/apply.ts`: one store transaction mints, maps p#/t#/f# to store-minted ids, places views; `completeTurn` routes through it; tested with the real store). Legacy `src/domain.ts`, `src/provider/fixture.ts`, `tests/contract.test.mjs` deleted (coverage replaced in `tests/engine/`). S1 re-judge r1 running.
16. **S2-A gaps accepted for tonight:** messages carry no time → events stamped with the newest event's `at` (deterministic; no clock in update); quantity proposals drop `point/text` (no fields on Quantity); a reply cannot open a scenario (human-only event) → the Harbor preview is a deliberate UI control; by the Harbor question the packet trims score atoms (reply = prose; the human preview control still works); `openScenario` creates no scenario-only tasks.
17. **S1 judge loop closed after 2 revise rounds** (r0 7 → fixed; r1 7 new, r0 #6 incomplete). All r1 findings are authority/identity/leakage → fixed anyway per brief §6 by a child on store/turn/compute/engine/model.ts.
18. **Compact is presentation-only** (`ui.compact` in `src/app.ts`): S2 had made ToggledCompact a store event, which bumped the revision and staled in-flight replies. `ui.drag` + `DraggedTask` added for pointer task moves.
19. **S3 started early (0:40 elapsed instead of 2:30)**, in parallel with the engine fixes on disjoint folders.
20. **S1 r1 findings all fixed (01:0x):** reset keeps `seq` (ids unique), wrong echoed id rejects + clears pending and inFlight, withdrawals rebind from surviving decisions (A=2/B=3 → 6 wks either order), rejected/superseded basedOn refused, duration range/unit checks + non-throwing date maths, claim supersedes keeps `contradicts`, packet budgets every section + minimal summary-only packet instead of throwing. 116/116 tests. Contract follow-ups: `omittedCount`, claim `supersedes` for same-source replacement.
21. **S3 landed (01:13):** measured FLIP lift + reduced-motion announcement, compact/full as UI state, stable-order lanes (keyboard flake fixed by waiting on state), "?" sheet, aria-valuetext, focus path, 1280 surround, 390 tabs. Main thread made the compact override absolute (stores the rendered face), so a toggle survives auto-default changes. 118/118 node tests; browser.py green 3 runs in a row. Kept host-computed "15 days early" over the north star's "14 days before" (decision 2).
22. **S3 judge unavailable (01:14):** Codex hit its usage limit (resets Dec 19). Per §6, self-critique: fixed log-like chips (display netting), mid-word task breaks, and left column order. S3 is marked UNJUDGED in reviews/night-01-S3.md. All later judges will also be self-critique (conservative: no other model routes used).
23. **S4 second domain (01:27):** typeface fixture runs end to end with zero domain code; 5 couplings found and fixed generically (starter, sandbox template, empty evidence headers, fixture label, named option ignored and trimmed from the packet). 127/127 node tests; browser.py green 3 runs in a row. UNJUDGED (Codex limit), self-review in reviews/night-01-S4.md.

## Wrap-up (01:27, early)
- Stopped building at 01:27, ahead of the 03:41 cut-off. Reason (conservative): C0–S4 are committed green, S5 is out (LIVE_ROUTE: NONE), and Codex is at its usage limit, so any further building would go unjudged.
- Final checks: npm run check 127/127 + build; tests/browser.py OK, 0 page errors (incl. the second-domain smoke); turn-index grep on engine folders finds no matches; no changes outside pilot/teenage-wasteboard; north-star blob bc67177 unchanged. Output pasted in HANDOFF.md.
- Pushed teenage-wasteboard/night-01. No merge, no PR, no comment on issue #27.
END 2026-12-13T01:27:50+01:00

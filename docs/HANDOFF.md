# Handoff

Current state of the Blackboard studio work. Newest entry first.

## 2026-11-28 — Session 01.5: studio UX polish — branch checkpoint

**State.** Implementation finished in the worktree `/home/nuc/Projects/mcp/.lab/blackboard-studio-ux-polish-01` on `codex/studio-ux-polish-01`, based on `4279278ae5d03a42635c2bf50b61b3626df51c96`. This handoff accompanies the separate branch checkpoint; PR #18 and its source branch remain untouched. Independent Codex review and finding dispositions are recorded in `REVIEW.md`. Full record: [build/STUDIO-UX-SESSION-015.md](build/STUDIO-UX-SESSION-015.md).

**What changed** (studio only — `pilot/foldkit-workbench/src/studio/**`, three scripts, README, two dependencies):

- Conversation: reading column and rhythm, rich safe Markdown (marked lexer → closed vocabulary; KaTeX → MathML), auto-growing composer with Enter / Shift+Enter / IME behaviour verified, quiet message actions, word-wise deterministic streaming, scroll anchoring with a *Neueste Nachricht* control, neutral inline references.
- Workspace: pane hierarchy, chat ↔ board cross-highlighting, revision marks ("n neu, n geändert") with reduced-motion fallback, draggable and keyboard-operable split divider, Überblick led by next steps, diagram and bar legibility, artifact styling for dark mode and phones, phone navigation.
- Harness: system-Chromium fallback, axe violations fail the run, new `studio-ux.mjs` and `studio-shots.mjs`.

Architecture is as in session 01: Effect 4 + Foldkit 0.170, one pure update, typed messages, stable object ids, human-owned values beside representations, opaque-origin sandbox with the same CSP. The persisted schema is unchanged.

**Checks and exact coverage**

| Command | Result |
| --- | --- |
| `npm run check` | typecheck clean · 71 tests (53 existing + 18 new) · build — re-run after the final list-continuation repair |
| `node scripts/studio-acceptance.mjs` | 47 / 47 · axe clean in 6 states (baseline on `4279278`: 46 / 46) |
| `node scripts/studio-ux.mjs` (dev server) | 47 / 47 · axe clean in 9 states |
| `node scripts/studio-ux.mjs` (production preview) | 47 / 47 · axe clean in 9 states |

Evidence: `docs/build/evidence/session-015/{before,after}` (reports, trace, screenshots; about 4.1 MB).

The browser runs predate two later repairs and were not repeated:

- `derive.ts` + one test: promoted lists keep soft-wrapped continuation lines (unit-tested).
- **Tablet correction, statically reviewed only:** with the navigation shown at 761–1180 px the grid was 19 px wider than a 1024 px viewport; the board column is now also capped to `calc(100vw - 232px - 340px)`. Four new assertions in `scripts/studio-ux.mjs` (board rectangle and visible navigation at 1024 px, light and dark; 51 checks in total) were **added but never executed** — no browser or server was run for this change. After it, only `npm run typecheck` and `npm run test` (71 tests) ran; no build.

So the before/after screenshots and the 47 / 47 runs are evidence for the UI before the tablet correction. There is no final full visual validation. Next step with browser access: run `node scripts/studio-ux.mjs` and inspect 1024 px with the navigation open.

**Scope of the no-inference statement.** The builder used no model API, paid inference or real data. That is builder scope, not mission-wide: the parent's legacy regression run accidentally reached a pre-existing local Pilot process, recorded in [build/SESSION-015-LEGACY-CHECKS.md](build/SESSION-015-LEGACY-CHECKS.md).

**Failures seen and fixed** are listed in the session record (a backtracking regex that hung a browser run, four first-run check failures, two accessibility findings — one pre-existing —, a class collision, lost scroll-follow after resize). One check threshold was lowered rather than the layout changed: reading column 554 px against a first target of 600 px.

**Reviewer findings.** `REVIEW.md` (written by the parent, in progress when read) listed seven items, later eight; the builder's dispositions are in the session record. `REVIEW.md` and `docs/build/SESSION-015-LEGACY-CHECKS.md` are the parent's files and were not edited by the builder.

**Limitations that matter for the next step**

- Verified in headless Chromium on Linux only; the SF typeface, Safari, and a real phone are unverified.
- Math uses the system math font; no syntax highlighting.
- All replies remain scripted or replayed; streaming behaviour against a live token stream is untested.
- Screenshot judgement in the record is the builder's own.

**For the committer**

- New files: `scripts/browser.mjs`, `scripts/studio-shots.mjs`, `scripts/studio-ux.mjs`, `src/studio/ux.test.ts`, `docs/build/STUDIO-UX-SESSION-015.md`, `docs/HANDOFF.md`, `docs/build/evidence/session-015/**`.
- `dist/` is tracked (see session 01 on `.gitignore`); it was restored to its `HEAD` content after each build and shows no diff. Running `npm run build` again will change it.
- `package.json` / lock add `marked` 18.3.0 and `katex` 0.19.1, both pinned exactly.

**Practice.** Advisory draft read by the parent at `blackmath88/development-practice@8a416833d269475653861964984cb8cfb6aa37c1` (`PRACTICE.md`, `docs/DECISIONS.md`, `profiles/prototype.md`, `skills/build/SKILL.md`), status draft. Applied as: bounded change, synthetic data, before/after verification, no architecture expansion. No overlapping run was found by the parent in Happier metadata or PR comments; desktop activity is unobservable. Supervisor as stated by the parent: systemd `RuntimeMaxSec=9000`, `KillMode=control-group`.

**Next action.** With browser access approved, run the current 51-check UX harness and inspect tablet navigation-open geometry. Then perform the listed Safari/real-device checks. The session 02 handoff in [build/GENERATIVE-EXPERIENCE-SESSION-01.md](build/GENERATIVE-EXPERIENCE-SESSION-01.md) stands unchanged; open UX items are listed under "Remaining work" in the session 01.5 record.

**Coordinator receipt.** Remote base was verified as `4279278ae5d03a42635c2bf50b61b3626df51c96`; the named original worktree on Bruh was never accessed. Claude was selected per the user policy: allowance initially unavailable, later provider telemetry showed 28% weekly remaining and an available short-term window, with paid overage disabled. Parent Codex and fresh-context Codex reviewers independently evaluated the bounded diff. systemd enforced 150-minute builder, 15-minute continuation repair, and 10-minute static tablet repair limits; all three services finished successfully and became inactive. The mission finished well inside three hours. The runtime denial for tablet verification was explicit user rejection, not an automatic-review explanation. Legacy incident limitations remain as documented above.

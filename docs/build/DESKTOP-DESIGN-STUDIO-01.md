# Desktop Design Studio 01 — session record

- **Branch / worktree:** `fable/desktop-design-studio-01b` at `/home/nuc/projects/bb-desktop-studio-01b`, from `f14c803`
  (verified present; tip of `claude/generative-experience-01`, PR #18). Host: nuc. Date: 2026-11-28, started 19:26 CET.
- **Why "01b":** a second session with the identical brief started 19 s earlier and owns the worktree and branch
  `fable/desktop-design-studio-01`. The owner chose to let both run as independent explorations. For about five
  minutes before the duplicate was noticed this session had touched that shared worktree (a `npm ci`, staged
  verify scripts, `docs/design/`); all of it was backed out and moved here. Nothing of the other session was
  edited, and PR #18, Session 02 and `codex/studio-ux-polish-01` were not modified.
- **Scope changed:** `pilot/foldkit-workbench/src/studio/{view.ts,studio.css,model.ts,update.ts,studio.test.ts}`,
  `scripts/`, `docs/design/**`, this file. Effect, Foldkit, the component catalogue, `WorkspacePatch`, the
  interaction protocol and all fixtures are unchanged. No new dependency.

## What is and is not verified

| Check | Result |
| --- | --- |
| `npm run typecheck` | clean |
| `npm run test` | 65 / 65 pass in 6 files (64 before; one new test for board-width ownership) |
| `vite build` (to `/tmp`, tracked `dist/` untouched) | passes |
| **Browser rendering, screenshots, before/after evidence** | **Not done — pending.** |
| Browser acceptance (`studio-acceptance.mjs`), axe | **Not run — pending.** Selectors were adapted by reading, unexecuted. |

**Why no browser.** The brief allows the isolated runner only with explicit authorisation. Asked directly, the
owner answered "no preference"; the first sandboxed run was then refused by the permission classifier as not
authorised. That refusal was respected: no browser, dev server or screenshot ran in this session, inside or
outside the sandbox. Every visual judgement below is therefore a **static** one (reading HTML/CSS/TS), and
every score is an estimate. The design has not been seen by anyone, including its author.

To produce the evidence once authorised (isolated: bubblewrap, private network namespace, loopback only):

```sh
cd pilot/foldkit-workbench
bash scripts/design-run.sh /tmp/bb-design-out \
  '{"sizes":[[1280,800],[1440,900],[1920,1080]],"schemes":["light","dark"],"concepts":["a-precision.html","b-canvas.html","c-workbench.html"]}'
```

`scripts/verify/*` is imported verbatim from `codex/studio-ux-polish-01` (commit `3786f7b`) with one added
line registering the `design` harness; `scripts/design-shots.mjs` screenshots the three concepts and 14
scripted application states. Run the same command on `f14c803` for the "before" set.

## Process

1. **Read**: product vision (PR #17), sessions 01 / 01.5 / 02 handoff, the 01.5 closure on the Codex branch,
   the studio view, model and messages, and the 1440/1920 baseline screenshots already in the repository.
2. **Baseline critique** (from the committed `after-premium` screenshots): a ChatGPT-shaped layout — 250 px
   rail holding one item, a 16 px bubble chat as the widest column, the Blackboard squeezed to 40 vw with its
   matrix and sliders below the fold; at 1920 the chat floats between empty margins. Competent, but the
   workspace reads as an artifact pane beside a chat.
3. **Three concepts** built in parallel by three workers from one brief ([concepts/BRIEF.md](../design/concepts/BRIEF.md)).
4. **Independent static review** of the concepts by Codex (read-only), then the decision
   ([concepts/README.md](../design/concepts/README.md)): A's shell, B's centre of gravity, C's object model.
5. **Design language** written as the binding spec ([DESIGN-LANGUAGE.md](../design/DESIGN-LANGUAGE.md)).
6. **Implementation** in the real Foldkit view and stylesheet, then an independent Codex review of the diff
   and a fix round.

## What changed in the application

- **Shell:** 40 px title bar (breadcrumb, honest route status), 216 px dense rail, a fixed thread column
  (400 / 440 / 460 px) and a Blackboard that takes all remaining width — 664 / 784 / 1244 px at
  1280 / 1440 / 1920, against 512 / 576 / 768 before. 24 px status bar (pane, Fassung, selection, saved, keys).
- **Companion pane:** from 1180 px of Blackboard width the neighbouring representation sits beside the
  focused one (about 691 + 553 px at 1920) without pinning; panes are their own containers, so a narrow
  companion gets the narrow matrix and diagram variants. Artifacts never auto-open beside.
- **Conversation:** no bubbles; "Sie" turns with a leading rule and their context objects inline; 14.5 / 1.6
  text; each answer ends with one *produced row* per representation (kind, Fassung, pin, your-edits mark)
  instead of a "Blackboard:" link list.
- **Blackboard chrome:** editor tabs (accent top rule, pin, your-edits dot, "daneben" mark), a one-row pane
  header with icon tools, purpose in full beneath it.
- **Selection:** a docked selection bar at the foot of the Blackboard on desktop — count, labels, the
  contextual actions, Fragen, Aufheben (Esc). Actions now happen where the selection is, not only in the composer.
- **Primitives:** matrix as a score table (numeral + bar; pips only in the narrow variant), hairline diagram
  bands, restyled records, metrics, timeline, board, assumptions, callouts and thread markdown on one grammar.
- **Tokens:** new light and dark sets; one accent; smallest text tone ≥ 4.5:1.

## Review findings

| Review | Reviewer | Evidence | Verdict |
| --- | --- | --- | --- |
| Concepts | Codex CLI 0.172, read-only | HTML/CSS of A, B, C | A 7 · B 5 · C 6 — [text](../design/reviews/codex-concepts-static-review.md) |
| Implementation r1 | Codex CLI 0.172, read-only | diff `f14c803..6bc054c` | 11 findings — [text](../design/reviews/codex-implementation-static-review-r1.md) |

Implementation r1 static estimates (Codex, before the fix round): craftsmanship 5 · hierarchy 7 · interaction
clarity 5 · cohesion 7 · accessibility 4 · fidelity 6 · sustained use 5 · AI-native distinctiveness 6.
These are a different vendor's model reading code, not human acceptance and not a rendered comparison.

Fix round (all 11 addressed; typecheck, 65 tests and the build re-run by the coordinator afterwards; not re-reviewed by Codex): phone layout no longer affected by a stored
dragged width; panes are containers; selection bar docked in flow; width ownership is an explicit flag;
accent darkened and text kept on washes; composer focus ring; companion and your-edits states announced;
timeline durations and full purposes restored; minimum 12 px HTML text; "Quellen" label.

## Iterations, rejected ideas

- Concept B's 860 px page cap, thumbnails and dashed tether; concept C's activity bar + explorer and mandatory
  split; concept A's segmented weight controls and faint text — see the concept decision table.
- Floating selection bar (first implementation): rejected after review — it covered the log and focused objects.
- One-line truncated purpose in the pane header: rejected — it hid information the previous build showed.
- Inferring "the human resized the board" from the stored width (560 / 900): rejected — replaced by a flag.
- A command palette (⌘K) and a manual theme switch were considered and left out: both need model and key
  handling work that cannot be honestly finished without a browser.

## Remaining weaknesses

- Known small gaps from the fix round: a keyboard nudge of the separator while the Blackboard fills starts from
  the stored 560 px, not the rendered width; `aria-expanded` on the rail toggle can be stale until the next
  render after a window resize; negative bars are now solid critical rather than hatched; the explicit split
  still stacks by Blackboard width.

- **Unseen.** Until the screenshots exist, treat this as a well-reviewed draft. Likely classes of defect a
  render will expose: vertical rhythm, tab strip overflow, diagram proportions at 664 px, dark-theme washes.
- The 9/10 target is **not** claimed. A fair static estimate after the fix round is 6–7; the review numbers
  above are the only independent ones and predate the fixes.
- The object inspector with backlinks ("Erwähnt in Antwort 1, 2") from concept C is the strongest missing idea.
- Tabs still lack `aria-controls` / arrow-key navigation, and SVG marker ids can collide (both inherited).
- Phone layouts were kept working by construction but not improved or checked.
- All answers remain synthetic fixtures; nothing here changes that.

## Recommendation for integration

1. Authorise one isolated screenshot run on this branch and on `f14c803`; fix what it shows before anything merges.
2. Adopt `DESIGN-LANGUAGE.md` as the shared reference for both studio branches; it is independent of this code.
3. Port in this order, each reviewable alone: tokens and type → shell proportions (thread column, title and
   status bar) → pane header and tabs → docked selection bar → companion pane → primitives.
   `codex/studio-ux-polish-01` rewrote much of the same `studio.css` and `view.ts`; reconcile by re-applying
   these slices on top of whichever branch becomes the base rather than merging stylesheets.
4. Compare with the sibling exploration on `fable/desktop-design-studio-01` before choosing; keep one.
5. Next slice after integration: the object inspector, then ⌘K.

---

# Round 2 — consolidation, visual verification, three iterations (2026-11-28, from 20:32 CET)

## Machines, sessions, branches

- **Everything is on `linuc`** (`hostname` and `/etc/hostname`; user `nuc`), not on bruh. Both sessions ran in the
  Claude desktop app on linuc from the same folder; both worktrees are local git worktrees of
  `/home/nuc/projects/blackboard-nextgenui`. Nothing in this work touched bruh. The original mission text and the
  earlier session records name bruh because sessions 01 / 01.5 ran there.
- **`fable/desktop-design-studio-01`** (worktree `/home/nuc/projects/bb-desktop-studio-01`): local only, never
  pushed, **zero commits** beyond `f14c803`. Its session stopped at 19:30 CET. Content: three one-line script
  tweaks (a `PW_EXECUTABLE` option) and 60 untracked baseline PNGs taken with an un-sandboxed dev server on
  `127.0.0.1:4377`, **which is still running** (pid 2924323). It contains no design decision and no
  implementation. It was left exactly as found: not deleted, not merged, server not stopped.
- **`fable/desktop-design-studio-01b`** (this branch, PR #19): all design work.

A comparison of design decisions between the two branches is therefore a comparison of `f14c803` with this
branch; that is what `docs/design/evidence/compare.html` shows.

## Execution — what was authorised, verified and run

The owner authorised the narrowly scoped isolated screenshot run for synthetic fixtures. Before the first run:

| Check | Result |
| --- | --- |
| Runner integrity | 7 of 8 files in `scripts/verify/` byte-identical to `codex/studio-ux-polish-01` @ `3786f7b`; `runner.mjs` differs by one line (registers the `design` harness). |
| Institutional middleware | `vite.isolated.config.mjs` never imports `unibas`; no verify script does. |
| Environment | `bwrap --clearenv`; the host's `ANTHROPIC_BASE_URL` does not enter the sandbox. |
| Disposable directories | fresh `/tmp/bb-design-src.*` export and `/tmp/bb-design-ev.*` evidence dir per run, removed afterwards. |
| Isolation proof (each run) | private net and user namespaces, only `lo`, no IPv4 routes — `evidence/run/summary.json`. |
| Server ownership (each run) | listening socket inode matched to the spawned child before any request — `evidence/run/ownership.json`. |

The first run **aborted fail-closed**: the mandatory guard self-test requires every harness entry point to refuse
without an ownership proof, and this branch still carried the unguarded `studio-acceptance.mjs`. Fixed by guarding
that entry point (same conversion as the approved branch) and importing the two guarded harnesses — the test was
not changed. Nine isolated runs followed; no browser or server ran outside the sandbox.

## Final result

`evidence/run/summary.json`: guard tests, typecheck, 65 unit tests, build, 102 screenshots, **71 / 71 acceptance
checks, axe clean in all 8 scanned states** (acceptance now fails on any axe violation). An axe critical
(`aria-required-attr` on the separator) that round 1's review advice had introduced was found by this run and fixed.

## Three iterations, each from rendered evidence

| | Seen in the render | Changed |
| --- | --- | --- |
| **1** | Four stacked chrome layers (title bar, boxed tabs, pane title, purpose) plus a status bar repeating on-screen facts: it read as a code editor. Companion pane degraded the system map into bordered cards. Selection shown three times. Arial-like fallback font. | Title bar and status bar removed; one 40 px band; plain text tabs with roving arrow-key navigation and `tabpanel` wiring; companion renders the real diagram; separator nudge starts from the rendered width; `aria-expanded` tracks resizes. |
| **2** | Diagram scaled up too far; 70 px gaps between turns; font stack still resolving to the default sans; axe critical on the separator. | Font stack reordered (now Inter / Adwaita Sans); diagram scale capped; earlier-turn tools float instead of reserving a row; separator exposes value and value text. |
| **3** | Codex on the renders: thread too narrow, artifact titles like toolbar labels, winner and recommendation flattened, dark dimming too faint, emphasis using the selection colour, inert empty workspace. | Artifact title block (20 px title, purpose, meta); thread 480 px at 15 px; leader total 20/600 with green "vorn", "Empfohlen" green again; neutral emphasis stroke; legible dark dimming; actions complete in both composer and selection bar; informative empty workspace; companion visibly secondary. A 1920 regression this caused (matrix flipping to its phone variant) was caught in the next render and fixed. |

## Does it read as a code editor?

The first render did; the final does not. Evidence: `evidence/first-render/` against `evidence/after/`. The title
bar and status bar were the editor signals and carried no information of their own; boxed tabs with separators
were the third. What remains — a rail, a thread, text tabs and a hairline between panes — reads, in Codex's words
on the final renders, as "a professional thinking tool, albeit still visually austere".

## Independent review of the rendered results (Codex CLI 0.172, read-only, images attached)

| Dimension | Baseline `f14c803` | After iteration 2 | Final |
| --- | --- | --- | --- |
| Visual craftsmanship | 6 | 6 | 7 |
| Information hierarchy | 5–6 | 5 | 7 |
| Interaction clarity | 5 | 6 | 6 |
| Cohesion | 6 | 7 | 7 |
| Accessibility (as visible) | 5–6 | 5 | 6 |
| Information fidelity | 6–7 | 8 | 7 |
| Sustained professional use | 6 | 6 | 7 |
| AI-native distinctiveness | 5–6 | 6 | 6 |

Texts: [r2](../design/reviews/codex-rendered-review-r2.md), [r3](../design/reviews/codex-rendered-review-r3.md).
The two reviews scored the baseline slightly differently (ranges shown). **The 9/10 target is not met; the honest
reading is a move from about 6 to about 7.** The reviewer is a different vendor's model looking at screenshots,
not a person using the application.

Of the ten criticisms of iteration 2, Codex judged five resolved, three partly, two not (empty workspace has no
action; icon glyphs still look small — their hit areas are 28 px but that is not visible in a still).

## Remaining weaknesses (seen, not guessed)

1. **Conclusion before machinery.** In Alternativen the two proposed decisions now sit below the fold at 1440;
   the scoring apparatus outranks the conclusion it supports. The next slice should lead with the conclusion
   and the next decision, and let weights collapse.
2. **Two homes for contextual actions.** Composer tray and selection bar both carry them. Each is complete, but
   one canonical place (beside the selected object, as concept B shows) would be clearer.
3. **AI-native distinctiveness did not move.** This round improved presentation, not the human–model working
   relationship. The object inspector with backlinks from concept C is still the strongest unbuilt idea.
4. The matrix is tight in the 600 px focused pane at 1920 (two headers wrap).
5. Timeline bars are all "geplant" grey before a reassessment (fixture semantics, inherited).
6. Screenshots were rendered in Adwaita Sans (Inter) on Linux; on macOS the stack resolves to SF. Not seen on a Mac.
7. Phone layouts pass the phone acceptance and axe checks but were not looked at or improved.
8. `studio-gallery.mjs` and `studio-motion.mjs` remain unguarded legacy launchers (not run here).

## Recommendation — one desktop direction

**Adopt `fable/desktop-design-studio-01b` as the single desktop direction and retire
`fable/desktop-design-studio-01`**, which holds no design work. Concretely:

1. Judge `docs/design/evidence/compare.html` yourself first; the decision is yours, and it is a visual one.
2. If accepted: delete the local branch and worktree `fable/desktop-design-studio-01` and stop its dev server on
   port 4377 (owner action; nothing there is worth keeping — this branch has its own before-set).
3. Do **not** merge PR #19 as it stands into PR #18. `codex/studio-ux-polish-01` rewrote the same `view.ts` and
   `studio.css` for mobile. Choose the base first, then re-apply in reviewable slices: tokens and type → top band
   and thread column → artifact title block and text tabs → selection bar → companion pane → primitives.
4. Adopt `DESIGN-LANGUAGE.md` now for both lines of work; it is independent of the code.
5. Next design slice, in order: conclusion-first artifact layout; one canonical action location; object inspector.

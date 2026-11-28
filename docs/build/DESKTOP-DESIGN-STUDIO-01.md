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

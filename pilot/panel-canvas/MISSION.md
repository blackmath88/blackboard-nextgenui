# MISSION · pilot/panel-canvas · Make Blackboard real

> **Historical reference.** This is a proposal for one changing canvas. No application landed on this branch. The instructions below describe the original assignment and are inactive.

Builder: **Claude Opus 5.5** (main thread + subagents). Adversarial judge: **Codex** (`codex exec -s read-only`).
Wall clock: **5:00**. Building stops at **4:20**; then wrap-up, which must be finished by **4:45**.
Branch: **`pilot/panel-canvas`** (from `origin/main` @ 17c7607). Folder: `pilot/panel-canvas/` (new and isolated; no edits to other pilots). Run log: `pilot/panel-canvas/RUN-LOG.md`.
The owner is not reachable. Log decisions in the run log, take the conservative option and keep going.

## 0 · What we are building

The vision ("What if we could start with a question and gradually grow the software we need to answer it?"):
- A conversation on the left, and **one object on an infinite canvas** in the middle.
- The object **changes form** as the work develops: seed → question → comparison → evidence → timeline → levers → map.
- Every item in it (option, criterion, risk, evidence, task, lever, decision) is a **persistent atom with a stable identity**. It *moves* to its new place when the form changes. It is never re-created.
- **Both directions work:** language changes the workspace, and direct manipulation (dragging a weight, moving the pilot bar, dragging a lever, selecting atoms) becomes context for the next turn.
- A form can be **pinned** as a live satellite beside the main object.
- Every form explains **why it has this shape and what it left out.**
- Generated actions are proposals; executing anything needs a human key.

**The visual reference is still being iterated by the owner in HTML.** Treat it as a moving target:
- Reference repo: `blackmath88/foldkit-teenage-wasteland`, branch `panel/widgets-blackboard`.
  - Use the **highest-numbered** `prototypes/*-blackboard*.html` file, which is `13-blackboard-canvas.html` at setup time. Newer numbers may land during the run.
  - Its embedded rationale is in `docs/rationale/` and the fit analysis in `docs/12-directions.md` (read both, especially "Can Blackboard actually work?").
- Earlier take: `11-blackboard.html` (module grid, pins/versions rail, FROM #msg, omitted list). Keep those features.
- **Consequence for the build order:** mechanics first, skin last. Build the domain, provider, forms and shell so that the visual layer can be swapped when a newer HTML lands. Record which reference file and commit SHA the skin follows.

**Prior art to reuse** (read before designing; copy, don't import across pilots):

| Need | Source |
|---|---|
| Provider boundary: untrusted JSON → Schema decode → record-level validation; fixture vs runtime (loopback only) | `pilot/foldkit-workbench/src/generation/{provider,proposal,validate,turn}.ts`, `src/main.ts` (runtime route rule) |
| Generative, persistent, bidirectional workspace already built once | `pilot/foldkit-workbench/src/studio/*`, `docs/build/GENERATIVE-EXPERIENCE-SESSION-0*.md`, `INTEGRATION-02*.md` |
| Composition schema and validator for generated UI | `research/generative-ui-01/lab/src/compose/*` |
| The same university scenario, scripted | `research/generative-ui-01/lab/src/generator/scripted.ts` |
| Chat stream, markdown, persistence | `pilot/foldkit-workbench/src/workbench/{chat-stream,chat-markdown,persistence}.ts` |
| Deterministic scoring and scheduling | `score()`, `ranking()`, `schedule()` inside `11-blackboard.html` / `13-blackboard-canvas.html` |
| PANEL tokens, parts and components in Foldkit | `foldkit-teenage-wasteland` branch **`panel/tiers` @ 898e8c9** (verified: 334 tests, 78/78 routes). Read its **`docs/missions/HANDOFF-tiers.md` → "What Blackboard can copy now"** first. Copy the whole `foldkit/src/panel/` tree into `src/panel/`, as that handoff requires, and cite the SHA in `src/panel/SOURCE.md` |

**Update 2026-12-12 · reuse the PANEL Blackboard set, don't rebuild it.** `panel/tiers` already ships these as verified components:
- split seam: `SplitSeam.split`
- canvas camera + minimap: `Camera.canvas`, `CameraGeometry`
- gantt: `Gantt.control`
- graph/map with list fallback: `Graph.control`
- weighted comparison: `Comparison.render`
- conversation column: `Conversation.render`
- form frame / why / origin: `FormFrame.render`, `Why.render`, `Origin.render`
- announcer and focus engines

It also has a composed reference in `surfaces/workbench/`. This changes the build plan:
- **S3 shrinks:** compose these components. The new work is the **morph**: one object, forms as layout functions over persistent atoms, keyed animation.
- **S5 shrinks:** it becomes a parity check against the latest blackboard HTML, not a skin build.
- **Use the freed time for S4** (pins as live satellites, versions, persistence) and for a **second scenario**. Use different content, to prove that the form choice follows the content shape (the primitives list in `docs/rationale/13-blackboard-canvas.rationale-v2.json`).

If a needed component is missing or wrong, copy and adapt it locally and log it. Never edit the PANEL repo from this run.

## 1 · Owner decisions for this run

- **Location:** a new pilot in this repo (`pilot/panel-canvas/`), not in the design-system repo.
- **Stack:** the same pins as `foldkit-workbench`: foldkit 0.170.0, @foldkit/ui 0.170.0, effect 4.1.4, @effect/platform-browser 4.1.4, and the same dev tooling.
  - **No other new dependencies.** `marked` / `katex` only if you copy the chat markdown, and at the same pinned versions.
- **No live model calls in this run.** The runtime provider is real code, but it may only talk to a loopback URL supplied at boot, and it is tested against a local mock server. No keys or credentials go in the repo or the browser, and no external network is used. Live trials are the owner's.
- **No merge, no push to `main`, no deploy, no PR.** One commit per slice, pushed to `pilot/panel-canvas`. Do not touch the open draft PRs or other pilots.
- **Scripted scenario:** the learning-platform scenario (fictional platforms Harbor, Kiln and Lumen) is the fixture. Synthetic data only.
- **Orange (scarcity vs "AI voice") is still an open owner question.** Follow the reference file as it is, put every orange use behind a token (`--signal`, `--ai`), and list each use in the handoff.

## 2 · Setup (≤ 15 min)

```bash
git fetch origin && git switch pilot/panel-canvas
date   # START → pilot/panel-canvas/RUN-LOG.md
gh api repos/blackmath88/foldkit-teenage-wasteland/branches/panel/widgets-blackboard -q .commit.sha   # reference SHA → run log
```

1. **Clone the reference repo** read-only (shallow) into a scratch dir *outside* this repo. Use the latest blackboard HTML and `docs/12-directions.md`.
2. **Read:** `README.md`, the foldkit-workbench `README.md` / `STATUS.md`, the `GENERATIVE-EXPERIENCE` session docs, `FOLDKIT.md` (copy it in from foldkit-workbench if the scaffold lacks it) and `node_modules/effect/AGENTS.md`.
3. **Scaffold** `pilot/panel-canvas/` from foldkit-workbench's `package.json`, `tsconfig`, `vite.config` and `vitest.config`. Use port **4330/4331** to avoid clashes. Run `npm install` and get an empty app green (`typecheck && test && build`).
4. **Check tooling:**
   - Screenshots: `playwright-core` with `/usr/bin/chromium`, or `chromium --headless=new --screenshot`.
   - Judge: `codex exec --help`.
5. **Time:** run `date` before every slice and log the elapsed time.

## 3 · Rules

- **COMPILE → DECIDE → IMAGINE.** Never ask the model a question typed state can answer.
  - Scores, rankings, schedules, the critical path, slack, lateness and **which forms are legal** are pure code with tests.
  - The model (fixture or runtime) only proposes reply text, atom additions and annotations, a form choice from the legal set, the why/omitted list and suggestions.
- **The Proposal is untrusted.** Every Proposal is Schema-decoded and validated:
  - unknown atom ids, a form outside the legal set, patches to computed fields or a stale revision mean **reject + log**, and nothing renders
  - follow the foldkit-workbench probe pattern: malformed, unknown id, unsupported action, stale
- **Foldkit conventions:** Model/Message/update/view, Commands for effects, Subscriptions for time and pointer streams, and no hidden mutable state. Read `FOLDKIT.md`.
- **Behaviour** comes from headless `@foldkit/ui` (Slider for weights, DragAndDrop for levers, Dialog, Tooltip, Tabs, Listbox, …). Don't re-implement it.
- **Parallel subagents work on disjoint folders only.** Only the main thread edits shared files:
  - `src/main.ts`
  - `src/model.ts` / `src/message.ts`
  - `package.json`
  - docs
- **Render before claiming.** Every visual slice gets screenshots that you have looked at.

## 4 · Build plan (cut from the end)

| Slice | Time | Content | Done when |
|---|---|---|---|
| **S0 · Design note** | 0:15–0:35 | `pilot/panel-canvas/DESIGN.md` covers: the atom schema (`kind`, `id`, `label`, fields, `fromMsg` provenance); the form vocabulary and legality rules (alternatives × criteria → comparison; dated tasks with dependencies → timeline; tasks with status → levers; relations → map; claims with sources → evidence); the Proposal schema `{ reply, atomPatches[], form, why: { reason, omitted[] }, suggestions[], baseRevision }`; and the context-out format (selection, current form, last direct manipulations such as "weight WORKLOAD 40→80"). Also map what you reuse from the prior art and what is new. | Codex **architecture judge** (§6) |
| **S1 · Domain + compile** | 0:35–1:20 | `src/domain/`: atom and Proposal schemas; pure `score/ranking/schedule/criticalPath/legalForms`; Proposal validation with probe tests. Port the fixture scenario (all 7 forms, 5–7 turns) as a `FixtureProvider` that returns raw JSON, exactly as a model would. | Unit tests cover every compute function and every rejection path |
| **S2 · Provider + turn loop** | 1:20–1:55 | A `ProgramProvider` Effect service (fixture + loopback runtime). The turn loop: user text or a direct manipulation → `TurnRequest` (with context out) → Command → decode → validate → `ProposalAccepted` / `ProposalRejected`. Chat messages and event lines ("You set weight …") go in the transcript. The runtime is tested against a mock loopback server in vitest. | Story tests replay the whole scenario through the provider; the rejection probes are visible in the UI as a quiet rejected-proposal line |
| **S3 · Canvas + forms + morph** | 1:55–3:05 | An infinite canvas: pan (drag / arrows), zoom (wheel / +/−), FIT, minimap. **Each form is a pure layout function** `atoms → { id → {x, y, w, h, face} }`. The view keys elements by atom id and animates position changes, off under reduced motion. Comparison with live weight faders and re-sort; evidence with a conflict pair; timeline with a draggable pilot (pointer + keyboard) and computed dates and slack; levers with drag → the schedule changes; map. A form dial switches between the forms you have reached, with no model call. Selection → context chip. | Up to 3 subagents: canvas camera + minimap · comparison/evidence/map layouts · timeline/levers + drag. Screenshot of every form; atom identity proven by a test (same DOM key across forms) |
| **S4 · Why, pins, versions, persistence** | 3:05–3:45 | A "why this shape" note and Why mode (reason + omitted list, from `Proposal.why`). `FROM #msg` provenance on atoms and forms; clicking scrolls the chat. **Pin a form → a live satellite** beside the main object. Snapshot a version and restore it. Persist to `localStorage` (copy the foldkit-workbench pattern) and reload into the same state. Human key for any generated action (commit pattern). | Scene tests for pin, version restore and reload; the generated action stays inert until the key |
| **S5 · PANEL skin pass** | 3:45–4:20 | Apply the copied PANEL tokens and parts to match the latest reference HTML. Reload the reference SHA first in case a newer file landed. Record the file and SHA in `src/panel/SOURCE.md`. Check 1440 and 900 px; under 900 px, chat and canvas become tabs. Run axe (`axe-core` is a dev dependency) on the main view. | Side-by-side screenshots (reference HTML vs app) for 4 forms; Codex **visual judge** |

**If time runs short:** cut S5's polish (keep the tokens and the tab layout), then pins in S4. Never cut validation, the compute tests or atom identity.

## 5 · Wrap-up (4:20–4:45)

1. **Checks:** `npm run typecheck && npm test && npm run build` plus the screenshot run; paste the outputs.
2. **Handoff:** write `pilot/panel-canvas/HANDOFF.md` with:
   - what works: a scenario walkthrough with screenshots
   - evidence per slice and the judge verdicts
   - the reference SHA the skin follows
   - orange uses
   - what is scripted vs real
   - how to try the runtime provider with a loopback route
   - open owner decisions
   - the next three slices: live trial, a second scenario to prove the content-driven form choice, IMAGINE forms via the generative-ui-01 compose schema
3. **README:** add the pilot to the root `README.md` folder map, as one line.
4. **Push** `pilot/panel-canvas`. No merge, no PR.

## 6 · Adversarial judge protocol (Codex)

Always run `codex exec -s read-only -C "$PWD"`. Attach screenshots with `-i`, save with `-o judge/<slice>/verdict.md` (`judge/` is git-ignored; add it to `.gitignore`), and copy final verdicts to `pilot/panel-canvas/reviews/<slice>.md`. Codex's job is to **break** the work.

- **Architecture judge (S0, and again after S2):**
  > Read DESIGN.md, src/domain/**, src/provider/** and the prior art in pilot/foldkit-workbench/src/generation/. Attack:
  > (1) any place the model can set a computed value or a form outside the legal set;
  > (2) atom identity that can break across forms;
  > (3) context-out that loses what the user did;
  > (4) a runtime provider that can reach a non-loopback network or leak a credential;
  > (5) where it duplicates prior art instead of reusing it;
  > (6) what will not generalise to a second scenario.
  > Max 7 BLOCKING issues. Last line exactly: VERDICT: PASS or VERDICT: REVISE
- **Interaction judge (S3, S4):** screenshots of every form, plus test output. Attack Foldkit conventions, keyboard paths (pan, zoom, pilot, levers, weights), reduced motion, atom morph correctness, pin/version/reload, and generated actions that execute without a human key. Max 6 BLOCKING issues, same last line.
- **Visual judge (S5):** reference HTML | app side by side. Attack parity (seams, carriers, depth, colour families, DM/seg7) and whether the canvas reads as a real instrument or as a website. Max 5 BLOCKING issues, same last line.
- **Loop:** at most 2 revise rounds per slice. Always fix correctness, trust-boundary and a11y bugs. Log taste findings. If codex fails, do a self-critique with the same prompt and mark the slice **unjudged**.

## 7 · Stop and log instead of continuing

- Anything that needs a live model call, a credential, an external network or a new dependency.
- A change outside `pilot/panel-canvas/` (except one README line) or in the reference repo.
- The reference HTML changes so much mid-run that the skin can't follow. Finish the mechanics, skip S5 and log it.
- 4:45 elapsed: commit what is green, write the handoff and stop.

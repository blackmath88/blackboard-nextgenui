# Session 02 preparation: live model composition

> Integration note (Codex, 2026-11-28): this is the preserved upstream preparation from PR #18 `e0c85c8`, not an accepted live-run plan. Its base recommendation predates the reconciled integration candidate. Model names, prices and budget controls are unverified proposals. Independent review found semantic-validation, action-fidelity, scoring and spend/cancellation gaps; see [integration verdict](SESSION-015-INTEGRATION.md) and [current implementation brief](SESSION-02-IMPLEMENTATION-BRIEF.md). The 19-step offline set complements, and does not silently replace, the historical 21-turn plan. No Fable exploration is constrained by this evaluation baseline.


**Status: prepared offline. No live call has been made. Nothing below is authorised until the owner says so.**

- Prepared 2026-11-28 on bruh (macOS), branch `claude/generative-experience-01`, draft PR #18, on top of `1a7a23e`.
- `1a7a23e` is accepted as the closure of the mobile round. Its open findings are in [BACKLOG.md](BACKLOG.md); no further review scores are being pursued.
- Read for this: `GENERATIVE-EXPERIENCE-SESSION-02-HANDOFF.md` (this branch), and `SESSION-02-IMPLEMENTATION-BRIEF.md`, `SESSION-015-CLOSURE.md` and `docs/HANDOFF.md` at `3786f7b` on `codex/studio-ux-polish-01`.

## 1. Objective

Show that a real model can compose useful, good-looking, interactive Blackboard workspaces through the existing schema, validator and runtime, and is not merely choosing one of the hand-written views.

"Compose" is made measurable (section 6): a layout whose shape is not one of the shipped fixtures, built from at least three kinds of component, with parts wired to each other.

## 2. Reconciliation: PR #18 and `3786f7b`

Three lines of work now exist. None has been merged into another, and none was merged here. The conflict lists come from `git merge-tree`, which writes nothing.

| | PR #18 (`1a7a23e`) | Studio UX polish (`3786f7b`) | Desktop Design Studio (`e30c3f8`) |
| --- | --- | --- | --- |
| Branch | `claude/generative-experience-01` | `codex/studio-ux-polish-01` | `fable/desktop-design-studio-01b` |
| Based on | — | `4279278` (end of session 01) | `f14c803` (before the final mobile round) |
| Host | bruh (macOS) | nuc (Linux) | nuc (Linux) |
| Product source changed | 13 files, +2,195 −817 since `4279278`, plus `eval/` | 14 files, +1,309 −286 | 5 files, +870 −837 |
| Browser-verified | Yes, but outside the sandbox (see section 3) | Yes, inside the sandbox: 47 acceptance + 58 UX checks, dev and production | No. Static review only |
| Conflicts with PR #18 | — | 11 files: `view.ts`, `studio.css`, `update.ts`, `markdown.ts`, `derive.ts`, `mount.ts`, `artifact.ts`, `message.ts`, `subscriptions.ts`, `replay.ts`, `studio.test.ts`, plus the README | 2 files: `view.ts`, `studio.css` |

**What each has that the others lack**

- **PR #18:** the mobile compositions and journey checks, the Überblick rewrite, stop/retry/edit, and now the Session 02 evaluation code (`src/studio/eval/`).
- **`3786f7b`:**
  - the isolation harness (`scripts/verify/`: bubblewrap sandbox, owned-server proof, fail-closed guards)
  - a richer Markdown renderer (marked lexer into a closed vocabulary, KaTeX to MathML)
  - a draggable split divider
  - the UX harness with a phone loop
  - the Session 02 brief with its source-checked requirements
- **`e30c3f8`:** a different desktop shell (title bar, dense rail, fixed thread column, companion pane, docked selection bar on desktop) and a written design language. It has never been rendered.

**Recommendation: use PR #18 as the Session 02 base, and port; do not merge.**

1. Bring `scripts/verify/**` from `3786f7b` first. It is all new files, it conflicts with nothing, and it is the isolation the brief requires.
2. Implement the brief's offline transport on PR #18.
3. Port the Markdown renderer and the split divider later, as separate reviewed changes. They are UX work, not needed for the experiment, and `markdown.ts` conflicts.
4. Leave the Design Studio branch alone. Its shell consumes the same `Representation` and `WorkspacePatch`, so model output is equally valid there. It needs its own first browser run before anyone builds on it.

This choice is the owner's. The alternative is to base Session 02 on `3786f7b` and re-do the mobile round's work there, which I do not recommend.

## 3. Isolation: what is and is not in place

The closure record on `3786f7b` establishes the isolation standard: a disposable source export inside bubblewrap, private network namespace, loopback only, an owned server proven by socket inode, and a Vite config that never imports the model middleware.

**That standard was not met by this branch's browser checks, and I should have said so at the time.**

- bubblewrap does not exist on macOS. Every browser check in sessions 01.5 and the mobile rounds ran on bruh against a dev server I started on strict port 4330, with fresh browser contexts and synthetic storage, but with no network namespace.
- The default `vite.config.ts` loads the `unibas` plugin. I checked what that did: the plugin registers nothing unless `BLACKBOARD_UNIBAS=1`, and that variable is unset on this machine. Its routes also accept only origin `127.0.0.1:4320`. So the UniBas middleware was not active in those runs, and the studio page never calls it. The plugin file itself was still loaded into the dev server process.
- In this session I ran only the typecheck, the unit tests and a build to a temporary folder. No dev server and no browser.

**Consequences for Session 02**

- Port the isolated Vite config so that no future run loads `unibas.ts` at all.
- Browser verification should run on nuc inside the sandbox, or the owner should approve a macOS equivalent in so many words.
- The first live experiment (section 8) needs neither a browser nor a server, which is why it is proposed first.

## 4. Authorisations A1–A6

Each is a separate decision. Granting one does not grant another. Prices are those in the Claude API reference loaded in this session; confirm them in the Console before the run. The ledger is the authority, not these estimates.

### A1 — Provider and credential

- **Scope:** one Claude API key in a dedicated Console workspace (for example `blackboard-dev`), created by the owner. Used only by the evaluation runner and, later, the local gateway.
- **Cost:** none by itself.
- **Data exposure:** the prompts and model outputs of this experiment go to the Claude API over TLS, under the workspace's default retention. Nothing else leaves the machine.
- **Execution boundary:**
  - The key lives in the macOS Keychain or an env file outside the repository.
  - Only the runner process reads it, from its environment.
  - I never read, print, log or commit it, and it never enters a browser bundle.
- **If granted:** live calls become technically possible, still bounded by A2–A6.
- **If not granted:** everything stays offline. There is no fallback: not the UniBas route, not the Claude subscription or Claude Code as an application route, not a local model.
- **Stop:** any sign the key has left the runner ends the session and the owner rotates the key.

### A2 — Spend cap

- **Scope:** a workspace spend limit set by the owner in the Console (enforced by the provider), plus the runner's own cap, which stops before any call whose worst case could cross 80 % of it.
- **Cost:**
  - First experiment: runner cap **USD 5**, so it stops at USD 4. Worst case for the proposed run is about USD 2; expected is under USD 1 (section 8).
  - Whole of Session 02, as the handoff proposed: workspace limit USD 25, in-app cap USD 20.
- **Data exposure:** none.
- **Execution boundary:** the cap is checked before each call, against a deliberately pessimistic estimate (every input character counted as a token, the full output allowance used). No retries, so a failure cannot multiply spend. Verified offline against a stub.
- **If granted:** money can be spent up to the cap, and not beyond it by the runner.
- **If not granted:** no live call.

### A3 — Models

- **Scope:** which model ids the runner may call. Proposed: `claude-sonnet-5-5` as the main route; `claude-haiku-5-5` and `claude-opus-5-5` once each for comparison.
- **Cost per million tokens (input / output):** Haiku 5.5 $0.10 / $0.50, Sonnet 5.5 $2 / $10, Opus 5.5 $4 / $20.
- **Data exposure:** the same prompts go to each approved model.
- **Execution boundary:** the runner refuses any model id it has no price for, and never switches model after an error.
- **If granted in part:** only the approved ids run. The first experiment needs Haiku and Sonnet only.

### A4 — Data

- **Scope:** the frozen evaluation set (`evidence/session-02/eval-set.json`) and the session state the runner generates from the model's own replies.
- **Data exposure:** invented dossiers only: made-up product names, institutes marked "fiktiv", an invented project plan and system. No real project, person, institution or Knowledge Lab content. No institutional data.
- **Execution boundary:** the runner sends nothing but the catalogue prompt, the packet and the step prompt. It has no file, tool or retrieval access to give the model.
- **If not granted:** no live call. There is no other data set.

### A5 — Local model

- **Scope:** confirmation that no local model is used. The Ollama instance on `127.0.0.1:11434` holds `nomic-embed-text` and may serve Knowledge Lab.
- **Cost and exposure:** none.
- **Execution boundary:** the runner contains no local-model transport. It opens no listening socket and contacts no localhost service.
- **Consequence:** there is no offline "real model" fallback. If the API is unavailable, the experiment waits.

### A6 — Supervision

- **Scope:** who watches the run. Either the owner attends, or the owner starts an external deadline supervisor.
- **Cost:** the owner's time, about 20 minutes for the first experiment.
- **Execution boundary:** one foreground process with a wall-clock limit. It makes at most 40 calls, then exits. No background or scheduled runs.
- **If not granted:** no live call. An unattended run is not proposed.

### Two further decisions, outside A1–A6

- **Integration base** (section 2). Needed before the transport is implemented, not before the first experiment.
- **Where the runner may execute.** A live call needs outbound network to one host, `api.anthropic.com`, which the no-network sandbox forbids by design. Proposed boundary for the first experiment: a single Node process on bruh, no browser, no server, no other outbound host. This needs the owner's explicit yes, because it is execution outside the sandbox.

## 5. Offline work and work that needs approval

**Done offline in this session**

| Piece | File |
| --- | --- |
| Semantic validation of patches (dangling edges, lanes, scores, bindings, sources, references; ranges; duplicates) | `src/studio/eval/semantic.ts` |
| Composition measure: structural signature, novelty against the shipped fixtures, linkage | `src/studio/eval/composition.ts` |
| Five journeys on synthetic data, with reference answers computed from the same data as the prompts | `src/studio/eval/journeys.ts` |
| Scoring: validity, facts, contradictions, unsupported numbers, continuity, latency, tokens, cost | `src/studio/eval/score.ts` |
| Headless runner with spend guard, ledger, no-retry rule; stub transport for rehearsal | `src/studio/eval/runner.ts` |
| Frozen evaluation set, checked by a test | `docs/build/evidence/session-02/eval-set.json` |
| 22 new unit tests (88 in total, all passing) | `eval.test.ts`, `runner.test.ts` |

**Can proceed offline, not yet done**

- Port `scripts/verify/**` and the isolated Vite config.
- The brief's transport slice in the studio itself:
  - a turn transport behind the director boundary, with fixture mode as the default
  - request generations, so stale, duplicate, cancelled and other-conversation completions are ignored
  - semantic validation on the commit path
  - pane-qualified selection with revisions
  - a real byte bound on the packet with defined truncation
  - a failure and retry state without automatic re-requests
- The brief's five loop traces and its negative cases, against a local synthetic streaming stub.
- The browser side of the evaluation (visual quality, interaction, accessibility of model-made workspaces): rendering recorded replies through the existing gallery, journey and axe scripts.

**Needs explicit approval**

| Action | Needs |
| --- | --- |
| Any live model call | A1–A6, and the execution decision above |
| Installing `@anthropic-ai/sdk` (the live transport uses the official SDK) | Owner's OK for the new dependency |
| Any browser or dev-server run on bruh | Explicit approval; otherwise run on nuc in the sandbox |
| Installing a WebKit build | Explicit approval |
| Merging or rebasing any of the three branches | Owner's decision on the base |
| The local gateway and "Live" mode in the studio UI | A1–A6 for the full session, after the first experiment |

## 6. Experimental design

### The five journeys

All prompts are German. Each opening carries its own invented dossier, so a correct answer must come from the prompt, not from prior knowledge. 19 steps in total.

| # | Journey | Steps | What the human does | Reference, computed in code |
| --- | --- | --- | --- | --- |
| 1 | Research question → synthesis → evidence | 4 | Selects a finding and asks why; asks for the weakest finding; asks a text-only side question | Which of five studies carry which finding; sample sizes |
| 2 | Technology comparison → matrix → changed priorities | 4 | Raises the cost weight from 1 to 5; selects two options to compare; text-only side question | Lumen 31, Tessera 28, Kontor 22; after the edit Tessera 48, Lumen 39, Kontor 38 |
| 3 | Project → plan → dependencies → revised timeline | 4 | Moves a card to done; reports a two-week delay; selects a task and asks what depends on it | End in week 8, then week 10; the critical chain; three dependents |
| 4 | Architecture → diagram → node → explanation | 4 | Selects the event bus; asks what fails without it; asks for a cache to be added | Neighbours of the node; three downstream components; all ten nodes kept |
| 5 | Open question → an interface the application did not foresee | 3 | Lengthens one section; asks for a second view of the same thing | 90 minutes, 100 after the edit, 10 over |

Interactions name objects by their visible label, because the model chooses the ids. If the model's workspace does not offer the object, that is recorded as a finding and the prompt is still sent.

The handoff's 21-turn set (four scenario openings with three follow-ups each, plus five novel questions) is kept as a later regression run. The five journeys are the primary experiment because they test complete loops with checkable answers.

### Measures

| Measure | How | Automated |
| --- | --- | --- |
| Composition validity | Reply parses; a patch is present exactly when the step calls for one; zero semantic issues | Yes |
| Factual fidelity | Reference facts found; listed contradictions absent; numbers in the prose that the dossier does not support | Yes |
| State preservation | The human's edited value and moved card reach the next prompt and survive later patches; an evolving step keeps the pane id and its object ids | Yes |
| Composition, not template choice | Novelty against the seven shipped fixtures, kinds of component, links between parts (journey 5 must pass all three) | Yes |
| Latency | Per call, median and p90 | Yes |
| Token consumption | Input, cached input, output and cost per call, from the provider's usage figures | Yes |
| Visual quality | Recorded replies rendered in the studio at four sizes; judged blind against the fixtures by the owner | No: needs a browser run and a person |
| Interaction quality | The journey checks run on the model-made workspace: select, edit, move, discuss | Partly: needs a browser run |
| Accessibility | axe on each model-made workspace; target sizes | Needs a browser run |

### Does the model compose, or choose a template?

- Each representation is reduced to its tree of component kinds, ignoring all text and ids.
- **Novelty** is 1 minus its closest similarity to any shipped fixture. A calculator of sliders, derived metrics and bars is matched to our budget fixture whatever its topic, and does not pass.
- **Linkage** counts live connections: a metric fed by sliders, a bar bound to an assumption, a weighted criterion, a finding citing a source, a warning that follows a value.
- Journey 5 passes only with novelty ≥ 0.5, at least three kinds of component, and at least two links. These thresholds are frozen with the set.

**Limits of this measure**
- It cannot tell a model that re-derived a good familiar pattern from one that copied it.
- It rewards unfamiliar shapes whether or not they are good.
- It is a screen for the human judgement, not a replacement for it.

### What the offline work already found

- A hand-calculated reference total was wrong (Kontor 23 instead of 22); the computed one caught it. References are now only ever computed.
- The first duplicate-id rule rejected a shipped fixture that deliberately shows one object in two components. The rule now applies within a component, and to slider ids across a representation.
- My own "novel" example was structurally the budget fixture. The measure refused it, as it should.
- Four of five journey openings exceed the packet's 600-character request clip (backlog S2).

## 7. Parallel work: contracts, not merges

Both parallel efforts keep their own branches and their freedom. This is what Session 02 promises them and asks of them. Details are in [SESSION-02-CONTRACTS.md](SESSION-02-CONTRACTS.md).

- **Fable Desktop Design Studio** (`fable/desktop-design-studio-01b` at `e30c3f8`; a sibling `-01` exists on nuc and is not on the remote).
  - It may change anything in the shell and stylesheet.
  - It should not change `spec.ts`, `catalogue.ts`, `context.ts` or the interaction types without a note, because model replies are validated against them.
  - Session 02 will hand it recorded model replies, so its shell can be tried with model-made content.
- **Generative UI Research Lab.** I found no branch or document for it on the remote. The contract file states what Session 02 can offer it (the frozen set, the scorer, recorded replies) and what findings would be useful back. I need a pointer to where its work lives.

Nothing from either is merged here, and nothing here is pushed to their branches.

## 8. Approval request: first controlled live experiment

**What it is:** a headless contract check. One Node process plays the five journeys against the API and scores the replies. No browser, no dev server, no listening socket, no UI change.

| | |
| --- | --- |
| Calls | 19 on Haiku 5.5, then 19 on Sonnet 5.5. 38 in total, hard limit 40. No retries. |
| Models | `claude-haiku-5-5`, `claude-sonnet-5-5` |
| Spend | Runner cap USD 5, stops at USD 4. Worst case about USD 2 (Haiku 0.10, Sonnet 1.90), counting every input character as a token and the full 6,000-token output allowance on every call. Expected under USD 1. |
| Data sent | The catalogue prompt, the frozen synthetic journeys, and state derived from the model's own replies |
| Network | Outbound to `api.anthropic.com` only |
| Runs on | bruh, one foreground process, attended, about 20 minutes |
| Writes | Raw replies, scores and the usage ledger to a gitignored folder; a summary to `evidence/session-02/` |
| Not included | The gateway, "Live" mode in the studio, Opus, the 21-turn set, any browser run, any merge or deploy |

**What it will answer**
- Does the model emit the `<workspace>` marker and a schema-valid, semantically sound patch, and how often?
- Are its numbers and recommendations right against the references, and do they follow the human's edits?
- Does it keep pane and object ids when evolving a view?
- Does journey 5 produce a composition that is not one of ours?
- What do a turn's latency and tokens actually cost?

**What it will not answer:** whether the results look good or work well for a person. That needs the rendered run and the owner's blind comparison, which come after.

**To approve, the owner needs to:**
1. A1: create the workspace and key, and put the key where the runner can read it.
2. A2: set the workspace spend limit, and confirm the USD 5 runner cap.
3. A3: confirm Haiku 5.5 and Sonnet 5.5.
4. A4: confirm the synthetic set as the only data.
5. A5: confirm no local model.
6. A6: say when they will attend.
7. Confirm the two extra items: installing `@anthropic-ai/sdk`, and running this one process on bruh with outbound access to the API host.

Until all seven are stated, nothing live runs.

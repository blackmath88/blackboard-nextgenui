# Evaluation

**Scale:** 1–5. A score above 3 requires evidence from this session (a test, a measurement or an artefact). Without evidence the score is "—", not a guess. Comparisons:
- **Studio** = the shipped studio on `fable/persistent-experience-01` (read, not run).
- **ChatGPT** = publicly documented behaviour (Appendix A).

Independent review: the Codex CLI is **not installed** on this machine, so no Codex review was run. All scores are mine and should be treated as self-assessment.

| Dimension | Lab | Evidence | Studio | ChatGPT (documented) |
|---|---|---|---|---|
| Visual quality | **—** | No browser was run. The static gallery was generated but never looked at rendered. The CSS follows the studio tokens. I cannot score what I have not seen. | Rendered evidence exists in the repo (PR #19–#21) | Reference standard; not measurable here |
| Compositional flexibility | **4** | 17 compositions from 31 of 33 primitives. 4 families recompose identical facts (digest-checked). One specimen (tipping map) is not expressible in studio views. *Limit:* all are hand-written, so this shows what the catalogue **can** express, not what a model **will** compose. | 2 (self-scored 2/20 on generative richness; view-shaped leaves) | High (documented examples: calculators, maps, games) |
| Task appropriateness | **3** | The prose-vs-surface heuristic and pattern catalogue (24 patterns with when-not). The loop returns prose when nothing helps. Not evaluated by any human. | 3 | Documented intent; no published criteria |
| Interaction quality | **2** | Typed controls, selection, sliders, tabs, steps and field clicks work in pure tests. Keyboard and pointer behaviour were not observed in a browser. Drag (the studio has card moves) is not in the catalogue. | 4 (verified in sandboxed browser runs per its records) | — |
| State continuity | **4** | Reconciliation by name and kind. Human values survive evolution, recomposition and additive patches (`loop.test.ts`). Kind changes are dropped and reported. Replay is identical. *Limit:* no persistence to storage in the lab. | 4 (pins, history, human values by id; persisted) | Within thread only; checklists persist on refresh (D) |
| Accessibility | **2** | Roles, labels, `aria-pressed`, `aria-current` and radio/tab/switch semantics are emitted by host primitives. Data views have text alternatives (gantt rows labelled; the field grid has per-cell labels). Untested with assistive technology. The tipping field is 121 buttons: probably poor for screen-reader users. | 3 (A1–A4 backlog items) | — |
| Model compatibility | **—** | No model was called. Contract size is about 21k characters of JSON Schema (studio: about 11.8k). `Expr` is recursive (`$ref`), so it is not usable under Anthropic strict mode or llama.cpp grammars without unrolling. | — (Session 02 not run) | — |
| Latency and rendering cost | **3** | Pure render per specimen, inert builder, Node: 0.7–7.6 ms; tipping map 13.6 ms (50-run mean). JSONL per specimen 1–6.2k characters (≈250–1,600 tokens at 4 characters per token). Not measured in a browser. | — | Generation latency not published |
| Security boundaries | **4** | 26 adversarial specimens, each a test. Action gating, effect re-checking and packet isolation from fact text are tested. *Limits:* honesty checks are heuristic; artifacts are not on a separate origin; no browser verification of sandbox or CSP. | 3 (opaque-origin artifact, sender check, schema decode; semantic checks not on the commit path, per BACKLOG S1) | Separate-origin sandbox for apps (D) |
| Implementation complexity | **2** (higher is simpler) | About 2k lines for contract, validator, evaluator, host and renderer, plus about 1k for the lab app. Thirty expression operations and nine queries to maintain. Foldkit breaking minors add cost. | 3 | — |

## Failure cases observed in this session

These are the problems that surfaced while building; each is detailed in `09-failed-experiments.md`.

1. **A plausible-but-wrong expression validated and rendered.** My first synthesis "Gestützte Aussagen" metric was `len(pick(pick(findings,'strength'),'0'))`. It is meaningless, yet it passed every stage and displayed a confident number. The validator checks *well-formedness*, not *meaning*. This is the most important failure for approach B.
2. **A hand-written "incremental" patch was larger than the original surface.** It resent 9 nodes against 7. Patch authoring is error-prone even for a careful author.
3. **A refusal gave the wrong reason.** An overreaching reply failed on a missing child before the contract stage could report the unregistered action.
4. **The fixture was tuned.** My hand-computed critical path was wrong: the plan ends in week 35, not 33. I moved the synthetic deadline from week 34 to 36 so that the baseline meets it and the delay sliders tell a story. This is disclosed because it is exactly the kind of quiet adjustment that makes demos look better than reality.
5. **A security test matched on strings.** It flagged the fact id `src.survey` as a `src` attribute. It was replaced with a structural vnode walk.

## What would change the scores

- **Visual quality and interaction:** one approved, sandboxed browser run of `dist/` at 1440 and 1024 (light and dark), plus keyboard-only passes.
- **Model compatibility:** the 19-step set run against both contracts with recorded replies; the parse, validation and novelty rates; human judgement of fit.
- **Accessibility:** an axe run plus one screen-reader pass of the comparison, timeline and tipping map.

# Generative UI Research Lab 01

An independent research session on genuinely generative interfaces for Blackboard. The model **composes** a surface from validated primitives; the host keeps rendering, state, authority and provenance.

**Status:** research. Nothing here is an accepted decision, and nothing touches the studio, PR #18, Session 02 or the Desktop Design Studio branch.

## What is real and what is scripted

| | |
|---|---|
| Synthetic | All facts (`lab/src/facts/fixture.ts`, a fictional "Kursplattform 2027"). |
| Scripted | All 17 specimen compositions and all 26 adversarial specimens (written by hand). The conversational generator (`lab/src/generator/scripted.ts`) is a deterministic function of the context packet. **No model was called.** The UniBas route was not touched. |
| Real code path | Everything after the generator: JSONL streaming, validation, rendering with Foldkit, typed interaction, reconciliation, context packet, approvals, replay. |
| Not done | No browser was launched (the repo requires approved isolated execution). No live inference. No Codex review (CLI not installed). |

## Read

1. [Research report](docs/01-research-report.md): findings, the ChatGPT study (documented vs observed vs hypothesis), the recommendation.
2. [Pattern catalogue](docs/02-pattern-catalogue.md): 24 patterns with when / when not / state / Blackboard.
3. [Framework and protocol comparison](docs/03-framework-comparison.md)
4. [Architecture](docs/04-architecture.md): A vs B vs C, the hybrid, Foldkit/Effect coexistence.
5. [Component and action schema](docs/05-schema.md)
6. [Security and trust boundaries](docs/06-security.md): 26 adversarial specimens.
7. [Evaluation](docs/07-evaluation.md): conservative scores, failure cases.
8. [Roadmap](docs/08-roadmap.md)
9. [Failed experiments and rejected approaches](docs/09-failed-experiments.md)
10. [Recommendations for the Desktop Design Studio](docs/10-desktop-design-studio.md)
11. Appendices A–E: dated research notes and the repository digest.

## Look

- `gallery/index.html`: a static page with all 17 specimens in their initial state, rendered in Node by the lab's renderer (no scripts). **Not checked in a browser.**
- The interactive lab: three pages.
  - *Exemplare*: specimens with an inspector for composition, state, context packet and checks.
  - *Kreislauf*: the conversational loop with streaming preview, evolution, recovery and approvals.
  - *Abgewiesen*: the attacks.

  Build it with `npm run build` and open `dist/` through an approved runner.

## Run (Node only)

```sh
cd lab
npm ci
npm run typecheck   # tsc, strict
npm test            # vitest, node environment: 88 tests
npm run build       # vite build → dist/
npm run gallery     # regenerates ../gallery/index.html
```

Pinned to the studio's versions: `foldkit 0.170.0`, `effect 4.1.4`, `@effect/platform-browser 4.1.4`.

## Layout

```
lab/src/facts/      synthetic fact document, digest, host queries (schedule, ranking, cost …)
lab/src/compose/    schema (Effect Schema), expressions, validator, stream, state, actions, artifact markup
lab/src/render/     Foldkit renderer: one host view per primitive
lab/src/host/       pure surface host: (Host, Event) → Host; loop test
lab/src/specimens/  scripted compositions and adversarial specimens
lab/src/generator/  SCRIPTED generator standing in for a model route
lab/src/lab/        the laboratory app (Foldkit)
lab/scripts/        static gallery generator
```

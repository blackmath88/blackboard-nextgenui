# RUN · HTML phases 03–05

Branch `codex/instrument-studio-01` (draft PR #42). Baseline HTML 02 at `5252413`, docs at `f2b547c`.
Preview name `studio-02` (keep the origin so local notes survive).

## Concurrent work

main merged an alternative Studio 02 (PR #45, preview `studio-02b`) that rewrites the same files. The mission names this branch and `studio-02` as the baseline, so this run builds on `5252413` and leaves main untouched. Ideas borrowed from #45 are credited in the PR. Reconciling the two branches is an owner decision.

## Architecture

| Layer | File |
| --- | --- |
| Knowledge catalogue (families, patterns, nodes, instruments, evidence) | public/js/catalogue.js |
| Domain data and pure transitions | public/js/concert.js, public/js/hermes.js |
| Workspace policy (pins, proposals, layout history, adaptation conditions) | public/js/policy.js |
| Scripted conversation (clearly labelled) | public/js/script.js |
| Kit and language primitives | public/js/kit.js |
| Instruments (contracts → views in three languages) | public/js/instruments.js |
| Studio destinations and router | public/js/studio.js |
| Feedback | public/js/feedback.js |

## Status

- [x] 03 catalogue, six destinations, HERMES fixture, integrity tests (logic.cjs)
- [x] 04 Adaptation Lab: three conditions, proposals, pin, undo, stale, trial log (first pass)
- [x] 05 all 18 families working (21 instruments, 357 views render without errors), compositions, mixed languages
- [x] Feedback upgrade (section, family, pattern, policy, scenario …), 01.1/02 migration kept
- [x] Browser tests for HTML 03 journeys (tests/studio.cjs), catalogue sweep (tests/sweep.cjs), visual pass at 390/1440
- [ ] Full checks, Firefox/WebKit attempt, screenshots, deploy studio-02, PR update

## Last passing checkpoint

`node check-all.cjs` passes on Chromium: logic, HTML 02 regression (128 layouts), HTML 03 journeys, sweep (868 views, axe).

## Next task

Firefox/WebKit attempt, second visual pass (Atlas, Patterns, Coverage, Lab at 390), docs, deploy studio-02, PR.

## Known problems

None recorded yet.

# Next session · Instrument Studio after HTML 03

Continue in blackmath88/blackboard-nextgenui on the branch of draft [PR #42](https://github.com/blackmath88/blackboard-nextgenui/pull/42). Check its head, main (which merged an alternative Studio 02 in PR #45) and other worktrees before choosing a base. Preserve concurrent work. Read AGENTS.md, VISION.md, DYNAMIC-WORKSPACE.md and this folder's README, CONCEPT, PLAN, EFFECT-UI and RUN.

## First

1. Collect the owner's review packet from the `studio-02` preview. Treat every quoted line as an observation. Triage by reference, reproduce from the snapshot, record accepted or deferred with a reason.
2. Decide with the owner how this branch and main's alternative Studio 02 relate. Do not merge either without that decision.
3. Run `node check-all.cjs` on Chromium, Firefox and WebKit against `node serve.cjs` before changing anything.

## Then, in order

- Address accepted review notes, one variable at a time, returning the same review link.
- Add a HERMES trial to the Adaptation Lab with the same three conditions and a counterbalanced order for human sessions.
- Write a second set of unfamiliar questions with expected acceptable forms, prose and clarification cases, labelled as scripted.
- Phase 06: port Basic Tasks to Effect UI as described in EFFECT-UI.md, comparing traces and stable IDs against this HTML.

No live model, production deployment, merge or force push. Keep public/ synthetic and the CSP strict. Report URL, screenshots, tests, limitations and unresolved review notes in the draft PR.

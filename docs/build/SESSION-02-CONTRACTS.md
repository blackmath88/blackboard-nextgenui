# Session 02 contracts for parallel work

> Integration note: “fixed” below means a baseline for comparing this proposed Session 02 experiment, not a restriction on either independent Fable mission. They may explore other contracts and architectures; adoption remains a separate bounded decision. The evaluator is offline experimental code, not a production semantic or spend gate.


For the Fable Desktop Design Studio and the Generative UI Research Lab. Each keeps its own branch and its own freedom. Nothing here is a merge request, and Session 02 will not push to either branch.

## What Session 02 treats as fixed

A model reply is validated against these. A change to any of them changes what a model must produce, so it should come with a note in the changing branch's session record.

| Contract | File (`pilot/foldkit-workbench/src/studio/`) |
| --- | --- |
| The component catalogue and `WorkspacePatch` | `spec.ts` |
| The model instructions and reply format (Markdown, a line `<workspace>`, one JSON patch) | `catalogue.ts` |
| The session packet a turn receives | `context.ts` |
| Interaction types, human-owned values, pane revisions and pins | `model.ts` |
| How a patch is committed (`applyPatch`: pins freeze, human values stay, history is kept) | `update.ts` |

Everything else — shell, layout, stylesheet, motion, how each component is drawn — is free.

## What Session 02 provides

| Artefact | Where | Use |
| --- | --- | --- |
| Frozen evaluation set: five journeys, 19 steps, synthetic | `docs/build/evidence/session-02/eval-set.json` | The same questions for any shell or any composition approach |
| Semantic validator | `eval/semantic.ts` | Check any patch, hand-written or generated |
| Composition measure | `eval/composition.ts` | Signature, novelty against the fixtures, linkage |
| Scorer and headless runner | `eval/score.ts`, `eval/runner.ts` | Score replies from any source through a `Transport` |
| Recorded model replies, once a live run is authorised | `docs/build/evidence/session-02/` | Render real model output without calling a model |

Recorded replies are plain text in the reply format. Any branch that keeps `parseModelReply` and `decodePatch` can render them.

## Fable Desktop Design Studio

- Known state: `fable/desktop-design-studio-01b` at `e30c3f8`, based on `f14c803`. A sibling `fable/desktop-design-studio-01` exists on nuc and is not on the remote. The shell has been reviewed statically and never rendered.
- It conflicts with PR #18 only in `view.ts` and `studio.css`. It predates the final mobile round, so the narrow compositions (matrix grid, graph overview, docked context bar) are not in it.
- Useful back from it:
  - which catalogue components the new shell draws differently, and any it cannot place
  - whether the companion pane changes what a patch's `focus` should mean
  - its first rendered evidence, when it has one

## Generative UI Research Lab

- No branch or document for the Lab was found on the remote on 2026-11-28. This section is an offer, to be corrected once its location is known.
- Useful back from it:
  - composition approaches other than "one JSON patch after the prose" (for example a strict tool call, or streaming partial structure), measured on the same 19 steps
  - catalogue gaps: things a model wanted to build and could not express
  - evidence on whether the novelty and linkage measures agree with human judgement

## Findings channel

- Each effort records findings in its own session record on its own branch.
- A finding that touches a fixed contract above is also listed in `docs/build/BACKLOG.md` under "Contract findings", with its source.
- Cross-branch integration is a separate, owner-approved step. No experiment is merged because it scored well.

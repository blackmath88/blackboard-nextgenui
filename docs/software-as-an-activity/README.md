# Software as an activity

The research direction behind this repository's move from Foldkit to Effect UI. The question:

> When the activity changes, how much of the surrounding system can change with it, and who has to do the connecting?

1. [Why I'm fascinated by Effect UI](01-why-effect-ui.md): the owner's essay, verbatim. It covers Alchemy and Effect UI as one philosophy, functional modules, autonomy with governance, UI as infrastructure, and AI composing from verified modules.
2. [Discussion: from Foldkit to Effect UI, read through the thesis](02-discussion.md): where Teenage Wasteboard stood, what Effect UI changes conceptually, where Wasteboard already gives evidence, and how the spike was framed.
3. [Spike: Wasteboard modules on Effect UI](../../pilot/teenage-wasteboard/spike-effect-ui/README.md): comparison and timeline modules, code, run instructions and measured findings.

Evidence ledger (keep it honest; update it as slices land):

| Claim | Status | Where |
|---|---|---|
| AI proposals are validated deterministically before they touch state | Demonstrated offline (mock and synthetic adversary); no real model yet | `pilot/teenage-wasteboard` NIGHT-01/02 |
| Functional modules install into two experiences with different mandates | Demonstrated: two modules × two experiences (spike, offline) | `spike-effect-ui` |
| Modules compose through a shared board with no module-to-module wiring | Demonstrated: the timeline follows the comparison's selection (spike, offline) | `spike-effect-ui` |
| The module only requests; the host decides and leaves receipts | Demonstrated (spike, offline) | `spike-effect-ui` |
| Effect UI reduces implementation complexity | **Not shown.** About 3× the lines per panel; a cheap second module for the host (+60 lines); zero wiring between modules; standalone tests. Better placed, not yet less. | `spike-effect-ui` |
| Experiences can be provisioned and retired safely | Open | — |
| AI can reliably compose governed applications from modules | Open | — |

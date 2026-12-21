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
| Functional modules install into several experiences with different mandates | Demonstrated: 8 modules, 3 experiences, 0 component lines changed; replay keywords and engine templates turned out domain-coloured (Mission 01, offline) | `spike-effect-ui` FINDINGS §4 |
| Modules compose through a shared board with no module-to-module wiring | Demonstrated: the timeline follows the comparison's selection (spike, offline) | `spike-effect-ui` |
| The module only requests; the host decides and leaves receipts | Demonstrated (spike, offline) | `spike-effect-ui` |
| Effect UI reduces implementation complexity | **Not shown.** Mission 01: the governing parts (journal replay, validator, mandates) are framework-independent TS; Effect UI supplies lifetime, slots, command ownership and tests. Spike: About 3× the lines per panel; a cheap second module for the host (+60 lines); zero wiring between modules; standalone tests. Better placed, not yet less. | `spike-effect-ui` |
| Conversation is itself a functional module | Demonstrated (Mission 01, offline): draft and context local; everything else requested | `spike-effect-ui` |
| Accepted state survives composing and decomposing a workspace | Demonstrated: six scales, one record, identical fingerprint (Mission 01) | `spike-effect-ui` FINDINGS §3 |
| Experiences can be provisioned and retired safely | Partly: a workspace composes and decomposes around one record without loss; provisioning outside a page (Alchemy) not attempted | `spike-effect-ui` |
| AI can reliably compose governed applications from modules | Open. The proposal contract and validator exist and resist the attacks written so far; only a deterministic keyword assistant has composed anything | `spike-effect-ui` FINDINGS §1, §7 |

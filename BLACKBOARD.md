# Blackboard · What exists and what remains open

Read [the vision](VISION.md) for the experience we want. Use this guide to choose where to work and what evidence to trust. [AGENTS.md](AGENTS.md) covers repository practice.

**Start with [Prototype 16 · Surround](research/surround-16/16-blackboard-surround.html).** It sets the feel of the product. The AI conversation stays in the middle, established knowledge gathers on the left and interactive exploration grows on the right. Compare new studies against the [spatial contract](VISION.md#spatial-contract) even when their visual style differs.

**Review the interaction.** What does someone need to keep in view while the conversation moves on? What can they change by hand? How will the next answer reflect that change? What should still be there tomorrow?

## Try the current application

Run [Teenage Wasteboard on Effect UI](pilot/teenage-wasteboard/spike-effect-ui/README.md) using the [root instructions](README.md#run-the-workspace). The directory name `spike-effect-ui` survives from the experiment. This is the product frontend on main.

1. Open `/` and ask to compare Old Mill and Harbour Hall on price and noise. The session starts empty. **Examples** selects a separate guided replay.
2. Rate both places, move a weight and inspect the change above the composer. Ask why the ranking changed. Repeat with a different value. The explanation should agree with the scores, including when the order stays the same.
3. Try withholding a change from the next message. Inspect the permitted context. Local work should survive withholding.
4. Close the comparison, reload and bring it back from **Established**. Check the ratings and weights. Try pinning it before changing subject.

This is a diagnostic for a supported interaction. Test new phrasing and different tasks too.

## What to reuse

| Area | Existing work and boundary |
| --- | --- |
| Conversation and instruments | The [workspace](pilot/teenage-wasteboard/spike-effect-ui/README.md) composes comparison, timeline, decisions, evidence, tasks, summary and activity. A standalone comparison can use the same record. The parent Foldkit application is an earlier reference. |
| State and authority | Read the [engine contract](pilot/teenage-wasteboard/CONTRACT.md) and [Effect UI findings](pilot/teenage-wasteboard/spike-effect-ui/FINDINGS.md). Accepted state belongs to the journal. Views may disappear. Keep human edits, assistant proposals and layout changes distinct. Browser storage gives local continuity. It does not establish identity or cross-device sync. |
| Visual design | [Surround 16](research/surround-16/DESIGN.md) explains spatial memory and the path from an answer to an instrument and back. [NIGHT-02](pilot/teenage-wasteboard/reviews/night-02-C1.md) anchors the bright centre, graphite field, physical controls and restrained colour. Keep frozen references intact. |
| Instrument research | [Instrument Studio](research/instrument-library/README.md) shows Conversation, Comparison and Tasks in three visual languages over one session. Check [Studio #42](https://github.com/blackmath88/blackboard-nextgenui/pull/42), [catalogue #46](https://github.com/blackmath88/blackboard-nextgenui/pull/46) and [instruments #47](https://github.com/blackmath88/blackboard-nextgenui/pull/47) for related work. Check merge status and actual integration before assuming product availability. |
| Broader workspaces | [Contextual workspaces](pilot/teenage-wasteboard/CONTEXTUAL-WORKSPACES.md) explores daily work, knowledge, projects and method-specific governance. Treat collaboration, permissions and shared project history as design questions. |

## What the evidence supports

- **Guided replay** demonstrates a repeatable journey. [01C](pilot/teenage-wasteboard/spike-effect-ui/research/01c/FINDINGS-01C.md) records earlier two-way interaction work.
- **Offline rules** handle some open conversations. In [01D's evaluation](pilot/teenage-wasteboard/spike-effect-ui/research/eval-01d/JUDGED-RULE.md) they met **15 of 170 goal expectations**. That is a historical baseline for the rules.
- **Simulated providers** exercise protocol handling. [01D findings](pilot/teenage-wasteboard/spike-effect-ui/research/01d/FINDINGS-01D.md) and [consolidation checks](docs/consolidation/02/VERIFICATION.md) explain the scope.
- **Live adaptation** remains unproven by those results. The real-model column was unrun. Record provider, unseen turns, failures and observed board changes separately when testing a live model.

## Around the Chat · research to carry forward

The [ten studies](https://github.com/blackmath88/foldkit-teenage-wasteland/blob/a1573df5ed72ef6f7fd58b27caa1f7d4bbf29042/around-the-chat/README.md) explore the same vision in Teenage Wasteland. These are external prototypes. The lessons below are candidates to test in Blackboard. The product contract remains in [VISION.md](VISION.md).

| Study | What to try | What to watch for |
| --- | --- | --- |
| [03–07 · assembly](https://github.com/blackmath88/foldkit-teenage-wasteland/blob/a1573df5ed72ef6f7fd58b27caa1f7d4bbf29042/around-the-chat/01-path.md) | Let a new instrument visibly form where it belongs. Keep its address stable afterwards. | Repacking on every answer destroys spatial memory. Respect reduced motion and keyboard focus. |
| [08 · project](https://github.com/blackmath88/foldkit-teenage-wasteland/blob/a1573df5ed72ef6f7fd58b27caa1f7d4bbf29042/around-the-chat/pages/08-project.html) | A compact plan says “Launch 30 Aug, 2 weeks to spare”. Expand to a timeline, then inspect one task. | A collapsed instrument should still answer a question. A date may be irrelevant to research or ongoing work. |
| [09 · missions](https://github.com/blackmath88/foldkit-teenage-wasteland/blob/a1573df5ed72ef6f7fd58b27caa1f7d4bbf29042/around-the-chat/02-concept.md) | Mix planning, comparison, research and writing as the activity changes. | The seven mission types are unconfirmed. Avoid requiring a mode or a single progress metric. |
| [10 · projects](https://github.com/blackmath88/foldkit-teenage-wasteland/blob/a1573df5ed72ef6f7fd58b27caa1f7d4bbf29042/around-the-chat/03-architecture.md) | Explain why an instrument opened. Let people correct it once or set a preference. Explore chapters, linked facts and visible changes across chats. | Keep shared context explicit. Seeing a changed fact does not authorise changing a dependent plan. |

**Regression to preserve when adapting the prototype.** Increase Teaching from 2 to 3 in the learning-platform example. Repeating the prepared question keeps 3. Passing a complete copy of the original options payload into the prototype's [merge function](https://github.com/blackmath88/foldkit-teenage-wasteland/blob/a1573df5ed72ef6f7fd58b27caa1f7d4bbf29042/around-the-chat/src/10-projects/project.js#L20) on a copy of that edited record restored 2 without a proposal. This was a synthetic check. Test the equivalent case through the product provider boundary. A newer human edit must survive a stale reply.

The [study limits](https://github.com/blackmath88/foldkit-teenage-wasteland/blob/a1573df5ed72ef6f7fd58b27caa1f7d4bbf29042/around-the-chat/04-limits-and-next.md) include simulated services, narrow working surfaces and untested real devices. A polished example cannot establish routing quality.

## Open questions for the next contribution

- Can an unfamiliar request produce a useful instrument, a clarification or a plain answer? Count unnecessary openings as well as missed ones.
- Can someone recover an earlier decision and its evidence after many turns, correct an unwanted instrument and continue without losing their place?
- Can a large draft or table expand for focused work and return to the same turn on desktop and phone?
- Can two conversations use a permitted shared fact, show what changed and leave dependent decisions under human control?

When an answer changes, update the relevant section with a link to the evidence. Keep detailed mission history in the findings it came from.

# Blackboard · Surround across activities

**29 December · 42 integration orders paused.** Follow the [two-lane trial](TRIAL.md) first. The current proof uses the existing Effect UI pilot from main. Previous dispatch and expansion instructions below are historical until owner review.

**Continue [#56](https://github.com/blackmath88/blackboard-nextgenui/issues/56) in the existing Firebringer lane.** [Intent](INTENT.md) · [Claude sparring brief](SPARRING.md) · [Programme coordination](https://github.com/blackmath88/alchemy-firebringer/issues/14) · [Catalogue](packets.mjs)

## Start here · 29 December 2026

At planning time [#57](https://github.com/blackmath88/blackboard-nextgenui/pull/57) is the active HTML study at f325982 on research/ge03-surround. Owner review remains open. This planning branch is stacked on that work to keep the exact baseline visible. The integration owner on #56 continues their existing worktree. Check for advances before applying these notes. No second integration owner, fresh mission, deployment, merge or change to another repository.

**First local action** — reproduce the two acceptance findings below in [Surround 02](../../research/surround-02/README.md). Work in an isolated copy. Preserve the running demo, [prototype 16](../../research/surround-16/16-blackboard-surround.html), the Effect UI pilot, prior previews and test data.

```sh
cd research/surround-02
node --test tests/core.test.mjs
python3 -m http.server --bind 127.0.0.1 --directory site 43867
```

Use an unused port if occupied. Read the study README for the full browser test and optional on-device setup. The server above is static. It cannot prove inference.

**First external action** — check the latest Firebringer #14 comments, installed version, mission, receipts and existing holds. The last observed maintainer note asks to wait for the final reviewed recovery head. Do not install a guessed revision, start another Perplexity session during the hold or manually clear it. The provider operator owns reconciliation. After confirmed settlement, resume the existing bb02-c, then bb03-01. Never recreate either ID or replay bb01-n. Work locally throughout a hold.

## The release demonstration

A stranger starts with a question. They change a priority on the board and ask “Why did that move?” The answer explains the particular edit. They keep a decision and an objection, close the figure and change chats. A new source challenges the decision. A dependent draft shows the affected sentence. They can decide what to change. On returning tomorrow the draft, source reference and reading location remain recoverable.

Now repeat with an unfamiliar domain and a question that deserves only text. An attractive tour through preset controls proves much less than a person correcting an assumption without explaining the correction twice.

## Checkpoint 0 · Repair the conversation first

These are independent findings to reproduce at the current head, not assumed repairs.

1. **Name and change.** In local mode capture the outgoing application request with a synthetic receiver. Name a proposal in turn one. Change Price 2, Quiet 1 to Price 1, Quiet 2, apply, then ask “Why did that move?” At f325982 inspect site/app.mjs doSend and site/core.mjs context. The projection includes the latest survey but omits the preceding exchange and applied change. Add a red test. Send only the permitted bounded exchange, selected entity, previous and current applied values and source revision. Show what is included. Exclude drafts, previews, withdrawn excerpts, unrelated chats and private notes. Verify two changes, undo, reload and revocation during a pending response. Mark older context unavailable rather than implying full recall.
2. **Know when to stay quiet.** At 375px dismiss comparison and ask for a birthday card for a book club. The “book” cue can reopen the drawer. Assert the reply, composer and focus remain accessible. Then explicitly request the venue comparison. It should open from the correct turn. Test unrelated meanings and multiple languages in a separate unseen set.
3. **Give the conversation room.** At 960px compare current permanent form with compact, turn-linked summary during source inspection. Measure reading width, lost scroll anchor, focus return and recovery from a closed figure. Compare full views at 375, 960 and 1440 at natural size. Preserve owner choice to pin. Replacing one intrusive default with another fails.
4. **Check the arithmetic contract.** At the baseline field.mjs formats one decimal and core.mjs rounds whole scores. Check whether a difference reaches users. Require one explicit presentation rule per view and the same exact ranking everywhere. For R2 and weights 2,1, raw sums 12 and 13 give 80 and 86⅔. Neither display rounding nor a tie-breaking sort may choose the winner.

**Exit** — capture before and after requests, one failing and repaired browser journey per issue, an unaffected negative control and the remaining uncertainty. Show live Apple evidence separately from intercepted replies. Rerun baseline checks. Keep changes scoped to Blackboard.

## Checkpoint 1 · Prove one reusable interaction

Integrate bb02-c and bb03-01 against Neutral before building abstractions for the other nine domains. At R1 price/quiet 2,1 yields Old Mill 80 vs Harbour Hall 60. Swapping priorities reverses the result. In a separate run accept Old Mill at 2,1 and change to R2 without changing priorities. The current leader changes while the R1 decision remains. After withdrawal suppress unsafe derived outputs, retain only permitted decision metadata and pause model calls when required.

**Proposed interface v1.** The host owns identity, permissions, active turn, undo, persistence and dispatch. The figure receives a versioned projection keyed by project, chat, turn, figure and revision. It emits typed proposals containing operation ID, action, target, expected revision and inputs. A preview is local. Apply produces a validated delta with before, after and source references. Accept requires a separate human action. Selection is stable by entity ID across figure and table. Unknown actions, changed scope and stale revisions fail closed with the draft intact. Undo makes a new visible event. Every figure has a readable equivalent and a return link.

**Why bicycle second.** It reuses the comparison but forces different criteria, three entities and a tie. If it requires a new host or a disguised copy of the venue form, revise the interface before scaling. Record what stayed common and what remained specific. Keep provider output unable to execute raw HTML or privileged actions.

## Checkpoints 2–5 · Build one product

| Step | Slots | Integrator's job and proof |
| --- | --- | --- |
| 2 · Transfer | BB02/02–10 and BB03/02–10 | Pair holiday with time and space, hardware with hierarchy and uncertainty, replay with process and explanation, planning with dependencies, literature with evidence. Finish organisational change, accessibility, codebase and portfolio. Show the ten [scenario contracts](https://github.com/blackmath88/blackboard-nextgenui/issues/56) in the same shell. For each record the question, gesture, follow-up, disruption, recovery and reason to return. |
| 3 · Remember | BB04/01–05 | Me → Projects → Project → Chats. Two projects and two private chats, one shared excerpt and one document with revision diff. Prove that an unsent draft, unshared note and hidden project leave no trace in other contexts. Show the optional personal activity summary, review effect, opt in, revoke and inspect a selected-only profile export. |
| 4 · Choose | BB05/01–04 and BB01/02–03 | After the Neutral review compare rules, model proposal, hybrid and preference-aware selection against manual choice and plain chat. Hold data, task and interaction constant for Neutral, Plum and Glass. Preserve the signature movement independently of material. Avoid adding a style picker as a substitute for a comparison. |
| 5 · Return | BB06/01–06 and BB07/01–04 | Exercise scale, recovery, visual consistency and independent human assessment. Integrate one HTML entry with an optional existing authorised model route. Link the five-minute walkthrough, redacted evidence, limitations and one owner decision. Keep an Effect UI port pending owner review. |

**Weavr bridge hypothesis for checkpoint 3.** Build a local fixture adapter only. Keep a decision ID, cited revision, objection and allowed scope, remove the pane and reload from that record. Change the source while the UI is closed. Show the new comparison without mutating the original decision. Model a denied read and a stale write. Compare with [Weavr's conversation contract](https://github.com/blackmath88/weavr3/blob/3fd562c/CONVERSATION.md). Report missing semantics. This does not prove live interoperability. Do not fork Weavr's authority model or write to its repository.

## Firebringer · one programme, 42 mapped orders

The existing mission is **bb-surround-02**. [Programme #14](https://github.com/blackmath88/alchemy-firebringer/issues/14) proposed 45,000 promotional credits for Blackboard within the larger programme. Only the current private registry, owner grant, eligible balance, deadline, holds and installed limits determine permitted work. Never infer new authority from a document. No automatic paid fallback, purchases, billing changes or silent mission restart.

The [offline catalogue](packets.mjs) contains 3 presentations, 10 instruments, 10 scenarios, 5 continuity modules, 4 selectors, 6 engineering challenges and 4 independent checks. These are the **same 42 slots**. They are not 42 additional reservations. Slot keys are deliberately distinct from provider IDs.

```sh
node docs/surround/packets.mjs check
node docs/surround/packets.mjs list
node docs/surround/packets.mjs BB03/01
```

- Match every slot against the original private queue, receipts, active work and current branch. BB01/01 maps to recovered bb01-n, BB02/01 to prepared bb02-c and BB03/01 to bb03-01. Never replace a prepared packet in place. Use the generator to compare scope and fill genuine gaps. After checkpoint 1 freeze the actual tested interface for future packets. Translate candidate keys through the host adapter where needed.
- Before launch read [F13](https://github.com/blackmath88/alchemy-firebringer/blob/45bcf6b10a807af2ba8b7766d4f6fbca1c70bd5f/docs/F13.md) and the maintainer-approved [execution recovery rollout](https://github.com/blackmath88/alchemy-firebringer/pull/17). Verify installed help. Observe with firebringer status, credits, missions, mission inspect bb-surround-02, assignments and receipts. Only the appointed coordinator operates this queue. Use the approved profile for substantial artifacts. Do not assume a five-minute timeout proves failure or that a local ceiling caps remote charges.
- Share only reviewed, standalone synthetic specifications. Keep hidden evaluation cases local. Prepare at most the next one or two eligible assignments. Dispatch serially via the installed Firebringer under the existing grant. Respect global queue order and other missions. Verify settlement before continuing. No direct provider workaround. Reforecast after three builds using actual consumption, elapsed time and integration backlog.
- Keep local Codex integrating while the provider builds. Capture execution status, artifact provenance, settlement, local acceptance and integration separately. Inspect returned files and dependencies before isolated testing. Require an independent hidden case or broken mutation. Reject and explain weak results. Allow up to two targeted repairs within existing limits. If the integration backlog exceeds two unreviewed outputs, review first.
- Report every 30 minutes during a staffed run and at checkpoints. Record slot, actual ID, observed state, reconciled usage basis, disposition, tested SHA, observed user change, queue idle reason and next action. Keep private account data off GitHub. End on actual value, exhausted eligibility or missing proof. Credit volume alone is never a completion criterion.

## Independent evaluation

Before evaluating selectors freeze a held-out set per domain with paraphrases, follow-ups, corrections, changed intent, ambiguous prompts and explicit no-view cases. Keep training examples separate. Record acceptable sets including none, and mark genuinely ambiguous cases for review. Compare on identical prompts and board state. Report counts and denominators for useful selection, unnecessary opening, overrides, time to usable interaction and retained focus. Distinguish scripted, injected and actual model runs. Avoid optimising a single aggregate score.

Use 10, 100 and 1,000 synthetic chats. Record environment, dataset, cold restore and warm interaction latency, memory and dropped edits. Check keyboard, phone, long text, zoom, reduced motion, reload, interrupted acceptance and offline mode. Wrong accepted revision, silent disclosure, lost draft or an unapproved action blocks acceptance. A fast but wrong response fails.

At each checkpoint update #56 and the programme handoff. Keep the research branch through owner review. Once the accepted work is preserved, retire this planning branch only with owner permission. No production changes implied.

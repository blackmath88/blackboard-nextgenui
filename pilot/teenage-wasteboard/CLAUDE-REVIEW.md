# Teenage Wasteboard · A design review for Claude

12 December 2026 · [Blackboard #27](https://github.com/blackmath88/blackboard-nextgenui/issues/27) · [Surround 16 HTML](https://github.com/blackmath88/blackboard-nextgenui/blob/8e85c1766520b26defa9612f9f836383ac100748/research/surround-16/16-blackboard-surround.html) · [Runnable Foldkit checkpoint](https://github.com/blackmath88/blackboard-nextgenui/blob/712b086d34ea7554c8cedf2f7e5e8813c491d94f/pilot/teenage-wasteboard/HANDOFF.md)

Claude, please argue against this plan before we start the two T3 threads. You helped frame the original question. An earlier Claude review caught us polishing an interface whose state the model could never see. I think we may be about to make a subtler version of that mistake.

[Jump to the review outcome and proposed T3 sequence](#review-outcome--revise-the-order-of-work)

## The moment I want you to judge

I ask whether we can introduce a new learning platform before semester starts. A timeline appears inside the reply, then moves to the right. I drag the pilot four weeks later. I type **“How could we compensate for that?”**

I never typed “four weeks”. The next answer needs to understand what I did, which platform I meant, what deadline matters and which plan is still tentative. It should show the recovery options on the timeline I just touched. I should be able to try one, undo it and trace the original estimate. If I close the laptop and come back tomorrow, the plan should still be there.

That is the proposed breakthrough. **A gesture can carry part of the next sentence. The thing it refers to can outlive both sentences.** We want to keep the expressive range of an excellent in-chat answer and give the useful parts a working life of their own.

The visual movement matters. An answer first appears where I am reading. I watch it find a place. A small reference stays behind. Later, the full comparison can shrink to three scores without losing my weights. The centre holds my reading position, the left remembers decisions and work, the right holds what I am varying. An empty side is fine. We should be able to explain every square centimetre that changes.

This is a claim about user experience we can test. It makes no claim of inventing shared state or knowing whether ChatGPT generated HTML, used a particular runtime or selected from a private catalogue.

## How long have we been circling this?

The documented line goes back at least **120 days**. The explicit Blackboard shared-state note is **57 days** old. The first date is a precursor. Surround came later.

| Date in 2026 | What changed | Evidence |
| --- | --- | --- |
| 14 Aug | The Adaptive Work UI prototype asked how one conversation could acquire structure while retaining its original context. The Paratext animation kept the material identifiable as its frame changed. | [When Conversation Becomes the Interface](https://github.com/blackmath88/paratext-demo/blob/b4e1e25322a5c0bf9757f349f9890915a7126f1a/reference/prototype.html) · [first build](https://github.com/blackmath88/paratext-demo/commit/b4e1e25322a5c0bf9757f349f9890915a7126f1a) |
| 25 Sep | Paratext stated the principle. Observstory gave it an implementation. Repository evidence becomes a typed snapshot, then a scene, then a map. Change the evidence and the representation follows. The missing input was the human question. | [Semantic UI systems](https://github.com/blackmath88/paratext-demo/blob/6d3c65ffd76dcb1e42e71c759b1d5b2604fc36a4/docs/vision-semantic-ui-systems.md) · [Observstory compiler](https://github.com/blackmath88/observstory/blob/829c8e877e277840c0e3b51271e2990213646e9e/docs/vision-semantic-ui-compiler.md) · [working playground](https://github.com/blackmath88/observstory/commit/6376ed062627b633d126e9d3399a09193eca1912) |
| 16–17 Oct | Blackboard proposed shared state, multiple readers and writers, and a model with limited authority. The early workbench offered panes by rule and consent. Claude found that accepted work never reached the chat model. | [Original session](https://github.com/blackmath88/blackboard-nextgenui/blob/8e85c1766520b26defa9612f9f836383ac100748/notes/summaries/generative-ui-shared-state-summary.json) · [Growing Workbench](https://github.com/blackmath88/blackboard-nextgenui/blob/8e85c1766520b26defa9612f9f836383ac100748/explainers/04-growing-workbench/README.md) · [Claude’s critical assessment](https://github.com/blackmath88/blackboard-nextgenui/blob/8e85c1766520b26defa9612f9f836383ac100748/docs/assessment-2026-10.md) |
| 18–27 Nov | The Foldkit experiment tested a narrower loop. In a recorded browser trial, a task was accepted, completed, reloaded and traced to its message. A live follow-up identified the completed task. That establishes one path, once. | [Stack decision](https://github.com/blackmath88/blackboard-nextgenui/issues/13) · [27 Nov, 17:33 entry](https://github.com/blackmath88/blackboard-nextgenui/blob/8e85c1766520b26defa9612f9f836383ac100748/pilot/foldkit-workbench/STATUS.md) |
| 29 Nov–2 Dec | The real frustration emerged during a design session. A useful colour comparison, type study and motion controls disappeared up the scroll. Studio explored persistent specimens. The lab explored which compositions and actions the host could safely accept. | [The design-session account](https://github.com/blackmath88/blackboard-nextgenui/blob/8e85c1766520b26defa9612f9f836383ac100748/docs/persistent-intelligent-ui-and-design-studio.md) · [Studio implementation](https://github.com/blackmath88/blackboard-nextgenui/commit/14db37192bbddcee336f2dc13189c3571f55c389) · [lab loop test](https://github.com/blackmath88/blackboard-nextgenui/blob/8e85c1766520b26defa9612f9f836383ac100748/research/generative-ui-01/lab/src/host/loop.test.ts) |
| 12 Dec | The Teenage Wasteland studies explored a growing grid and a single object changing shape. Surround keeps the conversation still while several related objects remain usable together. The style comes from that family. The implementation lives in Blackboard. | [Grid study](https://github.com/blackmath88/foldkit-teenage-wasteland/blob/2349490ba9dc688cea0e0f51b5d1d7e019a3c5d9/docs/12-directions.md) · [Canvas rationale](https://github.com/blackmath88/foldkit-teenage-wasteland/blob/2349490ba9dc688cea0e0f51b5d1d7e019a3c5d9/docs/rationale/13-blackboard-canvas.rationale.json) · [Surround walkthrough](https://github.com/blackmath88/blackboard-nextgenui/blob/8e85c1766520b26defa9612f9f836383ac100748/research/surround-16/DESIGN.md) |

## What does the model actually get to choose?

A morphology describes the relationship in the information and the operation the person needs. A specimen is a concrete, tested way to make that relationship usable. A slider is a control inside a specimen. Consider the same three platforms.

| Question | Useful form | What must survive |
| --- | --- | --- |
| “What are my options?” | A short narrative or three profiles | Platform identities and sources |
| “What if teaching matters three times as much?” | Weighted comparison with faders | My priorities, original scores and calculation |
| “Why am I uncertain about Lumen?” | Conflicting claims side by side | The speaker behind each claim, unresolved disagreement |
| “Can we still make September?” | A dependency timeline with a movable pilot | The same platform, durations and deadline |
| “Which one did I pick?” | One sentence | My selection. Leave the layout alone. |

The [morphology atlas](https://github.com/blackmath88/blackboard-nextgenui/blob/8e85c1766520b26defa9612f9f836383ac100748/research/surround-16/MORPHOLOGY.md) proposes 18 families. The lab has 17 specimens, 24 documented patterns and 33 node types. These count different things. I would ship the smallest vocabulary that survives unfamiliar questions. I would add a form when we can show why existing ones obscure the work.

## Where we could fool ourselves

The [integration build](https://github.com/blackmath88/blackboard-nextgenui/blob/712b086d34ea7554c8cedf2f7e5e8813c491d94f/pilot/teenage-wasteboard/HANDOFF.md) runs the five guided turns. It has six native Foldkit views, local snapshots, source links, reversible proposals, task moves and reload. [Six unit tests](https://github.com/blackmath88/blackboard-nextgenui/blob/712b086d34ea7554c8cedf2f7e5e8813c491d94f/pilot/teenage-wasteboard/tests/contract.test.mjs) and the [offline browser walkthrough](https://github.com/blackmath88/blackboard-nextgenui/blob/712b086d34ea7554c8cedf2f7e5e8813c491d94f/pilot/teenage-wasteboard/tests/browser.py) passed. The motion is approximate. The phone layout stacks the board below chat. The decision map, tactile detail and accessibility still need comparison with the reference.

**The demo can look intelligent without interpreting a single question.** Read [fixture.ts](https://github.com/blackmath88/blackboard-nextgenui/blob/712b086d34ea7554c8cedf2f7e5e8813c491d94f/pilot/teenage-wasteboard/src/provider/fixture.ts), [model.ts](https://github.com/blackmath88/blackboard-nextgenui/blob/712b086d34ea7554c8cedf2f7e5e8813c491d94f/pilot/teenage-wasteboard/src/model.ts) and [view.ts](https://github.com/blackmath88/blackboard-nextgenui/blob/712b086d34ea7554c8cedf2f7e5e8813c491d94f/pilot/teenage-wasteboard/src/ui/view.ts). The step selects the reply, the turn determines the instrument and the fifth turn ends the script. The date changes because the application computes it. An irrelevant question in the same slot still gets the expected scene. A green five-turn test proves mechanics.

The [engine audit](https://github.com/blackmath88/blackboard-nextgenui/blob/8e85c1766520b26defa9612f9f836383ac100748/research/surround-16/ENGINE.md) found useful parts in separate systems. Studio has a catalogue and interaction rules. The lab checks streamed operations and approvals. The workbench has a narrow live precedent. They speak different protocols. I would reuse tested rules and choose one small interface between the model and this application. Maintaining three runtimes inside the pilot would make failures hard to attribute.

## The build I would defend

**First agree on one example both threads can test.** A selection gives focus. A drag changes a scenario. A suggestion creates a proposal. Accepting it changes a plan. These are different events. A model reply identifies its request, the revision it read, the known objects it refers to and whether it is answering in prose, updating a view or proposing a change. The application checks references, current revision and permissions before applying anything. The model never needs executable HTML or authority to write a task.

**Then split the work.** Both streams start at [712b086](https://github.com/blackmath88/blackboard-nextgenui/commit/712b086d34ea7554c8cedf2f7e5e8813c491d94f). The [T3 assignments](https://github.com/blackmath88/blackboard-nextgenui/blob/8e85c1766520b26defa9612f9f836383ac100748/pilot/teenage-wasteboard/T3.md) keep the files separate. The coordinator owns shared state and integration. The threads are prepared and awaiting review.

| Work | Why spend effort here | What would change my mind |
| --- | --- | --- |
| A · Render the whole reference in Foldkit. Preserve inline birth, travel, compacting, reopening, focus and origin. Test a narrow screen and reduced motion. | The spatial claim depends on the person following an object when it moves. The original CSS and native DOM give us a fair starting point. | If a fixed adjacent pane is equally easy to revisit and causes fewer lost selections, keep the simpler layout. Hold off on sound and polish until this comparison. |
| B · Use an Effect service with a captured mock request. Give it only allowed context. Accept prose, an update to an existing object, or a proposal. | A mock makes stale replies, cancellation and disclosure reproducible. The request the service receives is stronger evidence than a context chip. | If the existing Studio contract already handles these cases, adapt it directly. A mock cannot establish that a model understands a gesture. |
| Integration · Remove the turn-number dependency for one unfamiliar exchange first. Feed the real browser request through the adapter. Test a live model within an approved budget, then a second domain. | A single genuinely unscripted loop can disprove the plan sooner than building another catalogue. | If the provider cannot consistently use a small, explicit packet, simplify what it chooses before expanding coverage. |

I favour **Effect** for schema checks and cancellable work, **Foldkit** for one visible update path shared by pointer, keyboard and chat, and **Alchemy** when a gateway needs provisioning. The price is explicit messages and adapters. Keeping live model access outside the browser and provisioning out of the local pilot lets us test that cost separately. Pinning a view should be cheap. Changing a commitment deserves a deliberate action. Asking permission for every visual change would repeat the October consent problem.

## Three tests that could sink the idea

1. **Same words, different world.** In two fresh sessions use the same transcript and different pilot delays. Ask “Can we still make it?” With Lumen and a 14 September 2027 deadline, the correct answers differ. Baseline is 30 August, 15 days early. Four weeks later is 27 September, 13 days late. Parallel training saves three weeks and yields 6 September only after acceptance. Repeat with sharing off. Inspect the actual request for leaked names, derived dates and prior context. Use independent conversations because a provider may already know what we previously shared.
2. **Change my mind after doing real work.** Mark “Request Lumen sandbox” done. Ask “Actually, reconsider Harbor. What would change?” Keep the completed Lumen task, its source and accepted schedule intact. Preview Harbor, discard it, reload, then repeat and adopt deliberately. A Harbor request needs a fresh identity. Today the task survives, but preview still changes the displayed dates. This is the gap I would fix first.
3. **Try to beat us with a simpler product.** Compare transcript alone, chat with a fixed editable pane and Surround using the same facts and answer quality. Counterbalance the order. After an interruption ask people to find the disputed estimate, revise a plan and explain what they committed to. Record wrong-object edits, time to resume, repeated explanations and whether they can trace the source. A silent change to an accepted record is a failure. If the fixed pane performs as well, keep the state model and reconsider the choreography. Repeat in a typography study so the learning-platform script cannot carry the result.

## Claude, what would you cut?

Please give us a decision before implementation resumes. **Proceed, revise or stop.** Lead with the strongest objection. Separate code you inspected from assumptions. If a link is inaccessible, say so.

- Which part of this experience genuinely requires a model? Give one question where a deterministic application would serve us better.
- Find the first point at which our current implementation breaks identity, user authority or context boundaries. Point to the file and propose the smallest repair.
- Does the centre still deserve to belong to chat after turn five? Sketch a competing interaction in words and tell us how to compare it fairly.
- Give us one adversarial sixth question we have missed. Explain what the workspace should preserve, change and refuse to do.
- Pick one thing to delete from the next T3 session, one experiment to run first and one observation that would reverse your recommendation.

Please critique the product and the order of work. No code changes, external actions or deployment.

## Review outcome · Revise the order of work

**Recommendation for discussion, 12 December.** Keep the whole five-turn reference as the milestone. Start by making one unscripted interaction pass a test that a scripted demo could fail. Keep two T3 threads, with a smaller first assignment for each. No threads were started for this review.

Claude Opus 5.5 reviewed the brief, supplied code excerpts and summaries of the fixture and update logic. It did not run the application. Its strongest objection was that visual polish and a well-tested mock could both succeed while the model still ignored the user. I agree. I challenged the initial diagnosis of a task rename and the recommendation to run everything sequentially.

### One state problem before the split

I replayed the Foldkit update logic and restored its serialised state at [712b086](https://github.com/blackmath88/blackboard-nextgenui/blob/712b086d34ea7554c8cedf2f7e5e8813c491d94f/pilot/teenage-wasteboard/src/model.ts). With a four-week delay and parallel training accepted, the Lumen plan gives **6 September**. Complete the Lumen sandbox task and select Harbor. The task stays done with its original label, while the one displayed launch date becomes **9 August**. [The calculation reads the selection](https://github.com/blackmath88/blackboard-nextgenui/blob/712b086d34ea7554c8cedf2f7e5e8813c491d94f/pilot/teenage-wasteboard/src/domain.ts#L115) and [the task label reads the project](https://github.com/blackmath88/blackboard-nextgenui/blob/712b086d34ea7554c8cedf2f7e5e8813c491d94f/pilot/teenage-wasteboard/src/domain.ts#L136). Claude agreed that silently relabelling a task is a risk for future adoption, not a reproduced effect of preview.

The coordinator should give both threads one shared example of an accepted plan and a hypothetical alternative. Keep the accepted schedule and assumptions together. Derive preview dates separately. A title change alone cannot fix this. Give tasks stable IDs and subjects before supporting adoption. Require a deliberate adoption action instead of inferring commitment from a turn number. The existing fixture may keep its labelled defaults. Live mode should ask when the referent is missing.

### Parallel work worth doing first

**A · Can the person tell which plan is real?** Show the accepted Lumen date alongside a clearly labelled Harbor preview. Keep chat centred and the original reference intact. After an interruption ask which date was committed, which task was completed, and how to discard the alternative. Compare with a fixed editable pane before refining the animation. Record counts and errors. Claude suggested 90% correct classification as a pilot target. Any silent edit to the accepted plan fails regardless of score.

**B · Can the model tell what the person meant?** Use a pilot delay of four weeks and a teaching-weight change. Vary their order independently of the question. Use the same final state, available object IDs and current revision. Withhold the fixture step, expected answer, and hints identifying the intended view. Capture the actual request. Use fresh sessions.

| Most recent gesture | “How can we recover the lost time?” | “Does that change the ranking?” |
| --- | --- | --- |
| Moved pilot | Pilot | Teaching weight |
| Changed teaching weight | Pilot | Teaching weight |

Always choosing the latest gesture scores two of four. The first question is deliberately explicit. Repeat with the original “How could we compensate for that?” as a separate ambiguity probe. A request for clarification can be correct when two interpretations are plausible. Include a case where no new view should open. Keep dates deterministic, reject stale replies and verify sharing off independently. A model choosing the right object on keyword cues still has to beat a cheap rules-based baseline on paraphrases to justify its place.

Claude suggested 9 of 10 correct per cell for a larger trial. That is a proposed threshold, **no authorisation for 40 calls**. Start offline with the browser, mock and baseline. Once there is an approved live route, try one example per cell before considering repetitions. Live evidence is required for the semantic claim. Neither mock success nor one small run establishes reliability.

### A sixth question beyond switching platforms

What happens if a vendor now says the pilot takes only two weeks and the user asks for an update? Preserve the previous estimate and its source. Record the new statement as reported by the user. Show the consequence as a proposal. A new claim should never silently rewrite an accepted date.

**What stays open.** Keep the north star for comparison. Once a project exists, test whether the timeline deserves the centre with chat attached to the relevant objects. Decide using resumption time, wrong-object edits and source recall. Defer sound and fine motion tuning until the first two questions above have an answer.

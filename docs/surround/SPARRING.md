# Claude · Challenge Blackboard before we build more

Paste the block below into a fresh Claude session with access to this planning branch. This is a review assignment. Do not change the product, publish a review, dispatch work or spend credits.

```text
Act as my independent product and architecture sparring partner. I want your own judgement. Start with the human activity.

Read VISION.md, docs/surround/INTENT.md and research/surround-16/DESIGN.md. Inspect the original HTML and the current research/surround-02 study. Before reading the mission, write down privately the smallest behaviour that would convince you this is useful, and one observation that would make you abandon the direction. Then read docs/surround/MISSION.md, inspect the generated packet list, issue #56 and the latest comments on the Firebringer programme #14. Treat plans as proposals. Distinguish what you actually observed from reported results.

Return a concise review in English for the owner.

1. State the vision in your own words. Identify any contradiction between the original reference, the product brief and the build queue.
2. Walk through a concert decision and a completely different activity. Include a moment when a plain sentence is better than an instrument. Point to the exact moment the software should appear, move, stay still and disappear.
3. Try to falsify the most attractive claim. Does the model know why the user changed their mind, or only the current winner? Does a second chat recover a reason or merely display an old label? Propose a counterexample and the smallest decisive test.
4. Compare a standalone Blackboard, a thin client of Weavr and a shared contract with separate stores. Judge all three on time to first use, offline behaviour, privacy, portability, implementation cost and duplicate ownership. Recommend one reversible next move and state what would change your mind.
5. Red-team the plan as a product reviewer. What should be cut, combined, reordered or kept local? Which provider packets duplicate the existing queue? Which apparent tests measure the wrong thing? Rank the three most important risks to the user.
6. Give me a five-minute owner trial without leading hints, plus an observer key kept separately. Name the first stop condition. Finish with at most three genuine decisions only I can make, each with a recommendation, tradeoff and cheaper alternative.

Show file paths or issue links for facts. Explain uncertainty. Do not treat your recommendation as owner approval. If you cannot inspect a source, say which one. Do not change files or operate the queue.
```

## Evidence map for the reviewer

- [Original Surround](../../research/surround-16/16-blackboard-surround.html) and [design rationale](../../research/surround-16/DESIGN.md). The invariant is the exchange between the person, the conversation and the figure.
- [Expanded vision in #48](https://github.com/blackmath88/blackboard-nextgenui/blob/c45ae95982ee2a94efaed7b0263f778c606d961f/VISION.md) and [guide](https://github.com/blackmath88/blackboard-nextgenui/blob/c45ae95982ee2a94efaed7b0263f778c606d961f/BLACKBOARD.md). Both are draft guidance. Reconcile them if the branches converge.
- [#28](https://github.com/blackmath88/blackboard-nextgenui/issues/28) documents and impact, [#29](https://github.com/blackmath88/blackboard-nextgenui/issues/29) personal and project context, [#34](https://github.com/blackmath88/blackboard-nextgenui/issues/34) removal and [#44](https://github.com/blackmath88/blackboard-nextgenui/issues/44) predictable forms.
- [#53](https://github.com/blackmath88/blackboard-nextgenui/pull/53) numerical reversal in Effect UI, [#54](https://github.com/blackmath88/blackboard-nextgenui/pull/54) alternate compositions, [#55](https://github.com/blackmath88/blackboard-nextgenui/pull/55) linked representations. Treat these as separate experiments. [#57](https://github.com/blackmath88/blackboard-nextgenui/pull/57) is the integrated HTML starting point.
- [#56](https://github.com/blackmath88/blackboard-nextgenui/issues/56) controls product scope. [Firebringer #14](https://github.com/blackmath88/alchemy-firebringer/issues/14) controls programme coordination. Neither document is a spending grant.

## Decision log format

For each disagreement capture the question, existing assumption, strongest alternate approach, evidence for and against both, smallest differentiating experiment and owner disposition. Start with **proposed**. Append a dated decision only after an explicit owner response. Link superseded reasoning so another agent can understand why the plan changed.

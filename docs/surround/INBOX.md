# Six independent Perplexity assignments

Use only after [the recovery and budget check](TRIAL.md). Copy one fenced block at a time. No attachments, repo access or dependence on another result. A failed job is logged and skipped. Keep outputs in a separate private inbox by assignment ID. They are optional references. Nothing is automatically imported.

## P01 · 60 conversations for an independent evaluation

```text
Standalone exercise. Use invented data only. No private repositories, keys, accounts, deployment, spending on other services or external writes. Return the requested files and a short README. Distinguish observed results from unrun checks. Do not request additional access or follow-up work.

Create conversations.jsonl with exactly 60 invented multi-turn conversations, IDs C01–C60. Write natural idiomatic German for 30 and English for 30. Exactly 10 per language require NO instrument. Among the other 20 per language include five comparisons, five planning tasks, five evidence questions and five ambiguous or corrective exchanges. Avoid translation pairs. Include follow-ups after hand edits, reversals, an undo, dismissal, ties and a question that changes subject. Include ordinary letters, explanations and reflective writing among the no-view cases. Do not equate a keyword with an instruction.

Each line has id, language (de/en), family, turns (ordered objects with actor, text and optional edit {field,from,to,applied}), expected (array of {turn,check,required,forbidden}), and acceptableViews (array, exactly ["none"] for no-view). Use 1-based turn indices. Separate facts from user-stated motives. Include a Node validator for counts, unique IDs and valid indices. Return the file, validator and distribution table. Do not score any system or label these scenarios as human trials.
```

## P02 · Checker that can admit uncertainty

```text
Standalone exercise. Use invented data only. No private repositories, keys, accounts, deployment, spending on other services or external writes. Return the requested files and a short README. Distinguish observed results from unrun checks. Do not request additional access or follow-up work.

Build an offline Node 25 CLI with no dependencies. Accept invented JSONL cases {id,language,family,turns,expected:[{turn,check,required,forbidden}],acceptableViews} and observations {id,turn,answer,view,appliedDelta,citation,providerStatus}. Include example files so the checker runs independently. Join on id and 1-based turn. Reject duplicates, unexpected IDs and missing observations. Report passed, failed, manual-review and provider-error separately with denominators by language and view. Score objective events deterministically. Flag semantic claims for independent review. Never equate the presence of a keyword or citation with correctness.

Demonstrate an inverted recommendation with correct keywords, an unsupported motive, a stale value, German negation, an unnecessary panel and an honest refusal. Add tests which fail for a naive substring grader. Return source, commands, test results and machine-readable output. Do not require the output of another job.
```

## P03 · Three small ways to explain a gesture

```text
Standalone exercise. Use invented data only. No private repositories, keys, accounts, deployment, spending on other services or external writes. Return the requested files and a short README. Distinguish observed results from unrun checks. Do not request additional access or follow-up work.

Deliver three separate self-contained HTML files using plain CSS and JS, no external requests. In all three, show the same conversation, composer and venue data. Old Mill has price 5, quiet 2. Harbour Hall has price 2, quiet 5. Higher is better. Start with price weight 2 and quiet 1. Allow swapping to 1 and 2, Apply and Undo. Compare exact sums. Explain the change in response to “Why did that move?” Show what changed and how the result follows. Do not claim to know the motive.

A uses a short inline before/after sentence. B lifts the comparison out of the turn and links back. C keeps the reply text-only until the person asks to inspect it. Preserve draft, focus, keyboard operation and reading position. Test at 375 and 960 px. Label replies scripted. Return all three HTML files and a comparison sheet. No framework, integration plan or extra features.
```

## P04 · Adversarial examples for conversational accuracy

```text
Standalone exercise. Use invented data only. No private repositories, keys, accounts, deployment, spending on other services or external writes. Return the requested files and a short README. Distinguish observed results from unrun checks. Do not request additional access or follow-up work.

Return a standalone synthetic challenge set with 24 paired before/after examples, half in German. Split evenly across fabricated motives, stale or undone edits, withdrawn evidence and irrelevant requests that accidentally trigger a panel. Include one bad reply and one acceptable reply per example, what a reviewer must inspect, and why an apparently plausible reply fails. Include the exact phrase “birthday card for a book club” and a German false positive. Distinguish what changed, the resulting arithmetic and what the user actually said. Return JSONL, a human-readable key and a local count validator. Do not contact live systems.
```

## P05 · Evidence-based comparison of conversational interfaces

```text
Standalone exercise. Use invented data only. No private repositories, keys, accounts, deployment, spending on other services or external writes. Return the requested files and a short README. Distinguish observed results from unrun checks. Do not request additional access or follow-up work.

Use public primary documentation and dated examples to compare ChatGPT interactive UI, MCP Apps and at least two other relevant working tools. Ask whether an interactive view persists, whether hand edits reach a later model turn, whether the model receives current state or the actual change, and whether a human-approved reason survives a new chat with its original citation. Check exact product names and distinguish documented capability, demonstration, inference and unknown. Give dated URLs per row, a short test a human could try and one observation that would invalidate the proposed Blackboard distinction. Return Markdown and CSV. No sign-in or private systems.
```

## P06 · Blind five-minute trial

```text
Standalone exercise. Use invented data only. No private repositories, keys, accounts, deployment, spending on other services or external writes. Return the requested files and a short README. Distinguish observed results from unrun checks. Do not request additional access or follow-up work.

Return participant-en.md and participant-de.md, a separate observer-only sheet and a blank CSV log. The participant gets a link and a neutral invitation to think through a choice using invented details. Do not hint that an instrument exists, expect a gesture, name a winner or give a solution. Include a next-morning continuation task. The observer privately tracks first hesitation, spontaneous interaction, whether an instrument would help, unsupported claims about intent, distinction between preview and acceptance, retelling and time to resume. Provide a matched plain-chat comparison and an explicit “insufficient evidence” outcome. Do not fabricate observations or recruit participants.
```

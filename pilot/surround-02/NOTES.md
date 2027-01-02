# How this was built and tested

## Questions nobody tuned for

Three models that never saw the code wrote conversations with expected facts. Each set was run once before anything was repaired. The first number is the honest one; the sets count as regression tests since.

| set | written by | first run | after repair |
|---|---|---|---|
| 1 | reviewer's own list | 30 of 42 | 42 |
| 2 | follow-ups and edge cases | 16 of 33 | 33 |
| 3 | kimi | 26 of 60 conversations | 60 |
| 4 | glm | 25 of 50 | 50 |
| 5 | neon, with a project the app had never seen | **36 of 50**, 49 of 64 turns | 50 |

Sets 1 to 4 met rules only. Rule after rule improved this too slowly, so a small classifier for the kind of question came in before set 5. It learned from sentences written by other models (`training/`) and a list of plain ones. Tested on a writer it had not learned from, it names the right one of 33 kinds for about 63 of 100 sentences; the training sentences avoid the obvious words on purpose.

So: expect about one in four freshly worded messages to miss. Changed expectations are marked `corrected` in the JSON files, each with a reason where the app deliberately behaves differently.

## Dates

The runner of sets 3 to 5 has its own calendar, written apart from the app, and compares the end date after every turn. No disagreement in 201 turns.

## In the browser

Scripted runs in Chrome at 1440 × 900, 1280 × 800, 1024 × 768 and 390 × 844: the whole first loop, all seven views, withholding an edit, undo, a decision and its evidence, an own project from empty, two windows, touch, and the loop with the keyboard alone.
[Before and after the repairs](docs/before-after.webp), [sizes](docs/sizes.webp), [the loop as a recording](docs/demo.mp4).

## Independent reviews

Reviewers came from a different lab than the builder of the part they judged.

- Page, first round: 4 of 7 criteria. Found a phone edit list covering the composer, a decision that only counted its evidence, focus lost after "Nach rechts". Reproduced and fixed. One finding stays by choice: between 900 and 1100 px the open tool takes the place of the left column.
- Answers, first round: 6 of 7. Found a wrong week, "neuen" read as nine, false dates for waiting tasks, an inverted yes, an ignored absence. Each is now a test in `tests/review.test.ts`.

## Not shown

- No language model was connected. That a live model would adapt its answers to unseen turns is unproven here.
- Opened only on the computer it was built on.

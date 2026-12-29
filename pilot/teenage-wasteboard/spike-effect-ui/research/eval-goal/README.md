# The goal test · does it get my change right?

A ready-rated board, one weight changed by hand, one question. 16 cases, half in German: 8 "why", 4 asked one turn later, 4 unrelated. All data is invented. A case costs one provider call; everything before the last question is scripted.

| File | What |
|---|---|
| `cases.json` | The 12 open cases. |
| `holdout.json` | Four "why" cases, written by a separate agent. Opened once, after step 3; no longer unseen. |
| `openings.json` | Step 4: two first messages per language and the names they must produce. |
| `frozen.json` | Checksums of all three. `tests/goal.cases.test.ts` fails if a case changes. |
| `check.ts` | Judges a "why" answer: `pass`, `fail` (provably wrong) or `review` (a person reads it). |
| `results-*.json` | Every answer in full. A run never replaces an earlier one. |

```sh
node research/eval-goal/run.ts rule <name>                                   # offline
EVAL_MODEL=mistral-large-4 node research/eval-goal/run.ts live <name>        # 12 calls through the proxy
EVAL_MODEL=mistral-large-4 node research/eval-goal/run.ts live <name> --unseen  # 4 calls, once
EVAL_MODEL=mistral-large-4 node research/eval-goal/run.ts live <name> --openings  # 4 calls, step 4
```

Start the proxy with `--max-calls`. It counts every upstream call in `judge/budget.json` of its own checkout, retries included.

## Results · 29 December 2026

Right answers, read by the builder. The checker's own verdicts are in the result files; `rejudge` applies the current checker to them.

| | Rules, English | Rules, German | Mistral, old prompt | Mistral, final prompt (`prompt-2`) |
|---|---|---|---|---|
| Why, right after | 2 of 2 | 0 of 2 | 4 of 4, one shows an internal id | 4 of 4, one with a wrong verb |
| Why, one turn later | 0 of 2 | 0 of 2 | 1 of 4 clear; three retell the setup | 4 of 4 |
| Unrelated, board left alone | 2 of 2 | 0 of 2, answered in English | 4 of 4 | 4 of 4 |
| Own question opens the right board | 0 of 2 | 0 of 2 | not run | 4 of 4 |
| Unseen "why", run once on `prompt-1` | not run | not run | not run | 4 of 4 |

- `prompt-2` differs from `prompt-1` by one sentence about naming criteria, added after opening `O2` came back as "how much walking there is". `O2` was therefore seen before it passed.
- The wrong verb: `W2` says a score was "dropped" from 67 to 70. The numbers and the outcome are right.
- No answer claimed a motive. Answers took 2.5 to 16 seconds, mostly 3 to 6.

## Limits

- "Left alone" says the board did not move. It does not say the request was met: the rules pass `U1` without writing the card. Read those four answers.
- The checker reads clauses, not meaning. It was corrected after reading live answers it had called wrong; the cases were not touched. It still misreads "moved ahead of Cello into second place" as a claim to lead, and it missed the wrong verb in `W2`. It flags possible motives and wordings it cannot follow; it does not judge tone.
- The open cases and the checker were written by the same builder. `docs/briefs/01` and `03` ask for independent ones in the same format.

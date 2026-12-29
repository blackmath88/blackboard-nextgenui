# The goal test · does it get my change right?

A ready-rated board, one weight changed by hand, one question. 16 cases, half in German: 8 "why", 4 asked one turn later, 4 unrelated. All data is invented. A case costs one provider call; everything before the last question is scripted.

| File | What |
|---|---|
| `cases.json` | The 12 open cases. |
| `holdout.json` | Four "why" cases, written by a separate agent. **Do not read them until step 3 ends.** |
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

## Baseline

| rules, offline | English | German |
|---|---|---|
| Why, right after | 2 of 2 | 0 of 2 |
| Why, one turn later | 0 of 2 | 0 of 2 |
| Unrelated, board left alone | 2 of 2 | 0 of 2, answered in English |
| Own question opens the right board | 0 of 2 | 0 of 2 |

**Mistral: not run.** No key was on the machine.

## Limits

- "Left alone" says the board did not move. It does not say the request was met: the rules pass `U1` without writing the card. Read those four answers.
- The checker reads clauses, not meaning. It flags possible motives and wordings it cannot follow; it does not judge tone.
- The open cases and the checker were written by the same builder. `docs/briefs/01` and `03` ask for independent ones in the same format.

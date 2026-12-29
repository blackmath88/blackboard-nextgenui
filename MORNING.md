# Morning · 30 December 2026

**No real model has answered yet.** `~/.config/blackboard/mistral.env` was not on the Mac mini (the folder is missing too). 0 of 150 approved calls were used. Step 5 and the offline parts of steps 1–4 are done.

Plan: [`docs/BUILD-PLAN.md`](https://github.com/blackmath88/blackboard-nextgenui/blob/docs/build-plan-72h/docs/BUILD-PLAN.md) · base `main` at `0e88297`

## Try it (five minutes, no key)

```sh
cd pilot/teenage-wasteboard
npm ci --ignore-scripts && npm --prefix spike-effect-ui ci --ignore-scripts
npm --prefix spike-effect-ui run dev
```

Open <http://127.0.0.1:4342/>. Compare two things, rate them, choose one, then move a weight. **Decisions** on the left keeps the scores you decided on. Close the browser and reopen it.

![After reopening: the decision keeps 70 and 60, the board has moved on](pilot/teenage-wasteboard/spike-effect-ui/shots/decision-reopened-1440.png)

## Where each step stands

| Step | Done offline | Still open |
|---|---|---|
| 1 · A real answer | Low effort, 90 s, 16,384 tokens, chunked replies, "cut off" as its own error, `--max-calls` | Up to 10 real calls |
| 2 · Goal test | 16 frozen cases, checker, rules baseline | Live baseline |
| 3 · Right about the change | Prompt drafted | Whether it works. This is attempt 1 of 3 |
| 4 · Your own question | Prompt drafted, four openings, three German fixes | Live check |
| 5 · There tomorrow | **Complete** | Your look at it |
| 6 · You try it | – | Needs 3 and 4 |

| Rules, offline | English | German |
|---|---|---|
| Why, right after | 2 of 2 | 0 of 2 |
| Why, one turn later | 0 of 2 | 0 of 2 |
| Unrelated, board left alone | 2 of 2 | 0 of 2, answered in English |
| Own question opens the right board | 0 of 2 | 0 of 2 |
| **Mistral** | **not run** | **not run** |

An exact failure: after comfort went from 1 to 2, "Back to before that: what made the order change?" got "I'm the offline, rule-based assistant, so I can't follow that one."

## Next: the live calls

1. Put `MISTRAL_API_KEY=…` in `~/.config/blackboard/mistral.env` on this Mac and set a spending limit in the Mistral console.
2. The baseline needs the old prompt. In a second terminal, from `pilot/teenage-wasteboard`:

```sh
git checkout d0cec6a -- proxy/open-prompt.md
node --env-file="$HOME/.config/blackboard/mistral.env" proxy/server.mjs --max-calls 10
```

3. With the app still running, compare, change a weight and ask one "why" per language at <http://127.0.0.1:4342/?assistant=live&provider=mistral&model=mistral-large-4>. The proxy prints time and tokens per call.
4. Restart the proxy with `--max-calls 50` and run the baseline, 12 calls:

```sh
cd spike-effect-ui && EVAL_MODEL=mistral-large-4 node research/eval-goal/run.ts live baseline
```

5. Restore the new prompt with `git checkout HEAD -- proxy/open-prompt.md`, restart with `--max-calls 110`, and run it again as `live prompt-1`. The [goal test README](pilot/teenage-wasteboard/spike-effect-ui/research/eval-goal/README.md) covers the unseen cases and the openings (`--max-calls 150`).

The caps add up because the counter in `judge/budget.json` does. It belongs to this checkout: a fresh clone starts at 0.

## Checked

- `npm --prefix spike-effect-ui run check`: 156 tests pass (101 before). `npm run check`: 214 pass (207 before).
- Chromium at 1440 and 390 px: decide, edit, close, reopen, second tab refused, new conversation, failed save, old record. The earlier guided journey still passes.
- The live path ran against a **fake** Mistral, with the cap stopping it after exactly 5 calls. That proves the plumbing, not the answers.
- Not checked: Firefox, Safari, a screen reader, an accessibility scan. So this is *built*, not *verified*.

## Uncertain

- **Speed.** 90 seconds is a ceiling, not a promise. If `low` is still slow, the plan's first risk is real.
- **Mistral's docs** do not say whether strict JSON works together with reasoning, or whether reasoning counts toward the output limit. I assumed `finish_reason: length` means cut off. The model card calls the model `mistral-large-4-0`; the reasoning page accepts both names.
- **The checker** reads clauses, not meaning. I wrote it and the 12 open cases. A separate agent wrote the four unseen ones and I have not read them.
- **Two tabs** saving in the same instant could still collide; the browser offers no lock here.
- Step 5 is larger than planned: 261 source lines added and 69 removed, plus tests.

## For you to decide

1. *New conversation* now offers "Delete, keep decisions" and "Delete everything". A single old decision cannot be deleted. Is that enough?
2. May real questions go to Mistral, or invented data only? I assumed invented only.

Branch `claude/plan-72h-real-answers`, one worktree on the Mac mini. Merging and deploying are left to you.

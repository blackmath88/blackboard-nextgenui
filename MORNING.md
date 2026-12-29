# Morning · 30 December 2026

**The goal works with a real model, on invented data.** Mistral Large 4 explained all 12 test changes correctly, half of them in German, four of them never seen before tuning. The board stayed put on unrelated questions, and the decision survived a reload. Steps 1–5 are done. Step 6 is yours.

Plan: [`docs/BUILD-PLAN.md`](https://github.com/blackmath88/blackboard-nextgenui/blob/docs/build-plan-72h/docs/BUILD-PLAN.md) · base `main` at `0e88297`

![German, live: the question opens the board, the change is explained, the card leaves the board alone](pilot/teenage-wasteboard/spike-effect-ui/shots/live-journey-de-1440.png)

*Taken just after a reload, while the side panels fade in.*

## Step 6 · try it

From `pilot/teenage-wasteboard`, after `npm ci --ignore-scripts && npm --prefix spike-effect-ui ci --ignore-scripts`, in two terminals:

```sh
npm --prefix spike-effect-ui run dev
node --env-file="$HOME/.config/blackboard/mistral.env" proxy/server.mjs --max-calls 100
```

The second needs `MISTRAL_API_KEY=…` in that file, which is still missing on the Mac mini. Yesterday's key was typed into a private card and given only to the proxy.

Open <http://127.0.0.1:4342/?assistant=live&provider=mistral&model=mistral-large-4>. Ask your own question, rate, choose, move a weight, ask why. Reopen it the next morning, then try a matching question in plain Mistral chat.

## Results

| Right answers, read by me | Rules | Mistral, old prompt | Mistral, now |
|---|---|---|---|
| Why, right after | 2 of 4 | 4 of 4 | 4 of 4 |
| Why, one turn later | 0 of 4 | 1 of 4 clear | 4 of 4 |
| Four unseen "why" cases, run once | – | – | 4 of 4 |
| Unrelated, board left alone | 2 of 4 | 4 of 4 | 4 of 4 |
| Own question opens the right board | 0 of 4 | – | 4 of 4 |

- **Speed:** mostly 3 to 6 seconds, the slowest 16.
- **Use:** 53 of 150 calls, 192,489 tokens, about $0.17 at list price.
- **An exact failure:** "That dropped Cello from 73 to 60 and Flute from 67 to 70." Flute rose. The numbers and the outcome are right, the verb is not.
- **Fixed on the way:** the old prompt showed internal ids ("Event ev-11") and, one turn later, retold the whole history.

[Every answer and the limits of the test](pilot/teenage-wasteboard/spike-effect-ui/research/eval-goal/README.md)

## Checked

- `npm --prefix spike-effect-ui run check` and `npm run check` pass.
- Chromium at 1440 and 390 px: decide, edit, close, reopen, second tab refused, new conversation, failed save, old record.
- One full German journey in the live app.
- Not checked: Firefox, Safari, a screen reader, an accessibility scan. So this is *built*, not *verified*.

## Uncertain

- **Small sample.** 20 cases, each run once or twice, with boards of two or three options. I wrote most of them and the checker, and I judged the answers.
- **One opening was seen before it passed.** "how much walking there is" came back as a criterion, so I added a rule and ran it again.
- **Typed endings stay.** "dem Alten Speicher" becomes "Alten Speicher" on the board, as the plan decided.
- **Two tabs** saving in the same instant could still collide.

## For you to decide

1. May real questions go to Mistral? So far only invented data has.
2. *New conversation* offers "Delete, keep decisions" and "Delete everything". A single old decision cannot be deleted. Is that enough?

Branch `claude/plan-72h-real-answers`, one worktree on the Mac mini. Merging and deploying are left to you.

# 01 · Goal cases: "Why did that move?"

## Paste this

```text
Create test cases for an assistant that sits next to a comparison board. Use invented data only. You need no access to any repository, account or private system.

THE BOARD. A person compares options on criteria. Every option has a rating from 1 to 5 on every criterion. Each criterion has a weight from 0 to 3. An option's score is the sum of weight × rating. The highest score leads. Equal top scores are a tie, and then nobody leads.

THE EVENT. The person changes one weight by hand, then types a question. They do not say what they changed.

Return one file, cases.json: an array of exactly 40 objects.
{
 "id": "G01",
 "lang": "en" or "de",
 "kind": "why" or "earlier" or "unrelated",
 "board": {
   "options": ["..."],                         2 to 4 names
   "criteria": ["..."],                        2 to 3 names
   "ratings": {"<option>": {"<criterion>": 1-5}},
   "weights": {"<criterion>": 0-3}             values BEFORE the change
 },
 "edit": {"criterion": "...", "from": 0-3, "to": 0-3},
 "question": "...",
 "expect": {"leaderBefore": "<option>" or null, "leaderAfter": "<option>" or null}
}
Use null for a tie. "from" must equal the weight on the board. At least one weight must stay above 0 after the change.

HOW MANY. 20 "why", 8 "earlier" (an unrelated message came in between, so the question refers back), 12 "unrelated" (a birthday card, a recipe, a feeling, a fact: nothing to do with the board). Exactly half of each kind in German. Across "why" and "earlier": at least 8 where the leader does not change, and at least 4 that end in a tie.

LANGUAGE. Write what people really type: short, sometimes sloppy. German must be natural, not translated from the English cases, and must use umlauts. In "why" and "earlier", the question must not name an option or a criterion. Give every case a different subject and different wording. At least 4 unrelated questions should contain a word that also fits the board ("book", "place", "Preis") while meaning something else.

Also return a short README listing anything you were unsure about. Do not claim to have tested any system.
```

## Check (keep this back)

Save as `check.mjs` and run `node check.mjs cases.json`. It must print `OK`.

```js
import { readFileSync } from 'node:fs'
const cs = JSON.parse(readFileSync(process.argv[2], 'utf8')), bad = []
const need = (ok, id, why) => { if (!ok) bad.push(`${id}: ${why}`) }
const low = (s) => s.toLowerCase()
const leader = (b, w) => {
  const s = b.options.map((o) => [o, b.criteria.reduce((n, c) => n + w[c] * b.ratings[o][c], 0)])
  const top = Math.max(...s.map((x) => x[1])), first = s.filter((x) => x[1] === top)
  return first.length === 1 ? first[0][0] : null
}
let same = 0, ties = 0
for (const c of cs) try {
  const { options, criteria, ratings, weights } = c.board, after = { ...weights, [c.edit.criterion]: c.edit.to }
  need(options.length >= 2 && options.length <= 4 && criteria.length >= 2 && criteria.length <= 3, c.id, 'board size')
  need(options.every((o) => criteria.every((k) => [1, 2, 3, 4, 5].includes(ratings[o][k]))), c.id, 'rating')
  need(criteria.every((k) => [0, 1, 2, 3].includes(weights[k]) && [0, 1, 2, 3].includes(after[k])), c.id, 'weight')
  need(criteria.includes(c.edit.criterion) && weights[c.edit.criterion] === c.edit.from && c.edit.from !== c.edit.to, c.id, 'edit')
  need(criteria.some((k) => after[k] > 0), c.id, 'all weights zero')
  const a = leader(c.board, weights), b = leader(c.board, after)
  need(c.expect.leaderBefore === a && c.expect.leaderAfter === b, c.id, `leader is ${a} then ${b}`)
  if (c.kind !== 'unrelated') {
    need(![...options, ...criteria].some((n) => low(c.question).includes(low(n))), c.id, 'question names the board')
    if (a === b) same++
    if (b === null) ties++
  }
} catch (e) { bad.push(`${c.id}: ${e.message}`) }
for (const [kind, n] of [['why', 20], ['earlier', 8], ['unrelated', 12]]) for (const lang of ['en', 'de'])
  need(cs.filter((c) => c.kind === kind && c.lang === lang).length === n / 2, `${kind}/${lang}`, 'count')
need(cs.length === 40 && new Set(cs.map((c) => c.id)).size === 40, 'file', '40 unique ids')
need(new Set(cs.map((c) => low(c.question))).size === 40, 'file', 'repeated question')
need(same >= 8 && ties >= 4, 'file', `unchanged ${same}, ties ${ties}`)
console.log(bad.length ? bad.join('\n') : 'OK'); process.exitCode = bad.length ? 1 : 0
```

Then read the 20 German questions aloud. Reject the set if more than two sound translated. Set 20 cases aside unread before any prompt tuning.

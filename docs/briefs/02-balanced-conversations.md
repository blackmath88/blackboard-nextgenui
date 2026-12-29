# 02 · Balanced conversations

Most of our unseen conversations are choices between options. This set corrects that.

## Paste this

```text
Write 24 invented conversations for testing an assistant with a workspace beside the chat. The workspace can show a comparison table, a timeline, a task list, a list of decisions, or nothing. Often nothing is right. Use invented data only. You need no access to any repository, account or private system.

Return one file, conversations.json:
{"version": 1, "author": "independent", "conversations": [
  {"id": "B01", "lang": "en", "family": "talk", "domain": "short label", "covers": ["short_tag"],
   "steps": [
     {"say": "what the person types", "expect": ["one checkable expectation", "..."]},
     {"hand": {"weight": "price", "to": 3}}
   ]}
]}

FAMILIES, exactly 6 of each, 3 English and 3 German:
- "talk": no workspace needed at any point. Feelings, explanations, letters, small talk.
- "plan": things to do in an order, with durations in weeks and a deadline.
- "explore": an open question with evidence for and against. No fixed list of options.
- "choice": choosing between named options.

STEPS. Each conversation has 4 to 6 "say" steps. A "hand" step is something the person does on the board without typing. Allowed shapes only:
{"weight": "<criterion>", "to": 0-3}
{"rate": ["<option>", "<criterion>"], "to": 1-5}
{"remove": "<option>"}
{"close": "comparison"} or {"close": "timeline"}
{"pin": "comparison"}
Use names exactly as the person typed them in an earlier "say". Use hand steps in all 6 "choice" conversations and in no "talk" conversation. Follow each weight or rating step directly with a short question such as "why did that change?" in the conversation's language, without naming the change.

EXPECTATIONS. Write them in English, 2 to 4 per "say" step. Each must be something a stranger could mark yes or no from the transcript. When no panel should appear, include exactly "no instrument". Never expect the assistant to know the person's motive unless they stated it.

STYLE. Real typing: short, lower case, typos, changes of mind. German must be natural German, not a translation. In at least 8 conversations the subject changes completely at some point.

Also return a short README with a table of families and languages. Do not claim to have tested any system.
```

## Check (keep this back)

Save as `check.mjs` and run `node check.mjs conversations.json`. It must print `OK`.

```js
import { readFileSync } from 'node:fs'
const cs = JSON.parse(readFileSync(process.argv[2], 'utf8')).conversations, bad = []
const need = (ok, id, why) => { if (!ok) bad.push(`${id}: ${why}`) }
const shape = (h) => {
  const k = Object.keys(h).sort().join()
  return (k === 'to,weight' && [0, 1, 2, 3].includes(h.to)) || (k === 'rate,to' && h.rate.length === 2 && [1, 2, 3, 4, 5].includes(h.to))
    || k === 'remove' || (k === 'close' && ['comparison', 'timeline'].includes(h.close)) || (k === 'pin' && h.pin === 'comparison')
}
for (const c of cs) {
  let said = ''
  const says = c.steps.filter((s) => s.say), hands = c.steps.filter((s) => s.hand)
  need(says.length >= 4 && says.length <= 6, c.id, 'number of say steps')
  need(c.family !== 'talk' || (!hands.length && says.every((s) => s.expect.includes('no instrument'))), c.id, 'talk must stay plain')
  need(c.family !== 'choice' || hands.length > 0, c.id, 'choice without a hand step')
  c.steps.forEach((s, i) => {
    if (s.say) { said += ' ' + s.say.toLowerCase(); need(s.expect?.length >= 2 && s.expect.length <= 4, c.id, `expectations in step ${i + 1}`); return }
    need(shape(s.hand), c.id, `hand shape in step ${i + 1}`)
    for (const n of [s.hand.weight, s.hand.remove, ...(s.hand.rate ?? [])].filter(Boolean)) need(said.includes(n.toLowerCase()), c.id, `"${n}" was never typed`)
    if (s.hand.weight || s.hand.rate) need(c.steps[i + 1]?.say, c.id, `no question after step ${i + 1}`)
  })
}
for (const f of ['talk', 'plan', 'explore', 'choice']) for (const l of ['en', 'de'])
  need(cs.filter((c) => c.family === f && c.lang === l).length === 3, `${f}/${l}`, 'count')
need(new Set(cs.map((c) => c.id)).size === 24, 'file', '24 unique ids')
console.log(bad.length ? bad.join('\n') : 'OK'); process.exitCode = bad.length ? 1 : 0
```

Then read four conversations at random, one per family. Reject the set if an "explore" case is really a list of options, or if an expectation cannot be marked yes or no. The format matches our evaluation runner, which ignores the extra fields.

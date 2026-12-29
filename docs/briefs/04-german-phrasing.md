# 04 · How people type this in German

## Paste this

```text
Research how German speakers phrase short follow-ups, names and numbers in chat. The result will improve a tool that checks whether a person really said something before it uses it. Use public sources and invented examples only. You need no access to any repository, account or private system.

THE TOOL'S PROBLEM. It accepts a name only if the same words appear in the person's message. That works in English. In German, "wir schwanken zwischen dem Alten Speicher und der Hafenhalle" does not contain "Alter Speicher". It also needs to recognise durations typed as words, such as "drei Wochen".

Return phrasing.json with three lists.

1. "names": 40 objects {"typed": "full sentence as typed", "span": "the exact words in it that name the thing", "base": "dictionary form", "change": "none" | "case" | "plural" | "compound" | "article" | "other"}. "span" must be copied character for character from "typed". Include at least 10 with no change, 12 with case endings, and 4 traps where two different things look almost the same ("die Alte Mühle" and "die Neue Mühle").

2. "durations": 30 objects {"typed": "...", "weeks": whole number or null}. Cover digits, number words, "eine Woche", "zwei, drei Wochen", "anderthalb Wochen", "14 Tage", "einen Monat", "bis Ende März", and Swiss and Austrian usage. Use null whenever the text does not state one exact whole number of weeks. "14 Tage" is 2. A month is null.

3. "followups": 60 objects {"typed": "...", "means": "why_changed" | "what_was_before" | "undo" | "show_again" | "put_away" | "unrelated"}, 10 of each. Write real short messages: "warum das denn?", "hä, wieso jetzt die?", "mach das rückgängig". Unrelated ones should share words with the others.

Then write NOTES.md, one page at most:
- Which German changes to names are predictable enough for a simple rule, and which are not? Cite at least three published grammar sources with links (Duden, IDS grammis, canoo.net archive or similar).
- Which rule would wrongly treat two different names as the same?
- Your recommendation: match changed forms with a rule, or copy the person's exact words and never change them? Give the strongest argument against your own answer.

Mark every example as invented or sourced. Do not claim to have tested any system.
```

## Check (keep this back)

Save as `check.mjs` and run `node check.mjs phrasing.json`. It must print `OK`.

```js
import { readFileSync } from 'node:fs'
const p = JSON.parse(readFileSync(process.argv[2], 'utf8')), bad = []
const need = (ok, why) => { if (!ok) bad.push(why) }
need(p.names.length === 40 && p.durations.length === 30 && p.followups.length === 60, 'list lengths')
p.names.forEach((n, i) => {
  need(n.typed.includes(n.span), `names[${i}]: span not in sentence`)
  need((n.change === 'none') === (n.span === n.base), `names[${i}]: change does not match span and base`)
})
need(p.names.filter((n) => n.change === 'none').length >= 10, 'too few unchanged names')
need(p.names.filter((n) => n.change === 'case').length >= 12, 'too few case endings')
p.durations.forEach((d, i) => {
  need(d.weeks === null || (Number.isInteger(d.weeks) && d.weeks > 0), `durations[${i}]: weeks`)
  if (/anderthalb|eineinhalb|monat|bis ende/i.test(d.typed)) need(d.weeks === null, `durations[${i}]: not an exact number of weeks`)
  if (/\b14 tage/i.test(d.typed)) need(d.weeks === 2, `durations[${i}]: 14 Tage is 2 weeks`)
})
for (const m of ['why_changed', 'what_was_before', 'undo', 'show_again', 'put_away', 'unrelated'])
  need(p.followups.filter((f) => f.means === m).length === 10, `followups: 10 of ${m}`)
need(new Set(p.followups.map((f) => f.typed.toLowerCase())).size === 60, 'repeated follow-ups')
console.log(bad.length ? bad.join('\n') : 'OK'); process.exitCode = bad.length ? 1 : 0
```

Then open the three grammar links: each must exist and support the sentence that cites it. Read ten follow-ups aloud. Reject the result if more than two sound like textbook German.

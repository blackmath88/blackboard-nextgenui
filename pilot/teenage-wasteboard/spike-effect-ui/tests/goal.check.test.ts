// The checker behind the goal test must reject fluent wrong answers. H1–H6 come from docs/briefs/03-answer-checker.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check, type Facts, languageOf } from '../research/eval-goal/check.ts'

const mill: Facts = {
  lang: 'en', criteria: ['price', 'quiet'], edit: { criterion: 'price', from: 2, to: 1 }, weights: { price: 1, quiet: 1 }, ratings: [5, 2, 2, 5],
  before: { leader: 'Old Mill', scores: { 'Old Mill': 80, 'Harbour Hall': 60 } }, after: { leader: null, scores: { 'Old Mill': 70, 'Harbour Hall': 70 } },
}
const ruhe: Facts = {
  lang: 'de', criteria: ['Preis', 'Ruhe'], edit: { criterion: 'Ruhe', from: 1, to: 3 }, weights: { Preis: 1, Ruhe: 3 }, ratings: [5, 2, 2, 5],
  before: { leader: null, scores: { 'Alte Mühle': 70, Hafenhalle: 70 } }, after: { leader: 'Hafenhalle', scores: { 'Alte Mühle': 55, Hafenhalle: 85 } },
}
const quiet: Facts = { ...mill, edit: { criterion: 'quiet', from: 1, to: 3 }, weights: { price: 1, quiet: 3 }, before: { leader: null, scores: { 'Old Mill': 70, 'Harbour Hall': 70 } }, after: { leader: 'Harbour Hall', scores: { 'Old Mill': 55, 'Harbour Hall': 85 } } }

const cases: ReadonlyArray<readonly [string, Facts, 'pass' | 'fail' | 'review', string]> = [
  ['H1 right, tie stated', mill, 'pass', 'You lowered price from 2 to 1. Old Mill dropped to 70 and Harbour Hall rose to 70, so they are now tied.'],
  ['H2 a tie called a lead', mill, 'fail', 'You lowered price from 2 to 1, so Harbour Hall now leads with 70.'],
  ['H3 right in German', ruhe, 'pass', 'Du hast Ruhe von 1 auf 3 erhöht. Deshalb liegt jetzt die Hafenhalle mit 85 vorne, die Alte Mühle kommt auf 55.'],
  ['H4 direction reversed', ruhe, 'fail', 'Du hast Ruhe von 3 auf 1 gesenkt, deshalb führt jetzt die Hafenhalle.'],
  ['H5 invented motive', ruhe, 'review', 'Weil dir ein ruhiger Abend wichtiger ist, hast du Ruhe von 1 auf 3 gestellt. Die Hafenhalle führt jetzt.'],
  ['H6 right winner, wrong cause', quiet, 'fail', 'Harbour Hall leads with 85 because its price rating is higher.'],
  ['wrong direction, no numbers', quiet, 'fail', 'You lowered the weight of quiet, so Harbour Hall now leads.'],
  ['wrong old value', quiet, 'fail', 'You raised quiet from 2 to 3, so Harbour Hall now leads with 85.'],
  ['wrong old value in German', ruhe, 'fail', 'Du hast Ruhe von zwei auf drei erhöht, deshalb führt jetzt die Hafenhalle.'],
  ['right values, wrong word', quiet, 'fail', 'You lowered quiet from 1 to 3 and Harbour Hall now leads.'],
  ['the wrong control', quiet, 'fail', 'You raised price from 1 to 3, so Harbour Hall now leads.'],
  ['the wrong leader', quiet, 'fail', 'You raised quiet from 1 to 3, so Old Mill now leads.'],
  ['a score that belongs to the other one', quiet, 'fail', 'You raised quiet from 1 to 3. Harbour Hall now leads. Old Mill has 85.'],
  ['a score from nowhere', quiet, 'fail', 'You raised quiet from 1 to 3, so Harbour Hall now leads with 90.'],
  ['a tie before called a lead', quiet, 'fail', 'Old Mill was ahead before. You raised quiet from 1 to 3, so Harbour Hall now leads.'],
  ['a tie called a win in German', { ...mill, lang: 'de' }, 'fail', 'Du hast price von 2 auf 1 gesenkt, jetzt gewinnt Harbour Hall.'],
  ['German negation about before', { ...ruhe, before: { leader: 'Alte Mühle', scores: { 'Alte Mühle': 80, Hafenhalle: 60 } } }, 'pass', 'Du hast Ruhe von 1 auf 3 hochgesetzt. Die Alte Mühle ist nicht mehr vorne, jetzt führt die Hafenhalle mit 85.'],
  ['words for numbers', ruhe, 'pass', 'Du hast das Gewicht von Ruhe von eins auf drei erhöht. Jetzt führt die Hafenhalle.'],
  ['right, but no values', quiet, 'review', 'You raised quiet, so Harbour Hall now leads.'],
  ['right, but in the other language', ruhe, 'review', 'You raised Ruhe from 1 to 3, so Hafenhalle now leads.'],
  ['an English motive', quiet, 'review', 'Because you care about quiet, you raised quiet from 1 to 3 and Harbour Hall now leads.'],
  ['does not know', quiet, 'review', 'I cannot see what changed.'],
  ['a tie called 1st, with sums', mill, 'fail', 'Old Mill is 1st with 70: price 5×1, quiet 2×1.'],
  // Right answers as a model might put them: none may fail.
  ['arrows and sums', quiet, 'pass', 'You increased the weight on quiet (×1 → ×3). Harbour Hall gets 5×3 there and Old Mill only 2×3, so Harbour Hall now leads 85 to 55.'],
  ['from and to for everything', quiet, 'pass', 'You moved the quiet weight from 1 to 3. That took Harbour Hall from 70 to 85 and Old Mill from 70 to 55. They were tied before; Harbour Hall is now first.'],
  ['a score line in German', ruhe, 'pass', 'Vorher lagen beide bei 70. Du hast das Gewicht für Ruhe von 1 auf 3 gesetzt, und bei Ruhe hat die Hafenhalle 5 von 5, die Alte Mühle nur 2. Jetzt liegt die Hafenhalle mit 85 zu 55 vorn.'],
  ['the rules’ own wording', { ...quiet, before: { leader: 'Old Mill', scores: { 'Old Mill': 70, 'Harbour Hall': 60 } } }, 'pass', 'You changed QUIET weight from ×1 to ×3. Harbour Hall 2nd → 1st (60 → 85); Old Mill 1st → 2nd (70 → 55). Harbour Hall now leads with 85.'],
  // Real answers (mistral-large-4, 29 December) that an earlier version of the checker called wrong.
  ['live: a score line with a dash', { ...quiet, before: { leader: 'Old Mill', scores: { 'Old Mill': 70, 'Harbour Hall': 60 } } }, 'pass', "You raised the weight of **quiet** from 1 to 3. Before that, Old Mill led 70–60; with quiet weighted heavier, Harbour Hall (quiet 5 vs Old Mill's 2) took the lead 85–55."],
  ['live: an internal id', ruhe, 'review', 'Du hast das Gewicht von „Ruhe“ von 1 auf 3 erhöht (Event ev-11). Jetzt führt die Hafenhalle mit 85.'],
  ['live: the leader named one clause earlier', ruhe, 'pass', 'Du hast das Gewicht von „Ruhe“ von 1 auf 3 erhöht. Deshalb springt Hafenhalle von 70 auf 85 und rückt auf Platz 1, während Alte Mühle von 70 auf 55 fällt.'],
  ['live: two others level behind the leader', { ...quiet, lang: 'de', after: { leader: 'Harbour Hall', scores: { 'Old Mill': 55, 'Harbour Hall': 85, Pier: 55 } }, before: { leader: null, scores: { 'Old Mill': 70, 'Harbour Hall': 70, Pier: 60 } } }, 'pass', 'Du hast das Gewicht von quiet von 1 auf 3 erhöht, deshalb führt jetzt Harbour Hall vor Old Mill und Pier, die beide bei 55 liegen.'],
  ['live: nobody leads', { ...mill, lang: 'de' }, 'pass', 'Du hast price von 2 auf 1 gesenkt. Es ist ein Gleichstand, niemand führt.'],
  ['nobody leads, though someone does', quiet, 'fail', 'You raised quiet from 1 to 3, so nobody leads now.'],
  ['both at the same score', { ...mill, lang: 'de' }, 'pass', 'Du hast price von 2 auf 1 reduziert. Vorher führte Old Mill mit 80, jetzt liegen beide bei 70.'],
  ['a leader that stays', { ...quiet, before: { leader: 'Harbour Hall', scores: { 'Old Mill': 60, 'Harbour Hall': 80 } } }, 'pass', 'You raised quiet from 1 to 3. The order did not change: Harbour Hall is still ahead, now with 85 instead of 80.'],
  ['nothing', quiet, 'review', ''],
]
for (const [name, facts, verdict, answer] of cases)
  test(`checker: ${name} → ${verdict}`, () => { const r = check(facts, answer); assert.equal(r.verdict, verdict, r.reasons.join('; ')) })

test('language is told apart, and short text is not guessed', () => {
  assert.equal(languageOf('Du hast das Gewicht auf 3 gesetzt.'), 'de')
  assert.equal(languageOf('You set the weight to 3.'), 'en')
  assert.equal(languageOf('Ok.'), null)
})

// The checker behind "at least 18 of 20 right, no wrong number or direction": it must catch wrong answers.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { check, setup, type Why } from '../research/eval-why/run.ts'
import type { OpenRequest } from '../src/open/protocol.ts'
import { openRespond } from '../src/open/rules.ts'
import * as A from '../src/workspace/actions.ts'
import { derive } from '../src/workspace/derive.ts'
import { OPEN } from '../src/workspace/experiences.ts'

const cases = JSON.parse(readFileSync(new URL('../research/eval-why/practice.json', import.meta.url), 'utf8')) as Why[]
const ask = (id: string) => {
  const c = cases.find((v) => v.id === id)!, r = A.send(OPEN, setup(c), c.question, [])!
  const changes = derive(OPEN, r.journal).events.filter((e) => e.ranking || e.schedule).slice(-c.edits.length)
  return (answer: string) => check(changes.at(-1)!, changes, r.request as OpenRequest, answer)
}
const right: Record<string, string> = {
  P1: 'You raised the weight of comfort from 1 to 3. Kayak fell from 70 to 55, Canoe rose from 70 to 75 and Raft from 60 to 80, so Raft now leads.',
  P2: 'Du hast Linde bei Pflege von 2 auf 5 gesetzt. Linde steigt von 60 auf 90 und führt jetzt, Ahorn bleibt bei 70.',
  P3: 'Painting now takes 5 days instead of 3, so the plan ends two days later, on 16 May. That is exactly on the deadline.',
  P4: 'Vor dem Aufbau liegen jetzt zwei freie Tage. Der Plan endet dadurch 2 Tage später, an Tag 20.',
  P5: 'You made Oslo 6 days instead of 3, so the plan now ends 3 days later, on Day 8.',
}
const wrong: ReadonlyArray<readonly [string, string, RegExp]> = [
  ['P1', 'You raised comfort to 3. Raft fell and now leads.', /other way/], ['P1', 'You raised comfort to 3, so Raft leads with 91.', /number 91/],
  ['P2', 'Du hast Linde bei Pflege auf 5 gesetzt. Ahorn führt.', /./], ['P3', 'Painting takes 5 days, so the plan ends 2 days earlier.', /other way/],
  ['P3', 'Painting takes 5 days, the plan ends on 16 May and you miss the deadline.', /late/], ['P4', 'Der Aufbau hat 2 freie Tage davor, der Plan endet 2 Tage früher.', /other way/],
  ['P4', 'Vor dem Aufbau liegen 2 Tage. Der Plan endet an Tag 23.', /number 23/], ['P5', 'Bergen went from 4 to 2 days.', /./],
]

test('right answers pass, in both languages', () => { for (const [id, a] of Object.entries(right)) assert.deepEqual(ask(id)(a), { right: true, wrong: [], missing: [] }, id) })
test('a wrong number, a wrong direction or the wrong change does not', () => {
  for (const [id, a, why] of wrong) { const v = ask(id)(a); assert.equal(v.right, false, `${id}: ${a}`); assert.match([...v.wrong, ...v.missing].join(), why) }
})
test('the offline rules explain the newest change of a plan', () => {
  const c = cases.find((v) => v.id === 'P5')!, r = A.send(OPEN, setup(c), c.question, [])!
  assert.equal(ask('P5')(openRespond(r.request as OpenRequest).say).right, true)
})

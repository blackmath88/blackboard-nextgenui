// German in an open session: the host's own checks. A stand-in reply plays the model; no provider is called.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { saidNumber } from '../src/open/protocol-v1.ts'
import { namesModule } from '../src/open/validate.ts'
import * as B from '../src/bridge/engine.ts'
import type { OpenRequest } from '../src/open/protocol.ts'
import { inFigure, session } from './open.support.ts'

const reply = (ops: Record<string, unknown>[]) => (r: OpenRequest) => ({ say: 'Gut.', ops: inFigure(ops, r), basis: { layout: r.workspace.layout } })

test('names count as said only in the form they were typed: the check is not loosened for endings', () => {
  const q = 'Wir schwanken zwischen dem Alten Speicher und der Hafenhalle, es geht um Größe und Lärm.'
  const s = session()
  const no = s.sayWith(q, reply([{ op: 'frame', options: ['Alter Speicher', 'Hafenhalle'], criteria: ['Größe', 'Lärm'] }]))
  assert.match(no.turn.proposals[0]!.reason, /not named by you: "Alter Speicher"/)
  const yes = s.sayWith(q, reply([{ op: 'frame', options: ['Alten Speicher', 'Hafenhalle'], criteria: ['Größe', 'Lärm'] }]))
  assert.equal(yes.turn.proposals[0]!.status, 'applied')
  assert.deepEqual(s.d.frame!.options.map((o) => o.label), ['Alten Speicher', 'Hafenhalle'])
})

test('a suggested weight for a criterion with ß is applied when the person accepts it', () => {
  const s = session()
  s.sayWith('Saal oder Garten, nach Größe und Spaß?', reply([{ op: 'frame', options: ['Saal', 'Garten'], criteria: ['Größe', 'Spaß'] }]))
  const { turn } = s.sayWith('Größe zählt mehr.', reply([{ op: 'weigh', criterion: 'Größe', value: 3 }]))
  s.apply(turn.proposals[0]!.id)
  assert.deepEqual(B.comparisonData(s.d.state).weights.map((w) => w.value), [3, 1])
  assert.match(s.sayWith('Nochmal: Größe.', reply([{ op: 'weigh', criterion: 'Größe', value: 3 }])).turn.proposals[0]!.reason, /already the weight/)
})

test('old plans: durations in German words are the person\'s; an approximate or different one is not', () => {
  assert.ok(saidNumber(3, ['Der Umbau dauert drei Wochen.']))
  assert.ok(saidNumber(12, ['in zwölf Wochen']))
  assert.ok(saidNumber(1, ['Das braucht eine Woche.']))
  assert.ok(!saidNumber(1, ['Wir brauchen eine Halle.']), '"eine" alone is an article')
  assert.ok(!saidNumber(3, ['in dreizehn Wochen']))
  assert.ok(!saidNumber(2, ['anderthalb Wochen']))
})

test('an instrument put away comes back when it is named in German', () => {
  assert.ok(namesModule('Zeig mir nochmal den Vergleich', 'comparison'))
  assert.ok(namesModule('Wo ist der Zeitplan?', 'timeline'))
  assert.ok(!namesModule('Schreib bitte eine Geburtstagskarte', 'comparison'))
})

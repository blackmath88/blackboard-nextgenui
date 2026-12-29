// The first assembled slice: rules first and then the model on this Mac, the Decision Mixer on the real record, and the
// living summary. No model is called here; a stand-in answers for it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Story } from 'effect/ui/testing'
import { checkSuggestion, respond } from '../src/assistant/device.ts'
import { Mixer } from '../src/modules/mixer/Mixer.ts'
import { MixerEvents, MixerMessage, type MixerProps } from '../src/modules/mixer/schema.ts'
import type { OpenRequest } from '../src/open/protocol.ts'
import * as A from '../src/workspace/actions.ts'
import { OPEN } from '../src/workspace/experiences.ts'
import * as P from '../src/workspace/props.ts'
import { session } from './open.support.ts'

const good = { reply: 'Paris.', instrument: 'none', data: { items: [], criteria: [], deadline: '' } }
const request = (q: string, s = session()) => A.ask(OPEN, s.j, q)!.request as OpenRequest
const model = (body: unknown, status = 200) => { const calls: string[] = []; return { calls, ask: (async (_u: string, init: RequestInit) => { calls.push(String(init.body)); return new Response(JSON.stringify(body), { status }) }) as unknown as typeof fetch } }

test('the rules answer what they understand; the model is not asked, and the answer says who gave it', async () => {
  const m = model(good)
  const r = await respond(request('We have three places for a neighbourhood concert. Can we talk it through?'), m.ask)
  assert.deepEqual([r.by, m.calls.length], ['rules', 0])
})

test('a message the rules cannot follow goes to the model, once, labelled as its answer', async () => {
  const m = model(good)
  const r = await respond(request('What is the capital of France?'), m.ask)
  assert.deepEqual([r.say, r.by, r.ops, m.calls.length], ['Paris.', 'device', [], 1])
})

test('anything but exactly the agreed JSON is not used, and nothing pretends to be the model', async () => {
  for (const bad of [null, 'Paris', { ...good, accept: true }, { ...good, instrument: 'shell' }, { ...good, reply: '' }, { ...good, reply: 'x'.repeat(901) }, { ...good, data: { ...good.data, items: ['<b>x</b>'] } }, { ...good, data: { items: [], criteria: [] } }, { ...good, data: { ...good.data, items: Array(7).fill('a') } }]) {
    assert.equal(checkSuggestion(bad), null, JSON.stringify(bad)?.slice(0, 60))
    const r = await respond(request('What is the capital of France?'), model(bad).ask)
    assert.deepEqual([r.by, r.ops], ['rules', []])
    assert.match(r.say, /did not answer either/)
  }
  assert.equal((await respond(request('What is the capital of France?'), model(good, 503).ask)).by, 'rules')
})

test('from the model only names the person typed reach the board, and it can neither rate, weigh nor accept', async () => {
  const s = session()
  const q = 'I go back and forth about my flat or Rome, sunlight and all.'
  const r = await respond(request(q, s), model({ reply: 'Two options.', instrument: 'compare', data: { items: ['Rome', 'my flat', 'Berlin'], criteria: ['sunlight', 'rent'], deadline: '' } }).ask)
  assert.deepEqual(r.ops.map((o) => o.op), ['frame', 'mount'])
  assert.deepEqual(r.ops[0], { op: 'frame', options: ['Rome', 'my flat'], criteria: ['sunlight'] })
  const { turn } = s.sayWith(q, () => r)
  assert.deepEqual([turn.by, turn.proposals.map((p) => p.status)], ['device', ['applied', 'applied']])
})

const props = (over: Partial<MixerProps> = {}): MixerProps => ({
  subject: 'places', criteria: [{ id: 'c1', label: 'TRAIN' }, { id: 'c2', label: 'PRICE' }], accepted: null, pinned: false,
  weights: [{ assumption: 'a1', label: 'TRAIN', value: 1, min: 0, max: 3, step: 1 }, { assumption: 'a2', label: 'PRICE', value: 1, min: 0, max: 3, step: 1 }],
  rows: [
    { entity: 'e1', label: 'Old Mill', rank: 1, value: 70, equalValue: 70, scores: [{ criterion: 'c1', value: 2 }, { criterion: 'c2', value: 5 }], selected: false },
    { entity: 'e2', label: 'Harbour Hall', rank: null, value: null, equalValue: null, scores: [], selected: false },
  ], ...over,
})

test('the mixer: a drag is one request on release; rating goes to the option in focus; accepting is asked for by name', () => {
  const s = Story.start(Mixer, props())
  s.send(MixerMessage.Moved({ assumption: 'a1', value: 2 })); s.send(MixerMessage.Moved({ assumption: 'a1', value: 3 }))
  assert.deepEqual(s.model.drag, { a1: 3 })
  s.send(MixerMessage.Released({ assumption: 'a1', value: 3 })); s.emitted(MixerEvents.RequestedWeight({ assumption: 'a1', value: 3 }))
  s.send(MixerMessage.Released({ assumption: 'a1', value: 1 }))
  // Nothing pressed yet: the focus is on the first option that still needs a rating.
  s.send(MixerMessage.Rated({ criterion: 'c1', value: 5 })); s.emitted(MixerEvents.RequestedRate({ entity: 'e2', criterion: 'c1', value: 5 }))
  s.send(MixerMessage.Focused({ entity: 'e1' })); s.send(MixerMessage.Committed()); s.emitted(MixerEvents.RequestedSelect({ entity: 'e1' }))
  const kept = Story.start(Mixer, props({ accepted: 'e1' }))
  kept.send(MixerMessage.Focused({ entity: 'e1' })); kept.send(MixerMessage.Committed()); kept.emitted(MixerEvents.RequestedSelect({ entity: null }))
})

test('the living summary says what is established and in which turn', () => {
  const s = session()
  s.say('We have three places for a neighbourhood concert. Can we talk it through?')
  assert.deepEqual(P.livingSummary(s.d), [])
  s.say('The Old Mill, Harbour Hall and the Park Stage.'); s.say('The last train matters more than price.')
  s.rate('Old Mill', 'price', 5); s.weight('last train', 3)
  assert.deepEqual(P.livingSummary(s.d).map((l) => [l.turn, l.text]), [
    [2, 'Choosing between: Old Mill · Harbour Hall · Park Stage'], [3, 'What matters: last train · price'], [3, '1 of 6 ratings, all yours'], [3, 'Weights: last train ×3'],
  ])
})

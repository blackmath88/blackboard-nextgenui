// One test per row of the placement table (docs/ROADMAP.md, decision B), and the limit of one move for each question.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { OpenRequest } from '../src/open/protocol.ts'
import { type Placed, placeFigure } from '../src/workspace/place.ts'
import { session } from './open.support.ts'

const fig = (id: string, over: Partial<Placed> = {}): Placed => ({ id, place: 'inline', lastPlace: 'beside', pinned: false, placedBy: 'app', touched: true, ready: true, active: 1, ...over })
const asked = { kind: 'asked' } as const
const reply = (ops: ReadonlyArray<Record<string, unknown>>) => (r: OpenRequest) => ({ say: 'ok', ops, basis: { layout: r.workspace.layout } })

test('created: it is in the answer that created it, at any width', () => {
  for (const width of [390, 1440]) assert.equal(placeFigure([fig('f1')], { kind: 'created', figure: 'f1' }, width), null, 'already there')
  const s = session(); s.say('Three places: Cabin, Farmhouse, Loft. Quiet and price matter.')
  assert.deepEqual([s.d.figures[0]!.place, s.d.figures[0]!.born], ['inline', 'req-1'])
})

test('the next question: a figure worked with glides beside, from 1181 px, up to two', () => {
  assert.deepEqual(placeFigure([fig('f1')], asked, 1181), { figure: 'f1', place: 'beside', by: 'app' })
  assert.equal(placeFigure([fig('f1')], asked, 1180), null, 'no room')
  assert.equal(placeFigure([fig('f1', { touched: false })], asked, 1440), null, 'not worked with')
  const full = [fig('f1', { place: 'beside' }), fig('f2', { place: 'compact' }), fig('f3')]
  assert.equal(placeFigure(full, asked, 1440), null, 'two are beside')
  assert.deepEqual(placeFigure([fig('f1', { active: 3 }), fig('f2', { active: 7 })], asked, 1440)?.figure, 'f2', 'one at a time, the last worked with')
})

test('lift, back to the answer, compact: the person\'s place, and theirs from then on', () => {
  const f = [fig('f1')]
  assert.deepEqual(placeFigure(f, { kind: 'moved', figure: 'f1', to: 'beside' }, 390), { figure: 'f1', place: 'beside', by: 'you' })
  assert.deepEqual(placeFigure([fig('f1', { place: 'beside' })], { kind: 'moved', figure: 'f1', to: 'inline' }, 1440), { figure: 'f1', place: 'inline', by: 'you' })
  assert.equal(placeFigure(f, { kind: 'moved', figure: 'f1', to: 'inline' }, 1440), null, 'nothing to do')
  const s = session(); s.say('Three places: Cabin, Farmhouse, Loft. Quiet and price matter.'); s.rate('Cabin', 'price', 3)
  s.place('f1', 'compact'); s.place('f1', 'inline')
  s.say('Hm.')
  assert.equal(s.d.figures[0]!.place, 'inline', 'the app leaves it where they put it')
})

test('put away: only the link remains, and it returns to its last place', () => {
  assert.deepEqual(placeFigure([fig('f1', { place: 'compact' })], { kind: 'moved', figure: 'f1', to: 'dormant' }, 1440)?.place, 'dormant')
  for (const last of ['inline', 'beside', 'compact'] as const) assert.equal(placeFigure([fig('f1', { place: 'dormant', lastPlace: last })], { kind: 'moved', figure: 'f1', to: 'back' }, 1440)?.place, last)
})

test('removed: gone for the assistant, decisions stay, undo restores it with everything in it', () => {
  const s = session(); s.say('Three places: Cabin, Farmhouse, Loft. Quiet and price matter.')
  s.rate('Cabin', 'price', 3); s.choose('Cabin'); s.place('f1', 'compact'); s.place('f1', 'dormant'); s.place('f1', 'removed')
  assert.deepEqual(s.d.choices.map((c) => c.option), ['Cabin'])
  assert.deepEqual(s.say('And now?').request.figures, [])
  assert.equal(placeFigure(s.d.figures, { kind: 'named', figure: 'f1' }, 1440), null, 'a name alone does not bring a removed one back')
  s.place('f1', 'back')
  assert.deepEqual([s.of('f1').place, s.of('f1').ratings.length], ['compact', 1])
})

test('pinned or placed by the person: the app never moves it', () => {
  for (const over of [{ pinned: true }, { placedBy: 'you' as const }]) {
    assert.equal(placeFigure([fig('f1', over)], asked, 1440), null)
    assert.equal(placeFigure([fig('f1', { ...over, place: 'beside' })], { kind: 'created', figure: 'f1' }, 1440), null)
  }
})

test('one automatic change for each question: any second one waits as an offer', () => {
  const s = session(); s.say('Three places: Cabin, Farmhouse, Loft. Quiet and price matter.')
  s.rate('Cabin', 'price', 3)
  const mounts = reply([{ op: 'mount', module: 'evidence', mode: 'full', region: 'right' }, { op: 'mount', module: 'summary', mode: 'full', region: 'left' }])
  assert.deepEqual(s.sayWith('What do you think?', mounts).turn.proposals.map((p) => p.status), ['open', 'open'], 'the comparison glided aside: that was the one')
  assert.equal(s.d.figures[0]!.place, 'beside')
  assert.deepEqual(s.sayWith('And now?', mounts).turn.proposals.map((p) => p.status), ['applied', 'open'])
})

/** What moved, between two moments, by itself. */
const places = (s: ReturnType<typeof session>) => new Map([...s.d.figures.filter((f) => f.ready).map((f) => [f.id, f.place] as const), ...s.d.instances.map((i) => [i.id, `${i.region} ${i.mode}`] as const).filter(([id]) => !/^f\d/.test(id))])
test('20 scripted answers: never more than one automatic change, never a moved pinned figure', () => {
  const s = session()
  const script: ReadonlyArray<readonly [string, ReadonlyArray<Record<string, unknown>>, (() => void)?]> = [
    ['Three places: Cabin, Farmhouse, Loft. Quiet and price matter.', [{ op: 'frame', figure: 'new', options: ['Cabin', 'Farmhouse', 'Loft'], criteria: ['Quiet', 'price'] }], () => s.rate('Cabin', 'price', 4, 'f1')],
    ['Why?', [{ op: 'mount', module: 'evidence', mode: 'full', region: 'right' }]],
    ['For dinner Noma or Barr, by food.', [{ op: 'frame', figure: 'new', options: ['Noma', 'Barr'], criteria: ['food'] }, { op: 'mount', module: 'summary', mode: 'full', region: 'left' }], () => s.rate('Noma', 'food', 4, 'f2')],
    ['Hm.', [{ op: 'mount', module: 'tasks', mode: 'full', region: 'right' }, { op: 'mount', module: 'activity', mode: 'full', region: 'right' }], () => s.pin('f1')],
    ['Put everything away.', [{ op: 'unmount', instance: 'f1' }, { op: 'unmount', instance: 'f2' }, { op: 'unmount', instance: 'evidence-1' }]],
    ['Bring back the comparison.', []], ['3 days packing.', [{ op: 'plan', figure: 'new', tasks: [{ label: 'packing', length: 3, unit: 'day' }] }]],
    ['Tea or coffee, by taste.', [{ op: 'frame', figure: 'new', options: ['Tea', 'coffee'], criteria: ['taste'] }], () => s.rate('Tea', 'taste', 2, 'f4')],
    ['And?', []], ['Show me the timeline again.', [{ op: 'mount', module: 'decisions', mode: 'full', region: 'left' }]],
  ]
  let answers = 0
  for (let round = 0; round < 2; round++) for (const [q, ops, then] of script) {
    const before = places(s)
    s.sayWith(q, reply(ops))
    answers++
    const after = places(s)
    const moved = [...new Set([...before.keys(), ...after.keys()])].filter((id) => before.get(id) !== after.get(id) && !(/^f\d/.test(id) && !before.has(id) && after.get(id) === 'inline'))
    assert.ok(moved.length <= 1, `${q}: ${moved.join(', ')}`)
    const pinned = s.d.figures.find((f) => f.id === 'f1')!
    if (pinned.pinned) assert.equal(before.get('f1'), after.get('f1'), `${q}: the pinned one moved`)
    if (round === 0) then?.()
  }
  assert.equal(answers, 20)
})

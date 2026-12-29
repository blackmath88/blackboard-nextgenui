// Conversations saved by earlier versions open with the same answers, choices, weights and scores. The fixtures and
// what they must show were written by the version before figures (0ba3e1f), not by this code.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as A from '../src/workspace/actions.ts'
import * as B from '../src/bridge/engine.ts'
import { derive } from '../src/workspace/derive.ts'
import { OPEN } from '../src/workspace/experiences.ts'
import { comparison } from '../src/workspace/figures.ts'
import * as P from '../src/workspace/props.ts'
import { makeStore, memoryDisk, parse, serialize } from '../src/workspace/store.ts'
import { session } from './open.support.ts'

const read = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')
const V2 = 'wasteboard.workspace.v2.open', V3 = 'wasteboard.workspace.v3.open'

for (const name of ['workspace.v2.rules', 'workspace.v2.german']) {
  const text = read(`${name}.json`), want = JSON.parse(read(`${name}.expected.json`))
  const r = parse('open', text), d = derive(OPEN, r.journal)
  const f = comparison(d.figures, 'f1')!, plan = d.figures.find((v) => v.id === 'f2')

  test(`${name}: every answer and every suggestion reads as it did`, () => {
    assert.equal(r.notice, '')
    assert.deepEqual(d.turns.map((t) => ({ requestId: t.requestId, question: t.question, status: t.status, prose: t.prose, detail: t.detail, failure: t.failure, proposals: t.proposals.map((p) => ({ id: p.id, op: p.op.op, status: p.status })) })), want.turns)
  })

  test(`${name}: same names, ratings, weights, scores, choice and kept decisions`, () => {
    assert.deepEqual(f.frame, want.frame)
    assert.deepEqual(f.ratings, want.ratings)
    assert.deepEqual(B.comparisonData(f.state).weights.map((w) => [w.label, w.value]), want.weights)
    assert.deepEqual(P.openComparisonProps(OPEN, f, 'full').rows.map((v) => [v.label, v.value, v.rank]), want.scores)
    assert.equal(B.labelOf(f.state, B.selected(f.state)), want.chosen)
    assert.deepEqual(r.decisions, want.decisions.map((k: object) => ({ ...k, figure: 'f1' })))
    assert.deepEqual(d.withheld, want.withheld)
    // A layout event now names its figure, and a plan is described in days.
    const told = (e: { id: string; kind: string; subject: string; before: string | null; after: string | null }) => (['pinned', 'unpinned', 'hid', 'showed', 'planned'].includes(e.kind) ? [e.id, e.kind] : [e.id, e.kind, e.subject, e.before, e.after])
    assert.deepEqual(d.events.map(told), want.events.map(told))
  })

  test(`${name}: the plan has the same steps in days, the same margin, and no invented date`, () => {
    assert.ok(plan?.kind === 'timeline')
    assert.deepEqual(plan.plan.tasks.map((t) => [t.key, t.label, t.days, t.unit]), want.plan.tasks.map((t: { key: string; label: string; weeks: number }) => [t.key, t.label, t.weeks * 7, 'week']))
    assert.equal(plan.plan.start, null)
    assert.deepEqual(plan.taskStatus, want.taskStatus)
    assert.equal(A.planProjection(plan).margin, want.planShown?.margin ?? null)
  })

  test(`${name}: the same instruments are open`, () => {
    const shown = d.instances.filter((i) => i.module !== 'conversation').map((i) => `${i.module} ${i.mode} ${i.pinned === true}`).sort()
    assert.deepEqual(shown, want.instances.map((i: { module: string; mode: string; pinned: boolean }) => `${i.module} ${i.mode} ${i.pinned}`).sort())
  })

  test(`${name}: saved again it is the same, and the old record stays as it was`, () => {
    const disk = memoryDisk({ [V2]: text }), store = makeStore(() => disk), loaded = store.load('open')
    assert.equal(store.save('open', { ...loaded, erase: 'nothing' }, '2026-12-30T08:00:00.000Z').status, 'saved')
    assert.equal(disk.getItem(V2), text)
    assert.equal(JSON.parse(disk.getItem(V3)!).version, 3)
    const again = makeStore(() => disk).load('open')
    assert.deepEqual([again.journal, again.decisions], [loaded.journal, loaded.decisions])
    assert.deepEqual(parse('open', serialize('open', loaded)).journal, loaded.journal)
    // The saved replies are byte for byte what the model sent.
    const raws = (j: ReadonlyArray<{ kind: string; raw?: unknown }>) => j.flatMap((e) => (e.kind === 'reply' ? [e.raw] : []))
    assert.deepEqual(raws(again.journal), raws(JSON.parse(text).journal))
  })

  test(`${name}: it goes on, and a new subject starts at f3`, () => {
    const s = session(r.journal)
    s.sayWith('Und tea oder coffee, nach taste?', (q) => ({ say: 'ok', ops: [{ op: 'frame', figure: 'new', options: ['tea', 'coffee'], criteria: ['taste'] }], basis: { layout: q.workspace.layout } }))
    assert.deepEqual(s.d.figures.map((v) => v.id), ['f1', 'f2', 'f3'])
    s.rate('tea', 'taste', 5)
    assert.deepEqual(comparison(s.d.figures, 'f1')!.ratings, want.ratings)
  })
}

test('an old comparison alone still leaves f2 free for an old plan: a new subject is f3', () => {
  const s = session(parse('open', read('workspace.v1.open.json')).journal)
  assert.deepEqual(s.d.turns.map((t) => [t.status, t.prose.length > 0]), [['applied', true]])
  s.say('And for dinner: Noma or Barr, by food.')
  assert.deepEqual(s.d.figures.map((f) => f.id), ['f1', 'f3'])
})

test('cut-off, half-written and mixed-up records are set aside, never half-read', () => {
  const text = read('workspace.v2.rules.json')
  const with_ = (f: (s: any) => void) => { const s = JSON.parse(text); f(s); return JSON.stringify(s) }
  for (const bad of [text.slice(0, text.length / 2), '', 'null', with_((s) => { delete s.journal[4].kind }), with_((s) => { s.version = 3 }), with_((s) => { s.journal[3].figure = 'f2' }), with_((s) => { delete s.decisions })]) {
    const disk = memoryDisk({ [V2]: bad }), store = makeStore(() => disk), loaded = store.load('open')
    assert.match(loaded.notice, /Started fresh/, bad.slice(0, 40))
    assert.deepEqual(loaded.journal, [])
    store.save('open', { ...loaded, erase: 'nothing' }, '')
    assert.equal(disk.getItem(V2), bad, 'the damaged record itself is not touched')
  }
})

test('the guided examples keep their record as it is', () => {
  const j = [A.layout([], { op: 'mount', module: 'comparison', mode: 'full', region: 'right' })]
  const r = parse('technology-selection', JSON.stringify({ version: 2, experience: 'technology-selection', conversation: 1, journal: j, decisions: [] }))
  assert.deepEqual(r.journal, j)
})

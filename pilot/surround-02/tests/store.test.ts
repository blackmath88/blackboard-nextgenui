import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Answer, FigureKind } from '../src/core/journal.ts'
import { forecast } from '../src/core/schedule.ts'
import { leihregal } from '../src/core/seed.ts'
import { Store, type Disk } from '../src/core/store.ts'

const disk = (): Disk & { data: Map<string, string>; broken: boolean } => { const data = new Map<string, string>(); return { data, broken: false, get(k) { return data.get(k) ?? null }, set(k, v) { if (this.broken) throw new Error('full'); data.set(k, v) } } }
const A: Answer = { text: ['ok'], figure: null, apply: [], propose: [], next: [], draft: null }
const show = (kind: FigureKind, asked = false): Answer => ({ ...A, figure: { kind, focus: {}, asked } })
const late = { op: 'start', task: 'fix', start: '2027-01-13' } as const
const place = (s: Store, k: FigureKind) => s.state.figures.find((f) => f.kind === k)?.place

test('reload gives the same draft, decision and figures', async () => {
  const d = disk(), s = new Store(leihregal, d, () => show('plan'))
  await s.ask('Freitag?'); s.place('plan', 'beside'); s.pin('plan', true); s.edit(late); s.confirm({ kind: 'reject-option', option: 'cut-scope' }, 'nein')
  const r = new Store(leihregal, d, () => A)
  assert.deepEqual(r.state, s.state); assert.equal(forecast(r.state.draft).end, '2027-01-18')
})
test('an estimate changed during an answer makes that answer stale', async () => {
  let go!: (a: Answer) => void
  const s = new Store(leihregal, disk(), () => new Promise<Answer>((r) => { go = r })), asked = s.ask('Und jetzt?')
  s.edit({ op: 'days', task: 'fix', days: 4 }); go(A); await asked
  assert.match(s.state.turns[0]!.failed!, /geändert/); assert.equal(s.state.turns[0]!.answer, null)
})
test('a stopped question ignores its late answer', async () => {
  let go!: (a: Answer) => void
  const s = new Store(leihregal, disk(), () => new Promise<Answer>((r) => { go = r })), asked = s.ask('?')
  s.stop(); go(A); await asked; assert.equal(s.state.turns[0]!.answer, null)
})
test('a pin stays through a change of subject, an unpinned view steps back, a closed one stays closed', async () => {
  let a = show('plan'); const s = new Store(leihregal, disk(), () => a)
  await s.ask('1'); s.place('plan', 'beside'); a = show('sequence'); await s.ask('2'); assert.equal(place(s, 'plan'), 'compact')
  s.place('plan', 'beside'); s.pin('plan', true); s.place('sequence', 'closed'); await s.ask('3')
  assert.equal(place(s, 'plan'), 'beside'); assert.equal(place(s, 'sequence'), 'closed')
  a = show('sequence', true); await s.ask('zeig den Ablauf'); assert.equal(place(s, 'sequence'), 'inline'); assert.equal(place(s, 'plan'), 'beside')
})
test('the promise cannot be edited, only accepted', () => {
  const s = new Store(leihregal, disk(), () => A)
  assert.equal(s.edit({ op: 'milestone', name: 'Pilot', date: '2027-01-18', needs: ['check'] }), null); assert.ok(s.notice)
})
test('a failed save is known, keeps the work, and recovers', () => {
  const d = disk(), s = new Store(leihregal, d, () => A); d.broken = true; s.edit(late)
  assert.equal(s.save, 'failed'); assert.equal(s.state.edits.length, 1); d.broken = false; s.pin('plan', true)
  assert.equal(s.save, 'saved'); assert.equal(new Store(leihregal, d, () => A).state.edits.length, 1)
})
test('a second tab never overwrites the first', () => {
  const d = disk(), a = new Store(leihregal, d, () => A), b = new Store(leihregal, d, () => A)
  a.edit(late); b.pin('plan', true); assert.equal(b.save, 'elsewhere'); assert.equal(new Store(leihregal, d, () => A).state.edits.length, 1)
})
test('an unreadable record is set aside, not lost', () => {
  const d = disk(); d.set('surround02.v1.leihregal', '{oops'); const s = new Store(leihregal, d, () => A); s.edit(late)
  assert.equal(s.save, 'unreadable'); assert.equal([...d.data.values()].includes('{oops'), true)
})
test('the assistant is given a view without withheld edits', async () => {
  let seen = ''; const s = new Store(leihregal, disk(), (v) => { seen = forecast(v.draft).end!; return A })
  const id = s.edit(late)!; s.withhold(id, true); await s.ask('Und jetzt?'); assert.equal(seen, '2027-01-14')
  s.withhold(id, false); await s.ask('Und jetzt?'); assert.equal(seen, '2027-01-18')
})

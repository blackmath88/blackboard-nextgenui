// The decision is there tomorrow: old records open, nothing is overwritten unseen, a choice keeps what was behind it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as A from '../src/workspace/actions.ts'
import * as B from '../src/bridge/engine.ts'
import { derive } from '../src/workspace/derive.ts'
import { OPEN } from '../src/workspace/experiences.ts'
import type { Entry } from '../src/workspace/journal.ts'
import { keptDecisions } from '../src/workspace/props.ts'
import { makeStore, memoryDisk, parse, type SaveRequest } from '../src/workspace/store.ts'

// Written by the version on main at 0e88297: Old Mill chosen at price ×2, then price put to ×0.
const V1 = readFileSync(new URL('./fixtures/workspace.v1.open.json', import.meta.url), 'utf8')
const V1_KEY = 'wasteboard.workspace.v1.open', KEY = 'wasteboard.workspace.v3.open'
const DAY1 = '2026-12-29T18:00:00.000Z', DAY2 = '2026-12-30T08:00:00.000Z'

const page = (disk: ReturnType<typeof memoryDisk>) => { const store = makeStore(() => disk); return { store, loaded: store.load('open') } }
const req = (r: Partial<SaveRequest>): SaveRequest => ({ journal: [], decisions: [], conversation: 1, erase: 'nothing', ...r })
const choose = (j: ReadonlyArray<Entry>, label: string | null) =>
  [...j, A.human(j, 'comparison', { kind: 'select', entity: label && B.options(derive(OPEN, j).state).find((o) => o.label === label)!.id }, 'user', 'f1')]
const weigh = (j: ReadonlyArray<Entry>, label: string, value: number) =>
  [...j, A.human(j, 'comparison', { kind: 'assumption', assumption: B.comparisonData(derive(OPEN, j).state).weights.find((w) => w.label === label)!.assumption, value }, 'user', 'f1')]

test('a record saved by the previous version opens unchanged, and its choice gets the weights and scores of its moment', () => {
  const r = parse('open', V1)
  assert.equal(r.notice, '')
  assert.deepEqual(r.journal.map((e) => e.id), JSON.parse(V1).journal.map((e: { id: string }) => e.id))
  assert.equal(r.decisions.length, 1)
  const k = r.decisions[0]!
  assert.equal(k.option, 'Old Mill')
  assert.equal(k.at, null, 'version 1 had no real dates; none is made up')
  assert.deepEqual(k.weights, [{ label: 'price', value: 2 }, { label: 'noise', value: 1 }])
  assert.deepEqual(k.scores, [{ label: 'Old Mill', score: 80 }, { label: 'Harbour Hall', score: 53 }])
  assert.equal(keptDecisions(r.decisions)[0]!.when, 'date not recorded')
})

test('upgrading leaves the previous version\'s record as it was', () => {
  const disk = memoryDisk({ [V1_KEY]: V1 })
  const { store, loaded } = page(disk)
  assert.equal(store.save('open', req({ ...loaded }), DAY1).status, 'saved')
  assert.equal(disk.getItem(V1_KEY), V1)
  assert.deepEqual(page(disk).loaded.journal, loaded.journal)
})

test('a new choice gets the real date; later edits and saves change neither the date nor the scores', () => {
  const disk = memoryDisk({ [V1_KEY]: V1 })
  const { store, loaded } = page(disk)
  let j = choose(loaded.journal, 'Harbour Hall')
  const first = store.save('open', req({ ...loaded, journal: j }), DAY1).decisions
  assert.equal(first.at(-1)!.at, DAY1)
  j = weigh(j, 'PRICE', 3)
  const later = store.save('open', req({ ...loaded, journal: j, decisions: first }), DAY2).decisions
  assert.deepEqual(later, first)
  assert.deepEqual(page(disk).loaded.decisions, first)
  assert.match(keptDecisions(later)[1]!.since, /^Changed to Harbour Hall/)
})

test('taking a choice back is recorded, not erased; so is removing the chosen alternative', () => {
  const start = parse('open', V1)
  const { store } = page(memoryDisk())
  const undone = store.save('open', req({ ...start, journal: choose(start.journal, null) }), DAY1).decisions
  assert.deepEqual(undone.map((k) => k.option), ['Old Mill', null])
  assert.match(keptDecisions(undone)[0]!.since, /^Withdrawn/)
  const key = derive(OPEN, start.journal).frame!.options.find((o) => o.label === 'Old Mill')!.key
  const dropped = page(memoryDisk()).store.save('open', req({ ...start, journal: [...start.journal, A.drop(start.journal, 'f1', key)] }), DAY1).decisions
  assert.deepEqual(dropped.map((k) => k.option), ['Old Mill', null])
})

test('adding an alternative or a criterion after choosing does not count as another decision', () => {
  const start = parse('open', V1)
  const r = A.ask(OPEN, start.journal, 'What about Town Hall, and parking?')!
  const j: ReadonlyArray<Entry> = [...start.journal, r.entry]
  const framed: ReadonlyArray<Entry> = [...j, { id: `e${j.length + 1}`, at: '', kind: 'frame', figure: 'f1', noun: 'venue', options: ['Town Hall'], criteria: ['parking'], source: 'user' }]
  const d = derive(OPEN, framed)
  assert.equal(d.frame!.options.length, 3)
  assert.equal(d.choices.length, 1)
  assert.equal(B.labelOf(d.state, B.selected(d.state)), 'Old Mill')
})

test('a new conversation keeps earlier decisions, and its own do not collide with them', () => {
  const disk = memoryDisk({ [V1_KEY]: V1 })
  const { store, loaded } = page(disk)
  const old = store.save('open', req({ ...loaded }), DAY1).decisions
  store.save('open', req({ decisions: old, conversation: 2, erase: 'conversation' }), DAY1)
  assert.equal(disk.getItem(V1_KEY), null, 'the deleted conversation is not left behind in the old record')
  const next = page(disk)
  assert.deepEqual(next.loaded.journal, [])
  assert.deepEqual(next.loaded.decisions, old)
  // The same entry ids again, in conversation 2.
  const again = next.store.save('open', req({ ...next.loaded, journal: loaded.journal }), DAY2).decisions
  assert.equal(again.length, 2)
  assert.equal(new Set(again.map((k) => k.id)).size, 2)
})

test('delete everything leaves nothing of it behind', () => {
  const disk = memoryDisk({ [V1_KEY]: V1, [KEY]: '{damaged' })
  const { store, loaded } = page(disk)
  store.save('open', req({ ...loaded }), DAY1)
  store.save('open', req({ conversation: 2, erase: 'everything' }), DAY1)
  assert.deepEqual([...disk.entries.keys()], [KEY])
  assert.ok(!disk.getItem(KEY)!.includes('Old Mill'))
})

test('a damaged record is set aside before anything is written, each time it happens', () => {
  const disk = memoryDisk({ [KEY]: '{first damage' })
  const one = page(disk)
  assert.match(one.loaded.notice, /could not be read.*copy stays/)
  assert.equal(disk.getItem(KEY), '{first damage', 'opening alone writes nothing')
  assert.equal(one.store.save('open', req({}), DAY1).status, 'saved')
  disk.setItem(KEY, '{second damage')
  const two = page(disk)
  two.store.save('open', req({}), DAY1)
  const kept = [...disk.entries].filter(([k]) => k.includes('unreadable')).map(([, v]) => v)
  assert.deepEqual(kept, ['{first damage', '{second damage'])
})

test('if a damaged record cannot be set aside, it is not overwritten', () => {
  const disk = memoryDisk({ [KEY]: '{damage' })
  const store = makeStore(() => ({ ...disk, setItem: () => { throw new Error('QuotaExceededError') } }))
  store.load('open')
  assert.equal(store.save('open', req({}), DAY1).status, 'failed')
  assert.equal(disk.getItem(KEY), '{damage')
})

test('an old damaged record is never touched', () => {
  const disk = memoryDisk({ [V1_KEY]: '{damage' })
  const { store } = page(disk)
  store.save('open', req({}), DAY1)
  store.save('open', req({ conversation: 2, erase: 'conversation' }), DAY1)
  assert.equal(disk.getItem(V1_KEY), '{damage')
})

test('a failed save is reported and keeps the choice; so does a browser that blocks storage', () => {
  const start = parse('open', V1)
  const full = makeStore(() => ({ ...memoryDisk(), setItem: () => { throw new Error('QuotaExceededError') } }))
  full.load('open')
  const r = full.save('open', req({ ...start }), DAY1)
  assert.equal(r.status, 'failed')
  assert.equal(r.decisions.length, 1)
  const blocked = makeStore(() => { throw new Error('SecurityError') })
  assert.match(blocked.load('open').notice, /does not let/)
  assert.equal(blocked.save('open', req({}), DAY1).status, 'failed')
})

test('a second tab cannot overwrite the first, not even with a new conversation', () => {
  const disk = memoryDisk({ [V1_KEY]: V1 })
  const a = page(disk), b = page(disk)
  assert.equal(a.store.save('open', req({ ...a.loaded }), DAY1).status, 'saved')
  const saved = disk.getItem(KEY)
  assert.equal(b.store.save('open', req({ ...b.loaded, journal: weigh(b.loaded.journal, 'NOISE', 3) }), DAY1).status, 'other-tab')
  assert.equal(b.store.save('open', req({ conversation: 2, erase: 'everything' }), DAY1).status, 'other-tab')
  assert.equal(disk.getItem(KEY), saved)
  assert.equal(disk.getItem(V1_KEY), V1)
  assert.equal(a.store.save('open', req({ ...a.loaded }), DAY2).status, 'saved', 'the first tab goes on')
  const c = page(disk)
  assert.equal(c.store.save('open', req({ ...c.loaded }), DAY2).status, 'saved', 'after a reload the second can too')
})

test('decisions never enter a request to the assistant', () => {
  const start = parse('open', V1)
  assert.ok(!('decisions' in A.ask(OPEN, start.journal, 'Why did that move?')!.request))
})

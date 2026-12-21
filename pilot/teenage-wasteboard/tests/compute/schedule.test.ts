import test from 'node:test'
import assert from 'node:assert/strict'
import { isSchedule, schedule, type Schedule } from '../../src/compute/schedule.ts'
import { formatDay } from '../../src/compute/dates.ts'
import { accept, assumption, base, decision, entity, select, setAssumption, task, vendorPilot } from './fixture.ts'

const lumen = () => { const s = base(); return select(s, entity(s, 'Lumen')) }
const ok = (r: ReturnType<typeof schedule>): Schedule => { assert.ok(isSchedule(r), JSON.stringify(r)); return r as Schedule }

test('Lumen selected: launch 30 Aug 2027, 15 days early, full critical path', () => {
  const s = lumen()
  const r = ok(schedule(s, 'accepted'))
  assert.equal(r.launch.date, '2027-08-30')
  assert.equal(formatDay(r.launch.date), '30 Aug')
  assert.equal(r.deadline, '2027-09-14')
  assert.equal(r.marginDays, 15)
  assert.deepEqual(r.critical, ['Procurement', 'Pilot', 'Migration', 'Training'].map((t) => task(s, t)))
})

test('pilot shift 4 → 27 Sep, 13 days late; + accepted parallel training (−3) → 6 Sep, 8 days early', () => {
  let s = setAssumption(lumen(), assumption(base(), 'Pilot shift'), 4)
  const a = ok(schedule(s))
  assert.equal(a.launch.date, '2027-09-27')
  assert.equal(a.marginDays, -13)
  let id: string
  ;[s, id] = decision(s, { task: task(s, 'Training'), effect: 'start', deltaWeeks: -3, basedOn: null }, 'Parallel training')
  assert.equal(ok(schedule(s)).launch.date, '2027-09-27', 'a proposed decision is inert')
  s = accept(s, id)
  const b = ok(schedule(s))
  assert.equal(b.launch.date, '2027-09-06')
  assert.equal(b.marginDays, 8)
  const tr = b.tasks.find((t) => t.id === task(s, 'Training'))!
  assert.equal(tr.lagWeeks, -3)
})

test('no selected option → undefined (durationFrom task)', () => {
  const r = schedule(base())
  assert.ok(!isSchedule(r))
  assert.match((r as { undefined: string }).undefined, /no option selected/)
})

test('vendor case: proposed 2-week quantity is inert; accepted duration decision rebinds and moves launch 4 weeks earlier', () => {
  let s = lumen()
  const before = ok(schedule(s)).launch
  let q: string, d: string
  ;[s, q] = vendorPilot(s)
  ;[s, d] = decision(s, { task: task(s, 'Pilot'), effect: 'duration', deltaWeeks: null, basedOn: q }, "Use the vendor's 2-week pilot")
  assert.deepEqual(ok(schedule(s)).launch, before, 'proposed fact + proposed decision change nothing')
  // accepting the fact alone (supersede) never rebinds
  const old = (s.atoms[q] as { supersedes: string }).supersedes
  const factAccepted = { ...s, atoms: { ...s.atoms, [q]: { ...s.atoms[q]!, status: 'accepted' }, [old]: { ...s.atoms[old]!, status: 'superseded' } } } as typeof s
  assert.deepEqual(ok(schedule(factAccepted)).launch, before)
  const after = ok(schedule(accept(s, d))).launch
  assert.equal(after.week, before.week - 4)
  assert.equal(after.date, '2027-08-02')
})

test('scenario overlay: selected option swap previews without touching accepted', () => {
  const s = lumen()
  const sc = { id: 'sc-1', label: 'Harbor', baseRevision: 1, tasks: [], patch: { selected: entity(s, 'Harbor'), decisions: [], bindings: {}, assumptions: {} } }
  const p = ok(schedule(s, { scenario: sc }))
  assert.equal(p.launch.week, 22)
  assert.equal(ok(schedule(s, 'accepted')).launch.date, '2027-08-30')
})

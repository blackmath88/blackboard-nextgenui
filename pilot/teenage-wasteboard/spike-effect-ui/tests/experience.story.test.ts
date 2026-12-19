// The host's decisions: the same module in two experiences. A Story renders no view, so these send the messages the
// host maps the module's events to; experience.scene.test.ts proves that wiring through the real view.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Story } from 'effect/ui/testing'
import { experiences } from '../src/experience/definition.ts'
import { Experience, ExperienceMessage } from '../src/experience/Experience.ts'
import { comparisonProps, replay } from '../src/experience/engine.ts'

const [learning, typeface] = experiences as [typeof experiences[number], typeof experiences[number]]
const props = (x: typeof learning) => ({ id: x.id, purpose: x.purpose, fixture: x.fixture, modules: x.modules })
const board = (x: typeof learning, s: { model: { decisions: ReadonlyArray<unknown> } }) =>
  comparisonProps(replay(x.fixture, s.model.decisions as never), x.modules.comparison)

test('learning platform: TEACH ×3 lifts Lumen to 80, then selecting it is applied with receipts', () => {
  const s = Story.start(Experience, props(learning))
  const before = board(learning, s)
  assert.deepEqual(before.rows.map((r) => [r.label, r.value]), [['Harbor', 75], ['Lumen', 70], ['Kiln', 65]])
  const teach = before.weights.find((w) => w.label.toUpperCase() === 'TEACH')!
  s.send(ExperienceMessage.RequestedWeight({ assumption: teach.assumption, value: 3 }))
  const after = board(learning, s)
  const lumen = after.rows.find((r) => r.label === 'Lumen')!
  assert.equal(lumen.value, 80)
  assert.equal(lumen.rank, 1)
  assert.equal(lumen.value - lumen.equalValue, 10)
  s.send(ExperienceMessage.RequestedSelect({ entity: lumen.entity }))
  assert.equal(board(learning, s).rows.find((r) => r.selected)?.label, 'Lumen')
  assert.deepEqual(s.model.receipts.map((r) => [r.verdict, r.request]), [['applied', 'set TEACH to ×3'], ['applied', 'select Lumen']])
})

test('typeface: the same module may select but not weigh; a weight request is refused and the board is unchanged', () => {
  const s = Story.start(Experience, props(typeface))
  const before = board(typeface, s)
  assert.equal(before.optionNoun, 'Family')
  const w = before.weights[0]!
  s.send(ExperienceMessage.RequestedWeight({ assumption: w.assumption, value: w.max }))
  assert.deepEqual(board(typeface, s), before)
  assert.deepEqual(s.model.decisions, [])
  assert.equal(s.model.receipts[0]?.verdict, 'refused')
  assert.equal(s.model.receipts[0]?.reason, "outside the module's mandate")
  s.send(ExperienceMessage.RequestedSelect({ entity: before.rows[0]!.entity }))
  assert.equal(s.model.receipts[1]?.verdict, 'applied')
})

test('the engine still has the last word: an unknown option is refused inside the mandate', () => {
  const s = Story.start(Experience, props(learning))
  s.send(ExperienceMessage.RequestedSelect({ entity: 'e-does-not-exist' }))
  assert.deepEqual(s.model.decisions, [])
  assert.equal(s.model.receipts[0]?.verdict, 'refused')
  assert.notEqual(s.model.receipts[0]?.reason, '')
})

test('the board is a pure replay of accepted decisions', () => {
  const s = Story.start(Experience, props(learning))
  const teach = board(learning, s).weights.find((w) => w.label.toUpperCase() === 'TEACH')!
  s.send(ExperienceMessage.RequestedWeight({ assumption: teach.assumption, value: 3 }))
  const again = comparisonProps(replay(learning.fixture, s.model.decisions as never), learning.modules.comparison)
  assert.deepEqual(again, board(learning, s))
})

// ── two modules, one board ──
import { timelineProps } from '../src/experience/engine.ts'
const tl = (x: typeof learning, s: { model: { decisions: ReadonlyArray<unknown> } }) =>
  timelineProps(replay(x.fixture, s.model.decisions as never), x.modules.timeline!)

test('the timeline waits for the comparison: no plan until an option is selected', () => {
  const s = Story.start(Experience, props(learning))
  const t = tl(learning, s)
  assert.equal(t.plan, null)
  assert.equal(t.unavailable, 'Select an option to see its timeline.')
})

test('journey turn 3: Lumen goes live 30 Aug (15 days early); the pilot +4 weeks moves it to 27 Sep (13 days late)', () => {
  const s = Story.start(Experience, props(learning))
  const lumen = board(learning, s).rows.find((r) => r.label === 'Lumen')!
  s.send(ExperienceMessage.RequestedSelect({ entity: lumen.entity }))
  const before = tl(learning, s)
  assert.equal(before.subjectLabel, 'Lumen')
  assert.deepEqual([before.plan?.launch.label, before.plan?.marginText, before.plan?.late], ['30 Aug', '15 days early', false])
  s.send(ExperienceMessage.RequestedShift({ assumption: before.shift!.assumption, value: 4 }))
  const after = tl(learning, s)
  assert.deepEqual([after.plan?.launch.label, after.plan?.marginText, after.plan?.late], ['27 Sep', '13 days late', true])
  assert.equal(after.shift?.value, 4)
  assert.deepEqual(s.model.receipts.map((r) => [r.module, r.verdict, r.request]), [
    ['comparison', 'applied', 'select Lumen'],
    ['timeline', 'applied', 'shift Pilot by 4 weeks'],
  ])
})

test('a selection made in the comparison changes what the timeline shows', () => {
  const s = Story.start(Experience, props(learning))
  const rows = board(learning, s).rows
  s.send(ExperienceMessage.RequestedSelect({ entity: rows.find((r) => r.label === 'Lumen')!.entity }))
  const lumen = tl(learning, s).plan!
  s.send(ExperienceMessage.RequestedSelect({ entity: rows.find((r) => r.label === 'Harbor')!.entity }))
  const harbor = tl(learning, s)
  assert.equal(harbor.subjectLabel, 'Harbor')
  assert.notDeepEqual(harbor.plan!.bars, lumen.bars)
})

test('typeface: the timeline is installed read-only; a shift request is refused and the plan is unchanged', () => {
  const s = Story.start(Experience, props(typeface))
  s.send(ExperienceMessage.RequestedSelect({ entity: board(typeface, s).rows[0]!.entity }))
  const before = tl(typeface, s)
  assert.notEqual(before.plan, null)
  s.send(ExperienceMessage.RequestedShift({ assumption: before.shift!.assumption, value: before.shift!.max }))
  assert.deepEqual(tl(typeface, s), before)
  assert.deepEqual(s.model.receipts.at(-1), { n: 2, module: 'timeline', request: s.model.receipts.at(-1)!.request, verdict: 'refused', reason: "outside the module's mandate" })
})

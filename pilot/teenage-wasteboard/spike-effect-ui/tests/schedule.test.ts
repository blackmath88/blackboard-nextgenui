// An open plan in days, and the lengths and dates people state in English and German.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dayLabel, findDates, findLengths, marginText, type PlanSpec, saidDate, saidLength, schedule, type Unit } from '../src/open/schedule.ts'

const task = (label: string, days: number, gapBefore = 0, unit: Unit = 'day') => ({ key: `t-${label}`, label, days, gapBefore, unit })
const plan = (p: Partial<PlanSpec>): PlanSpec => ({ tasks: [task('city', 3), task('sea', 4)], start: null, deadline: null, ...p })
const span = (p: PlanSpec) => schedule(p)!.bars.map((b) => [b.startDay, b.endDay])
const lengths = (t: string) => findLengths(t).map((l) => [l.length, l.unit])
const dates = (t: string) => findDates(t).map((d) => [d.day, d.month, d.year])

test('tasks run one after another in days; without a date none is made up', () => {
  const s = schedule(plan({}))!
  assert.deepEqual(span(plan({})), [[1, 3], [4, 7]])
  assert.equal(s.finishDay, 7)
  assert.deepEqual([s.finishDate, s.bars[0]!.startDate, s.deadlineDay, s.marginDays, s.late], [null, null, null, null, false])
})

test('a gap moves its task and everything after it', () => {
  assert.deepEqual(span(plan({ tasks: [task('a', 2, 1), task('b', 1, 2), task('c', 7, 0, 'week')] })), [[2, 3], [6, 6], [7, 13]])
})

test('a start date gives real days, over a leap day and a year change', () => {
  const leap = schedule(plan({ start: '2028-02-27' }))!
  assert.deepEqual([leap.bars[0]!.startDate, leap.bars[0]!.endDate, leap.bars[1]!.startDate, leap.finishDate], ['2028-02-27', '2028-02-29', '2028-03-01', '2028-03-04'])
  assert.equal(schedule(plan({ start: '2026-12-29' }))!.finishDate, '2027-01-04')
  assert.equal(schedule(plan({ start: '2026-10-24' }))!.finishDate, '2026-10-30', 'the clock change does not lose a day')
})

test('deadlines: a number of days, a date, late, and a date that cannot be measured yet', () => {
  const m = (p: Partial<PlanSpec>) => { const s = schedule(plan(p))!; return [s.deadlineDay, s.marginDays, s.late] }
  assert.deepEqual(m({ deadline: { days: 9 } }), [9, 2, false])
  assert.deepEqual(m({ deadline: { days: 7 } }), [7, 0, false])
  assert.deepEqual(m({ deadline: { days: 5 } }), [5, -2, true])
  assert.deepEqual(m({ start: '2027-03-12', deadline: { date: '2027-03-17' } }), [6, -1, true])
  assert.deepEqual(m({ start: '2027-03-12', deadline: { date: '2027-03-10' } }), [-1, -8, true])
  assert.deepEqual(m({ deadline: { date: '2027-03-17' } }), [null, null, false])
})

test('what cannot be calculated is null, never a guess', () => {
  assert.equal(schedule(plan({ tasks: [] })), null)
  for (const days of [0, -1, 1.5, NaN, Infinity]) assert.equal(schedule(plan({ tasks: [task('a', days)] })), null, String(days))
  for (const gap of [-1, 0.5, NaN]) assert.equal(schedule(plan({ tasks: [task('a', 1, gap)] })), null, String(gap))
  for (const start of ['2027-02-29', '2027-13-01', 'soon', '']) assert.equal(schedule(plan({ start })), null, start)
  assert.equal(schedule(plan({ start: '2027-03-12', deadline: { date: '2027-02-30' } })), null)
  assert.equal(schedule(plan({ deadline: { days: 0 } })), null)
})

test('the plan handed in is not changed', () => {
  const p = plan({ start: '2027-03-12', deadline: { days: 9 } }), before = structuredClone(p)
  schedule(p)
  assert.deepEqual(p, before)
})

test('lengths in English', () => {
  assert.deepEqual(lengths('3 days in the city, then 4 days by the sea.'), [[3, 'day'], [4, 'day']])
  assert.deepEqual(lengths('Three days, then a week, then twelve weeks'), [[3, 'day'], [1, 'week'], [12, 'week']])
  assert.deepEqual(lengths('design 2 wks, one day off, a 3-day trip and 2-week break'), [[2, 'week'], [1, 'day'], [3, 'day'], [2, 'week']])
})

test('lengths in German', () => {
  assert.deepEqual(lengths('Drei Tage in der Stadt, dann vier Tage am Meer'), [[3, 'day'], [4, 'day']])
  assert.deepEqual(lengths('eine Woche, zwei Wochen, einen Tag, 5 Tagen, zwölf Wochen'), [[1, 'week'], [2, 'week'], [1, 'day'], [5, 'day'], [12, 'week']])
  assert.deepEqual(lengths('ein 3-tägiger Ausflug und eine zweiwöchige Pause'), [[3, 'day'], [2, 'week']])
})

test('what is not a whole length of days or weeks is not one', () => {
  for (const t of ['3 houses', 'three', 'the day after', 'every day', 'a daydream', 'eine Halle', '3 months', '2 hours', 'Tag der Arbeit', '3 weekends', '2 Wochenenden', '3 Tageskarten', '3 weekdays'])
    assert.deepEqual(lengths(t), [], t)
  for (const t of ['2.5 days', '1,5 Tage', 'two and a half weeks', 'anderthalb Wochen', 'zweieinhalb Tage', 'dreizehnhalb Wochen', '0 days', '-3 days'])
    assert.deepEqual(lengths(t), [], t)
  assert.deepEqual(lengths('in dreizehn Wochen'), [[13, 'week']], 'thirteen, never three')
  assert.deepEqual(lengths('2 to 3 days'), [], 'a range is not one length')
  assert.deepEqual(lengths('3-4 Tage'), [])
})

test('index and end delimit the words of a length and of a date', () => {
  const t = 'Then drei Tage from 12. März 2027 on'
  const l = findLengths(t)[0]!, d = findDates(t)[0]!
  assert.equal(t.slice(l.index, l.end), 'drei Tage')
  assert.equal(t.slice(d.index, d.end), '12. März 2027')
})

test('dates in English and German', () => {
  assert.deepEqual(dates('from 12 March to 3 April 2027'), [[12, 3, null], [3, 4, 2027]])
  assert.deepEqual(dates('March 12th, 2027, or on the 1st of May'), [[12, 3, 2027], [1, 5, null]])
  assert.deepEqual(dates('ab dem 12. März, spätestens am 3. Mai 2027'), [[12, 3, null], [3, 5, 2027]])
  assert.deepEqual(dates('12.3.2027, 05.04. und 2027-06-07'), [[12, 3, 2027], [5, 4, null], [7, 6, 2027]])
  assert.deepEqual(dates('29 February and 29 Feb 2028'), [[29, 2, null], [29, 2, 2028]])
})

test('what is not a real day is not a date', () => {
  for (const t of ['31 April', '30. Februar', '29 February 2027', '32.1.2027', '12.13.2027', 'may 3 people come', 'version 1.2.3', '3/4', 'we march 12 miles'])
    assert.deepEqual(dates(t), [], t)
})

test('a length counts as said only with its own unit: 3 days are never 3 weeks', () => {
  for (const t of ['3 days in the city', 'drei Tage in der Stadt', 'Three days.']) {
    assert.ok(saidLength(3, 'day', [t]), t)
    assert.ok(!saidLength(3, 'week', [t]), t)
  }
  assert.ok(!saidLength(3, 'week', ['3 days in the city, then 4 weeks by the sea']))
  assert.ok(!saidLength(7, 'day', ['one week']), 'the unit is the one they used')
  assert.ok(saidLength(1, 'week', ['nothing here', 'Das braucht eine Woche.']))
  assert.ok(!saidLength(3, 'day', []))
})

test('a date counts as said when the person named that day, and the year if they named one', () => {
  assert.ok(saidDate('2027-03-12', ['We start on 12 March.']))
  assert.ok(saidDate('2027-03-12', ['Los geht es am 12. März 2027.']))
  assert.ok(!saidDate('2028-03-12', ['Los geht es am 12. März 2027.']))
  assert.ok(!saidDate('2027-03-13', ['We start on 12 March.']))
  assert.ok(!saidDate('2027-02-29', ['on 29 February']), 'not a real day in that year')
  assert.ok(!saidDate('soon', ['soon']))
})

test('labels', () => {
  assert.equal(dayLabel(3, null), 'Day 3')
  assert.equal(dayLabel(3, '2027-03-12'), '14 Mar')
  assert.deepEqual([2, 1, 0, -1, -8].map(marginText), ['2 days to spare', '1 day to spare', 'on the deadline', '1 day late', '8 days late'])
  assert.equal(marginText(null), '')
})

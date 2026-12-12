import test from 'node:test'
import assert from 'node:assert/strict'
import { addWeeks, diffDays, formatDay, formatMargin } from '../../src/compute/dates.ts'

test('dates: en-GB short day, week arithmetic, margins', () => {
  assert.equal(formatDay('2027-08-30'), '30 Aug')
  assert.equal(formatDay('2027-09-06'), '6 Sep')
  assert.equal(addWeeks('2027-03-01', 26), '2027-08-30')
  assert.equal(diffDays('2027-09-27', '2027-09-14'), -13)
  assert.equal(formatMargin(15), '15 days early')
  assert.equal(formatMargin(-13), '13 days late')
})

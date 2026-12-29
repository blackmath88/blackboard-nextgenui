// The schema the model is given says what the host accepts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { decodeOpenReply } from '../src/open/protocol.ts'
import { openSchemaJson } from '../src/open/schema-json.ts'

test('proxy/open.schema.json has not drifted from src/open/protocol.ts (run node scripts/gen-open-schema.ts)', () => {
  assert.deepEqual(JSON.parse(readFileSync(new URL('../../proxy/open.schema.json', import.meta.url), 'utf8')), openSchemaJson())
})

test('the restated limits are the decoder\'s own', () => {
  const ok = (op: object) => decodeOpenReply({ say: '', ops: [op], basis: { layout: 0 } })._tag === 'Success'
  const rate = { op: 'rate', figure: 'f1', option: 'a', criterion: 'b', value: 3, quote: 'ab' }
  const plan = { op: 'plan', figure: 'new', tasks: [{ label: 'a', length: 1, unit: 'day' }], start: '2027-03-12', deadline: { date: '2027-03-12' } }
  assert.ok(ok(rate) && ok(plan))
  assert.ok(!ok({ ...rate, quote: 'a' }) && !ok({ ...rate, figure: 'f0' }) && !ok({ ...rate, figure: 'comparison-1' }))
  assert.ok(!ok({ ...plan, start: '12 March' }) && !ok({ ...plan, deadline: { date: 'soon' } }) && !ok({ ...plan, tasks: [{ label: 'a', length: 1, unit: 'month' }] }))
  const text = JSON.stringify(openSchemaJson())
  assert.equal(text.match(/\^\(\?:new\|f\[1-9\]\[0-9\]\*\)\$/g)?.length, 7, 'every operation that names a figure')
  assert.ok(text.includes('"quote":{"type":"string","minLength":2'))
  assert.ok(!text.includes('$ref'))
})

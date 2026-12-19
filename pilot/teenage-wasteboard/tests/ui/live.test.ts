// N2 · B2: the live-call states are host copy derived from host-set fields (`rejection`, `failure`), never model text.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Rejection } from '../../src/contract/turn.ts'
import { CHECKS, elapsedText, failure, refusal, showElapsed } from '../../src/project/live.ts'

test('every host check has a name and one plain-language line', () => {
  for (const check of Rejection.literals) {
    assert.ok(CHECKS[check].name.length > 0, check)
    assert.match(CHECKS[check].plain, /^The .+\.$/, check)
  }
  assert.deepEqual(Object.keys(CHECKS).sort(), [...Rejection.literals].sort())
})

test('a refusal splits the recorded check from its detail', () => {
  const r = refusal('unknown-id: view ref zz-999 is unknown')
  assert.equal(r.check, 'unknown-id')
  assert.equal(r.name, 'Unknown item')
  assert.equal(r.detail, 'view ref zz-999 is unknown')
  assert.equal(refusal('quote: a: b').detail, 'a: b') // only the first separator splits
})

test('an unrecognised or missing rejection still reads as a refusal, with the text as detail', () => {
  assert.deepEqual(refusal('weird'), { check: null, name: 'Host check', plain: 'A host check refused the reply.', detail: 'weird' })
  assert.equal(refusal(null).check, null)
})

test('provider failures say nothing reached the board; budget reads as its own calm state', () => {
  const f = failure('unavailable', 'provider: the provider did not answer')
  assert.match(f.plain, /Nothing reached the board/)
  assert.equal(f.detail, 'the provider did not answer')
  const b = failure('budget', 'provider: spent')
  assert.equal(b.title, 'Budget spent')
  assert.equal(b.plain, 'The model budget is exhausted. Your board is unchanged and you can keep editing.')
})

test('elapsed time shows only after 5 s', () => {
  assert.equal(showElapsed(5), false)
  assert.equal(showElapsed(6), true)
  assert.equal(elapsedText(12), '12 s')
})

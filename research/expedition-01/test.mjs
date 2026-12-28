import test from 'node:test'
import assert from 'node:assert/strict'
import { compare, fixture, valid, reverse, reply, project, permitted, presentation } from './site/contract.js'
test('strict reversal and all equal-distance answers', () => {
  assert.deepEqual(compare(fixture).scores, [80, 60])
  assert.deepEqual(
    reverse(fixture).map(({ p, q }) => [p, q]),
    [
      [0, 1],
      [1, 2],
      [2, 3],
    ],
  )
  assert.equal(compare([1, 1, ...fixture.slice(2)]).winner, 'Tie')
  assert.deepEqual(reverse([0, 0, 1, 2, 1, 2]), [])
  assert.deepEqual(reverse([2, 1, 5, 5, 4, 3]), [])
  for (const bad of [null, [0, 1, 2, 3, 4, 0], [1, '2', 1, 1, 1, 1], [4, 1, 2, 2, 2, 2]])
    assert.equal(valid(bad), false)
})
test('projection excludes private notes and withheld edits', () => {
  const st = { share: false, rev: 4, notes: 'private', values: fixture, events: [{ text: 'changed' }] }
  assert.deepEqual(project(st), { revision: 4 })
  assert.equal(JSON.stringify(project({ ...st, share: true })).includes('private'), false)
  assert.equal(reply('why?', project({ ...st, share: true })).text.includes('Old Mill'), true)
})
test('stale or excessive requests cannot mutate data', () => {
  const request = reply('compare', { revision: 5, comparison: fixture })
  assert.ok(permitted(request, 5))
  assert.ok(!permitted(request, 6))
  assert.ok(!permitted({ ...request, action: 'adopt' }, 5))
  assert.ok(!permitted({ ...request, access: true }, 5))
  assert.deepEqual(presentation('Detailed', { motion: false, access: true }), {
    motion: false,
    figure: 'Table',
    evidence: true,
  })
})
import { respond } from './local.mjs'
test('CLI packet enforces minimal scope and preserves withheld context', () => {
  const q = { question: 'What would change the winner?', revision: 8 }
  assert.equal(respond(q).action, 'say')
  assert.equal(respond({ ...q, comparison: fixture }).choices.length, 3)
  for (const patch of [
    { private: 'no' },
    { accepted: true },
    { comparison: [] },
    { revision: NaN },
    { question: 'x'.repeat(242) },
  ])
    assert.throws(() => respond({ ...q, ...patch }))
})
test('the nearest set matches a breadth-first walk across 10,000 complete comparisons', () => {
  const lattice = Array.from({ length: 16 }, (_, i) => [Math.floor(i / 4), i % 4])
  let count = 0
  for (let code = 0; code < 625; code++) {
    const ratings = [0, 1, 2, 3].map((i) => 1 + (Math.floor(code / 5 ** i) % 5))
    const sign = ([p, q]) => Math.sign(p * (ratings[0] - ratings[2]) + q * (ratings[1] - ratings[3]))
    for (const start of lattice) {
      const baseline = sign(start),
        seen = new Set()
      let frontier = [start],
        distance = 0,
        expected = []
      while (baseline && frontier.length && !expected.length) {
        for (const pair of frontier) seen.add(pair.join(','))
        const next = lattice.filter(
          ([x, y]) =>
            !seen.has([x, y].join(',')) && frontier.some(([a, b]) => Math.abs(x - a) + Math.abs(y - b) === 1),
        )
        distance++
        expected = next.filter((pair) => sign(pair) === -baseline).map(([p, q]) => ({ p, q, distance }))
        frontier = next
      }
      assert.deepEqual(reverse([...start, ...ratings]), expected)
      count++
    }
  }
  assert.equal(count, 10000)
})

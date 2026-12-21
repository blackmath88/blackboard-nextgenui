// N2 · B3: the decision map is a node graph computed from atoms (north-star semantics), not reply prose.
import test from 'node:test'
import assert from 'node:assert/strict'
import { decisions } from '../../src/project/index.ts'
import { t4, t5, viewOf } from '../project/journey.ts'

const graphOf = (s: ReturnType<typeof t4>) => decisions(s, viewOf(s, 'decisions')).graph

test('decision graph: choice → outcome, board change under it, proposals point at the outcome', () => {
  const g = graphOf(t4())
  const kinds = g.nodes.map((n) => n.kind)
  assert.equal(kinds.filter((k) => k === 'proposal').length, 2)
  const outcome = g.nodes.find((n) => n.kind === 'outcome')!
  assert.match(outcome.full, /^Go-live /)
  assert.ok(g.edges.some((e) => e.from === 'choice' && e.to === 'outcome'))
  assert.ok(g.nodes.some((n) => n.kind === 'choice' && /Pilot \+4/.test(n.full)))
  for (const p of g.nodes.filter((n) => n.kind === 'proposal')) {
    assert.equal(p.on, false)
    assert.deepEqual(g.edges.find((e) => e.from === p.key), { from: p.key, to: 'outcome', dashed: true })
  }
})

test('decision graph: an accepted proposal is filled and its edge solid; labels stay short, the full text is kept', () => {
  const g = graphOf(t5())
  const on = g.nodes.filter((n) => n.kind === 'proposal' && n.on)
  assert.equal(on.length, 1)
  assert.equal(g.edges.find((e) => e.from === on[0]!.key)!.dashed, false)
  for (const n of g.nodes) {
    assert.ok(n.label.length <= 17, n.label)
    assert.ok(n.full.startsWith(n.label.replace(/…$/, '')), n.full)
  }
  assert.ok(new Set(g.nodes.map((n) => n.key)).size === g.nodes.length, 'keys unique')
  assert.ok(g.nodes.every((n) => n.y + 34 <= g.height))
})

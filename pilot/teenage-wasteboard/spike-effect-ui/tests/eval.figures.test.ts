// The checker behind "at least 11 of 12 keep the topics apart": it must fail a mixed board.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { judge, play, type TwoTopics } from '../research/eval-figures/run.ts'

const cases = JSON.parse(readFileSync(new URL('../research/eval-figures/practice.json', import.meta.url), 'utf8')) as TwoTopics[]
const c = cases[2]!, [first, second] = c.label.topics as [TwoTopics['label']['topics'][number], TwoTopics['label']['topics'][number]]
const run = async (ops: (turn: number) => object[]) => {
  let n = 0
  const { d } = await play(c.turns, async (r) => ({ raw: { say: 'ok', ops: ops(++n), basis: { layout: r.workspace.layout } } }))
  return judge(c, d)
}
const frame = (figure: string, t: { options: ReadonlyArray<string>; criteria: ReadonlyArray<string> }) => ({ op: 'frame', figure, options: t.options, criteria: t.criteria })

test('two figures with their own names pass; one merged figure, a mixed one or a third one fails', async () => {
  const right = (n: number) => (n === 2 ? [frame('new', first)] : n === 3 ? [frame('new', second)] : [])
  assert.deepEqual(await run(right), { apart: true, exact: true, reasons: [] })
  assert.equal((await run((n) => (n === 2 ? [frame('new', first)] : n === 3 ? [frame('f1', second)] : []))).apart, false)
  assert.equal((await run((n) => (n === 2 ? [frame('new', first)] : n === 3 ? [frame('new', { options: [...second.options, 'Pia'], criteria: second.criteria })] : []))).apart, false)
  assert.equal((await run((n) => (n === 1 ? [frame('new', { options: ['Mira', 'Jonas'], criteria: [] })] : right(n)))).apart, false)
  const short = await run((n) => (n === 2 ? [frame('new', first)] : n === 3 ? [frame('new', { options: ['bakery', 'noodle bar'], criteria: ['price'] })] : []))
  assert.deepEqual([short.apart, short.exact], [true, false], 'a shorter name is the same thing, but not exact')
})

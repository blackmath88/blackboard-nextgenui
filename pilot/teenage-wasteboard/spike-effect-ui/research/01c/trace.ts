// Paired trace: the same question after two different manual edits. Prints the exact request the provider received
// (board projection + interaction events) and its answer. Run: node research/01c/trace.ts > research/01c/trace.json
import { session } from '../../tests/open.support.ts'
const run = (criterion: string) => {
  const s = session()
  s.say('We have three places for a neighbourhood concert. Can we talk it through?')
  s.say('The Old Mill, Harbour Hall and the Park Stage.')
  s.say('The last train matters more than price.')
  for (const [o, lt, pr] of [['Old Mill', 2, 5], ['Harbour Hall', 5, 2], ['Park Stage', 3, 4]] as const) { s.rate(o, 'last train', lt); s.rate(o, 'price', pr) }
  s.say('ok')
  s.weight(criterion, 3)
  const { request, turn } = s.say('Why did that one move up?')
  return { manualEdit: `${criterion} weight ×1 → ×3 (by hand, on the comparison)`, request: { question: request.question, board: request.board, events: request.events, omitted: request.omitted }, answer: turn.prose }
}
console.log(JSON.stringify({ provider: 'offline · rule-based (src/open/rules.ts) — not a model', a: run('last train'), b: run('price') }, null, 2))

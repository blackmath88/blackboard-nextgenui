// Which kind of message is this? A small linear classifier that runs in the browser. It sees no names and no dates.
import type { Plan } from '../core/model.ts'
import { features, neutral } from './features.ts'
import { hasName, isPersonWord, isTaskWord } from './read.ts'
import { labels, scale, vocab, weights } from './weights.ts'

export type Label = (typeof labels)[number]
const at = new Map(vocab.split('|').map((f,i) => [f,i]))
const W = Int8Array.from(atob(weights),c => c.charCodeAt(0) << 24 >> 24)

export const maskNames = (p: Plan, raw: string): string => {
  let text = raw
  const goal = p.milestone?.name
  if (goal && hasName(raw,goal)) text = text.replace(new RegExp(goal.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),'qgoal')
  return text.replace(/[\p{L}\d]+(?:-[\p{L}\d]+)*/gu,w => w === 'qgoal' ? w : isPersonWord(p,w) ? 'qperson' : isTaskWord(p,w) ? 'qtask' : w)
}
export const classify = (p: Plan, raw: string): ReadonlyArray<{ readonly label: Label; readonly p: number }> => {
  const L = labels.length, bias = at.size * L
  const ids = [...features(neutral(maskNames(p,raw)))].flatMap(f => at.has(f) ? [at.get(f)!] : []), v = 1 / Math.sqrt(ids.length || 1)
  const z = labels.map((_,l) => scale * (W[bias+l]! + ids.reduce((n,i) => n + W[i*L+l]! * v,0)))
  const top = Math.max(...z), e = z.map(x => Math.exp(x-top)), sum = e.reduce((a,b) => a+b,0)
  return labels.map((label,l) => ({label,p:e[l]!/sum})).sort((a,b) => b.p-a.p)
}

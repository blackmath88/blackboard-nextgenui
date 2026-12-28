import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nearestReversal } from '../src/reversal/engine.ts'
import { apply,read } from '../src/reversal/host.ts'
import { session } from './open.support.ts'
import { derive } from '../src/workspace/derive.ts'
import { OPEN } from '../src/workspace/experiences.ts'

test('host preserves incomplete data, rejects stale drafts and replays explicit weights',()=>{
  const s=session()
  s.say('Help me choose between the Old Mill and Harbour Hall based on price and noise.')
  assert.equal(read(s.d,s.j.length),null)
  const [a,b]=s.d.frame!.options
  for(const [name,p,q] of [[a!.label,5,2],[b!.label,2,5]] as const){
    s.rate(name,'price',p);s.rate(name,'noise',q)
  }
  s.weight('price',2)
  const snapshot=read(s.d,s.j.length)!
  const r=nearestReversal(snapshot)
  assert.deepEqual(r.vectors,[[0,1],[1,2],[2,3]])
  assert.equal(r.distance,2)
  assert.equal(nearestReversal(snapshot,{limit:3}).status,'incomplete')
  assert.equal(nearestReversal(snapshot,{cancel:()=>true}).status,'cancelled')
  for(const v of [[1,1],[4,5],[],[3,1]])assert.equal(apply(s.j,s.d,r.revision,v),s.j)
  for(const v of r.vectors){
    const proposed=apply(s.j,s.d,r.revision,v)
    const replay=derive(OPEN,JSON.parse(JSON.stringify(proposed)))
    assert.deepEqual(read(replay,proposed.length)!.criteria.map(c=>c.w),v)
    assert.equal(apply(proposed,replay,r.revision,v),proposed)
  }
  s.weight('price',3)
  assert.equal(apply(s.j,s.d,r.revision,[0,1]),s.j)
})

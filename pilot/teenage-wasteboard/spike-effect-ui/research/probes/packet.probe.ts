// Probe: does the 6000-byte packet still carry the claims about the option a question names, late in a journey?
import * as B from '../../src/bridge/engine.ts'
import * as A from '../../src/workspace/actions.ts'
import { derive } from '../../src/workspace/derive.ts'
import { experienceById } from '../../src/workspace/experiences.ts'
import { replayRespond } from '../../src/assistant/replay.ts'
import type { Entry } from '../../src/workspace/journal.ts'

const x = experienceById('project-discovery')
let j: ReadonlyArray<Entry> = []
const ask = (q: string) => {
  const r = A.ask(x, j, q, [])!
  j = [...j, r.entry]
  j = [...j, A.reply(j, r.request.requestId, replayRespond(r.request))]
}
const opt = (label: string) => B.options(derive(x, j).state).find((o) => o.label === label)!.id
j = [...j, A.human(j, 'comparison', { kind: 'select', entity: opt('Partner with makerspace') })]
for (const q of ['What are our options?', 'What speaks against the makerspace partnership?', 'Turn this into a project plan', 'Help me compare the approaches', 'What speaks against Postpone?', 'Summarise for management'])
  ask(q)
const state = derive(x, j).state
const shelf = opt('Lending shelf pilot')
for (const q of ['What speaks against the lending shelf pilot?', 'What speaks against the lending shelf?']) {
  const { packet } = B.send(state, { requestId: 'p', messageId: 'm', replyId: 'r', question: q, recent: [], excluded: [], at: '2027-01-04T12:00:00.000Z' })
  const atoms = packet.board?.atoms ?? []
  const claims = atoms.filter((a) => a.kind === 'claim' && a.subject === shelf).length
  const all = Object.values(state.atoms).filter((a) => a._tag === 'claim' && a.subject === shelf).length
  console.log(JSON.stringify({ q, bytes: new TextEncoder().encode(JSON.stringify(packet)).length, atoms: atoms.length, omitted: packet.board?.omitted.length, shelfClaimsSent: claims, shelfClaimsOnBoard: all }))
}

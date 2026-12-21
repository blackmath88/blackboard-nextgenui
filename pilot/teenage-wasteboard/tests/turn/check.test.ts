import test from 'node:test'
import assert from 'node:assert/strict'
import { checkReply, resolveLocalRefs } from '../../src/turn/check.ts'
import { NOW, fresh, human, idOf, legal, mint } from './fakes.ts'

const Q = 'the vendor now says the pilot takes 2 weeks'
const ctx = { question: Q, messageId: 'msg:q', replyId: 'rep:q', at: NOW, legal }
const setup = (sharing = true) => {
  let s = fresh()
  s = human(s, 'selected', [idOf(s, 'entity', 'Lumen')], 'Selected Lumen')
  s = { ...s, sharing }
  return { ...s, inFlight: { requestId: 'req:q', capturedRevision: s.revision, sharing } }
}
const base = (s: ReturnType<typeof setup>, extra: object = {}) => ({
  reply: 'ok', mode: 'prose', views: [], factProposals: [], proposals: [], projectDraft: null, suggestions: [],
  requestId: 'req:q', basis: { revision: s.inFlight.sharing ? s.inFlight.capturedRevision : null }, ...extra,
})
const run = (s: ReturnType<typeof setup>, raw: unknown) => checkReply(raw, s, s.inFlight, ctx)
const kindOf = (r: ReturnType<typeof checkReply>) => (r.ok ? 'ok' : r.rejection)
const rejection = (s: ReturnType<typeof setup>, raw: unknown) => kindOf(run(s, raw))

const vendorFact = (s: ReturnType<typeof setup>, quote = 'pilot takes 2 weeks') => {
  const pilot = idOf(s, 'task', 'Pilot')
  const old = Object.values(s.atoms).find((a) => a._tag === 'quantity' && a.subject === pilot)!.id
  return { kind: 'quantity', subject: pilot, point: 'Pilot duration', text: 'Vendor reports the pilot takes 2 weeks', quote, sourceWho: 'Lumen (vendor)', supersedes: old, measure: 'duration', value: 2, unit: 'weeks' }
}

test('decode: malformed, wrong shape, or an excess (commitment-like) key', () => {
  const s = setup()
  assert.equal(rejection(s, 'not json'), 'decode')
  assert.equal(rejection(s, base(s, { mode: 'shout' })), 'decode')
  assert.equal(rejection(s, base(s, { selected: idOf(s, 'entity', 'Harbor') })), 'decode')
  assert.equal(rejection(s, base(s, { proposals: [{ effect: 'duration', label: 'abc', task: idOf(s, 'task', 'Pilot'), basedOn: 'f#0', deltaWeeks: -4 }] })), 'decode')
  assert.equal(rejection(s, base(s)), 'ok')
})

test('cancelled: no request in flight, or another request id', () => {
  const s = setup()
  assert.equal(kindOf(checkReply(base(s), s, null, ctx)), 'cancelled')
  assert.equal(rejection(s, base(s, { requestId: 'req:other' })), 'cancelled')
})

test('stale: host-captured revision moved, or basis does not match what was sent', () => {
  const s = setup()
  const moved = { ...human(s, 'focus', [], 'Focus'), inFlight: s.inFlight }
  assert.equal(kindOf(checkReply(base(s, { basis: { revision: moved.revision } }), moved, moved.inFlight, ctx)), 'stale')
  assert.equal(rejection(s, base(s, { basis: { revision: s.revision + 1 } })), 'stale')
  assert.equal(rejection(s, base(s, { basis: { revision: null } })), 'stale')
  const off = setup(false)
  assert.equal(rejection(off, base(off, { basis: { revision: off.revision } })), 'stale')
})

test('unknown-id: unknown refs, bad local refs, typed reference violations, sharing off with content', () => {
  const s = setup()
  const lumen = idOf(s, 'entity', 'Lumen'), pilot = idOf(s, 'task', 'Pilot')
  const view = (refs: string[], target: string | null = null, specimen = 'summary') => base(s, { mode: 'new_view', views: [{ specimen, refs, target }] })
  assert.equal(rejection(s, view(['en-99'])), 'unknown-id')
  assert.equal(rejection(s, view([lumen], 'vw-9')), 'unknown-id')
  assert.equal(rejection(s, view(['p#0'])), 'unknown-id', 'local ref index must exist')
  assert.equal(rejection(s, base(s, { proposals: [{ effect: 'start', label: 'Shift it', task: lumen, deltaWeeks: -1 }] })), 'unknown-id', 'task must be a task')
  const wrongBasis = Object.values(s.atoms).find((a) => a._tag === 'quantity' && a.measure === 'score')!.id
  assert.equal(rejection(s, base(s, { proposals: [{ effect: 'duration', label: 'Rebind', task: pilot, basedOn: wrongBasis }] })), 'unknown-id', 'basedOn must be a duration of the task')
  const claim = Object.values(s.atoms).find((a) => a._tag === 'claim')!.id
  assert.equal(rejection(s, base(s, { reply: Q, factProposals: [{ ...vendorFact(s), supersedes: claim }] })), 'unknown-id', 'supersedes must be same kind')
  const off = setup(false)
  assert.equal(rejection(off, base(off, { mode: 'new_view', views: [{ specimen: 'summary', refs: [lumen], target: null }] })), 'unknown-id')
  assert.equal(rejection(off, base(off, { mode: 'update' })), 'unknown-id')
  assert.equal(rejection(off, base(off, { mode: 'clarify' })), 'ok')
})

test('illegal-specimen: the specimen is not in the legal set for the referenced atoms', () => {
  const s = setup()
  const view = { specimen: 'comparison', refs: [idOf(s, 'entity', 'Lumen')], target: null }
  assert.equal(rejection(s, base(s, { mode: 'new_view', views: [view] })), 'illegal-specimen')
  const ok = { specimen: 'decisions', refs: ['p#0'], target: null }
  assert.equal(rejection(s, base(s, { mode: 'proposal', views: [ok], proposals: [{ effect: 'start', label: 'Overlap', task: idOf(s, 'task', 'Training'), deltaWeeks: -3 }] })), 'ok')
})

test('quote: must be a normalised substring of the question, else of the reply prose', () => {
  const s = setup()
  assert.equal(rejection(s, base(s, { factProposals: [vendorFact(s, 'pilot takes   2 WEEKS')] })), 'ok')
  assert.equal(rejection(s, base(s, { factProposals: [vendorFact(s, 'pilot takes 1 week')] })), 'quote')
  const fromReply = run(s, base(s, { reply: 'I heard the pilot takes 1 week.', factProposals: [vendorFact(s, 'pilot takes 1 week')] }))
  assert.ok(fromReply.ok)
  const atom = fromReply.events[0]!.atoms![0]!
  assert.equal(atom._tag === 'quantity' && atom.source.fromMessage, 'rep:q')
  const fromQ = run(s, base(s, { factProposals: [vendorFact(s)] }))
  assert.ok(fromQ.ok)
  const q = fromQ.events[0]!.atoms![0]!
  assert.ok(q._tag === 'quantity' && q.source.fromMessage === 'msg:q' && q.source.reportedBy === 'human' && q.status === 'proposed' && q.supersedes !== null)
})

test('consent: a reply cannot carry a commitment (project for an unselected option, changing done work)', () => {
  const s = setup()
  const harbor = idOf(s, 'entity', 'Harbor')
  assert.equal(rejection(s, base(s, { projectDraft: { subject: harbor, titles: ['Request sandbox'] } })), 'consent')
  const training = idOf(s, 'task', 'Training')
  const done = { ...s, accepted: { ...s.accepted, taskStatus: { [training]: 'done' as const } } }
  assert.equal(kindOf(checkReply(base(s, { proposals: [{ effect: 'start', label: 'Overlap', task: training, deltaWeeks: -3 }] }), done, done.inFlight, ctx)), 'consent')
})

test('ok: events are model drafts with local refs; resolveLocalRefs mints ids atomically', () => {
  const s = setup()
  const raw = base(s, {
    mode: 'proposal', factProposals: [vendorFact(s)],
    proposals: [{ effect: 'duration', label: 'Use the reported 2 weeks', task: idOf(s, 'task', 'Pilot'), basedOn: 'f#0' }],
    views: [{ specimen: 'decisions', refs: ['p#0'], target: null }],
  })
  const r = run(s, raw)
  assert.ok(r.ok)
  assert.deepEqual(r.events.map((e) => e.type), ['fact-proposed', 'decision-proposed', 'view-placed'])
  assert.ok(r.events.every((e) => e.actor === 'model'))
  const { events, state } = resolveLocalRefs(r.events, s, mint)
  const fact = events[0]!.atoms![0]!, dec = events[1]!.atoms![0]!
  assert.match(fact.id, /^qu-\d+$/), assert.match(dec.id, /^de-\d+$/)
  assert.ok(dec._tag === 'decision' && dec.consequence?.basedOn === fact.id && dec.consequence.deltaWeeks === null)
  assert.match(events[2]!.view!.id, /^vw-\d+$/)
  assert.deepEqual(events[2]!.view!.refs, [dec.id])
  assert.equal(state.nextId['de'], (s.nextId['de'] ?? 1) + 1)
})

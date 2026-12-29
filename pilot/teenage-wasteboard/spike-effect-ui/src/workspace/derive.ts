// Replay: journal → everything the workspace shows. Pure and deterministic; the same journal always gives the same
// board, transcript, layout, proposals and receipts. Restoring a saved workspace is calling this on the saved journal.
// Nothing here trusts the journal blindly: human decisions are re-checked against the mandate and the engine, layout
// changes against the catalogue, so a tampered snapshot is refused entry by entry, not applied.
// Open conversations are replayed by src/workspace/figures.ts, one board per figure; the guided examples here.
import { decodeAssistantReply, type WorkspaceOp } from '../assistant/contract.ts'
import * as B from '../bridge/engine.ts'
import { CATALOGUE } from './catalogue.ts'
import { allowed, applyLayout, describeDecision, describeOp, type Derived, type Layout, type Proposal, type Receipt, type Turn } from './derived.ts'
import type { ExperienceDefinition } from './experiences.ts'
import { replayOpen } from './figures.ts'
import type { Entry, ModuleId } from './journal.ts'
import { validateOp } from './validate.ts'

export * from './derived.ts'

const SPECIMEN_MODULE: Readonly<Record<string, ModuleId>> = {
  comparison: 'comparison', evidence: 'evidence', timeline: 'timeline', decisions: 'decisions', tasks: 'tasks', summary: 'summary',
}

const cache = new WeakMap<ReadonlyArray<Entry>, Map<string, Derived>>()

export const derive = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>): Derived => {
  const hit = cache.get(journal)?.get(x.id)
  if (hit) return hit
  const d = x.kind === 'open' ? replayOpen(x, journal) : replay(x, journal)
  const m = cache.get(journal) ?? new Map<string, Derived>()
  m.set(x.id, d)
  cache.set(journal, m)
  return d
}

const replay = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>): Derived => {
  let state = B.boot(x.fixture, '2027-01-04T09:00:00.000Z')
  let panels: Layout = { instances: [{ id: 'conversation-1', module: 'conversation', mode: 'full', region: 'left' }], mounts: { conversation: 1 } }
  let layoutRevision = 0
  let review: string | null = null
  // While replaying, a turn holds proposal ids; proposals keep changing status until the end, then are resolved.
  type Draft = Omit<Turn, 'proposals'> & { readonly proposals: ReadonlyArray<string> }
  const turns = new Map<string, Draft>()
  const proposals = new Map<string, Proposal>()
  const receipts: Receipt[] = []
  const receipt = (r: Omit<Receipt, 'n'>) => receipts.push({ ...r, n: receipts.length + 1 })
  const setTurn = (id: string, patch: Partial<Draft>) => { const t = turns.get(id); if (t) turns.set(id, { ...t, ...patch }) }
  const setProposal = (id: string, patch: Partial<Proposal>) => { const p = proposals.get(id); if (p) proposals.set(id, { ...p, ...patch }) }
  const pendingTurn = () => [...turns.values()].find((t) => t.status === 'pending') ?? null

  for (const [index, e] of journal.entries()) {
    switch (e.kind) {
      case 'human': {
        const what = describeDecision(state, e.decision)
        const actor = e.source === 'user' ? 'you' : 'you'
        if (!allowed(x, e.by, e.decision)) { receipt({ at: e.at, actor, module: e.by, request: what, verdict: 'refused', reason: 'outside the module\'s mandate' }); break }
        const r = B.decide(state, e.decision, e.at)
        if (typeof r === 'string') { receipt({ at: e.at, actor, module: e.by, request: what, verdict: 'refused', reason: r }); break }
        state = r
        if (e.source !== 'user') setProposal(e.source, { status: 'applied' })
        receipt({ at: e.at, actor, module: e.by, request: what, verdict: 'applied', reason: e.source === 'user' ? '' : 'accepted assistant proposal' })
        break
      }
      case 'sent': {
        if (pendingTurn()) { receipt({ at: e.at, actor: 'you', module: 'conversation', request: `ask "${e.question}"`, verdict: 'refused', reason: 'a request is already in flight' }); break }
        const out = B.send(state, { ...e })
        state = out.state
        turns.set(e.requestId, {
          requestId: e.requestId, messageId: e.messageId, replyId: e.replyId, question: e.question, excluded: e.excluded, recent: e.recent,
          at: e.at, capturedLayout: layoutRevision, status: 'pending', prose: '', detail: '', failure: '', suggestions: [], minted: [], proposals: [],
          context: B.packetContext(out.packet, e.excluded.length), boardAtSend: 0, index,
        })
        break
      }
      case 'reply': {
        const t = turns.get(e.requestId)
        if (!t || t.status !== 'pending') { receipt({ at: e.at, actor: 'host', module: 'conversation', request: 'deliver a reply', verdict: 'refused', reason: 'no request in flight with that id (late or duplicate)' }); break }
        const env = decodeAssistantReply(e.raw)
        if (env._tag === 'Failure') {
          state = B.cancel(state)
          setTurn(t.requestId, { status: 'refused', detail: 'the reply did not match the contract (unknown keys or ops)' })
          receipt({ at: e.at, actor: 'assistant', module: 'conversation', request: `answer "${t.question}"`, verdict: 'refused', reason: 'decode: the reply did not match the contract' })
          break
        }
        const sent = { ...t, at: t.at }
        const r = B.receive(state, sent, env.success.board, e.at)
        state = r.state
        if (r.outcome.kind !== 'applied') {
          setTurn(t.requestId, { status: r.outcome.kind === 'rejected' ? 'rejected' : 'dropped', detail: r.outcome.kind === 'rejected' ? `${r.outcome.rejection}: ${r.outcome.detail}` : r.outcome.detail })
          receipt({ at: e.at, actor: 'assistant', module: 'conversation', request: `answer "${t.question}"`, verdict: 'refused', reason: r.outcome.kind === 'rejected' ? `${r.outcome.rejection}: ${r.outcome.detail}` : r.outcome.detail })
          break
        }
        const facts = B.boardFacts(state)
        const ws = env.success.workspace
        const ops: ReadonlyArray<{ op: WorkspaceOp; basis: number }> = ws
          ? ws.ops.map((op) => ({ op, basis: ws.basis.layout }))
          // No workspace channel (e.g. a live model on the existing contract): its placed views become mount proposals.
          : r.outcome.specimens.flatMap((sp) => {
              const module = SPECIMEN_MODULE[sp]
              return module && !panels.instances.some((i) => i.module === module) ? [{ op: { op: 'mount', module, mode: 'full', region: CATALOGUE[module].regions[0]! } as WorkspaceOp, basis: t.capturedLayout }] : []
            })
        const ps: Proposal[] = ops.map(({ op, basis }, i) => {
          const v = validateOp(op, { experience: x, instances: panels.instances, capturedLayout: t.capturedLayout, basisLayout: basis, currentLayout: layoutRevision, board: facts })
          return { id: `${t.replyId}#w${i}`, op, label: describeOp(state, op, panels.instances), status: v.ok ? 'open' : 'refused', reason: v.reason }
        })
        for (const p of ps) {
          proposals.set(p.id, p)
          receipt({ at: e.at, actor: 'assistant', module: 'workspace', request: p.label, verdict: p.status === 'refused' ? 'refused' : 'proposed', reason: p.reason })
        }
        setTurn(t.requestId, { status: 'applied', prose: r.outcome.prose, suggestions: r.outcome.suggestions, minted: r.outcome.minted, proposals: ps.map((p) => p.id) })
        receipt({ at: e.at, actor: 'assistant', module: 'conversation', request: `answer "${t.question}"`, verdict: 'applied', reason: '' })
        break
      }
      case 'failed': {
        const t = turns.get(e.requestId)
        if (!t || t.status !== 'pending') break
        state = B.cancel(state)
        setTurn(e.requestId, { status: 'failed', failure: e.failure, detail: e.message })
        receipt({ at: e.at, actor: 'host', module: 'conversation', request: `answer "${t.question}"`, verdict: 'failed', reason: `${e.failure}: ${e.message}` })
        break
      }
      case 'cancelled': {
        const t = turns.get(e.requestId)
        if (!t || t.status !== 'pending') break
        state = B.cancel(state)
        setTurn(e.requestId, { status: 'cancelled' })
        receipt({ at: e.at, actor: 'you', module: 'conversation', request: `cancel "${t.question}"`, verdict: 'cancelled', reason: '' })
        break
      }
      case 'layout': {
        const what = describeOp(state, e.op, panels.instances)
        const p = e.source === 'user' ? null : proposals.get(e.source)
        if (p && p.status !== 'open') { receipt({ at: e.at, actor: 'you', module: 'workspace', request: what, verdict: 'refused', reason: `proposal already ${p.status}` }); break }
        const err = applyLayout(x, panels, e.op)
        if (typeof err === 'string') { receipt({ at: e.at, actor: e.source === 'user' ? 'you' : 'host', module: 'workspace', request: what, verdict: 'refused', reason: err }); if (p) setProposal(p.id, { status: 'refused', reason: err }); break }
        panels = err
        layoutRevision++
        if (p) {
          setProposal(p.id, { status: 'applied' })
          if (p.op.op === 'review') review = p.op.decision
        }
        receipt({ at: e.at, actor: e.source === 'user' ? 'you' : (x.assistant.autoApply as ReadonlyArray<string>).includes(e.op.op) ? 'host' : 'you', module: 'workspace', request: what, verdict: 'applied', reason: p ? ((x.assistant.autoApply as ReadonlyArray<string>).includes(e.op.op) ? 'assistant proposal, applied by policy' : 'accepted assistant proposal') : '' })
        break
      }
      case 'dismissed': {
        const p = proposals.get(e.proposal)
        if (!p || p.status !== 'open') break
        setProposal(e.proposal, { status: 'dismissed' })
        receipt({ at: e.at, actor: 'you', module: 'workspace', request: p.label, verdict: 'dismissed', reason: '' })
        break
      }
      // Open sessions only; a guided record holds none of these.
      default: receipt({ at: e.at, actor: 'host', module: 'workspace', request: e.kind, verdict: 'refused', reason: 'only open sessions have figures' })
    }
  }
  const all: Turn[] = [...turns.values()].map((t) => ({ ...t, proposals: t.proposals.flatMap((id) => proposals.get(id) ?? []) }))
  return {
    state, turns: all, instances: panels.instances, layoutRevision, receipts, pending: all.find((t) => t.status === 'pending') ?? null, review,
    figures: [], frame: null, ratings: [], events: [], declined: [], away: [], boardRevision: 0, said: [], plan: null, taskStatus: {}, withheld: [], choices: [],
  }
}

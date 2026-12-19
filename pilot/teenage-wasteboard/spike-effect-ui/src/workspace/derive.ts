// Replay: journal → everything the workspace shows. Pure and deterministic; the same journal always gives the same
// board, transcript, layout, proposals and receipts. Restoring a saved workspace is calling this on the saved journal.
// Nothing here trusts the journal blindly: human decisions are re-checked against the mandate and the engine, layout
// changes against the catalogue, so a tampered snapshot is refused entry by entry, not applied.
import { decodeAssistantReply, type WorkspaceOp } from '../assistant/contract.ts'
import * as B from '../bridge/engine.ts'
import { CATALOGUE } from './catalogue.ts'
import type { ExperienceDefinition } from './experiences.ts'
import type { Entry, HumanDecision, LayoutOp, ModuleId } from './journal.ts'
import { type Instance, validateOp } from './validate.ts'

export type TurnStatus = 'pending' | 'applied' | 'rejected' | 'failed' | 'cancelled' | 'dropped' | 'refused'

export interface Proposal {
  readonly id: string
  readonly op: WorkspaceOp
  readonly label: string
  readonly status: 'open' | 'applied' | 'dismissed' | 'refused'
  readonly reason: string
}

export interface Turn {
  readonly requestId: string; readonly messageId: string; readonly replyId: string
  readonly question: string; readonly excluded: ReadonlyArray<string>; readonly recent: ReadonlyArray<{ readonly from: 'human' | 'model'; readonly text: string }>
  readonly at: string; readonly capturedLayout: number
  readonly status: TurnStatus
  readonly prose: string; readonly detail: string; readonly failure: string
  readonly suggestions: ReadonlyArray<string>
  readonly minted: ReadonlyArray<string>
  readonly proposals: ReadonlyArray<Proposal>
  readonly context: { readonly sent: number; readonly omitted: number; readonly excluded: number; readonly summaryOnly: boolean }
}

export interface Receipt {
  readonly n: number; readonly at: string
  readonly actor: 'you' | 'assistant' | 'host'
  readonly module: ModuleId | 'workspace'
  readonly request: string
  readonly verdict: 'applied' | 'refused' | 'proposed' | 'dismissed' | 'failed' | 'cancelled'
  readonly reason: string
}

export interface Derived {
  readonly state: B.State
  readonly turns: ReadonlyArray<Turn>
  readonly instances: ReadonlyArray<Instance>
  readonly layoutRevision: number
  readonly receipts: ReadonlyArray<Receipt>
  readonly pending: Turn | null
  /** The decision the user opened for review from a proposal, if any. */
  readonly review: string | null
}

/** Which mandate a human decision needs, made through which module. */
export const allowed = (x: ExperienceDefinition, by: ModuleId, d: HumanDecision): boolean => {
  if (!x.modules.includes(by)) return false
  const m = x.mandates
  switch (d.kind) {
    case 'assumption': return by === 'comparison' ? m.comparison.weigh : by === 'timeline' ? m.timeline.shift : by === 'conversation' ? m.conversation.accept : false
    case 'select': return by === 'comparison' ? m.comparison.select : by === 'conversation' ? m.conversation.accept : false
    case 'decision': return by === 'decisions' ? m.decisions.decide : by === 'conversation' ? m.conversation.accept : false
    case 'fact': return by === 'evidence' ? m.evidence.judge : by === 'conversation' ? m.conversation.accept : false
    case 'adopt-project': return by === 'tasks' ? m.tasks.adopt : by === 'conversation' ? m.conversation.accept : false
    case 'task': return by === 'tasks' && m.tasks.move
  }
}

export const describeDecision = (s: B.State, d: HumanDecision): string => {
  switch (d.kind) {
    case 'assumption': return `set ${B.labelOf(s, d.assumption)} to ${d.value}`
    case 'select': return d.entity === null ? 'clear the selection' : `select ${B.labelOf(s, d.entity)}`
    case 'decision': return `${d.accept ? 'accept' : 'withdraw'} "${B.labelOf(s, d.decision)}"`
    case 'fact': return `${d.accept ? 'accept' : 'reject'} "${B.labelOf(s, d.fact)}"`
    case 'adopt-project': return 'adopt the drafted project'
    case 'task': return `move "${B.labelOf(s, d.task)}" to ${d.status}`
  }
}

export const describeOp = (s: B.State, op: WorkspaceOp | LayoutOp, instances: ReadonlyArray<Instance>): string => {
  const name = (id: string) => { const i = instances.find((x) => x.id === id); return i ? CATALOGUE[i.module].title.toLowerCase() : id }
  const where = (r: string) => (r === 'inline' ? 'in the conversation' : `on the ${r}`)
  switch (op.op) {
    case 'mount': return `add ${CATALOGUE[op.module].title.toLowerCase()} (${op.mode}) ${where(op.region)}`
    case 'unmount': return `remove ${name(op.instance)}`
    case 'present': return `show ${name(op.instance)} ${op.mode} ${where(op.region)}`
    case 'adjust': return `set ${B.labelOf(s, op.assumption)} to ${op.value}`
    case 'select': return `select ${B.labelOf(s, op.entity)}`
    case 'review': return `review "${B.labelOf(s, op.decision)}"`
  }
}

const SPECIMEN_MODULE: Readonly<Record<string, ModuleId>> = {
  comparison: 'comparison', evidence: 'evidence', timeline: 'timeline', decisions: 'decisions', tasks: 'tasks', summary: 'summary',
}

const cache = new WeakMap<ReadonlyArray<Entry>, Map<string, Derived>>()

export const derive = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>): Derived => {
  const hit = cache.get(journal)?.get(x.id)
  if (hit) return hit
  const d = replay(x, journal)
  const m = cache.get(journal) ?? new Map<string, Derived>()
  m.set(x.id, d)
  cache.set(journal, m)
  return d
}

const replay = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>): Derived => {
  let state = B.boot(x.fixture, '2027-01-04T09:00:00.000Z')
  let instances: Instance[] = [{ id: 'conversation-1', module: 'conversation', mode: 'full', region: 'left' }]
  const mounts: Partial<Record<ModuleId, number>> = { conversation: 1 }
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

  const applyLayout = (op: LayoutOp): string | null => {
    switch (op.op) {
      case 'mount': {
        if (!x.modules.includes(op.module)) return `${op.module} is not part of this experience`
        if (CATALOGUE[op.module].singleton && instances.some((i) => i.module === op.module)) return `only one ${op.module}`
        if (!CATALOGUE[op.module].modes.includes(op.mode)) return `${op.module} has no ${op.mode} mode`
        const n = (mounts[op.module] ?? 0) + 1
        mounts[op.module] = n
        instances = [...instances, { id: `${op.module}-${n}`, module: op.module, mode: op.mode, region: op.region }]
        return null
      }
      case 'unmount': {
        if (!instances.some((i) => i.id === op.instance)) return `unknown instance ${op.instance}`
        instances = instances.filter((i) => i.id !== op.instance)
        return null
      }
      case 'present': {
        const i = instances.find((v) => v.id === op.instance)
        if (!i) return `unknown instance ${op.instance}`
        if (!CATALOGUE[i.module].modes.includes(op.mode)) return `${i.module} has no ${op.mode} mode`
        instances = instances.map((v) => (v.id === op.instance ? { ...v, mode: op.mode, region: op.region } : v))
        return null
      }
    }
  }

  for (const e of journal) {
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
          context: B.packetContext(out.packet, e.excluded.length),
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
              return module && !instances.some((i) => i.module === module) ? [{ op: { op: 'mount', module, mode: 'full', region: CATALOGUE[module].regions[0]! } as WorkspaceOp, basis: t.capturedLayout }] : []
            })
        const ps: Proposal[] = ops.map(({ op, basis }, i) => {
          const v = validateOp(op, { experience: x, instances, capturedLayout: t.capturedLayout, basisLayout: basis, currentLayout: layoutRevision, board: facts })
          return { id: `${t.replyId}#w${i}`, op, label: describeOp(state, op, instances), status: v.ok ? 'open' : 'refused', reason: v.reason }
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
        const what = describeOp(state, e.op, instances)
        const p = e.source === 'user' ? null : proposals.get(e.source)
        if (p && p.status !== 'open') { receipt({ at: e.at, actor: 'you', module: 'workspace', request: what, verdict: 'refused', reason: `proposal already ${p.status}` }); break }
        const err = applyLayout(e.op)
        if (err) { receipt({ at: e.at, actor: e.source === 'user' ? 'you' : 'host', module: 'workspace', request: what, verdict: 'refused', reason: err }); if (p) setProposal(p.id, { status: 'refused', reason: err }); break }
        layoutRevision++
        if (p) {
          setProposal(p.id, { status: 'applied' })
          if (p.op.op === 'review') review = p.op.decision
        }
        receipt({ at: e.at, actor: e.source === 'user' ? 'you' : x.assistant.autoApply.includes(e.op.op) ? 'host' : 'you', module: 'workspace', request: what, verdict: 'applied', reason: p ? (x.assistant.autoApply.includes(e.op.op) ? 'assistant proposal, applied by policy' : 'accepted assistant proposal') : '' })
        break
      }
      case 'dismissed': {
        const p = proposals.get(e.proposal)
        if (!p || p.status !== 'open') break
        setProposal(e.proposal, { status: 'dismissed' })
        receipt({ at: e.at, actor: 'you', module: 'workspace', request: p.label, verdict: 'dismissed', reason: '' })
        break
      }
    }
  }
  const all: Turn[] = [...turns.values()].map((t) => ({ ...t, proposals: t.proposals.flatMap((id) => proposals.get(id) ?? []) }))
  return { state, turns: all, instances, layoutRevision, receipts, pending: all.find((t) => t.status === 'pending') ?? null, review }
}

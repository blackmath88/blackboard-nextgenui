// Replay: journal → everything the workspace shows. Pure and deterministic; the same journal always gives the same
// board, transcript, layout, proposals and receipts. Restoring a saved workspace is calling this on the saved journal.
// Nothing here trusts the journal blindly: human decisions are re-checked against the mandate and the engine, layout
// changes against the catalogue, so a tampered snapshot is refused entry by entry, not applied.
import { decodeAssistantReply, type WorkspaceOp } from '../assistant/contract.ts'
import * as B from '../bridge/engine.ts'
import { CATALOGUE } from './catalogue.ts'
import type { ExperienceDefinition } from './experiences.ts'
import type { Entry, HumanDecision, KeptDecision, LayoutOp, ModuleId } from './journal.ts'
import { type Instance, validateOp } from './validate.ts'
import { decodeOpenReply, type InteractionEvent, type OpenOp } from '../open/protocol.ts'
import { dropOption, type FrameSpec, frameFixture, mergeFrame, mergePlan, type PlanSpec, type Rating, saidBy, saidNumber } from '../open/frame.ts'
import { ranking } from '../open/board.ts'
import { validateOpen } from '../open/validate.ts'

export type TurnStatus = 'pending' | 'applied' | 'rejected' | 'failed' | 'cancelled' | 'dropped' | 'refused'

export interface Proposal {
  readonly id: string
  readonly op: WorkspaceOp | OpenOp
  readonly label: string
  readonly status: 'open' | 'applied' | 'dismissed' | 'refused' | 'superseded'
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
  /** Open sessions: the board revision when the question left; a reply composed before a later edit is stale. */
  readonly boardAtSend: number
  /** Journal index of the sent entry (events after it are new to the next question). */
  readonly index: number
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
  /** Open sessions: the framed comparison, its ratings, the interaction events, and what the person declined. */
  readonly frame: FrameSpec | null
  readonly ratings: ReadonlyArray<Rating>
  readonly events: ReadonlyArray<InteractionEvent & { readonly index: number }>
  readonly declined: ReadonlyArray<ModuleId>
  /** Modules put away (by anyone) and not shown again since: their work is kept, and they can be brought back. */
  readonly away: ReadonlyArray<ModuleId>
  readonly boardRevision: number
  /** Everything the person typed, in order. */
  readonly said: ReadonlyArray<string>
  /** Open sessions: the schedule the person stated, and the status of each of its tasks (by plan key). */
  readonly plan: PlanSpec | null
  readonly taskStatus: Readonly<Record<string, 'todo' | 'doing' | 'done'>>
  readonly withheld: ReadonlyArray<string>
  /** Open sessions: every time the choice changed, with the board as it was at that moment (store.ts keeps these). */
  readonly choices: ReadonlyArray<Choice>
}

export type Choice = Omit<KeptDecision, 'id' | 'conversation' | 'at'> & { readonly entry: string }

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
    case 'rate': return by === 'comparison' ? m.comparison.rate === true : by === 'conversation' ? m.conversation.accept : false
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
    case 'rate': return `rate ${d.option} ${d.value}/5 on ${d.criterion}`
  }
}

export const describeOp = (s: B.State, op: WorkspaceOp | LayoutOp | OpenOp, instances: ReadonlyArray<Instance>): string => {
  const name = (id: string) => { const i = instances.find((x) => x.id === id); return i ? CATALOGUE[i.module].title.toLowerCase() : id }
  const where = (r: string) => (r === 'inline' ? 'in the conversation' : `on the ${r}`)
  switch (op.op) {
    case 'mount': return `add ${CATALOGUE[op.module].title.toLowerCase()} (${op.mode}) ${where(op.region)}`
    case 'unmount': return `remove ${name(op.instance)}`
    case 'present': return `show ${name(op.instance)} ${op.mode} ${where(op.region)}`
    case 'adjust': return `set ${B.labelOf(s, op.assumption)} to ${op.value}`
    case 'select': return `select ${B.labelOf(s, op.entity)}`
    case 'review': return `review "${B.labelOf(s, op.decision)}"`
    case 'pin': return `${op.pinned ? 'pin' : 'unpin'} ${name(op.instance)}`
    case 'frame': return `lay out ${[...op.options].join(', ') || 'the comparison'}${op.criteria.length ? ` by ${op.criteria.join(', ')}` : ''}`
    case 'rate': return `rate ${op.option} ${op.value}/5 on ${op.criterion} (you said “${op.quote}”)`
    case 'weigh': return `set the ${op.criterion} weight to ×${op.value}`
    case 'choose': return `record ${op.option} as the choice`
    case 'drop': return `remove ${op.option} from the comparison`
    case 'plan': return `lay out ${op.tasks.map((t) => `${t.label} (${t.weeks} wk)`).join(', ')}${op.deadlineWeeks ? `, due in ${op.deadlineWeeks} weeks` : ''}`
    case 'revert': return `undo your change ${op.event}`
  }
}

const planText = (p: PlanSpec) => `${p.tasks.map((t) => `${t.label} ${t.weeks} wk`).join(', ')}${p.deadlineWeeks !== null ? `; deadline in ${p.deadlineWeeks} wk` : ''}`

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
  // Open sessions. The board is rebuilt from the frame and ratings, then every board decision since is re-applied.
  const open = x.kind === 'open'
  // (`as`: assigned inside frameEntry below; keeps control-flow narrowing from pinning it to null)
  let frame = null as FrameSpec | null
  let ratings: Rating[] = []
  const boardDecisions: { d: HumanDecision; at: string }[] = []
  let boardRevision = 0
  const events: (InteractionEvent & { index: number })[] = []
  const declined = new Set<ModuleId>()
  const away = new Set<ModuleId>()
  const said: string[] = []
  /** Every event id the person withheld from any question: it never reaches the assistant afterwards either. */
  const withheldEver = new Set<string>()
  let plan = null as PlanSpec | null
  let taskStatus: Record<string, 'todo' | 'doing' | 'done'> = {}
  const choices: Choice[] = []
  const noteChoice = (entry: string) => {
    const chosen = B.selected(state)
    const option = chosen === null ? null : B.labelOf(state, chosen)
    if (option === (choices.at(-1)?.option ?? null) || !frame) return
    const f = frame
    const label = (list: FrameSpec['options'], key: string) => list.find((n) => n.key === key)?.label ?? key
    choices.push({
      entry, noun: f.noun, option,
      weights: f.criteria.map((c) => ({ label: c.label, value: B.comparisonData(state).weights.find((w) => w.label === c.label.toUpperCase())?.value ?? 1 })),
      ratings: ratings.map((r) => ({ option: label(f.options, r.option), criterion: label(f.criteria, r.criterion), value: r.value })),
      scores: ranking(state, f).map((r) => ({ label: r.label, score: r.score })),
    })
  }
  const rebuild = (at: string) => {
    if (!frame && !plan) return
    state = B.boot(frameFixture(frame ?? { noun: 'option', options: [], criteria: [] }, ratings, plan), '2027-01-04T09:00:00.000Z')
    for (const b of boardDecisions) { const r = B.decide(state, b.d, b.at); if (typeof r !== 'string') state = r }
    void at
  }
  const weightOf = (assumption: string) => B.comparisonData(state).weights.find((w) => w.assumption === assumption)?.value ?? null
  const event = (index: number, at: string, e: Omit<InteractionEvent, 'id' | 'at' | 'revision'>) =>
    events.push({ ...e, id: `ev-${index}`, at, revision: boardRevision, index })
  // While replaying, a turn holds proposal ids; proposals keep changing status until the end, then are resolved.
  type Draft = Omit<Turn, 'proposals'> & { readonly proposals: ReadonlyArray<string> }
  const turns = new Map<string, Draft>()
  const proposals = new Map<string, Proposal>()
  const receipts: Receipt[] = []
  const receipt = (r: Omit<Receipt, 'n'>) => receipts.push({ ...r, n: receipts.length + 1 })
  const setTurn = (id: string, patch: Partial<Draft>) => { const t = turns.get(id); if (t) turns.set(id, { ...t, ...patch }) }
  const setProposal = (id: string, patch: Partial<Proposal>) => { const p = proposals.get(id); if (p) proposals.set(id, { ...p, ...patch }) }
  // A hand edit makes the assistant's earlier board suggestions stale: they were made against a board that no longer
  // exists. They are marked superseded (kept visible, no longer actionable) instead of silently lingering.
  const BOARD_OPS = new Set(['weigh', 'choose', 'rate', 'drop', 'revert'])
  const supersede = () => { for (const p of proposals.values()) if (p.status === 'open' && BOARD_OPS.has(p.op.op)) proposals.set(p.id, { ...p, status: 'superseded', reason: 'you changed the board after this was suggested' }) }
  const pendingTurn = () => [...turns.values()].find((t) => t.status === 'pending') ?? null

  const applyLayout = (op: LayoutOp): string | null => {
    switch (op.op) {
      case 'pin': {
        if (!instances.some((i) => i.id === op.instance)) return `unknown instance ${op.instance}`
        instances = instances.map((v) => (v.id === op.instance ? { ...v, pinned: op.pinned } : v))
        return null
      }
      case 'mount': {
        if (!x.modules.includes(op.module)) return `${op.module} is not part of this experience`
        if (CATALOGUE[op.module].singleton && instances.some((i) => i.module === op.module)) return `only one ${op.module}`
        if (!CATALOGUE[op.module].modes.includes(op.mode)) return `${op.module} has no ${op.mode} mode`
        const n = (mounts[op.module] ?? 0) + 1
        mounts[op.module] = n
        instances = [...instances, { id: `${op.module}-${n}`, module: op.module, mode: op.mode, region: op.region, pinned: false }]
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

  for (const [index, e] of journal.entries()) {
    switch (e.kind) {
      case 'human': {
        const what = describeDecision(state, e.decision)
        const actor = e.source === 'user' ? 'you' : 'you'
        if (!allowed(x, e.by, e.decision)) { receipt({ at: e.at, actor, module: e.by, request: what, verdict: 'refused', reason: 'outside the module\'s mandate' }); break }
        const origin = e.source === 'user' ? e.by : `${e.by} (accepted suggestion)`
        if (e.decision.kind === 'rate') {
          const d = e.decision
          const o = frame?.options.find((v) => v.key === d.option)
          const c = frame?.criteria.find((v) => v.key === d.criterion)
          if (!open || !o || !c || !Number.isInteger(d.value) || d.value < 1 || d.value > 5) { receipt({ at: e.at, actor, module: e.by, request: what, verdict: 'refused', reason: 'unknown alternative or criterion, or a value outside 1–5' }); break }
          const before = ranking(state, frame)
          const old = ratings.find((v) => v.option === d.option && v.criterion === d.criterion)
          ratings = [...ratings.filter((v) => v !== old), { option: d.option, criterion: d.criterion, value: d.value, basis: d.basis }]
          rebuild(e.at)
          boardRevision++
          if (e.source !== 'user') setProposal(e.source, { status: 'applied' })
          else supersede()
          event(index, e.at, { origin, kind: 'rating', subject: `${o.label} on ${c.label}`, before: old ? String(old.value) : null, after: String(d.value), ranking: { before, after: ranking(state, frame) } })
          receipt({ at: e.at, actor, module: e.by, request: `rate ${o.label} ${d.value}/5 on ${c.label}`, verdict: 'applied', reason: d.basis === 'you' ? '' : `from your words: “${d.basis}”` })
          break
        }
        if (open && e.decision.kind === 'task') {
          const d = e.decision
          const t = plan?.tasks.find((v) => v.key === d.task)
          if (!t) { receipt({ at: e.at, actor, module: e.by, request: what, verdict: 'refused', reason: 'unknown task' }); break }
          const old = taskStatus[d.task] ?? 'todo'
          taskStatus = { ...taskStatus, [d.task]: d.status }
          boardRevision++
          event(index, e.at, { origin, kind: 'task', subject: t.label, before: old, after: d.status })
          receipt({ at: e.at, actor, module: e.by, request: `move ${t.label} to ${d.status}`, verdict: 'applied', reason: '' })
          break
        }
        const before = open ? ranking(state, frame) : []
        const oldWeight = e.decision.kind === 'assumption' ? weightOf(e.decision.assumption) : null
        const oldChoice = B.selected(state)
        const r = B.decide(state, e.decision, e.at)
        if (typeof r === 'string') { receipt({ at: e.at, actor, module: e.by, request: what, verdict: 'refused', reason: r }); break }
        state = r
        if (open) {
          boardDecisions.push({ d: e.decision, at: e.at })
          boardRevision++
          if (e.source === 'user') supersede()
          const after = ranking(state, frame)
          if (e.decision.kind === 'assumption')
            event(index, e.at, { origin, kind: 'weight', subject: B.labelOf(state, e.decision.assumption).replace(/ weight$/i, ''), before: oldWeight === null ? null : String(oldWeight), after: String(e.decision.value), ranking: { before, after } })
          else if (e.decision.kind === 'select')
            event(index, e.at, { origin, kind: 'choice', subject: 'choice', before: oldChoice ? B.labelOf(state, oldChoice) : null, after: e.decision.entity ? B.labelOf(state, e.decision.entity) : null })
        }
        if (e.source !== 'user') setProposal(e.source, { status: 'applied' })
        receipt({ at: e.at, actor, module: e.by, request: what, verdict: 'applied', reason: e.source === 'user' ? '' : 'accepted assistant proposal' })
        break
      }
      case 'sent': {
        if (pendingTurn()) { receipt({ at: e.at, actor: 'you', module: 'conversation', request: `ask "${e.question}"`, verdict: 'refused', reason: 'a request is already in flight' }); break }
        said.push(e.question)
        for (const id of e.excluded) withheldEver.add(id)
        // Open sessions do not use the engine's packet: the request is the open protocol's projection (actions.ts).
        const boardItems = (frame?.options.length ?? 0) + (frame?.criteria.length ?? 0) + ratings.length
        const privateBoard = open && events.some((ev) => withheldEver.has(ev.id))
        const context = open
          ? { sent: privateBoard ? 0 : boardItems, omitted: 0, excluded: privateBoard ? boardItems + e.excluded.length : e.excluded.length, summaryOnly: false }
          : (() => { const out = B.send(state, { ...e }); state = out.state; return B.packetContext(out.packet, e.excluded.length) })()
        turns.set(e.requestId, {
          requestId: e.requestId, messageId: e.messageId, replyId: e.replyId, question: e.question, excluded: e.excluded, recent: e.recent,
          at: e.at, capturedLayout: layoutRevision, status: 'pending', prose: '', detail: '', failure: '', suggestions: [], minted: [], proposals: [],
          context, boardAtSend: boardRevision, index,
        })
        break
      }
      case 'reply': {
        const t = turns.get(e.requestId)
        if (!t || t.status !== 'pending') { receipt({ at: e.at, actor: 'host', module: 'conversation', request: 'deliver a reply', verdict: 'refused', reason: 'no request in flight with that id (late or duplicate)' }); break }
        if (open) {
          const env = decodeOpenReply(e.raw)
          if (env._tag === 'Failure') {
            setTurn(t.requestId, { status: 'refused', detail: 'the reply did not match the contract (unknown keys or operations)' })
            receipt({ at: e.at, actor: 'assistant', module: 'conversation', request: `answer "${t.question}"`, verdict: 'refused', reason: 'decode: the reply did not match the contract' })
            break
          }
          if (boardRevision !== t.boardAtSend) {
            setTurn(t.requestId, { status: 'rejected', detail: 'stale: you changed the board while it was answering, so nothing from that answer was applied.' })
            receipt({ at: e.at, actor: 'host', module: 'conversation', request: `answer "${t.question}"`, verdict: 'refused', reason: 'stale: the board changed after the question was sent' })
            break
          }
          const reply = env.success
          const weights = B.comparisonData(state).weights.map((w) => ({ label: w.label, value: w.value }))
          // Operations are checked in order against the board as the earlier ones in the same reply would leave it
          // (a frame then a weight for its new criterion). Each is still applied separately, and checked again then.
          let vframe = frame
          const disclosureCutoff = events.find((ev) => withheldEver.has(ev.id))?.index ?? Infinity
          const ps: Proposal[] = reply.ops.map((op, i) => {
            const v = validateOpen(op, { experience: x, instances, capturedLayout: t.capturedLayout, basisLayout: reply.basis.layout, currentLayout: layoutRevision, board: B.boardFacts(state), frame: vframe, said, weights, events: events.filter((ev) => ev.index < disclosureCutoff) })
            if (v.ok && op.op === 'frame') vframe = mergeFrame(vframe, { ...(op.noun ? { noun: op.noun } : {}), options: op.options, criteria: op.criteria })
            return { id: `${t.replyId}#w${i}`, op, label: describeOp(state, op, instances), status: v.ok ? 'open' : 'refused', reason: v.reason }
          })
          for (const p of ps) {
            proposals.set(p.id, p)
            receipt({ at: e.at, actor: 'assistant', module: 'workspace', request: p.label, verdict: p.status === 'refused' ? 'refused' : 'proposed', reason: p.reason })
          }
          setTurn(t.requestId, { status: 'applied', prose: reply.say, proposals: ps.map((p) => p.id) })
          receipt({ at: e.at, actor: 'assistant', module: 'conversation', request: `answer "${t.question}"`, verdict: 'applied', reason: '' })
          break
        }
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
        if (!open) state = B.cancel(state)
        setTurn(e.requestId, { status: 'failed', failure: e.failure, detail: e.message })
        receipt({ at: e.at, actor: 'host', module: 'conversation', request: `answer "${t.question}"`, verdict: 'failed', reason: `${e.failure}: ${e.message}` })
        break
      }
      case 'cancelled': {
        const t = turns.get(e.requestId)
        if (!t || t.status !== 'pending') break
        if (!open) state = B.cancel(state)
        setTurn(e.requestId, { status: 'cancelled' })
        receipt({ at: e.at, actor: 'you', module: 'conversation', request: `cancel "${t.question}"`, verdict: 'cancelled', reason: '' })
        break
      }
      case 'layout': {
        const what = describeOp(state, e.op, instances)
        const p = e.source === 'user' ? null : proposals.get(e.source)
        if (p && p.status !== 'open') { receipt({ at: e.at, actor: 'you', module: 'workspace', request: what, verdict: 'refused', reason: `proposal already ${p.status}` }); break }
        const beforeLayout = instances
        const err = applyLayout(e.op)
        if (err) { receipt({ at: e.at, actor: e.source === 'user' ? 'you' : 'host', module: 'workspace', request: what, verdict: 'refused', reason: err }); if (p) setProposal(p.id, { status: 'refused', reason: err }); break }
        layoutRevision++
        if (p) {
          setProposal(p.id, { status: 'applied' })
          if (p.op.op === 'review') review = p.op.decision
        }
        if (open) {
          const inst = (id: string) => instances.find((i) => i.id === id)
          if (e.op.op === 'mount') { declined.delete(e.op.module); away.delete(e.op.module) }
          if (e.op.op === 'present') { const m = inst(e.op.instance)?.module; if (m) away.delete(m) }
          if (e.op.op === 'unmount') { const g = beforeLayout.find((i) => i.id === (e.op as { instance: string }).instance); if (g && !instances.some((i) => i.module === g.module)) away.add(g.module) }
          // You asked for the instruments to go away ("let's just talk"): that counts as declining them, so the next
          // unrelated turn does not put them back. Asking for them by name still does.
          if (e.source !== 'user' && p && e.op.op === 'unmount') { const g = beforeLayout.find((i) => i.id === (e.op as { instance: string }).instance); if (g) declined.add(g.module) }
          if (e.source === 'user') {
            if (e.op.op === 'unmount') {
              const gone = beforeLayout.find((i) => i.id === (e.op as { instance: string }).instance)
              if (gone) { declined.add(gone.module); event(index, e.at, { origin: 'workspace', kind: 'hid', subject: CATALOGUE[gone.module].title, before: null, after: null }) }
            } else if (e.op.op === 'mount') event(index, e.at, { origin: 'workspace', kind: 'showed', subject: CATALOGUE[e.op.module].title, before: null, after: null })
            else if (e.op.op === 'pin') { const i = inst(e.op.instance); if (i) event(index, e.at, { origin: 'workspace', kind: e.op.pinned ? 'pinned' : 'unpinned', subject: CATALOGUE[i.module].title, before: null, after: null }) }
          }
        }
        receipt({ at: e.at, actor: e.source === 'user' ? 'you' : (x.assistant.autoApply as ReadonlyArray<string>).includes(e.op.op) ? 'host' : 'you', module: 'workspace', request: what, verdict: 'applied', reason: p ? ((x.assistant.autoApply as ReadonlyArray<string>).includes(e.op.op) ? 'assistant proposal, applied by policy' : 'accepted assistant proposal') : '' })
        break
      }
      case 'frame':
        frameEntry(e)
        break
      case 'drop': {
        const p = e.source === 'user' ? null : proposals.get(e.source)
        const o = frame?.options.find((v) => v.key === e.option)
        if (!open || !frame || !o) { receipt({ at: e.at, actor: 'you', module: 'comparison', request: `remove ${e.option}`, verdict: 'refused', reason: 'no such alternative' }); break }
        if (p && p.status !== 'open') { receipt({ at: e.at, actor: 'you', module: 'workspace', request: `remove ${o.label}`, verdict: 'refused', reason: `proposal already ${p.status}` }); break }
        const before = ranking(state, frame)
        // Engine ids are positional: carry recorded choices across the rebuild by label; a choice of the removed one lapses.
        const label = (id: string | null) => (id ? B.labelOf(state, id) : null)
        const kept = boardDecisions.map((b) => (b.d.kind === 'select' ? { ...b, label: label(b.d.entity) } : { ...b, label: null }))
        frame = dropOption(frame, o.key)
        ratings = ratings.filter((r) => r.option !== o.key)
        boardDecisions.length = 0
        state = B.boot(frameFixture(frame, ratings, plan), '2027-01-04T09:00:00.000Z')
        for (const b of kept) {
          if (b.d.kind === 'select') {
            if (b.label === o.label) continue
            const id = b.label === null ? null : B.options(state).find((v) => v.label === b.label)?.id ?? null
            if (b.label !== null && id === null) continue
            boardDecisions.push({ d: { kind: 'select', entity: id }, at: b.at })
          } else boardDecisions.push({ d: b.d, at: b.at })
        }
        rebuild(e.at)
        boardRevision++
        if (p) setProposal(p.id, { status: 'applied' })
        else supersede()
        event(index, e.at, { origin: p ? 'conversation (accepted suggestion)' : 'comparison', kind: 'removed', subject: o.label, before: o.label, after: null, ranking: { before, after: ranking(state, frame) } })
        receipt({ at: e.at, actor: 'you', module: p ? 'conversation' : 'comparison', request: `remove ${o.label}`, verdict: 'applied', reason: p ? 'accepted assistant proposal' : '' })
        break
      }
      case 'plan': {
        const p = e.source === 'user' ? null : proposals.get(e.source)
        const what = `lay out ${e.tasks.map((t) => t.label).join(', ')}`
        if (!open) { receipt({ at: e.at, actor: 'host', module: 'workspace', request: what, verdict: 'refused', reason: 'only open sessions are planned from the conversation' }); break }
        if (p && p.status !== 'open') { receipt({ at: e.at, actor: 'host', module: 'workspace', request: what, verdict: 'refused', reason: `proposal already ${p.status}` }); break }
        // Re-checked on replay: every task label and every number must be in the person's own words.
        const unsaid = e.tasks.filter((t) => !saidBy(t.label, said) || !saidNumber(t.weeks, said)).map((t) => t.label)
        if (unsaid.length || (e.deadlineWeeks !== null && !saidNumber(e.deadlineWeeks, said))) {
          receipt({ at: e.at, actor: 'host', module: 'workspace', request: what, verdict: 'refused', reason: `not stated by you: ${unsaid.join(', ') || 'the deadline'}` })
          if (p) setProposal(p.id, { status: 'refused', reason: 'not stated by you' })
          break
        }
        const old = plan
        plan = mergePlan(plan, { tasks: e.tasks, ...(e.deadlineWeeks === null ? {} : { deadlineWeeks: e.deadlineWeeks }) })
        rebuild(e.at)
        boardRevision++
        if (p) setProposal(p.id, { status: 'applied' })
        event(index, e.at, { origin: p ? 'conversation' : 'timeline', kind: 'planned', subject: 'schedule', before: old ? planText(old) : null, after: planText(plan) })
        receipt({ at: e.at, actor: p ? 'host' : 'you', module: 'workspace', request: what, verdict: 'applied', reason: p ? 'from your words, applied by policy' : '' })
        break
      }
      case 'dismissed': {
        const p = proposals.get(e.proposal)
        if (!p || p.status !== 'open') break
        setProposal(e.proposal, { status: 'dismissed' })
        if (open && p.op.op === 'mount') { declined.add(p.op.module); event(index, e.at, { origin: 'conversation', kind: 'dismissed', subject: p.label, before: null, after: null }) }
        receipt({ at: e.at, actor: 'you', module: 'workspace', request: p.label, verdict: 'dismissed', reason: '' })
        break
      }
    }
    if (open) noteChoice(e.id)
  }
  function frameEntry(e: Extract<Entry, { kind: 'frame' }>) {
    const what = `lay out ${[...e.options].join(', ')}${e.criteria.length ? ` by ${e.criteria.join(', ')}` : ''}`
    const p = e.source === 'user' ? null : proposals.get(e.source)
    if (!open) { receipt({ at: e.at, actor: 'host', module: 'workspace', request: what, verdict: 'refused', reason: 'only open sessions are framed from the conversation' }); return }
    if (p && p.status !== 'open') { receipt({ at: e.at, actor: 'host', module: 'workspace', request: what, verdict: 'refused', reason: `proposal already ${p.status}` }); return }
    // Re-checked on every replay: a tampered record cannot add alternatives the person never named.
    const unnamed = [...e.options, ...e.criteria].filter((l) => !saidBy(l, said))
    if (unnamed.length) { receipt({ at: e.at, actor: 'host', module: 'workspace', request: what, verdict: 'refused', reason: `not named by you: ${unnamed.join(', ')}` }); if (p) setProposal(p.id, { status: 'refused', reason: 'not named by you' }); return }
    frame = mergeFrame(frame, { noun: e.noun, options: e.options, criteria: e.criteria })
    rebuild(e.at)
    boardRevision++
    if (p) setProposal(p.id, { status: 'applied' })
    receipt({ at: e.at, actor: e.source === 'user' ? 'you' : 'host', module: 'workspace', request: what, verdict: 'applied', reason: p ? 'from your words, applied by policy' : '' })
  }
  const all: Turn[] = [...turns.values()].map((t) => ({ ...t, proposals: t.proposals.flatMap((id) => proposals.get(id) ?? []) }))
  return {
    state, turns: all, instances, layoutRevision, receipts, pending: all.find((t) => t.status === 'pending') ?? null, review,
    frame, ratings, events, declined: [...declined], away: [...away], boardRevision, said, plan, taskStatus, withheld: [...withheldEver], choices,
  }
}

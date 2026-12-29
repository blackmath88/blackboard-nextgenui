// What replay produces, and the small pure rules both kinds of replay share: src/workspace/derive.ts for the guided
// examples (one board), src/workspace/figures.ts for open conversations (one board per figure).
import type { WorkspaceOp } from '../assistant/contract.ts'
import * as B from '../bridge/engine.ts'
import { CATALOGUE } from './catalogue.ts'
import type { ExperienceDefinition } from './experiences.ts'
import type { Figure } from './figures.ts'
import type { HumanDecision, KeptDecision, LayoutOp, ModuleId } from './journal.ts'
import type { Instance } from './validate.ts'
import type { InteractionEvent, OpenOp } from '../open/protocol.ts'
import type { OldLayoutOp } from '../open/protocol-v1.ts'
import type { FrameSpec, Rating } from '../open/frame.ts'
import type { PlanSpec, Unit } from '../open/schedule.ts'

export const lengthText = (n: number, unit: Unit) => `${n} ${unit}${n === 1 ? '' : 's'}`

export type TurnStatus = 'pending' | 'applied' | 'rejected' | 'failed' | 'cancelled' | 'dropped' | 'refused'

export interface Proposal {
  readonly id: string
  readonly op: WorkspaceOp | OpenOp | OldLayoutOp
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
  /** Open sessions: every comparison and timeline, in the order they were created. Nothing else is authoritative. */
  readonly figures: ReadonlyArray<Figure>
  /** The CURRENT comparison (the one last created or edited), as `state` is; the evidence panel reads these. */
  readonly frame: FrameSpec | null
  readonly ratings: ReadonlyArray<Rating>
  readonly events: ReadonlyArray<BoardEvent>
  readonly declined: ReadonlyArray<ModuleId>
  /** Panels put away (by anyone) and not shown again since. Figures say this themselves: `place` is `dormant`. */
  readonly away: ReadonlyArray<ModuleId>
  readonly boardRevision: number
  /** Everything the person typed, in order. */
  readonly said: ReadonlyArray<string>
  /** The CURRENT timeline and the status of each of its tasks (by plan key); the tasks panel reads these. */
  readonly plan: PlanSpec | null
  readonly taskStatus: Readonly<Record<string, 'todo' | 'doing' | 'done'>>
  readonly withheld: ReadonlyArray<string>
  /** Open sessions: every time the choice changed, with the board as it was at that moment (store.ts keeps these). */
  readonly choices: ReadonlyArray<Choice>
}

/** An interaction event with its place in the journal. */
export type BoardEvent = InteractionEvent & { readonly index: number }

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

export const describeOp = (s: B.State, op: WorkspaceOp | LayoutOp | OpenOp | OldLayoutOp, instances: ReadonlyArray<Instance>, figure: (id: string) => string = () => ''): string => {
  const name = (id: string) => { const i = instances.find((x) => x.id === id); return i ? CATALOGUE[i.module].title.toLowerCase() : id }
  const of = 'figure' in op ? figure(op.figure) : ''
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
    case 'rate': return `rate ${op.option} ${op.value}/5 on ${op.criterion}${of} (you said “${op.quote}”)`
    case 'weigh': return `set the ${op.criterion} weight${of} to ×${op.value}`
    case 'choose': return `record ${op.option} as the choice${of}`
    case 'drop': return `remove ${op.option} from the comparison${of}`
    case 'plan': return `lay out ${op.tasks.map((t) => `${t.label} (${lengthText(t.length, t.unit)})`).join(', ')}${op.start ? `, from ${op.start}` : ''}${op.deadline ? `, due ${'date' in op.deadline ? op.deadline.date : `in ${lengthText(op.deadline.length, op.deadline.unit)}`}` : ''}${op.for ? `, for ${op.for}` : ''}`
    case 'revert': return `undo your change ${op.event}`
    case 'retract': return `take this away${of}`
  }
}

/** The panels and how often each kind was opened (instance ids are never reused). */
export interface Layout { readonly instances: ReadonlyArray<Instance>; readonly mounts: Readonly<Partial<Record<ModuleId, number>>> }

/** One layout change, or why not. */
export const applyLayout = (x: ExperienceDefinition, { instances, mounts }: Layout, op: LayoutOp): Layout | string => {
  const i = op.op === 'mount' ? null : instances.find((v) => v.id === op.instance)
  if (i === undefined) return `unknown instance ${(op as { instance: string }).instance}`
  const change = (f: (v: Instance) => Instance) => ({ mounts, instances: instances.map((v) => (v === i ? f(v) : v)) })
  switch (op.op) {
    case 'pin': return change((v) => ({ ...v, pinned: op.pinned }))
    case 'mount': {
      if (!x.modules.includes(op.module)) return `${op.module} is not part of this experience`
      if (CATALOGUE[op.module].singleton && instances.some((v) => v.module === op.module)) return `only one ${op.module}`
      if (!CATALOGUE[op.module].modes.includes(op.mode)) return `${op.module} has no ${op.mode} mode`
      const n = (mounts[op.module] ?? 0) + 1
      return { mounts: { ...mounts, [op.module]: n }, instances: [...instances, { id: `${op.module}-${n}`, module: op.module, mode: op.mode, region: op.region, pinned: false }] }
    }
    case 'unmount': return { mounts, instances: instances.filter((v) => v !== i) }
    case 'present':
      if (!CATALOGUE[i!.module].modes.includes(op.mode)) return `${i!.module} has no ${op.mode} mode`
      return change((v) => ({ ...v, mode: op.mode, region: op.region }))
  }
}

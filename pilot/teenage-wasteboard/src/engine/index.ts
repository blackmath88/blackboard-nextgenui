// S2·A · Engine glue for src/model.ts: boot, send, receive, cancel and the human actions (one store event each).
// Replies are applied by src/engine/apply.ts: ONE store transaction (the store mints; local refs map to the minted
// ids; views placed with those ids). src/turn/loop.ts routes completeTurn through the same path.
import { Result } from 'effect'
import type { Id } from '../contract/atoms.ts'
import type { State } from '../contract/state.ts'
import type { Packet, Reply } from '../contract/turn.ts'
import { applyEvent, load, undo as storeUndo, type EventInput } from '../store/index.ts'
import { cancel as cancelTurn, completeTurn, startTurn, type Ticket } from '../turn/loop.ts'
import type { ChatLine } from '../turn/packet.ts'
import type { Outcome } from './apply.ts'

export type { Ticket } from '../turn/loop.ts'
export type { ChatLine } from '../turn/packet.ts'
export { isSummaryOnly, SUMMARY_ONLY } from '../turn/packet.ts'
export type { Outcome } from './apply.ts'

export type Step = Result.Result<State, string>

export interface TurnIds { readonly requestId: string; readonly messageId: string; readonly replyId: string }

export const boot = (data: unknown, now: string): State => load(data, now)

export const send = (
  state: State, question: string, ids: TurnIds, recent: ReadonlyArray<ChatLine>, now: string,
): { readonly state: State; readonly packet: Packet; readonly ticket: Ticket } => startTurn(state, question, now, ids, recent)

export const cancel = (state: State): State => cancelTurn(state)

/** A reply arrived: checked, then applied atomically through the store, or rejected / dropped. */
export const receive = (
  state: State, ticket: Ticket, raw: unknown, now: string,
): { readonly state: State; readonly outcome: Outcome; readonly reply?: Reply } => {
  const done = completeTurn(state, ticket, raw, now)
  return done.outcome.kind === 'applied' ? { ...done, reply: done.outcome.reply } : done
}

// ── Human actions: one store event each, actor human. ──
type HumanInput = EventInput extends infer E ? (E extends EventInput ? Omit<E, 'actor' | 'at'> : never) : never
const human = (state: State, now: string, input: HumanInput): Step => applyEvent(state, { ...input, actor: 'human', at: now } as EventInput)

export const setAssumption = (s: State, assumption: Id, value: number, now: string): Step => human(s, now, { type: 'assumption-set', assumption, value })
export const select = (s: State, entity: Id | null, now: string): Step => human(s, now, { type: 'selected', entity })
export const acceptDecision = (s: State, decision: Id, now: string): Step => human(s, now, { type: 'decision-accepted', decision })
export const withdrawDecision = (s: State, decision: Id, now: string): Step => human(s, now, { type: 'decision-withdrawn', decision })
export const acceptFact = (s: State, fact: Id, now: string): Step => human(s, now, { type: 'fact-accepted', fact })
export const rejectFact = (s: State, fact: Id, now: string): Step => human(s, now, { type: 'fact-rejected', fact })
export const moveTask = (s: State, task: Id, status: 'todo' | 'doing' | 'done', now: string): Step => human(s, now, { type: 'task-moved', task, status })
export const compactView = (s: State, view: Id, compact: boolean, now: string): Step => human(s, now, { type: 'view-compacted', view, compact })
export const discardScenario = (s: State, now: string): Step => human(s, now, { type: 'scenario-discarded' })
export const adoptScenario = (s: State, now: string): Step => human(s, now, { type: 'scenario-adopted' })
export const undo = (s: State, now: string): Step => storeUndo(s, now)

/** The newest drafted project whose tasks all still exist (an undone draft drops its tasks). */
export const draftedProject = (s: State): { subject: Id; tasks: Id[] } | null => {
  const e = [...s.events].reverse().find((x) => x.type === 'project-drafted' && x.actor === 'model' && x.subjects.length > 0 && x.subjects.every((id) => s.atoms[id]?._tag === 'task'))
  if (!e) return null
  const first = s.atoms[e.subjects[0]!]
  const subject = first?._tag === 'task' ? first.subject : null
  return subject ? { subject, tasks: [...e.subjects] } : null
}

export const adoptProject = (s: State, now: string): Step => {
  const p = draftedProject(s)
  if (!p) return Result.fail('no drafted project to adopt')
  return human(s, now, { type: 'project-adopted', subject: p.subject, tasks: p.tasks })
}

/** Open a preview of another option beside the accepted choice (overlay; accepted stays untouched). */
export const openScenario = (s: State, entity: Id, now: string): Step => {
  const e = s.atoms[entity]
  if (e?._tag !== 'entity') return Result.fail('unknown option')
  return human(s, now, { type: 'scenario-opened', label: e.label, patch: { selected: entity } })
}

/** Sharing is a host setting, not a store event. Refused while a request is in flight. */
export const toggleSharing = (s: State): Step =>
  s.inFlight !== null ? Result.fail('a request is in flight') : Result.succeed({ ...s, sharing: !s.sharing })

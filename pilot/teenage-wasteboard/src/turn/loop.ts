// S1·B · Turn loop: send (capture request + revision) → cancel → complete (check on arrival, re-check stale at apply).
// Late, cancelled or superseded replies are dropped silently; a failed check logs `reply-rejected` and the last good
// board stays. Nothing here counts turns or chat lines.
import type { State } from '../contract/state.ts'
import type { Packet, Rejection, Reply } from '../contract/turn.ts'
import { checkReply, resolveLocalRefs, type CheckResult } from './check.ts'
import { buildPacket, type ChatLine } from './packet.ts'
import type { Engine, EventInput } from './ports.ts'

// What the host keeps about a sent question (the UI stores the packet on the user turn).
export interface Ticket {
  readonly requestId: string
  readonly messageId: string // the question's chat message
  readonly replyId: string // the chat message id the reply will get
  readonly question: string
  readonly sentAt: string
}

export type Outcome =
  | { readonly kind: 'applied'; readonly reply: Reply; readonly events: ReadonlyArray<EventInput> }
  | { readonly kind: 'rejected'; readonly rejection: Rejection; readonly detail: string }
  | { readonly kind: 'dropped'; readonly detail: string }

export const startTurn = (
  state: State, question: string, now: string,
  ids: { readonly requestId: string; readonly messageId: string; readonly replyId: string }, recent: ReadonlyArray<ChatLine> = [],
): { readonly state: State; readonly packet: Packet; readonly ticket: Ticket } => {
  const packet = buildPacket(state, question, recent, ids)
  return {
    state: { ...state, inFlight: { requestId: ids.requestId, capturedRevision: state.revision, sharing: state.sharing } },
    packet,
    ticket: { requestId: ids.requestId, messageId: ids.messageId, replyId: ids.replyId, question: packet.question, sentAt: now },
  }
}

export const cancel = (state: State): State => (state.inFlight === null ? state : { ...state, inFlight: null })

const answers = (state: State, ticket: Ticket): boolean => state.inFlight !== null && state.inFlight.requestId === ticket.requestId

// On arrival: run the checks against the current state.
export const receiveReply = (state: State, ticket: Ticket, raw: unknown, now: string, engine: Pick<Engine, 'legal'>): CheckResult =>
  checkReply(raw, state, state.inFlight, { question: ticket.question, messageId: ticket.messageId, replyId: ticket.replyId, at: now, legal: engine.legal })

const reject = (state: State, ticket: Ticket, rejection: Rejection, detail: string, now: string, engine: Engine) => ({
  state: {
    ...engine.applyEvent(state, {
      actor: 'system', type: 'reply-rejected', subjects: [], at: now, fromMessage: ticket.replyId, note: `${rejection}: ${detail}`,
    }),
    inFlight: null,
  },
  outcome: { kind: 'rejected', rejection, detail } as Outcome,
})

// At apply: the request must still be the one in flight and nothing may have changed since sending.
export const applyChecked = (state: State, ticket: Ticket, checked: CheckResult, now: string, engine: Engine): { readonly state: State; readonly outcome: Outcome } => {
  if (!answers(state, ticket)) return { state, outcome: { kind: 'dropped', detail: 'request no longer in flight' } }
  if (!checked.ok) {
    if (checked.rejection === 'cancelled') return { state, outcome: { kind: 'dropped', detail: checked.detail } }
    return reject(state, ticket, checked.rejection, checked.detail, now, engine)
  }
  const captured = state.inFlight!.capturedRevision
  if (state.revision !== captured) return reject(state, ticket, 'stale', `board changed before apply (revision ${captured} → ${state.revision})`, now, engine)
  const resolved = resolveLocalRefs(checked.events, state, engine.mint)
  const applied = resolved.events.reduce((s, e) => engine.applyEvent(s, e), resolved.state)
  return { state: { ...applied, inFlight: null }, outcome: { kind: 'applied', reply: checked.reply, events: resolved.events } }
}

export const completeTurn = (state: State, ticket: Ticket, raw: unknown, now: string, engine: Engine): { readonly state: State; readonly outcome: Outcome } => {
  if (!answers(state, ticket)) return { state, outcome: { kind: 'dropped', detail: 'late or cancelled reply' } }
  return applyChecked(state, ticket, receiveReply(state, ticket, raw, now, engine), now, engine)
}

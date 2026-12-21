// S1·B · Turn loop: send (capture request + revision) → cancel → complete (check on arrival, re-check stale at apply).
// Late, cancelled or superseded replies are dropped silently; a failed check logs `reply-rejected` and the last good
// board stays. Nothing here counts turns or chat lines.
// S2: applying goes through src/engine/apply.ts — ONE store transaction where the real store mints every id and
// view refs are rewritten to those minted ids. The former resolveLocalRefs path (which minted ahead of the store and
// produced dangling view refs) is no longer used here. The trailing `engine` argument is accepted for old callers
// and ignored: legality and identity always come from the real compute + store.
import type { State } from '../contract/state.ts'
import type { Packet } from '../contract/turn.ts'
import { applyChecked as applyTx, check, complete, type Outcome } from '../engine/apply.ts'
import type { CheckResult } from './check.ts'
import { buildPacket, type ChatLine } from './packet.ts'

export type { Outcome } from '../engine/apply.ts'

// What the host keeps about a sent question (the UI stores the packet on the user turn).
export interface Ticket {
  readonly requestId: string
  readonly messageId: string // the question's chat message
  readonly replyId: string // the chat message id the reply will get
  readonly question: string
  readonly sentAt: string
}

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

// On arrival: run the checks against the current state.
export const receiveReply = (state: State, ticket: Ticket, raw: unknown, now: string, _engine?: unknown): CheckResult =>
  check(state, ticket, raw, now)

// At apply: the request must still be the one in flight and nothing may have changed since sending.
export const applyChecked = (state: State, ticket: Ticket, checked: CheckResult, now: string, _engine?: unknown): { readonly state: State; readonly outcome: Outcome } =>
  applyTx(state, ticket, checked, now)

export const completeTurn = (state: State, ticket: Ticket, raw: unknown, now: string, _engine?: unknown): { readonly state: State; readonly outcome: Outcome } =>
  complete(state, ticket, raw, now)

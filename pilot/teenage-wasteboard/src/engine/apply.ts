// S2·A · The ONE identity path for a reply. src/turn/check.ts validates (decode → ids → legality → quote → consent)
// and builds draft atoms with reply-local ids (fact sources via the quote rule). This module then runs one atomic
// store transaction: each draft goes through the store's applyEvent, which mints its id; the minted ids are read
// back from that event's `subjects` and mapped per reply-local ref (f#i, p#i, t#i); view refs are rewritten with
// that map and the views are placed/updated through the store too. Nothing else mints, so nothing mints twice.
// Any failure returns the ORIGINAL state plus a `reply-rejected` event. src/turn/loop.ts delegates here.
import { Result } from 'effect'
import type { Atom, Id } from '../contract/atoms.ts'
import type { State } from '../contract/state.ts'
import type { Rejection, Reply } from '../contract/turn.ts'
import { legal } from '../compute/legal.ts'
import { applyEvent, type EventInput, type FactInput } from '../store/index.ts'
import { checkReply, type CheckResult } from '../turn/check.ts'

export interface TurnTicket { readonly requestId: string; readonly messageId: string; readonly replyId: string; readonly question: string }

export type Outcome =
  | { readonly kind: 'applied'; readonly reply: Reply; readonly views: ReadonlyArray<Id> }
  | { readonly kind: 'rejected'; readonly rejection: Rejection; readonly detail: string }
  | { readonly kind: 'dropped'; readonly detail: string }

export const answers = (state: State, ticket: TurnTicket): boolean => state.inFlight !== null && state.inFlight.requestId === ticket.requestId

// Legality over draft atoms too: drafts ride along under their reply-local ids for the duration of the check only.
export const legalityFor = (state: State) => (atoms: ReadonlyArray<Atom>) =>
  legal({ ...state, atoms: { ...state.atoms, ...Object.fromEntries(atoms.map((a) => [a.id, a])) } }, atoms.map((a) => a.id))

export const check = (state: State, ticket: TurnTicket, raw: unknown, now: string): CheckResult =>
  checkReply(raw, state, state.inFlight, { question: ticket.question, messageId: ticket.messageId, replyId: ticket.replyId, at: now, legal: legalityFor(state) })

export const reject = (state: State, ticket: TurnTicket, rejection: Rejection, detail: string, now: string): { state: State; outcome: Outcome } => {
  const reason = `${rejection}: ${detail}`
  const logged = applyEvent(state, { actor: 'system', at: now, fromMessage: ticket.replyId, type: 'reply-rejected', reason, line: reason })
  return { state: { ...(Result.isSuccess(logged) ? logged.success : state), inFlight: null }, outcome: { kind: 'rejected', rejection, detail } }
}

const factInput = (a: Atom): FactInput | null => {
  if (a._tag !== 'claim' && a._tag !== 'quantity') return null
  const source = { who: a.source.who, kind: a.source.kind, reportedBy: a.source.reportedBy }
  return a._tag === 'claim'
    ? { kind: 'claim', subject: a.subject, point: a.point, text: a.text, polarity: a.polarity, quote: a.quote, source, measure: null, value: null, unit: null, supersedes: a.contradicts }
    : { kind: 'quantity', subject: a.subject, point: '', text: '', quote: a.quote, source, measure: a.measure, criterion: a.criterion, value: a.value, unit: a.unit, supersedes: a.supersedes }
}

/** One store transaction: drafts (store mints) → local-ref map → views. Result is all-or-nothing. */
export const transact = (state: State, reply: Reply, facts: ReadonlyArray<Atom>, replyId: string, now: string): Result.Result<{ state: State; views: Id[] }, string> => {
  const local = new Map<string, Id>()
  const views: Id[] = []
  const model = { actor: 'model' as const, at: now }
  const subjectsOf = (s: State): ReadonlyArray<Id> => s.events.at(-1)?.subjects ?? []
  const r = (ref: string): string => local.get(ref) ?? ref
  type Op = (s: State) => Result.Result<State, string>
  const via = (input: EventInput, after: (minted: ReadonlyArray<Id>) => void): Op => (s) => {
    const out = applyEvent(s, input)
    if (Result.isSuccess(out)) after(subjectsOf(out.success))
    return out
  }
  const ops: Op[] = [
    ...facts.map((atom, i): Op => (s) => {
      const f = factInput(atom)
      if (!f) return Result.fail(`fact ${i} has no draft`)
      const fromMessage = atom._tag === 'claim' || atom._tag === 'quantity' ? atom.source.fromMessage : replyId
      return via({ ...model, fromMessage, type: 'fact-proposed', facts: [f] }, (m) => local.set(`f#${i}`, m[0]!))(s)
    }),
    ...reply.proposals.map((p, i): Op => (s) => {
      const consequence = p.effect === 'start'
        ? { task: p.task, effect: 'start' as const, deltaWeeks: p.deltaWeeks, basedOn: null }
        : { task: p.task, effect: 'duration' as const, deltaWeeks: null, basedOn: r(p.basedOn) }
      return via({ ...model, fromMessage: replyId, type: 'decision-proposed', label: p.label, consequence }, (m) => local.set(`p#${i}`, m[0]!))(s)
    }),
    ...(reply.projectDraft ? [via(
      { ...model, fromMessage: replyId, type: 'project-drafted', subject: reply.projectDraft.subject, titles: reply.projectDraft.titles },
      (m) => m.forEach((id, i) => local.set(`t#${i}`, id)),
    )] : []),
    ...reply.views.map((v): Op => (s) => {
      const refs = v.refs.map(r)
      const unresolved = refs.find((x) => !(x in s.atoms))
      if (unresolved) return Result.fail(`view ref ${unresolved} did not resolve`)
      const input: EventInput = v.target === null
        ? { ...model, fromMessage: replyId, type: 'view-placed', specimen: v.specimen, refs, bornIn: replyId }
        : { ...model, fromMessage: replyId, type: 'view-updated', view: v.target, refs, specimen: v.specimen }
      return via(input, (m) => views.push(m[0]!))(s)
    }),
  ]
  const end = ops.reduce<Result.Result<State, string>>((acc, op) => (Result.isSuccess(acc) ? op(acc.success) : acc), Result.succeed(state))
  return Result.isSuccess(end) ? Result.succeed({ state: end.success, views }) : Result.fail(end.failure)
}

/** At apply: still the request in flight, nothing changed since sending, then the transaction or a rejection. */
export const applyChecked = (state: State, ticket: TurnTicket, checked: CheckResult, now: string): { state: State; outcome: Outcome } => {
  if (!answers(state, ticket)) return { state, outcome: { kind: 'dropped', detail: 'request no longer in flight' } }
  if (!checked.ok) {
    // The ticket IS the request in flight, so a 'cancelled' check means the reply echoed a wrong/malformed requestId:
    // reject it (logged) and clear inFlight, so host `pending` and engine `inFlight` stay in step.
    if (checked.rejection === 'cancelled') return reject(state, ticket, 'unknown-id', `reply requestId does not match ${ticket.requestId}`, now)
    return reject(state, ticket, checked.rejection, checked.detail, now)
  }
  const captured = state.inFlight!.capturedRevision
  if (state.revision !== captured) return reject(state, ticket, 'stale', `board changed before apply (revision ${captured} → ${state.revision})`, now)
  const facts = checked.events.filter((e) => e.type === 'fact-proposed').map((e) => e.atoms![0]!)
  const done = transact(state, checked.reply, facts, ticket.replyId, now)
  if (Result.isFailure(done)) return reject(state, ticket, 'unknown-id', `apply: ${done.failure}`, now)
  return { state: { ...done.success.state, inFlight: null }, outcome: { kind: 'applied', reply: checked.reply, views: done.success.views } }
}

/** A reply arrived: check against the current state, then apply atomically or reject. Late/cancelled → dropped. */
export const complete = (state: State, ticket: TurnTicket, raw: unknown, now: string): { state: State; outcome: Outcome } => {
  if (!answers(state, ticket)) return { state, outcome: { kind: 'dropped', detail: 'late or cancelled reply' } }
  return applyChecked(state, ticket, check(state, ticket, raw, now), now)
}

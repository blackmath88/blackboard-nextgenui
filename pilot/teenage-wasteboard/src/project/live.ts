// N2 · Live-call states as host copy. Pure: a chat entry's `rejection` / `failure` (set by the host, never by the
// model) → the words the chat shows. Nothing here names who answered; the provider label is passed through as given.
import type { ProviderFailure } from '../app.ts'
import type { Rejection } from '../contract/turn.ts'

/** After this many whole seconds the waiting slit shows the elapsed time. */
export const SLOW_AFTER_S = 5
export const showElapsed = (elapsed: number): boolean => elapsed > SLOW_AFTER_S
export const elapsedText = (elapsed: number): string => `${elapsed} s`

// One plain-language line per host check (CONTRACT.md §5), written by the host.
export const CHECKS: Record<Rejection, { readonly name: string; readonly plain: string }> = {
  decode: { name: 'Reply format', plain: 'The reply did not match the format the host accepts, so none of it could be read safely.' },
  stale: { name: 'Board changed', plain: 'The board changed while the model was answering, so the reply was written for an older board.' },
  'unknown-id': { name: 'Unknown item', plain: 'The reply pointed at something that is not on the board.' },
  'illegal-specimen': { name: 'Wrong view', plain: 'The reply asked for a view that cannot show the items it named.' },
  quote: { name: 'Quote not found', plain: 'The reply cited words that do not appear in your question or in its own text.' },
  consent: { name: 'Needs your decision', plain: 'The reply tried to commit to something only you can decide, such as accepting, adopting or finishing a task.' },
  cancelled: { name: 'Cancelled', plain: 'The question was cancelled before the reply arrived.' },
}
const isCheck = (x: string): x is Rejection => Object.prototype.hasOwnProperty.call(CHECKS, x)

export interface Refusal {
  readonly check: Rejection | null
  readonly name: string
  readonly plain: string
  readonly detail: string
}
/** `'<check>: <detail>'` (src/model.ts) → the check, its plain line and the detail as recorded. */
export const refusal = (rejection: string | null): Refusal => {
  const text = rejection ?? ''
  const at = text.indexOf(': ')
  const head = at < 0 ? text : text.slice(0, at)
  const detail = at < 0 ? '' : text.slice(at + 2)
  return isCheck(head)
    ? { check: head, ...CHECKS[head], detail }
    : { check: null, name: 'Host check', plain: 'A host check refused the reply.', detail: text }
}

export interface Failure {
  readonly kind: ProviderFailure
  readonly title: string
  readonly plain: string
  readonly detail: string
}
const FAILURES: Record<ProviderFailure, { readonly title: string; readonly plain: string }> = {
  unavailable: { title: 'No answer', plain: 'The provider did not answer. Nothing reached the board.' },
  timeout: { title: 'Timed out', plain: 'The provider took too long, so the question was dropped. Nothing reached the board.' },
  malformed: { title: 'Unreadable answer', plain: 'The provider sent something that is not a reply. Nothing reached the board.' },
  config: { title: 'Not set up', plain: 'The provider is not set up for this session. Nothing reached the board.' },
  budget: { title: 'Budget spent', plain: 'The model budget for this session is used up, so no question was sent. The board is unchanged and still works by hand.' },
}
/** A provider call that failed before any host check (`rejection` = `'provider: <message>'`). */
export const failure = (kind: ProviderFailure, rejection: string | null): Failure => {
  const text = rejection ?? ''
  return { kind, ...FAILURES[kind], detail: text.startsWith('provider: ') ? text.slice('provider: '.length) : text }
}

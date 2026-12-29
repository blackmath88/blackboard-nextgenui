// Rules first, then the model on this Mac. The rules answer what they understand; only a message they cannot follow goes
// to Apple's on-device model, through the loopback server and with the JSON checks of PR #63 (research/instruments-01 at
// 9d01377). The reply says which of the two answered. Nothing leaves this machine, and there is no other fallback.
import { Effect, Layer } from 'effect'
import { norm, saidBy } from '../open/frame.ts'
import { isOpenRequest, type OpenOp, type OpenReply, type OpenRequest } from '../open/protocol.ts'
import { beyondRules, mountComparison, openRespond } from '../open/rules.ts'
import { Assistant } from './Assistant.ts'
import { replayRespond } from './replay.ts'
import type { AssistantRequest } from './contract.ts'

const INSTRUMENTS = ['none', 'compare', 'relations', 'time', 'hierarchy', 'space', 'process', 'evidence', 'plan', 'uncertainty', 'mechanism']
export interface Suggestion { readonly reply: string; readonly instrument: string; readonly data: { readonly items: ReadonlyArray<string>; readonly criteria: ReadonlyArray<string>; readonly deadline: string } }

const exact = (o: unknown, keys: string): o is Record<string, unknown> => typeof o === 'object' && o !== null && !Array.isArray(o) && Object.keys(o).sort().join('|') === keys
const label = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '' && x.length <= 160 && !/[<>\x00-\x1f]/.test(x)
const list = (xs: unknown): xs is string[] => Array.isArray(xs) && xs.length <= 6 && xs.every(label)

/** PR #63's checks: exactly these fields, a known instrument, bounded text. Null: not used at all. */
export const checkSuggestion = (r: unknown): Suggestion | null =>
  exact(r, 'data|instrument|reply') && typeof r.instrument === 'string' && INSTRUMENTS.includes(r.instrument) && typeof r.reply === 'string' && r.reply.trim() !== '' && r.reply.length <= 900
  && exact(r.data, 'criteria|deadline|items') && list(r.data.items) && list(r.data.criteria) && typeof r.data.deadline === 'string' && r.data.deadline.length <= 40
    ? (r as unknown as Suggestion) : null

/** A suggestion in the workspace's own protocol. Only names the person typed are kept, and only the comparison exists here:
 *  for every other instrument the model names, its sentence is the answer. The host checks each operation again. */
export const toReply = (s: Suggestion, req: OpenRequest): OpenReply => {
  const typed = (xs: ReadonlyArray<string>, known: ReadonlyArray<{ readonly label: string }>) =>
    [...new Set(xs.map((x) => x.trim()))].filter((x) => x.length <= 60 && saidBy(x, [req.question]) && !known.some((k) => norm(k.label) === norm(x)))
  const options = typed(s.data.items, req.board?.options ?? []), criteria = typed(s.data.criteria, req.board?.criteria ?? []).filter((c) => !options.some((o) => norm(o) === norm(c)))
  const all = (req.board?.options.length ?? 0) + options.length
  const ops: OpenOp[] = s.instrument === 'compare' && all >= 2 && options.length + criteria.length > 0 && !req.omitted.withheldEvents
    ? [{ op: 'frame', options, criteria }, ...((req.board?.criteria.length ?? 0) + criteria.length > 0 ? mountComparison(req) : [])] : []
  return { say: s.reply.trim(), ops, basis: { layout: req.workspace.layout }, by: 'device' }
}

/** What the model may see: the message, the last six lines, and the board unless something on it was withheld. */
export const turnBody = (req: OpenRequest) => ({
  message: req.question.slice(0, 1500),
  history: req.transcript.slice(-6).map((t) => ({ role: t.from === 'human' ? 'user' : 'bot', text: t.text.slice(0, 350) })),
  board: req.board && { instrument: 'compare', state: { options: req.board.options.map((o) => ({ name: o.label, score: o.score })), criteria: req.board.criteria.map((c) => ({ name: c.label, weight: c.weight })), accepted: req.board.chosen } },
})

export const respond = async (req: OpenRequest, ask: typeof fetch, signal?: AbortSignal): Promise<OpenReply> => {
  const rules = openRespond(req)
  if (!beyondRules(rules)) return { ...rules, by: 'rules' }
  const unanswered: OpenReply = { ...rules, say: `${rules.say} The model on this Mac did not answer either.`, by: 'rules' }
  try {
    const res = await ask('/turn', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(turnBody(req)), signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(65_000)]) : AbortSignal.timeout(65_000) })
    const s = res.ok ? checkSuggestion(await res.json()) : null
    return s ? toReply(s, req) : unanswered
  } catch (e) {
    if (signal?.aborted) throw e
    return unanswered
  }
}

export const deviceLayer = Layer.succeed(Assistant)({
  label: 'rules, then the model on this Mac',
  respond: (req) => (isOpenRequest(req) ? Effect.promise((signal) => respond(req, fetch, signal)) : Effect.sync(() => replayRespond(req as AssistantRequest))),
})

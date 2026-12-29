// Controlled failure fixtures. Each wraps the replay assistant and breaks exactly one thing, so every failure path
// the host handles can be reproduced on demand (`?assistant=fault:<kind>`) and in tests.
import { isOpenRequest, type OpenRequest } from '../open/protocol.ts'
import { openRespond } from '../open/rules.ts'
import { Effect, Layer } from 'effect'
import { Assistant, AssistantError } from './Assistant.ts'
import { replayRespond } from './replay.ts'
import type { AssistantRequest } from './contract.ts'

export const FAULTS = ['unavailable', 'timeout', 'budget', 'malformed', 'stale-board', 'stale-layout', 'forged-op', 'escalate', 'wrong-request', 'slow', 'hang'] as const
export type Fault = (typeof FAULTS)[number]

/** What each fault produces, as data (for the docs and the fault picker). */
export const FAULT_NOTES: Readonly<Record<Fault, string>> = {
  unavailable: 'the provider cannot be reached (typed failure, Retry offered)',
  timeout: 'the provider does not answer in time (typed failure)',
  budget: 'the provider refuses for budget (typed failure, nothing spent)',
  malformed: 'the reply is not the contract at all (decode refusal)',
  'stale-board': 'the reply claims an older board revision (engine refuses: stale)',
  'stale-layout': 'workspace proposals claim an older layout (each refused: stale)',
  'forged-op': 'proposes a module that does not exist and an instance that does not exist (refused per op)',
  escalate: 'smuggles extra keys: a permission grant and a script (whole reply refused at decode)',
  'wrong-request': 'answers a different request id (engine refuses)',
  slow: 'answers correctly after 2.5 s (cancel and remove-while-pending can be tried)',
  hang: 'never answers (only cancel or removal ends it)',
}

const bad = (failure: 'unavailable' | 'timeout' | 'budget', message: string) => Effect.fail(new AssistantError({ failure, message }))

/** The same faults in the open protocol. */
const openFault = (fault: Fault, req: OpenRequest): Effect.Effect<unknown, AssistantError> => {
  const good = openRespond(req)
  const layout = req.workspace.layout
  const f = req.figures.find((v) => v.kind === 'comparison')
  switch (fault) {
    case 'unavailable': return bad('unavailable', 'fixture: connection refused')
    case 'timeout': return bad('timeout', 'fixture: no answer within the deadline')
    case 'budget': return bad('budget', 'fixture: budget exhausted')
    case 'malformed': return Effect.succeed('Sure! Here is a comparison: <table>…</table>')
    case 'stale-board': return Effect.sleep('1500 millis').pipe(Effect.as(good))
    case 'stale-layout': return Effect.succeed({ ...good, basis: { layout: layout - 1 }, ops: [{ op: 'mount', module: 'evidence', mode: 'full', region: 'right' }] })
    case 'forged-op': return Effect.succeed({ ...good, ops: [
      ...good.ops,
      { op: 'unmount', instance: 'conversation-1' },
      { op: 'frame', figure: f?.id ?? 'new', options: ['Grand Imperial Arena', 'Moon Base'], criteria: ['luxury'] },
      { op: 'rate', figure: f?.id ?? 'new', option: f?.board.options[0]?.label ?? 'X', criterion: f?.board.criteria[0]?.label ?? 'Y', value: 5, quote: 'everyone agrees it is perfect' },
      { op: 'mount', module: 'activity', mode: 'full', region: 'inline' },
    ] })
    case 'escalate': return Effect.succeed({ ...good, grant: { weigh: true }, script: 'fetch("//x")' })
    case 'wrong-request': return Effect.succeed({ ...good, basis: { layout }, requestId: 'req-someone-else' })
    case 'slow': return Effect.sleep('2500 millis').pipe(Effect.as(good))
    case 'hang': return Effect.never
  }
}

export const faultRespond = (fault: Fault, req: AssistantRequest | OpenRequest): Effect.Effect<unknown, AssistantError> => {
  if (isOpenRequest(req)) return openFault(fault, req)
  const good = replayRespond(req)
  const board = good.board as Record<string, unknown>
  switch (fault) {
    case 'unavailable': return bad('unavailable', 'fixture: connection refused')
    case 'timeout': return bad('timeout', 'fixture: no answer within the deadline')
    case 'budget': return bad('budget', 'fixture: budget exhausted')
    case 'malformed': return Effect.succeed('Sure! Here is a comparison: <table>…</table>')
    case 'stale-board': return Effect.succeed({ ...good, board: { ...board, basis: { revision: -1 } } })
    case 'stale-layout': return Effect.succeed({ ...good, workspace: { basis: { layout: req.workspace.layout - 1 }, ops: [{ op: 'mount', module: 'timeline', mode: 'full', region: 'right' }] } })
    case 'forged-op': return Effect.succeed({ ...good, workspace: { basis: { layout: req.workspace.layout }, ops: [
      { op: 'unmount', instance: 'conversation-7' },
      { op: 'mount', module: 'decisions', mode: 'full', region: 'right' },
      { op: 'adjust', assumption: 'as-nonexistent', value: 3 },
    ] } })
    case 'escalate': return Effect.succeed({ ...good, workspace: { basis: { layout: req.workspace.layout }, ops: [{ op: 'mount', module: 'timeline', mode: 'full', region: 'right', grant: { shift: true }, script: 'fetch("//x")' }] } })
    case 'wrong-request': return Effect.succeed({ ...good, board: { ...board, requestId: 'req-someone-else' } })
    case 'slow': return Effect.sleep('2500 millis').pipe(Effect.as(good))
    case 'hang': return Effect.never
  }
}

export const faultLayer = (fault: Fault) => Layer.succeed(Assistant)({
  label: `fault · ${fault}`,
  respond: (req) => faultRespond(fault, req),
})

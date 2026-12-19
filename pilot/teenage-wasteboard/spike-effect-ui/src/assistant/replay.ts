// Deterministic replay assistant. Offline, free, reproducible. It is NOT a model and is labelled `replay` everywhere.
//   board channel     — the Wasteboard engine's own template provider (src/provider/mock.ts), unchanged;
//   workspace channel — keyword intents over the question → workspace proposals, built only from the request.
// It reads nothing but the request: same request, same answer; no turn counter, no clock, no randomness.
import { isOpenRequest } from '../open/protocol.ts'
import { openRespond } from '../open/rules.ts'
import { Effect, Layer } from 'effect'
import { templateIntent, templateReply } from '../bridge/engine.ts'
import { Assistant } from './Assistant.ts'
import type { ModuleId } from '../workspace/journal.ts'
import type { AssistantRequest, AssistantReply, WorkspaceContext, WorkspaceOp } from './contract.ts'

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ')
const has = (q: string, ...ws: string[]) => ws.some((w) => new RegExp(`(^|[^a-z])${w}`).test(q))

const PLANNING = new Set(['timeline', 'tasks', 'decisions', 'comparison', 'evidence', 'summary', 'activity'])

/** Workspace intents. Exported for tests and for the docs' intent table. */
export const workspaceOps = (question: string, ws: WorkspaceContext): WorkspaceOp[] => {
  const q = norm(question)
  const mounted = (m: string) => ws.mounted.find((i) => i.module === m)
  const mount = (module: ModuleId, mode: 'full' | 'compact' = 'full', region: 'left' | 'right' | 'inline' = 'right'): WorkspaceOp[] =>
    mounted(module) ? [] : [{ op: 'mount', module, mode, region }]
  if (has(q, 'remove the planning', 'return to our discussion', 'back to (the|our) (discussion|conversation)', 'close the tools', 'clear the workspace'))
    return ws.mounted.filter((i) => PLANNING.has(i.module)).map((i) => ({ op: 'unmount', instance: i.instance }))
  if (has(q, 'management summary', 'compact summary', 'summar')) {
    const ops: WorkspaceOp[] = [...mount('summary', 'full', 'right')]
    for (const i of ws.mounted) if (i.module !== 'conversation' && i.module !== 'summary' && i.mode === 'full') ops.push({ op: 'present', instance: i.instance, mode: 'compact', region: i.region === 'inline' ? 'right' : i.region })
    return ops
  }
  const pri = q.match(/priori[tsz]i[sz]e\s+([a-z ]+?)[?.!]*$/)
  if (pri) {
    const word = pri[1]!.trim()
    const target = ws.adjustable.find((a) => norm(a.label).startsWith(word.slice(0, 5)) || word.startsWith(norm(a.label).slice(0, 5)))
    return [...mount('comparison'), ...(target ? [{ op: 'adjust', assumption: target.assumption, value: target.max } as WorkspaceOp] : [])]
  }
  if (has(q, 'into a project', 'project plan', 'turn (this|it|the selected)')) return mount('tasks', 'full', 'right')
  if (has(q, 'compensate', 'recover', 'catch up', 'speed up')) return [...mount('decisions', 'full', 'right'), ...mount('timeline')]
  if (has(q, 'timeline', 'consequences', 'schedule', 'when could', 'when can', 'ready')) return mount('timeline')
  if (has(q, 'against', 'evidence', 'risk', 'downside')) return mount('evidence')
  if (has(q, 'decision', 'decided', 'record')) return mount('decisions', 'full', 'left')
  if (has(q, 'compar', 'differen', 'choose', 'help me', 'options', 'venues', 'approaches')) return mount('comparison')
  return []
}

const say = (op: WorkspaceOp, ws: WorkspaceContext): string => {
  const name = (id: string) => ws.mounted.find((i) => i.instance === id)?.module ?? id
  switch (op.op) {
    case 'mount': return `bring in the ${op.module}`
    case 'unmount': return `remove the ${name(op.instance)}`
    case 'present': return `show the ${name(op.instance)} ${op.mode}`
    case 'adjust': return `set ${ws.adjustable.find((a) => a.assumption === op.assumption)?.label ?? op.assumption} to ${op.value}`
    case 'select': return 'select that option'
    case 'review': return 'open that decision for review'
  }
}

/** When the engine's template provider does not recognise the question but the workspace channel does, the replay
 *  assistant says what it proposes instead of asking "which do you mean?". Still a fixed template, not a model. */
export const replayRespond = (req: AssistantRequest): AssistantReply => {
  const ops = workspaceOps(req.question, req.workspace).filter((op) => req.workspace.may.includes(op.op))
  const board = templateReply(req.packet, req.question) as Record<string, unknown>
  const prose = ops.length === 0 ? null
    : `I propose to ${[...new Set(ops.map((o) => say(o, req.workspace)))].join(', ')}.${ops.some((o) => o.op === 'adjust' || o.op === 'select' || o.op === 'unmount') ? ' Nothing changes until you apply it.' : ''}`
  return {
    board: templateIntent(req.question) === 'unknown' && prose ? { ...board, reply: prose, suggestions: [] } : board,
    workspace: { basis: { layout: req.workspace.layout }, ops },
  }
}

export const replayLayer = Layer.succeed(Assistant)({
  label: 'replay',
  // Open sessions speak the open protocol; their offline provider is rule-based (src/open/rules.ts), not a model.
  respond: (req) => Effect.sync(() => (isOpenRequest(req) ? openRespond(req) : replayRespond(req as AssistantRequest))),
})

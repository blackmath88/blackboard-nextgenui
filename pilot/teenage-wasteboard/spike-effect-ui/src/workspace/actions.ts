// Pure host actions: (experience, journal, intent) → the entry to append (and, for a question, the request to send).
// The Workspace component calls these; tests call them directly. Ids and times come from the journal itself.
import type { AssistantRequest } from '../assistant/contract.ts'
import * as B from '../bridge/engine.ts'
import { CATALOGUE } from './catalogue.ts'
import { derive } from './derive.ts'
import type { ExperienceDefinition } from './experiences.ts'
import { clock, type Entry, type HumanDecision, type LayoutOp, type ModuleId } from './journal.ts'

const next = (journal: ReadonlyArray<Entry>) => ({ id: `e${journal.length + 1}`, at: clock(journal.length + 1) })

export const workspaceContext = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>): AssistantRequest['workspace'] => {
  const d = derive(x, journal)
  return {
    layout: d.layoutRevision,
    catalogue: x.modules.map((m) => ({ module: m, modes: CATALOGUE[m].modes })),
    mounted: d.instances.map((i) => ({ instance: i.id, module: i.module, mode: i.mode, region: i.region })),
    adjustable: B.adjustable(d.state),
    may: x.assistant.propose,
  }
}

/** A question. Refused (null) while another is in flight or if the experience gives no right to ask. */
export const ask = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, question: string, excluded: ReadonlyArray<string> = []):
  { readonly entry: Entry; readonly request: AssistantRequest } | null => {
  const d = derive(x, journal)
  const q = question.trim()
  if (!q || d.pending || !x.mandates.conversation.ask) return null
  const n = d.turns.length + 1
  const recent = d.turns.slice(-3).flatMap((t) => [{ from: 'human' as const, text: t.question }, ...(t.prose ? [{ from: 'model' as const, text: t.prose }] : [])])
  const { id, at } = next(journal)
  const entry = { id, at, kind: 'sent' as const, requestId: `req-${n}`, messageId: `msg-${n}`, replyId: `rep-${n}`, question: q, recent, excluded: [...excluded] }
  const { packet } = B.send(d.state, entry)
  return { entry, request: { requestId: entry.requestId, question: q, packet, workspace: workspaceContext(x, journal) } }
}

export const reply = (journal: ReadonlyArray<Entry>, requestId: string, raw: unknown): Entry => ({ ...next(journal), kind: 'reply', requestId, raw })
export const failed = (journal: ReadonlyArray<Entry>, requestId: string, failure: string, message: string): Entry => ({ ...next(journal), kind: 'failed', requestId, failure, message })
export const cancelled = (journal: ReadonlyArray<Entry>, requestId: string): Entry => ({ ...next(journal), kind: 'cancelled', requestId })
export const human = (journal: ReadonlyArray<Entry>, by: ModuleId, decision: HumanDecision, source = 'user'): Entry => ({ ...next(journal), kind: 'human', by, decision, source })
export const layout = (journal: ReadonlyArray<Entry>, op: LayoutOp, source = 'user'): Entry => ({ ...next(journal), kind: 'layout', op, source })
export const dismissed = (journal: ReadonlyArray<Entry>, proposal: string): Entry => ({ ...next(journal), kind: 'dismissed', proposal })

/** Accepting a proposal: a layout op becomes a layout entry, adjust/select become human decisions made through the
 *  conversation, review becomes a mount/focus of the decision record. Returns null if it is not open. */
export const acceptProposal = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, proposalId: string): Entry | null => {
  const d = derive(x, journal)
  const p = d.turns.flatMap((t) => t.proposals).find((v) => v.id === proposalId)
  if (!p || p.status !== 'open') return null
  const op = p.op
  switch (op.op) {
    case 'mount': case 'unmount': case 'present': return layout(journal, op, p.id)
    case 'adjust': return human(journal, 'conversation', { kind: 'assumption', assumption: op.assumption, value: op.value }, p.id)
    case 'select': return human(journal, 'conversation', { kind: 'select', entity: op.entity }, p.id)
    case 'review': {
      const rec = d.instances.find((i) => i.module === 'decisions')
      return layout(journal, rec ? { op: 'present', instance: rec.id, mode: 'full', region: rec.region === 'inline' ? 'left' : rec.region } : { op: 'mount', module: 'decisions', mode: 'full', region: 'left' }, p.id)
    }
  }
}

/** Proposals the experience applies without a click: validated layout ops listed in `autoApply`. */
export const autoApplicable = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, requestId: string): ReadonlyArray<string> => {
  const t = derive(x, journal).turns.find((v) => v.requestId === requestId)
  return (t?.proposals ?? []).filter((p) => p.status === 'open' && (x.assistant.autoApply as ReadonlyArray<string>).includes(p.op.op)).map((p) => p.id)
}

/** Apply a list of entries one after another (each built against the journal so far). */
export const applyAll = (journal: ReadonlyArray<Entry>, build: ReadonlyArray<(j: ReadonlyArray<Entry>) => Entry | null>): ReadonlyArray<Entry> =>
  build.reduce<ReadonlyArray<Entry>>((j, f) => { const e = f(j); return e ? [...j, e] : j }, journal)

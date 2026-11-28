/**
 * Headless journey runner for the first controlled live experiment — and, with the stub transport, for
 * offline rehearsal. No browser, no dev server, no listening socket.
 *
 * It plays one journey as a conversation against a `Transport`, keeps the workspace exactly the way the
 * studio does (`buildPacket` → `catalogPrompt` → `parseModelReply` → semantic validation → `applyPatch`),
 * performs each step's human interaction on the workspace the model actually produced, and scores every
 * reply. It never retries, never switches model or route, and stops before a call that could exceed the
 * budget. This file contains no provider code: the live transport is added only after authorisation.
 */
import { catalogPrompt, parseModelReply } from '../catalogue.js'
import { buildPacket } from '../context.js'
import { emptyConversation, type ContextRef, type Conversation, type Interaction } from '../model.js'
import { objectIndex, type Representation } from '../spec.js'
import { applyPatch } from '../update.js'
import type { Journey, Step } from './journeys.js'
import { costOf, prices, scoreStep, type StepScore, type Usage } from './score.js'
import { leaves, validateSemantics, type WorkspaceView } from './semantic.js'

export type TransportRequest = { readonly model: string; readonly system: string; readonly user: string; readonly maxOutputTokens: number }
export type TransportReply = { readonly text: string; readonly usage: Usage; readonly latencyMs: number }
export type Transport = (request: TransportRequest) => Promise<TransportReply>

export type Budget = {
  /** Hard cap for this run in USD. */
  readonly capUsd: number
  /** Stop before any call that could take spend past this share of the cap. */
  readonly stopAtFraction: number
  readonly maxCalls: number
  readonly maxOutputTokens: number
}
export const firstExperimentBudget: Budget = { capUsd: 5, stopAtFraction: 0.8, maxCalls: 40, maxOutputTokens: 6000 }

export type LedgerEntry = {
  readonly at: string
  readonly journey: string
  readonly step: string
  readonly model: string
  readonly inputTokens: number
  readonly outputTokens: number
  readonly cachedInputTokens: number
  readonly costUsd: number
  readonly spentUsd: number
  readonly latencyMs: number
}
export type Ledger = { entries: LedgerEntry[]; spentUsd: number; calls: number }
export const newLedger = (): Ledger => ({ entries: [], spentUsd: 0, calls: 0 })

/** Upper bound for one call: every input character billed as a token, the full output allowance used. */
export const worstCaseCost = (model: string, inputChars: number, maxOutputTokens: number): number => {
  const p = prices[model]
  if (!p) return Number.POSITIVE_INFINITY
  return (inputChars * p.input + maxOutputTokens * p.output) / 1_000_000
}

export type StepRecord = {
  readonly step: string
  readonly outcome: 'scored' | 'budget-stop' | 'transport-error' | 'unknown-model'
  /** The interaction named an object the model's workspace does not offer. The prompt was still sent. */
  readonly interactionUnavailable: boolean
  readonly applied: boolean
  readonly raw: string | null
  readonly packetChars: number
  readonly score: StepScore | null
}

const workspaceOf = (c: Conversation): WorkspaceView => ({
  paneIds: new Set(c.panes.map((p) => p.rep.id)),
  objectIds: new Set(c.panes.flatMap((p) => [...objectIndex(p.rep.root).keys()])),
})

const matcher = (pattern: string) => new RegExp(pattern, 'i')

/** Find objects by the label a person would see. Newest pane first, like a person looking at the focus. */
const findByLabel = (c: Conversation, pattern: string): ContextRef | undefined => {
  const re = matcher(pattern)
  for (const pane of [...c.panes].reverse()) {
    for (const [objectId, meta] of objectIndex(pane.rep.root)) {
      if (re.test(meta.label)) return { paneId: pane.rep.id, objectId, kind: meta.kind, label: meta.label }
    }
  }
  return undefined
}

type Acted = { conversation: Conversation; selection: ContextRef[]; interaction: Interaction | null; available: boolean }

/** Perform the step's human action on the current workspace, the way the studio's update function records it. */
export const act = (c: Conversation, step: Step, at: string): Acted => {
  const record = (type: Interaction['type'], ref: ContextRef, payload: Interaction['payload']): Interaction => ({
    id: `i-${step.id}`, at, type, paneId: ref.paneId, paneRevision: c.panes.find((p) => p.rep.id === ref.paneId)?.revision ?? 0,
    objectIds: [ref.objectId], payload, explicit: true,
  })
  const i = step.interaction
  switch (i.type) {
    case 'ask': return { conversation: c, selection: [], interaction: null, available: true }
    case 'select': {
      const refs = i.labels.map((label) => findByLabel(c, label))
      if (refs.some((r) => !r)) return { conversation: c, selection: [], interaction: null, available: false }
      const selection = refs as ContextRef[]
      const interaction = i.action === 'ask' ? null : { ...record(i.action, selection[0]!, {}), objectIds: selection.map((r) => r.objectId) }
      return { conversation: { ...c, selection }, selection, interaction, available: true }
    }
    case 'edit': {
      const re = matcher(i.label)
      for (const pane of [...c.panes].reverse()) {
        for (const node of leaves(pane.rep.root)) {
          if (node.type !== 'assumptions') continue
          const item = node.items.find((x) => re.test(x.label))
          if (!item) continue
          const ref: ContextRef = { paneId: pane.rep.id, objectId: item.id, kind: 'Annahme', label: item.label }
          const assumptions = { ...c.assumptions, [item.id]: { value: i.value, at, proposed: item.value } }
          return { conversation: { ...c, assumptions }, selection: [], interaction: record('edit-assumption', ref, { value: i.value, proposed: item.value }), available: true }
        }
      }
      return { conversation: c, selection: [], interaction: null, available: false }
    }
    case 'move': {
      const card = matcher(i.label), lane = matcher(i.lane)
      for (const pane of [...c.panes].reverse()) {
        for (const node of leaves(pane.rep.root)) {
          if (node.type !== 'board') continue
          const found = node.cards.find((x) => card.test(x.title)), target = node.lanes.find((l) => lane.test(l.label))
          if (!found || !target) continue
          const ref: ContextRef = { paneId: pane.rep.id, objectId: found.id, kind: 'Aufgabe', label: found.title }
          return { conversation: { ...c, cards: { ...c.cards, [found.id]: target.id } }, selection: [], interaction: record('move-card', ref, { lane: target.id }), available: true }
        }
      }
      return { conversation: c, selection: [], interaction: null, available: false }
    }
  }
}

export type RunOptions = { readonly model: string; readonly budget: Budget; readonly ledger: Ledger; readonly now?: () => string }

export const runJourney = async (journey: Journey, transport: Transport, options: RunOptions): Promise<{ records: StepRecord[]; conversation: Conversation }> => {
  const now = options.now ?? (() => new Date().toISOString())
  const { budget, ledger, model } = options
  let conversation = emptyConversation(`eval-${journey.id}`, now(), journey.title)
  const produced = new Map<string, Representation>()
  const records: StepRecord[] = []
  const skip = (step: Step, outcome: StepRecord['outcome'], available = true, packetChars = 0): StepRecord =>
    ({ step: step.id, outcome, interactionUnavailable: !available, applied: false, raw: null, packetChars, score: null })

  for (const step of journey.steps) {
    const acted = act(conversation, step, now())
    conversation = acted.conversation
    const packet = buildPacket(conversation, step.prompt, acted.interaction, acted.selection)
    const system = catalogPrompt(packet)
    const packetChars = JSON.stringify(packet).length

    if (!prices[model]) { records.push(skip(step, 'unknown-model', acted.available, packetChars)); break }
    // Hard stop: refuse the call if its worst case could cross the stop line, or the call allowance is used up.
    const worst = worstCaseCost(model, system.length + step.prompt.length, budget.maxOutputTokens)
    if (ledger.calls >= budget.maxCalls || ledger.spentUsd + worst > budget.capUsd * budget.stopAtFraction) {
      records.push(skip(step, 'budget-stop', acted.available, packetChars))
      break
    }

    let reply: TransportReply
    ledger.calls += 1
    try {
      // The full question goes as the user turn; the packet only carries a clipped copy of it as state.
      reply = await transport({ model, system, user: step.prompt, maxOutputTokens: budget.maxOutputTokens })
    } catch {
      // No retry, no fallback route: a failed call ends the journey and is reported.
      records.push(skip(step, 'transport-error', acted.available, packetChars))
      break
    }
    const cost = costOf(reply.usage) ?? worst
    ledger.spentUsd = Number((ledger.spentUsd + cost).toFixed(6))
    ledger.entries.push({
      at: now(), journey: journey.id, step: step.id, model,
      inputTokens: reply.usage.inputTokens, outputTokens: reply.usage.outputTokens, cachedInputTokens: reply.usage.cachedInputTokens ?? 0,
      costUsd: Number(cost.toFixed(6)), spentUsd: ledger.spentUsd, latencyMs: reply.latencyMs,
    })

    const workspace = workspaceOf(conversation)
    const evolvesFrom = step.expect.evolvesStep ? produced.get(step.expect.evolvesStep) : undefined
    const score = scoreStep(journey, step, reply.text, { workspace, evolvesFrom, latencyMs: reply.latencyMs, usage: reply.usage })

    // Commit atomically, and only what is both schema-valid and semantically sound. Otherwise keep the last workspace.
    const parsed = parseModelReply(reply.text)
    const turnId = `m-${step.id}`
    let applied = false
    if (parsed._tag === 'WithPatch' && validateSemantics(parsed.markdown, parsed.patch, workspace).length === 0) {
      conversation = applyPatch(conversation, parsed.patch.upsert, parsed.patch.focus, turnId)
      applied = true
      const first = parsed.patch.upsert.find((rep) => rep.id === parsed.patch.focus) ?? parsed.patch.upsert[0]
      if (first && !step.expect.evolvesStep) produced.set(step.id, first)
    }
    conversation = {
      ...conversation, selection: [],
      messages: [
        ...conversation.messages,
        { id: `u-${step.id}`, role: 'user', markdown: step.prompt, at: now(), context: acted.selection, touched: [] },
        { id: turnId, role: 'assistant', markdown: parsed.markdown, at: now(), context: [], touched: applied && parsed._tag === 'WithPatch' ? parsed.patch.upsert.map((r) => r.id) : [] },
      ],
    }
    records.push({ step: step.id, outcome: 'scored', interactionUnavailable: !acted.available, applied, raw: reply.text, packetChars, score })
  }
  return { records, conversation }
}

/** A transport that replays prepared replies and reports plausible usage. Offline rehearsal only. */
export const stubTransport = (replies: Readonly<Record<string, string>>, usage: (request: TransportRequest, text: string) => Partial<Usage> = () => ({})): Transport => {
  const queue = Object.values(replies)
  let n = 0
  return async (request) => {
    const text = queue[n++]
    if (text === undefined) throw new Error('stub exhausted')
    return {
      text, latencyMs: 1000 + n,
      usage: { model: request.model, inputTokens: Math.ceil((request.system.length + request.user.length) / 3), outputTokens: Math.ceil(text.length / 3), ...usage(request, text) },
    }
  }
}

/**
 * Scoring one model reply against one journey step. Pure and offline.
 *
 * Automated measures only: composition validity, factual fidelity against the computed reference,
 * composition (novelty and linkage), state preservation, latency and tokens. Visual quality, interaction
 * quality and accessibility need a rendered page and are measured by the browser harness and by people;
 * they are not faked here.
 */
import { parseModelReply } from '../catalogue.js'
import { objectIndex, type Representation, type WorkspacePatch } from '../spec.js'
import { describeComposition, isNovelComposition, type Composition } from './composition.js'
import type { Journey, Step } from './journeys.js'
import { leaves, validateSemantics, type SemanticIssue, type WorkspaceView } from './semantic.js'

/** USD per million tokens. Proposal figures from the Session 02 handoff — the usage ledger is the authority. */
export const prices: Readonly<Record<string, { input: number; output: number }>> = {
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
  'claude-opus-5-5': { input: 4, output: 20 },
}
export type Usage = { readonly model: string; readonly inputTokens: number; readonly outputTokens: number; readonly cachedInputTokens?: number }
export const costOf = (u: Usage): number | null => {
  const p = prices[u.model]
  if (!p) return null
  const cached = u.cachedInputTokens ?? 0
  // Cache reads are billed at a tenth of the input price.
  return ((u.inputTokens - cached) * p.input + cached * p.input * 0.1 + u.outputTokens * p.output) / 1_000_000
}

/** Flatten everything a person would read: the reply text and every label, title and cell of the patch. */
export const readableText = (markdown: string, patch: WorkspacePatch | null): string => {
  const out: string[] = [markdown]
  const visit = (value: unknown, key = '') => {
    if (typeof value === 'string') { if (key !== 'id' && key !== 'type' && key !== 'html') out.push(value) }
    else if (typeof value === 'number') out.push(String(value))
    else if (Array.isArray(value)) value.forEach((v) => visit(v, key))
    else if (value && typeof value === 'object') Object.entries(value).forEach(([k, v]) => visit(v, k))
  }
  visit(patch?.upsert ?? [])
  return out.join('\n')
}

/** Numbers as written in German prose: 1’000 · 1'000 · 3,1 · 480 000. Years, times and ids are left out. */
export const numbersIn = (text: string): number[] => {
  const clean = text.replace(/\[\[[^\]]+\]\]/g, ' ').replace(/\b\d{1,2}[:.]\d{2}\s*Uhr\b|\b\d{1,2}:\d{2}\b/g, ' ').replace(/\b[A-Za-z]+\d+\b/g, ' ')
  return [...clean.matchAll(/(?<![\w.])\d{1,3}(?:[’'  ]\d{3})+(?:,\d+)?|(?<![\w.])\d+(?:,\d+)?/g)]
    .map((m) => Number(m[0].replace(/[’'  ]/g, '').replace(',', '.')))
    .filter((n) => Number.isFinite(n))
}

export type StepScore = {
  readonly step: string
  /** Shape: the reply parsed, and a patch was present exactly when the step calls for one. */
  readonly parsed: 'text' | 'patch' | 'refused'
  readonly patchExpectationMet: boolean
  readonly semanticIssues: ReadonlyArray<SemanticIssue>
  readonly valid: boolean
  /** Reference facts found / expected, and which were missing. */
  readonly factsFound: number
  readonly factsExpected: number
  readonly missingFacts: ReadonlyArray<string>
  readonly contradictions: ReadonlyArray<string>
  /** Numbers in the reply that neither the dossier nor the computed reference supports. */
  readonly unsupportedNumbers: ReadonlyArray<number>
  readonly kindsMet: boolean | null
  readonly compositions: ReadonlyArray<Composition & { readonly id: string }>
  readonly novelMet: boolean | null
  /** null when the step does not evolve an earlier representation. */
  readonly evolved: null | { readonly sameId: boolean; readonly idsKept: number; readonly idsBefore: number }
  readonly latencyMs: number | null
  readonly usage: Usage | null
  readonly costUsd: number | null
}

export type StepContext = {
  readonly workspace: WorkspaceView
  /** The representation produced by the step named in `expect.evolvesStep`, if any. */
  readonly evolvesFrom?: Representation | undefined
  readonly latencyMs?: number
  readonly usage?: Usage
}

const has = (text: string, needle: string) => text.toLocaleLowerCase('de').includes(needle.toLocaleLowerCase('de'))

export const scoreStep = (journey: Journey, step: Step, raw: string, context: StepContext): StepScore => {
  const reply = parseModelReply(raw)
  const patch = reply._tag === 'WithPatch' ? reply.patch : null
  const text = readableText(reply.markdown, patch)

  const patchExpectationMet = step.expect.patch === 'optional' ? reply._tag !== 'Refused'
    : step.expect.patch === 'required' ? reply._tag === 'WithPatch' : reply._tag === 'Text'
  const semanticIssues = reply._tag === 'Refused' ? [] : validateSemantics(reply.markdown, patch, context.workspace)

  const missingFacts = step.reference.facts.filter((f) => !f.allOf.every((group) => group.some((alt) => has(text, alt)))).map((f) => f.id)
  const contradictions = (step.reference.mustNot ?? []).filter((claim) => has(text, claim))
  const allowed = new Set(journey.numbers)
  const supported = (n: number) => allowed.has(n) || [...allowed].some((a) => Math.abs(a - n) < 1e-9) || (Number.isInteger(n) && n >= 0 && n <= 5)
  // Only the prose is held to the number check: a patch legitimately carries ranges, steps and layout numbers.
  const unsupportedNumbers = [...new Set(numbersIn(reply.markdown).filter((n) => !supported(n)))]

  const kinds = new Set((patch?.upsert ?? []).flatMap((rep) => leaves(rep.root).map((n) => (n.type === 'records' ? `records:${n.variant}` : n.type))))
  const kindsMet = step.expect.kindsAnyOf ? step.expect.kindsAnyOf.some((set) => set.every((k) => kinds.has(k))) : null
  const compositions = (patch?.upsert ?? []).map((rep) => ({ id: rep.id, ...describeComposition(rep) }))
  const novelMet = step.expect.novel ? compositions.some(isNovelComposition) : null

  let evolved: StepScore['evolved'] = null
  if (step.expect.evolvesStep && context.evolvesFrom && patch) {
    const before = [...objectIndex(context.evolvesFrom.root).keys()]
    const same = patch.upsert.find((rep) => rep.id === context.evolvesFrom!.id)
    const afterIds = same ? objectIndex(same.root) : new Map()
    evolved = { sameId: !!same, idsBefore: before.length, idsKept: before.filter((id) => afterIds.has(id)).length }
  }

  return {
    step: step.id,
    parsed: reply._tag === 'WithPatch' ? 'patch' : reply._tag === 'Refused' ? 'refused' : 'text',
    patchExpectationMet,
    semanticIssues,
    valid: reply._tag !== 'Refused' && patchExpectationMet && semanticIssues.length === 0,
    factsFound: step.reference.facts.length - missingFacts.length,
    factsExpected: step.reference.facts.length,
    missingFacts, contradictions, unsupportedNumbers,
    kindsMet, compositions, novelMet, evolved,
    latencyMs: context.latencyMs ?? null,
    usage: context.usage ?? null,
    costUsd: context.usage ? costOf(context.usage) : null,
  }
}

export type RunSummary = {
  readonly steps: number
  readonly validRate: number
  readonly factRate: number
  readonly contradictions: number
  readonly unsupportedNumbers: number
  readonly kindsRate: number | null
  readonly novelMet: boolean | null
  readonly continuityRate: number | null
  readonly latencyMedianMs: number | null
  readonly latencyP90Ms: number | null
  readonly inputTokens: number
  readonly outputTokens: number
  readonly costUsd: number | null
}

const quantile = (values: number[], q: number) => {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1)]!
}
const rate = (hit: number, of: number) => (of === 0 ? 0 : Number((hit / of).toFixed(3)))

export const summarise = (scores: ReadonlyArray<StepScore>): RunSummary => {
  const withKinds = scores.filter((s) => s.kindsMet !== null)
  const novel = scores.filter((s) => s.novelMet !== null)
  const evolving = scores.filter((s) => s.evolved !== null)
  const latencies = scores.flatMap((s) => (s.latencyMs === null ? [] : [s.latencyMs]))
  const costs = scores.map((s) => s.costUsd)
  return {
    steps: scores.length,
    validRate: rate(scores.filter((s) => s.valid).length, scores.length),
    factRate: rate(scores.reduce((n, s) => n + s.factsFound, 0), scores.reduce((n, s) => n + s.factsExpected, 0)),
    contradictions: scores.reduce((n, s) => n + s.contradictions.length, 0),
    unsupportedNumbers: scores.reduce((n, s) => n + s.unsupportedNumbers.length, 0),
    kindsRate: withKinds.length ? rate(withKinds.filter((s) => s.kindsMet).length, withKinds.length) : null,
    novelMet: novel.length ? novel.every((s) => s.novelMet) : null,
    continuityRate: evolving.length ? rate(evolving.reduce((n, s) => n + (s.evolved!.sameId ? s.evolved!.idsKept : 0), 0), evolving.reduce((n, s) => n + s.evolved!.idsBefore, 0)) : null,
    latencyMedianMs: quantile(latencies, 0.5),
    latencyP90Ms: quantile(latencies, 0.9),
    inputTokens: scores.reduce((n, s) => n + (s.usage?.inputTokens ?? 0), 0),
    outputTokens: scores.reduce((n, s) => n + (s.usage?.outputTokens ?? 0), 0),
    costUsd: costs.every((c) => c !== null) && costs.length ? Number(costs.reduce<number>((n, c) => n + (c ?? 0), 0).toFixed(4)) : null,
  }
}

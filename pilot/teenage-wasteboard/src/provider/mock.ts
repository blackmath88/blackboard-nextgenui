// S1·B · MockProvider: reads ONLY the packet. Intent = keyword classes over the question text; the reply is a
// template (mock-replies.json) resolved against what the board contains. No chat length, no position, no order.
import { Effect, Layer } from 'effect'
import type { Packet, Reply } from '../contract/turn.ts'
import type { Specimen } from '../contract/state.ts'
import templates from './mock-replies.json' with { type: 'json' }
import { Provider, type ProviderShape } from './service.ts'

type Board = NonNullable<Packet['board']>
type PAtom = Board['atoms'][number]
type Tpl = { readonly prose: string; readonly suggestions?: ReadonlyArray<string> }
type ViewReq = Reply['views'][number]

const T = templates
const tpl = (key: keyof typeof T.templates): Tpl => T.templates[key] as Tpl
const fill = (s: string, vars: Record<string, string | number>): string =>
  s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))
const countWord = (n: number): string => T.countWords[n] ?? String(n)
const list = (xs: ReadonlyArray<string>): string =>
  xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const norm = (s: string): string => s.replace(/\s+/g, ' ').trim().toLowerCase()
const hasWord = (text: string, phrase: string): boolean => new RegExp(`(^|[^a-z0-9])${esc(phrase)}($|[^a-z0-9])`).test(text)

export type Intent = (typeof T.intents)[number]['name'] | 'unknown'

export const classify = (question: string): Intent => {
  const q = norm(question)
  for (const intent of T.intents) {
    if (!intent.any.some((k) => hasWord(q, k))) continue
    if ('number' in intent && !new RegExp(intent.number, 'i').test(question)) continue
    return intent.name
  }
  return 'unknown'
}

// ── board lookups (by kind / role / label, never by position in the chat) ──
const byId = (b: Board, id: string | null): PAtom | undefined => (id === null ? undefined : b.atoms.find((a) => a.id === id))
const ofKind = (b: Board, kind: string): PAtom[] => b.atoms.filter((a) => a.kind === kind)
const live = (a: PAtom): boolean => a.status !== 'superseded' && a.status !== 'rejected'
const isScore = (b: Board, q: PAtom): boolean => q.kind === 'quantity' && q.dependsOn.some((d) => byId(b, d)?.kind === 'criterion')
const viewOf = (b: Board, specimen: Specimen): Board['views'][number] | undefined => b.views.find((v) => v.specimen === specimen)
const view = (b: Board, specimen: Specimen, refs: ReadonlyArray<string>): ViewReq => ({
  specimen, refs: refs.slice(0, 24), target: viewOf(b, specimen)?.id ?? null,
})
const viewMode = (v: ViewReq): Reply['mode'] => (v.target === null ? 'new_view' : 'update')

// The option the question is about: a human focus on an option wins, then the open preview, then the selection.
const subjectOption = (b: Board): PAtom | undefined =>
  b.focus.map((id) => byId(b, id)).find((a) => a?.kind === 'entity') ?? byId(b, b.scenario?.selected ?? null) ?? byId(b, b.accepted.selected)
const mentionedEntity = (b: Board, question: string): PAtom | undefined =>
  ofKind(b, 'entity').find((e) => hasWord(norm(question), norm(e.label)))
const mentionedTask = (b: Board, question: string): PAtom | undefined =>
  graphTasks(b).find((t) => hasWord(norm(question), norm(t.label)))

// Schedule tasks = tasks in the dependency graph (or with a duration measure); project to-dos stand alone.
const graphTasks = (b: Board): PAtom[] => {
  const tasks = ofKind(b, 'task')
  return tasks.filter((t) => t.dependsOn.length > 0 || t.measure !== null || tasks.some((x) => x.dependsOn.includes(t.id)))
}
// Schedule tasks in dependency order (stable by data order among ready tasks).
const chain = (b: Board): PAtom[] => {
  const tasks = graphTasks(b), out: PAtom[] = [], done = new Set<string>()
  while (out.length < tasks.length) {
    const next = tasks.find((t) => !done.has(t.id) && t.dependsOn.every((d) => done.has(d) || !tasks.some((x) => x.id === d)))
    if (!next) break
    out.push(next), done.add(next.id)
  }
  return out
}
// A dependency sink with a predecessor: nothing depends on it.
const sink = (b: Board): PAtom | undefined => {
  const tasks = graphTasks(b)
  return chain(b).reverse().find((t) => t.dependsOn.length > 0 && !tasks.some((x) => x.dependsOn.includes(t.id)))
}

const reply = (packet: Packet, mode: Reply['mode'], prose: string, extra: Partial<Reply> = {}): Reply => ({
  reply: prose, mode, views: [], factProposals: [], proposals: [], projectDraft: null, suggestions: [],
  requestId: packet.requestId, basis: { revision: packet.board?.revision ?? null }, ...extra,
})
const clarify = (packet: Packet, t: Tpl, vars: Record<string, string | number> = {}): Reply =>
  reply(packet, 'clarify', fill(t.prose, vars), { suggestions: (t.suggestions ?? []).map((s) => fill(s, vars)) })

// ── intents ──
const options = (p: Packet, b: Board): Reply => {
  const entities = ofKind(b, 'entity'), criteria = ofKind(b, 'criterion')
  const scores = b.atoms.filter((a) => isScore(b, a) && live(a) && entities.some((e) => e.id === a.subject))
  if (entities.length < 2 || criteria.length < 1 || scores.length === 0) return clarify(p, tpl('options.none'))
  const v = view(b, 'comparison', [...entities, ...criteria, ...scores].map((a) => a.id))
  const t = tpl('options')
  return reply(p, viewMode(v), fill(t.prose, {
    entityCountWord: countWord(entities.length), entityList: list(entities.map((e) => e.label)), criterionList: list(criteria.map((c) => c.label)),
  }), { views: [v], suggestions: [...(t.suggestions ?? [])] })
}

const against = (p: Packet, b: Board): Reply => {
  // An option named in the question wins over focus/preview/selection (the reply follows the packet's content).
  const subject = mentionedEntity(b, p.question) ?? subjectOption(b)
  if (!subject) return clarify(p, tpl('against.noSubject'))
  const claims = ofKind(b, 'claim').filter((c) => c.subject === subject.id && live(c))
  if (claims.length === 0) return clarify(p, tpl('against.noSubject'))
  const a = claims.find((c) => c.dependsOn.some((d) => { const o = byId(b, d); return o?.kind === 'claim' && o.subject === subject.id && o.source !== c.source }))
  const other = a ? byId(b, a.dependsOn[0] ?? null) : undefined
  const vars = { subject: subject.label, claimCountWord: countWord(claims.length) }
  if (!a || !other) {
    const v = view(b, 'summary', claims.map((c) => c.id))
    return reply(p, viewMode(v), fill(tpl('against.noConflict').prose, vars), { views: [v] })
  }
  const v = view(b, 'evidence', claims.map((c) => c.id))
  const t = tpl('against')
  return reply(p, viewMode(v), fill(t.prose, { ...vars, sourceA: a.source ?? '', sourceB: other.source ?? '', textA: a.label, textB: other.label }), {
    views: [v], suggestions: [...(t.suggestions ?? [])],
  })
}

const scheduleRefs = (b: Board, selected: PAtom): string[] => {
  const tasks = chain(b)
  const measures = new Set(tasks.map((t) => t.measure).filter((m): m is string => m !== null))
  const durations = b.atoms.filter((q) => q.kind === 'quantity' && live(q) && q.status !== 'proposed' &&
    (tasks.some((t) => t.id === q.subject) || (q.subject === selected.id && q.measure !== null && measures.has(q.measure))))
  return [...tasks, ...durations, ...ofKind(b, 'event')].map((a) => a.id)
}

const schedule = (p: Packet, b: Board): Reply => {
  const selected = byId(b, b.accepted.selected)
  if (!selected || graphTasks(b).length === 0) return clarify(p, tpl('schedule.noSelection'))
  const v = view(b, 'timeline', scheduleRefs(b, selected))
  const t = tpl('schedule')
  return reply(p, viewMode(v), fill(t.prose, { subject: selected.label, taskChain: chain(b).map((x) => x.label).join(' → ') }), {
    views: [v], suggestions: [...(t.suggestions ?? [])],
  })
}

const compensate = (p: Packet, b: Board): Reply => {
  const selected = byId(b, b.accepted.selected)
  const last = sink(b)
  const beforeLast = byId(b, last?.dependsOn[0] ?? null)
  const roles: Record<string, PAtom | undefined> = { sink: last, beforeSink: beforeLast }
  const proposals: Reply['proposals'][number][] = []
  for (const spec of T.templates.proposals) {
    const task = roles[spec.role]
    const before = byId(b, task?.dependsOn[0] ?? null)
    if (task && before) proposals.push({ effect: 'start', label: fill(spec.label, { task: task.label, before: before.label }), task: task.id, deltaWeeks: spec.deltaWeeks })
  }
  if (!selected || proposals.length === 0) return clarify(p, tpl('compensate.none'))
  const lastHuman = b.recentHuman.at(-1)
  const t = tpl(lastHuman ? 'compensate.after' : 'compensate')
  const existing = viewOf(b, 'decisions')
  const refs = [...(existing?.refs ?? []), ...proposals.map((_, i) => `p#${i}`)]
  return reply(p, 'proposal', fill(t.prose, { lastHuman: lastHuman ?? '', proposalList: list(proposals.map((x) => x.label)) }), {
    proposals, views: [view(b, 'decisions', refs)], suggestions: [...(t.suggestions ?? [])],
  })
}

const plan = (p: Packet, b: Board): Reply => {
  const selected = byId(b, b.accepted.selected)
  if (!selected) return clarify(p, tpl('plan.none'))
  const pt = T.templates.planTitles
  const disputed = ofKind(b, 'claim').filter((c) => c.subject === selected.id && live(c) && c.dependsOn.some((d) => byId(b, d)?.kind === 'claim'))
  const titles = [
    ...pt.lead.map((s) => fill(s, { subject: selected.label })),
    ...chain(b).map((t) => fill(pt.perTask, { task: t.label })),
    ...disputed.slice(0, 1).map((c) => fill(pt.perDispute, { text: c.label })),
    ...pt.tail,
  ].slice(0, 12).map((s) => s.slice(0, 120))
  const t = tpl('plan')
  const v = view(b, 'tasks', titles.map((_, i) => `t#${i}`))
  return reply(p, viewMode(v), fill(t.prose, { titleCountWord: countWord(titles.length), subject: selected.label }), {
    projectDraft: { subject: selected.id, titles }, views: [v],
  })
}

const reconsider = (p: Packet, b: Board): Reply => {
  const target = mentionedEntity(b, p.question)
  if (!target) return clarify(p, tpl('reconsider.unknown'))
  const selected = byId(b, b.accepted.selected)
  if (!selected) return reply(p, 'prose', fill(tpl('reconsider.noSelection').prose, { target: target.label }))
  if (selected.id === target.id) return reply(p, 'prose', fill(tpl('reconsider.same').prose, { target: target.label }))
  const pair = [selected, target]
  const criteria = ofKind(b, 'criterion')
  const scores = b.atoms.filter((a) => isScore(b, a) && live(a) && pair.some((e) => e.id === a.subject))
  const t = tpl('reconsider')
  const vars = { target: target.label, subject: selected.label }
  const views = criteria.length > 0 && scores.length > 0 ? [view(b, 'comparison', [...pair, ...criteria, ...scores].map((a) => a.id))] : []
  return reply(p, views[0] ? viewMode(views[0]) : 'prose', fill(t.prose, vars), { views, suggestions: (t.suggestions ?? []).map((s) => fill(s, vars)) })
}

const report = (p: Packet, b: Board): Reply => {
  const rt = T.templates.report
  const task = mentionedTask(b, p.question)
  const spec = T.intents.find((i) => i.name === 'report')
  const num = spec && 'number' in spec ? new RegExp(spec.number, 'i').exec(p.question) : null
  if (!task || !num) return clarify(p, tpl('report.unknown'))
  const selected = byId(b, b.accepted.selected)
  // A task whose duration comes from the selected option reports on that option's measure; otherwise on the task.
  const subject = task.measure !== null ? selected : task
  if (!subject) return clarify(p, tpl('report.unknown'))
  const measure = task.measure ?? T.durationMeasure
  const old = b.atoms.find((q) => q.kind === 'quantity' && q.subject === subject.id && q.measure === measure && q.status === 'accepted')
  const unit = old?.unit ?? 'weeks'
  const value = Number(num[1])
  // Quote copied verbatim from the question: the span from the task mention to the number + unit.
  const titleAt = norm(p.question).indexOf(norm(task.label)) >= 0 ? p.question.toLowerCase().indexOf(task.label.toLowerCase()) : -1
  const numEnd = num.index + num[0].length
  const quote = (titleAt >= 0 && titleAt < num.index ? p.question.slice(titleAt, numEnd) : num[0]).trim()
  const vendorish = rt.vendorWords.some((w) => hasWord(norm(p.question), w))
  const source = !vendorish ? rt.sourceUser : selected ? fill(rt.sourceVendor, { subject: selected.label }) : rt.sourceVendorless
  const vars = { task: task.label, value, unit, source, oldValue: old?.value ?? '?' }
  return reply(p, 'proposal', fill(rt.prose, vars), {
    factProposals: [{
      kind: 'quantity', subject: subject.id, point: fill(rt.point, vars).slice(0, 120), text: fill(rt.text, vars).slice(0, 240), quote,
      sourceWho: source.slice(0, 80), supersedes: old?.id ?? null, measure, value, unit,
    }],
    proposals: [{ effect: 'duration', label: fill(rt.proposal, vars).slice(0, 120), task: task.id, basedOn: 'f#0' }],
    views: [view(b, 'decisions', [...(viewOf(b, 'decisions')?.refs ?? []), 'p#0'])],
  })
}

const selection = (p: Packet, b: Board): Reply => {
  const selected = byId(b, b.accepted.selected)
  if (!selected) return reply(p, 'prose', tpl('selection.none').prose)
  const t = b.scenario ? tpl('selection.scenario') : tpl('selection')
  return reply(p, 'prose', fill(t.prose, { subject: selected.label, scenario: b.scenario?.label ?? '' }))
}

const HANDLERS: Record<string, (p: Packet, b: Board) => Reply> = {
  options, against, schedule, compensate, plan, reconsider, report, selection,
}

export const mockReply = (packet: Packet): Reply => {
  const intent = classify(packet.question)
  const handler = HANDLERS[intent]
  if (!handler) return clarify(packet, tpl('unknown'))
  if (!packet.board) return clarify(packet, tpl('sharingOff'))
  return handler(packet, packet.board)
}

export const MockProvider: ProviderShape = { reply: (packet) => Effect.succeed(mockReply(packet)) }
export const mockLayer = Layer.succeed(Provider, MockProvider)

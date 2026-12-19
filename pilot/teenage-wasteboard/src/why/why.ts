// Host-computed why per view (CONTRACT §6, PRIOR-ART §5). Built only from events and atoms by host templates.
// It never reads reply prose: model-authored event notes are ignored, claim quotes are cited by message, not shown.
import type { Atom, Id } from '../contract/atoms.ts'
import type { Event, Specimen, State, View } from '../contract/state.ts'
import { formatDay, formatMargin } from '../compute/dates.ts'
import { assumptionValue, atomsOf, byId, effective, scenarioOnlyIds } from '../compute/layer.ts'
import { coveredScores, isScheduleTask } from '../compute/legal.ts'
import { isSchedule, schedule } from '../compute/schedule.ts'
import { scores, weights } from '../compute/score.ts'
import { taskStatusOf, taskStatusText } from '../compute/status.ts'

export interface Line {
  readonly text: string
  readonly cites: ReadonlyArray<string> // atom ids and event ids
  readonly fromMessage?: string
}
export interface Why { readonly shown: ReadonlyArray<Line>; readonly notShown: ReadonlyArray<Line> }

type A<K extends Atom['_tag']> = Extract<Atom, { _tag: K }>
const MAX_PER_KIND = 8
const NOT_RECORDED = 'not recorded'

const line = (text: string, cites: ReadonlyArray<string>, fromMessage?: string | null): Line =>
  fromMessage ? { text, cites, fromMessage } : { text, cites }

export const labelOf = (state: State, id: string | null | undefined): string => {
  const a = id ? state.atoms[id] : undefined
  if (!a) return id ? `${id} (${NOT_RECORDED})` : NOT_RECORDED
  switch (a._tag) {
    case 'task': return a.title
    case 'claim': return `${labelOf(state, a.subject)} · ${a.point}`
    case 'quantity': return `${labelOf(state, a.subject)} · ${a.criterion ? labelOf(state, a.criterion) : a.measure}`
    case 'relation': return `${labelOf(state, a.from)} ${a.type} ${labelOf(state, a.to)}`
    default: return a.label
  }
}

const KIND_WORD: Record<Atom['_tag'], string> = {
  entity: 'Option', criterion: 'Criterion', claim: 'Claim', quantity: 'Figure', task: 'Task', relation: 'Link',
  assumption: 'Assumption', decision: 'Decision', event: 'Date',
}
const KIND_PLURAL: Record<Atom['_tag'], string> = {
  entity: 'options', criterion: 'criteria', claim: 'claims', quantity: 'figures', task: 'tasks', relation: 'links',
  assumption: 'assumptions', decision: 'decisions', event: 'dates',
}

const sourceText = (s: A<'claim'>['source']): string =>
  `source: ${s.who} (${s.kind})${s.reportedBy === 'system' ? '' : `, reported by ${s.reportedBy === 'human' ? 'you' : 'the model'}`}`

const statusText = (status: string): string =>
  status === 'accepted' ? '' : status === 'proposed' ? ' · proposed, not accepted' : ` · ${status}`

const signed = (n: number): string => (n > 0 ? `+${n}` : `${n}`)

const consequenceText = (state: State, d: A<'decision'>): string => {
  const c = d.consequence
  if (!c) return 'consequence not recorded'
  if (c.effect === 'start') return `${labelOf(state, c.task)} start ${c.deltaWeeks === null ? NOT_RECORDED : `${signed(c.deltaWeeks)} wks`}`
  const q = c.basedOn ? state.atoms[c.basedOn] : undefined
  return `${labelOf(state, c.task)} duration from ${q?._tag === 'quantity' ? `${q.value} ${q.unit} (${q.source.who})` : NOT_RECORDED}`
}

/** One host-written line per projected fact, with its source (or "not recorded"). */
const factLine = (state: State, a: Atom): Line => {
  switch (a._tag) {
    case 'quantity':
      return line(`${KIND_WORD.quantity} ${labelOf(state, a.id)}: ${a.value} ${a.unit} — ${sourceText(a.source)}${statusText(a.status)}` +
        (a.quote !== null ? `; quote verified in message ${a.source.fromMessage ?? NOT_RECORDED}` : ''), [a.id], a.source.fromMessage)
    case 'claim':
      return line(`${KIND_WORD.claim} on ${labelOf(state, a.subject)} (${a.point}): ${a.text} — ${sourceText(a.source)}${statusText(a.status)}` +
        (a.contradicts ? `; contradicts ${a.contradicts}` : '') +
        (a.quote !== null ? `; quote verified in message ${a.source.fromMessage ?? NOT_RECORDED}` : ''),
        a.contradicts ? [a.id, a.contradicts] : [a.id], a.source.fromMessage)
    case 'event':
      return line(`${KIND_WORD.event} ${a.label}: ${formatDay(a.date)} ${a.date.slice(0, 4)} — ${sourceText(a.source)}`, [a.id], a.source.fromMessage)
    case 'decision':
      return line(`${KIND_WORD.decision} ${a.label}: ${consequenceText(state, a)}${state.accepted.decisions.includes(a.id) ? ' · accepted' : statusText(a.status)}`,
        [a.id, ...(a.consequence?.basedOn ? [a.consequence.basedOn] : [])], a.fromMessage)
    case 'assumption': {
      const human = state.accepted.assumptions[a.id]
      return line(`${KIND_WORD.assumption} ${a.label}: ${human ?? a.proposed} ${a.unit} — ${human === undefined ? 'default, not set by you' : 'set by you'}`, [a.id])
    }
    case 'task':
      return line(`${KIND_WORD.task} ${a.title} · ${taskStatusText(taskStatusOf(state, a))} — source ${NOT_RECORDED}`, [a.id])
    default:
      return line(`${KIND_WORD[a._tag]} ${labelOf(state, a.id)} — source ${NOT_RECORDED}`, [a.id])
  }
}

const EVENT_WORD: Partial<Record<Event['type'], string>> = {
  'selected': 'You selected', 'assumption-set': 'You set', 'decision-accepted': 'You accepted',
  'decision-withdrawn': 'You withdrew', 'fact-accepted': 'You accepted the fact', 'fact-rejected': 'You rejected the fact',
  'task-moved': 'You moved', 'project-adopted': 'You adopted the project', 'scenario-opened': 'You opened the scenario',
  'scenario-discarded': 'You discarded the scenario', 'scenario-adopted': 'You adopted the scenario', 'undo': 'You undid',
}

/** Atoms the view projects: its refs plus what it derives from them (scores, bindings, lags). */
const projected = (state: State, view: View): Set<string> => {
  const set = new Set<string>(view.refs)
  for (const q of coveredScores(state, view.refs)) set.add(q.id)
  if (view.specimen === 'timeline') {
    const s = schedule(state, 'accepted')
    if (isSchedule(s)) for (const t of s.tasks) if (set.has(t.id)) { set.add(t.quantity); t.lagFrom.forEach((x) => set.add(x)) }
  }
  return set
}

/** Atoms whose change the view reflects (for human events): projected + subjects + weights / selection. */
const relevant = (state: State, view: View, shown: Set<string>): Set<string> => {
  const set = new Set(shown)
  for (const id of shown) {
    const a = state.atoms[id]
    if (!a) continue
    if ('subject' in a && a.subject) set.add(a.subject)
    if (a._tag === 'quantity' && a.criterion) set.add(a.criterion)
    if (a._tag === 'decision' && a.consequence) set.add(a.consequence.task)
  }
  for (const a of atomsOf(state, 'assumption')) if (a.subject && set.has(a.subject)) set.add(a.id)
  for (const d of atomsOf(state, 'decision')) if (d.consequence && set.has(d.consequence.task)) set.add(d.id)
  if (view.specimen === 'timeline' || view.specimen === 'comparison') for (const e of atomsOf(state, 'entity')) set.add(e.id)
  return set
}

/** Kinds this specimen could project (candidates for "not shown"). */
const candidates = (state: State, view: View): Atom[] => {
  const all = Object.values(state.atoms)
  const pick: Record<Specimen, (a: Atom) => boolean> = {
    comparison: (a) => a._tag === 'entity' || a._tag === 'criterion' || (a._tag === 'quantity' && a.measure === 'score' && a.criterion !== null),
    evidence: (a) => a._tag === 'claim',
    timeline: (a) => (a._tag === 'task' && isScheduleTask(state, a)) || (a._tag === 'decision' && a.consequence !== null) ||
      (a._tag === 'quantity' && state.atoms[a.subject]?._tag === 'task'),
    decisions: (a) => a._tag === 'decision',
    tasks: (a) => a._tag === 'task' && !isScheduleTask(state, a),
    summary: (a) => view.refs.some((r) => state.atoms[r]?._tag === a._tag),
  }
  return all.filter(pick[view.specimen]).sort((x, y) => byId(x.id, y.id))
}

const omitReason = (state: State, a: Atom, scenarioOnly: ReadonlySet<string>): string => {
  if (scenarioOnly.has(a.id)) {
    const sc = state.scenarios.find((s) => s.tasks.includes(a.id) || s.patch.decisions.includes(a.id))
    return `outside the accepted plan: belongs to the scenario preview${sc ? ` "${sc.label}"` : ''}`
  }
  const status = 'status' in a ? a.status : null
  if (a._tag === 'decision' && state.accepted.decisions.includes(a.id)) return 'not referenced by this view'
  if (status === 'superseded') {
    const by = Object.values(state.atoms).find((x) => x._tag === 'quantity' && x.supersedes === a.id)
    return by ? `superseded by ${by.id}` : 'superseded'
  }
  if (status === 'proposed') return 'proposed only, not accepted'
  if (status === 'rejected') return 'rejected'
  return 'not referenced by this view'
}

/** The accepted score quantities and weight assumptions a score computation reads. */
const scoreInputs = (state: State, entity: Id, criteria: ReadonlyArray<Id>): { quantities: Id[]; weights: Id[] } => ({
  quantities: atomsOf(state, 'quantity')
    .filter((q) => q.subject === entity && q.measure === 'score' && q.criterion !== null && q.status === 'accepted' && criteria.includes(q.criterion))
    .map((q) => q.id),
  weights: atomsOf(state, 'assumption').filter((a) => a.subject !== null && criteria.includes(a.subject)).map((a) => a.id),
})

/** Score inputs the comparison does not display: listed under notShown so the shown score is fully accounted for. */
const scoreInputsNotShown = (state: State, view: View, shown: Set<string>): Line[] => {
  if (view.specimen !== 'comparison') return []
  const covered = coveredScores(state, view.refs)
  const ents = new Set(covered.map((q) => q.subject))
  const out: Line[] = []
  for (const sc of scores(state).filter((x) => ents.has(x.entity))) {
    const { quantities } = scoreInputs(state, sc.entity, sc.criteria)
    for (const q of quantities.filter((id) => !shown.has(id))) {
      const a = state.atoms[q] as A<'quantity'>
      out.push(line(`${KIND_WORD.quantity} ${labelOf(state, q)}: ${a.value} ${a.unit} — counted in the score ${sc.value} shown for ${labelOf(state, sc.entity)}, not displayed in this view`, [q, sc.entity, ...(a.criterion ? [a.criterion] : [])]))
    }
  }
  return out
}

const derivedLines = (state: State, view: View, shown: Set<string>): Line[] => {
  const out: Line[] = []
  if (view.specimen === 'comparison') {
    const covered = coveredScores(state, view.refs)
    const ents = new Set(covered.map((q) => q.subject))
    const shownScores = scores(state).filter((x) => ents.has(x.entity))
    // Weights are inputs of every shown score: list one per criterion any shown score uses (in view or not).
    const inView = new Set(covered.map((q) => q.criterion).filter((c): c is Id => c !== null))
    const used = [...new Set(shownScores.flatMap((x) => x.criteria))].sort(byId)
    const w = weights(state)
    const eff = effective(state, 'accepted')
    for (const c of used) {
      const a = atomsOf(state, 'assumption').find((x) => x.subject === c)
      const where = inView.has(c) ? '' : ' (criterion not in this view)'
      out.push(a
        ? line(`Weight ${labelOf(state, c)} ×${assumptionValue(eff, a)}${where} — ${state.accepted.assumptions[a.id] === undefined ? 'default, not set by you' : 'set by you'}`, [a.id, c])
        : line(`Weight ${labelOf(state, c)}: ${NOT_RECORDED} (counted as ×${w[c] ?? 1})${where}`, [c]))
    }
    for (const sc of shownScores) {
      const inputs = scoreInputs(state, sc.entity, sc.criteria)
      const outside = sc.criteria.filter((c) => !inView.has(c))
      out.push(line(`Score ${labelOf(state, sc.entity)} ${sc.value} = 20 × weighted mean of ${sc.criteria.length} criterion scores` +
        (outside.length ? ` (${outside.length} of them not in this view: ${outside.map((c) => labelOf(state, c)).join(', ')})` : ''),
        [sc.entity, ...inputs.quantities, ...inputs.weights, ...sc.criteria]))
      for (const c of inView) if (!sc.criteria.includes(c)) out.push(line(`${labelOf(state, sc.entity)} · ${labelOf(state, c)}: score ${NOT_RECORDED}`, [sc.entity, c]))
    }
  }
  if (view.specimen === 'timeline') {
    const s = schedule(state, 'accepted')
    if (!isSchedule(s)) out.push(line(`Schedule not computed: ${s.undefined}`, view.refs))
    else {
      const ev = atomsOf(state, 'event')
      const startE = ev.find((e) => e.role === 'start')
      const deadE = ev.find((e) => e.role === 'deadline')
      for (const t of s.tasks.filter((x) => shown.has(x.id))) {
        const q = state.atoms[t.quantity]
        out.push(line(`${labelOf(state, t.id)}: weeks ${t.startWeek}–${t.endWeek}, ${t.durationWeeks} wks from ${q?._tag === 'quantity' ? `${q.source.who}${statusText(q.status)}` : NOT_RECORDED}` +
          (t.lagWeeks !== 0 ? `, start ${signed(t.lagWeeks)} wks (${t.lagFrom.map((x) => labelOf(state, x)).join(', ')})` : ''), [t.id, t.quantity, ...t.lagFrom]))
      }
      out.push(line(`Launch ${formatDay(s.launch.date)} — ${formatMargin(s.marginDays)} against ${deadE ? deadE.label : 'the deadline'} ${formatDay(s.deadline)}; counted from ${formatDay(s.start)}`,
        [...(startE ? [startE.id] : []), ...(deadE ? [deadE.id] : []), ...s.critical]))
      const sc = state.scenarios[0]
      if (sc) {
        const p = schedule(state, { scenario: sc })
        out.push(line(isSchedule(p)
          ? `Preview beside it (${sc.label}): launch ${formatDay(p.launch.date)} — ${formatMargin(p.marginDays)}; the accepted dates above are unchanged`
          : `Preview beside it (${sc.label}): not computed — ${p.undefined}`, [sc.id]))
      }
    }
  }
  return out
}

export const why = (state: State, viewId: string): Why => {
  const view = state.views.find((v) => v.id === viewId)
  if (!view) return { shown: [line(`View ${viewId}: ${NOT_RECORDED}`, [])], notShown: [] }
  const shownLines: Line[] = []

  // 1 · placement: the event that placed the view and the message it answered
  const placing = state.events.filter((e) => (e.type === 'view-placed' || e.type === 'view-updated') && e.subjects.includes(view.id))
  const first = placing.find((e) => e.type === 'view-placed') ?? placing[0]
  const last = placing[placing.length - 1]
  if (!first) shownLines.push(line(`Placed as ${view.specimen}: placing event ${NOT_RECORDED}`, [view.id]))
  else {
    const who = (e: Event) => (e.actor === 'model' ? 'the reply' : e.actor === 'human' ? 'you' : 'the host')
    shownLines.push(line(`Placed as ${view.specimen} by ${who(first)} (event ${first.id}) answering message ${first.fromMessage ?? NOT_RECORDED}` +
      (view.bornIn ? `; reply message ${view.bornIn}` : ''), [first.id], first.fromMessage))
    if (last && last !== first) shownLines.push(line(`Last updated by ${who(last)} (event ${last.id}) answering message ${last.fromMessage ?? NOT_RECORDED}; view revision ${view.revision}`, [last.id], last.fromMessage))
  }

  // 2 · facts it projects, with sources
  const shown = projected(state, view)
  const byKind = new Map<Atom['_tag'], Atom[]>()
  for (const id of [...shown].sort(byId)) {
    const a = state.atoms[id]
    if (a) byKind.set(a._tag, [...(byKind.get(a._tag) ?? []), a])
    else shownLines.push(line(`Ref ${id}: ${NOT_RECORDED}`, [id]))
  }
  for (const [kind, list] of byKind) {
    for (const a of list.slice(0, MAX_PER_KIND)) shownLines.push(factLine(state, a))
    if (list.length > MAX_PER_KIND) shownLines.push(line(`and ${list.length - MAX_PER_KIND} more ${KIND_PLURAL[kind]}`, list.slice(MAX_PER_KIND).map((a) => a.id)))
  }

  // 3 · derived values the host computed for this specimen
  shownLines.push(...derivedLines(state, view, shown))

  // 4 · human events it reflects (host-written notes only; model notes are never read)
  const rel = relevant(state, view, shown)
  for (const e of state.events) {
    const word = EVENT_WORD[e.type]
    if (e.actor !== 'human' || !word || !e.subjects.some((s) => rel.has(s))) continue
    const subjects = e.subjects.map((s) => labelOf(state, s)).join(', ')
    shownLines.push(line(`${word} ${subjects}${e.note ? ` — ${e.note}` : ''} (event ${e.id})`, [e.id, ...e.subjects], e.fromMessage))
  }

  // 5 · not shown: atoms of a kind legal for this specimen that the view omits, with the reason
  const scenarioOnly = scenarioOnlyIds(state)
  const notShown: Line[] = scoreInputsNotShown(state, view, shown)
  const listed = new Set(notShown.flatMap((l) => l.cites.slice(0, 1)))
  const omitted = candidates(state, view).filter((a) => !shown.has(a.id) && !listed.has(a.id))
  const omittedByKind = new Map<Atom['_tag'], Atom[]>()
  for (const a of omitted) omittedByKind.set(a._tag, [...(omittedByKind.get(a._tag) ?? []), a])
  for (const [kind, list] of omittedByKind) {
    for (const a of list.slice(0, MAX_PER_KIND)) notShown.push(line(`${KIND_WORD[a._tag]} ${labelOf(state, a.id)}: ${omitReason(state, a, scenarioOnly)}`, [a.id]))
    if (list.length > MAX_PER_KIND) notShown.push(line(`and ${list.length - MAX_PER_KIND} more ${KIND_PLURAL[kind]} not shown`, list.slice(MAX_PER_KIND).map((a) => a.id)))
  }
  return { shown: shownLines, notShown }
}

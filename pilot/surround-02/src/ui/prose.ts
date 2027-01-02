import { html, type TemplateResult } from 'lit-html'
import { mondayOf, short, workdays } from '../core/calendar.ts'
import type { FigureKind, State } from '../core/journal.ts'
import { taskOf } from '../core/model.ts'
import { capacity, cycles, forecast, options } from '../core/schedule.ts'

export type LinkTarget = {
  readonly kind: 'task' | 'trace' | 'run' | 'defect' | 'decision'
  readonly id: string
  readonly label: string
}

/**
 * Renders prose with `[[kind:id|label]]` links and `**strong**`. Nothing else is markup.
 */
export const renderProse = (
  source: string,
  onLink: (target: LinkTarget) => void,
  onHoverTask: (taskId: string | null) => void,
  selectedTask: string | null,
  hoveredTask: string | null,
): TemplateResult => {
  // The underline already sets a link apart, so its quotation marks go.
  const text = source.replace(/«(\[\[[^\]]+\]\])»/g, '$1')
  const parts: Array<string | TemplateResult> = []
  const re = /\[\[(task|trace|run|defect|decision):([^|\]]+)\|([^\]]+)\]\]|\*\*([^*]+)\*\*/g
  let last = 0
  let match: RegExpExecArray | null
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index))
    if (match[1] && match[2] && match[3]) {
      const kind = match[1] as LinkTarget['kind']
      const id = match[2]
      const label = match[3]
      const isTask = kind === 'task'
      const active = isTask && (selectedTask === id || hoveredTask === id)
      parts.push(html`<a
        href="#${kind}-${id}"
        class="prose-link ${active ? 'is-highlighted' : ''}"
        data-task=${isTask ? id : ''}
        @click=${(e: Event) => { e.preventDefault(); onLink({ kind, id, label }) }}
        @mouseenter=${() => { if (isTask) onHoverTask(id) }}
        @mouseleave=${() => { if (isTask) onHoverTask(null) }}
      >${label}</a>`)
    } else if (match[4]) {
      parts.push(html`<strong>${match[4]}</strong>`)
    }
    last = re.lastIndex
  }
  if (last < text.length) parts.push(text.slice(last))
  return html`${parts}`
}

/** One short key fact for compact panels and inline conversation references. */
export const figureKeyFact = (state: State, kind: FigureKind): string => {
  const f = forecast(state.draft)
  switch (kind) {
    case 'plan': {
      if (f.end === null) {
        if (f.problems.some((p) => p.kind === 'cycle')) return 'Abhängigkeiten im Kreis'
        if (f.problems.some((p) => p.kind === 'estimate')) return 'Schätzung fehlt'
        if (f.problems.some((p) => p.kind === 'out-of-scope')) return 'Abhängigkeit ausserhalb Umfang'
        return 'Kein Termin berechenbar'
      }
      if (f.slack === null) return `Ende ${short(f.end)}`
      if (f.slack < 0) return `${workdays(f.slack)} zu spät (${short(f.end)})`
      if (f.slack === 0) return `Fertig ${short(f.end)}, kein Puffer`
      return `${workdays(f.slack)} Puffer bis ${short(state.draft.milestone!.date)}`
    }
    case 'graph': {
      const cyc = cycles(state.draft)
      if (cyc.length) return 'Abhängigkeiten im Kreis'
      const missing = state.draft.tasks.filter((t) => t.days === null && t.scope === 'release').length
      if (missing) return `${missing} ohne Schätzung`
      return `${f.critical.length} Aufgaben auf der kritischen Kette`
    }
    case 'capacity': {
      const week = mondayOf(state.seed.today)
      const loads = capacity(state.draft, week)
      const over = loads.filter((l) => l.over > 0)
      const clashes = loads.reduce((n, l) => n + l.clashes.length, 0)
      if (over.length) return `${over.map((l) => `${l.who}: ${workdays(l.over)} zu viel`).join(', ')}`
      if (clashes) return `${clashes} ${clashes === 1 ? 'Überschneidung' : 'Überschneidungen'}`
      return `Woche ab ${short(week)} im Rahmen`
    }
    case 'sequence': {
      const tr = state.evidence.traces.find((t) => t.id === state.figures.find((x) => x.kind === 'sequence')?.focus.trace) ?? state.evidence.traces.at(-1)
      if (!tr) return 'Keine Protokolle'
      return `${tr.id}: ${tr.assertion.actual} statt ${tr.assertion.expected}`
    }
    case 'tests': {
      const latest = state.evidence.runs.at(-1)
      if (!latest) return 'Keine Testläufe'
      const fail = latest.cells.filter((c) => c.result === 'fail').length
      const notRun = latest.cells.filter((c) => c.result === 'not-run').length
      return `${latest.build}: ${fail} fehlgeschlagen, ${notRun} nicht ausgeführt`
    }
    case 'options': {
      if (f.slack !== null && f.slack >= 0) return 'Termin hält, nichts zu entscheiden'
      const opts = options(state.draft)
      if (!opts.length) return 'Keine offenen Optionen'
      return `${opts.length} ${opts.length === 1 ? 'Möglichkeit' : 'Möglichkeiten'} zur Wahl`
    }
    case 'update': {
      return state.message ? 'Entwurf bereit, nicht gesendet' : 'Noch kein Entwurf'
    }
  }
}

export const taskName = (state: State, id: string): string => taskOf(state.draft, id)?.name ?? id

import { html, type TemplateResult } from 'lit-html'
import { addDays, mondayOf, short, workdays } from '../../core/calendar.ts'
import type { State } from '../../core/journal.ts'
import { taskOf, type Op } from '../../core/model.ts'
import { capacity, forecast, type Load } from '../../core/schedule.ts'
import { iconChevronLeft, iconChevronRight } from '../icons.ts'
import type { UiState } from '../ui-state.ts'

export interface CapacityCallbacks {
  readonly onSelectTask: (taskId: string | null) => void
  readonly onHoverTask: (taskId: string | null) => void
  readonly onCommitEdit: (op: Op, announceText?: string) => void
  readonly onChangeWeek: (weekMonday: string) => void
}

/** The week the view points at. A new answer moves it, so the focus goes before what was last paged to. */
export const weekOf = (state: State, ui: UiState): string =>
  state.figures.find((f) => f.kind === 'capacity')?.focus.week ?? ui.capacityWeek ?? mondayOf(state.seed.today)

export const capacityKeySentence = (state: State, week: string): { text: string; isLate: boolean } => {
  const loads = capacity(state.draft, week)
  const over = loads.filter((l) => l.over > 0)
  const clashes = loads.flatMap((l) => l.clashes.map((c) => ({ who: l.who, ...c })))
  if (over.length > 0) {
    return {
      text: `Zu viel in der Woche ab ${short(week)}: ${over.map((l) => `${l.who}, ${workdays(l.over)}`).join('; ')}.`,
      isLate: true,
    }
  }
  if (clashes.length > 0) {
    return {
      text: `${clashes.length} ${clashes.length === 1 ? 'Überschneidung' : 'Überschneidungen'} in der Woche ab ${short(week)} (${clashes.map((c) => `${c.who} ${short(c.date)}`).join(', ')}).`,
      isLate: true,
    }
  }
  return { text: `Woche ab ${short(week)}: alle im verfügbaren Rahmen.`, isLate: false }
}

export const renderCapacityInstrument = (
  state: State,
  ui: UiState,
  cb: CapacityCallbacks,
): TemplateResult => {
  const focus = state.figures.find((f) => f.kind === 'capacity')?.focus
  const week = weekOf(state, ui)
  const days = Array.from({ length: 5 }, (_, i) => addDays(week, i))
  const weight = (l: Load) => (l.who === focus?.who ? 1000 : 0) + l.over * 10 + l.clashes.length
  const loads = [...capacity(state.draft, week)].sort((a, b) => weight(b) - weight(a))
  const accLoads = capacity(state.accepted, week)
  const f = forecast(state.draft)
  const laterTasks = state.draft.tasks.filter((t) => t.scope === 'later')
  const blockedProblems = f.problems.filter((p) => p.kind === 'out-of-scope')

  const moveScope = (taskId: string, scope: 'later' | 'release') => {
    const t = taskOf(state.draft, taskId)
    if (!t) return
    cb.onCommitEdit(
      { op: 'scope', task: taskId, scope },
      scope === 'later'
        ? `${t.name} in spätere Version verschoben.`
        : `${t.name} zurück in diese Version geholt.`,
    )
  }

  return html`
    <div class="cap-week-bar">
      <button
        type="button"
        class="step-btn"
        aria-label="Vorherige Woche"
        @click=${() => cb.onChangeWeek(addDays(week, -5))}
      >${iconChevronLeft()}</button>
      <span class="cap-week-label tabular">Woche ${short(days[0]!)} – ${short(days[4]!)}</span>
      <button
        type="button"
        class="step-btn"
        aria-label="Nächste Woche"
        @click=${() => cb.onChangeWeek(addDays(week, 5))}
      >${iconChevronRight()}</button>
    </div>

    ${loads.length === 0 ? html`
      <p class="plan-hint">Noch keine Personen im Plan.</p>
    ` : html`
      <div class="cap-list">
        <div class="cap-grid cap-days tabular" aria-hidden="true">
          ${days.map((d) => html`<span>${short(d).replace(/ [A-Z]\S*$/, '')}</span>`)}
        </div>
        ${loads.map((load) => {
          const acc = accLoads.find((a) => a.who === load.who)
          const diff = acc ? load.planned - acc.planned : 0
          const clash = new Set(load.clashes.map((c) => c.date))
          const set = (n: number) => cb.onCommitEdit({ op: 'available', who: load.who, week, days: n }, `${load.who}: ${workdays(n)} verfügbar.`)
          const picked = load.tasks.find((t) => t.id === ui.selectedTask)
          const pickedTask = picked && taskOf(state.draft, picked.id)

          return html`
            <div class="cap-person ${load.who === focus?.who ? 'is-focus' : ''}">
              <div class="cap-person-head">
                <span class="cap-who">${load.who}</span>
                <span class="cap-stats tabular ${load.over > 0 ? 'is-late' : ''}">
                  ${load.planned} von ${load.available} Tagen${load.stated ? '' : ' (angenommen)'}${load.over > 0 ? `, ${load.over} zu viel` : ''}${diff !== 0 ? `, im Plan ${acc!.planned}` : ''}
                </span>
                <span class="cap-avail-step">
                  <button type="button" class="step-btn" aria-label="Verfügbare Tage für ${load.who} verringern" ?disabled=${load.available <= 0} @click=${() => set(load.available - 1)}>−</button>
                  <button type="button" class="step-btn" aria-label="Verfügbare Tage für ${load.who} erhöhen" ?disabled=${load.available >= 5} @click=${() => set(load.available + 1)}>+</button>
                </span>
              </div>
              ${load.tasks.length ? html`
                <div class="cap-grid cap-lanes">
                  ${days.map((d, i) => clash.has(d) ? html`<span class="cap-clash" style="grid-column:${i + 1}" title="Überschneidung am ${short(d)}"></span>` : '')}
                  ${load.tasks.map(({ id }, row) => {
                    const t = taskOf(state.draft, id)!
                    const on = days.flatMap((d, i) => { const b = f.bars.get(id)!; return b.start <= d && d <= b.end ? [i + 1] : [] })
                    return html`
                      <button
                        type="button"
                        class="cap-task-chip ${ui.selectedTask === id || ui.hoveredTask === id ? 'is-selected' : ''}"
                        style="grid-column:${on[0]} / ${on.at(-1)! + 1};grid-row:${clash.size ? row + 1 : 1}"
                        data-task="${id}"
                        draggable="true"
                        aria-pressed="${ui.selectedTask === id}"
                        @dragstart=${(e: DragEvent) => e.dataTransfer?.setData('text/plain', id)}
                        @click=${() => cb.onSelectTask(ui.selectedTask === id ? null : id)}
                        @mouseenter=${() => cb.onHoverTask(id)}
                        @mouseleave=${() => cb.onHoverTask(null)}
                      >${t.name}</button>
                    `
                  })}
                </div>
              ` : html`<p class="plan-hint">Nichts eingeplant.</p>`}
              ${picked && pickedTask ? html`
                <div class="cap-task-row" data-task="${picked.id}">
                  <span>${pickedTask.name}, ${workdays(picked.days)}</span>
                  <button type="button" class="text-act" data-act="later" @click=${() => moveScope(picked.id, 'later')}>Auf später verschieben</button>
                </div>
              ` : ''}
            </div>
          `
        })}
      </div>
    `}

    <!-- "Später" shelf (drag target + button restore) -->
    <div
      class="later-shelf"
      @dragover=${(e: DragEvent) => e.preventDefault()}
      @drop=${(e: DragEvent) => {
        e.preventDefault()
        const id = e.dataTransfer?.getData('text/plain')
        if (id) moveScope(id, 'later')
      }}
    >
      <p class="fact-label">Später</p>
      ${laterTasks.length === 0 ? html`
        <p class="plan-hint">Aufgabe hierher ziehen oder auswählen und auf später verschieben.</p>
      ` : html`
        <ul class="fact-list">
          ${laterTasks.map((t) => html`
            <li class="cap-later-item" data-task="${t.id}">
              <span>
                <strong>${t.name}</strong>${t.who && t.days ? `, ${workdays(t.days)} frei bei ${t.who}` : ''}
              </span>
              <button
                type="button"
                class="text-act"
                @click=${() => moveScope(t.id, 'release')}
              >Zurückholen</button>
            </li>
          `)}
        </ul>
      `}
      ${blockedProblems.length > 0 ? html`
        <p class="cap-blocked-note">
          Das blockiert: ${blockedProblems.map((p) => `${taskOf(state.draft, p.task)?.name} wartet auf ${taskOf(state.draft, p.waitsFor)?.name}`).join('; ')}.
        </p>
      ` : ''}
    </div>
  `
}

export const renderCapacityTextAlt = (state: State, ui: UiState): TemplateResult => {
  const week = weekOf(state, ui)
  const loads = capacity(state.draft, week)
  return html`
    <table class="alt-table">
      <thead>
        <tr><th>Person</th><th>Verfügbar</th><th>Geplant</th><th>Überlast</th><th>Überschneidungen</th></tr>
      </thead>
      <tbody>
        ${loads.map((l) => html`
          <tr>
            <td>${l.who}</td>
            <td>${workdays(l.available)}</td>
            <td>${workdays(l.planned)}</td>
            <td>${l.over > 0 ? `+${workdays(l.over)}` : '0'}</td>
            <td>${l.clashes.length}</td>
          </tr>
        `)}
      </tbody>
    </table>
  `
}

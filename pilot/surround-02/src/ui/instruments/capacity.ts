import { html, type TemplateResult } from 'lit-html'
import { addDays, mondayOf, short, workdays } from '../../core/calendar.ts'
import type { State } from '../../core/journal.ts'
import { taskOf, type Op } from '../../core/model.ts'
import { capacity, forecast } from '../../core/schedule.ts'
import { iconChevronLeft, iconChevronRight } from '../icons.ts'
import type { UiState } from '../ui-state.ts'

export interface CapacityCallbacks {
  readonly onSelectTask: (taskId: string | null) => void
  readonly onHoverTask: (taskId: string | null) => void
  readonly onCommitEdit: (op: Op, announceText?: string) => void
  readonly onChangeWeek: (weekMonday: string) => void
}

export const capacityKeySentence = (state: State, week: string): { text: string; isLate: boolean } => {
  const loads = capacity(state.draft, week)
  const over = loads.filter((l) => l.over > 0)
  const clashes = loads.flatMap((l) => l.clashes.map((c) => ({ who: l.who, ...c })))
  if (over.length > 0) {
    return {
      text: `Überlastet in der Woche ab ${short(week)}: ${over.map((l) => `${l.who} (+${workdays(l.over)})`).join(', ')}.`,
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
  const week = ui.capacityWeek ?? mondayOf(state.seed.today)
  const days = Array.from({ length: 5 }, (_, i) => addDays(week, i))
  const loads = capacity(state.draft, week)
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
        ${loads.map((load) => {
          const acc = accLoads.find((a) => a.who === load.who)
          const diffPlanned = acc ? load.planned - acc.planned : 0
          const personTasks = state.draft.tasks.filter((t) => t.who === load.who && t.scope === 'release')

          return html`
            <div class="cap-person">
              <div class="cap-person-head">
                <div>
                  <span class="cap-who">${load.who}</span>
                  <span class="cap-stats tabular ${load.over > 0 ? 'is-late' : ''}">
                    ${load.planned} / ${load.available} Tage${!load.stated ? ' (angenommen)' : ''}${load.over > 0 ? ` · +${load.over} überlastet` : ''}${diffPlanned !== 0 ? ` · Plan ${diffPlanned > 0 ? `+${diffPlanned}` : diffPlanned}` : ''}
                  </span>
                </div>
                <div class="cap-avail-step">
                  <button
                    type="button"
                    class="step-btn"
                    aria-label="Verfügbare Tage für ${load.who} verringern"
                    ?disabled=${load.available <= 0}
                    @click=${() => cb.onCommitEdit({ op: 'available', who: load.who, week, days: load.available - 1 }, `${load.who}: ${workdays(load.available - 1)} verfügbar.`)}
                  >−</button>
                  <button
                    type="button"
                    class="step-btn"
                    aria-label="Verfügbare Tage für ${load.who} erhöhen"
                    ?disabled=${load.available >= 5}
                    @click=${() => cb.onCommitEdit({ op: 'available', who: load.who, week, days: load.available + 1 }, `${load.who}: ${workdays(load.available + 1)} verfügbar.`)}
                  >+</button>
                </div>
              </div>

              <div class="cap-days-grid">
                ${days.map((d, di) => {
                  const dayTasks = personTasks.filter((t) => {
                    const b = f.bars.get(t.id)
                    return b ? b.start <= d && d <= b.end : false
                  })
                  const isClash = dayTasks.length > 1
                  const isBeyond = di >= load.available
                  return html`
                    <div class="cap-cell ${isBeyond ? 'is-beyond' : ''} ${isClash ? 'is-clash' : ''}">
                      <span class="cap-day-lbl tabular">${short(d).slice(0, 2)}</span>
                      <div class="cap-cell-tasks">
                        ${dayTasks.map((t) => html`
                          <button
                            type="button"
                            class="cap-task-chip ${ui.selectedTask === t.id || ui.hoveredTask === t.id ? 'is-selected' : ''}"
                            data-task="${t.id}"
                            draggable="true"
                            @dragstart=${(e: DragEvent) => {
                              e.dataTransfer?.setData('text/plain', t.id)
                            }}
                            @click=${() => cb.onSelectTask(t.id)}
                            @mouseenter=${() => cb.onHoverTask(t.id)}
                            @mouseleave=${() => cb.onHoverTask(null)}
                            title="${t.name}"
                          >${t.name}</button>
                        `)}
                      </div>
                      ${isClash ? html`<span class="cap-clash-note">Überschneidung</span>` : ''}
                    </div>
                  `
                })}
              </div>

              ${load.tasks.length > 0 ? html`
                <div class="cap-task-actions">
                  ${load.tasks.map(({ id, days: dCount }) => {
                    const t = taskOf(state.draft, id)
                    if (!t) return ''
                    return html`
                      <span class="cap-task-row" data-task="${id}">
                        <span>${t.name} (${workdays(dCount)})</span>
                        <button
                          type="button"
                          class="text-act is-muted"
                          data-act="later"
                          @click=${() => moveScope(id, 'later')}
                        >Später</button>
                      </span>
                    `
                  })}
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
      <p class="fact-label">Später (spätere Version)</p>
      ${laterTasks.length === 0 ? html`
        <p class="plan-hint">Aufgabe hierher ziehen oder «Später» wählen, um Tage freizumachen.</p>
      ` : html`
        <ul class="fact-list">
          ${laterTasks.map((t) => html`
            <li class="cap-later-item" data-task="${t.id}">
              <span>
                <strong>${t.name}</strong>${t.who && t.days ? ` — macht ${workdays(t.days)} bei ${t.who} frei` : ''}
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
          Blockiert durch «Später»: ${blockedProblems.map((p) => `${taskOf(state.draft, p.task)?.name} wartet auf ${taskOf(state.draft, p.waitsFor)?.name}`).join('; ')}.
        </p>
      ` : ''}
    </div>
  `
}

export const renderCapacityTextAlt = (state: State, ui: UiState): TemplateResult => {
  const week = ui.capacityWeek ?? mondayOf(state.seed.today)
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

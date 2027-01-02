import { html, type TemplateResult } from 'lit-html'
import { isDate, short } from '../../core/calendar.ts'
import type { State } from '../../core/journal.ts'
import type { Result, TestRun } from '../../core/model.ts'

export interface TestsCallbacks {
  readonly onSelectTrace: (traceId: string) => void
  readonly onFocusTask: (taskId: string) => void
}

const resultLabel = (r: Result): { shape: string; word: string; cls: string } => {
  switch (r) {
    case 'pass': return { shape: '✓', word: 'bestanden', cls: 'res-pass' }
    case 'fail': return { shape: '✕', word: 'fehlgeschlagen', cls: 'res-fail' }
    case 'not-run': return { shape: '○', word: 'nicht ausgeführt', cls: 'res-not-run' }
  }
}

export const testsKeySentence = (state: State): { text: string; isLate: boolean } => {
  const latest = state.evidence.runs.at(-1)
  if (!latest) return { text: 'Noch keine Testläufe vorhanden.', isLate: false }
  const fail = latest.cells.filter((c) => c.result === 'fail').length
  const notRun = latest.cells.filter((c) => c.result === 'not-run').length
  return {
    text: `${latest.label} (${latest.build}): ${fail} fehlgeschlagen, ${notRun} nicht ausgeführt.`,
    isLate: fail > 0,
  }
}

const renderRunMatrix = (run: TestRun, cb: TestsCallbacks): TemplateResult => {
  const devices = [...new Set(run.cells.map((c) => c.device))]
  const networks = [...new Set(run.cells.map((c) => c.network))]
  return html`
    <div class="test-run-block">
      <p class="fact-label">${run.label} · ${run.build} · <span class="tabular">${isDate(run.source.date) ? short(run.source.date) : run.source.date}</span></p>
      <table class="test-matrix">
        <thead>
          <tr>
            <th>Gerät</th>
            ${networks.map((n) => html`<th>${n}</th>`)}
          </tr>
        </thead>
        <tbody>
          ${devices.map((dev) => html`
            <tr>
              <th scope="row">${dev}</th>
              ${networks.map((net) => {
                const cell = run.cells.find((c) => c.device === dev && c.network === net)
                if (!cell) return html`<td>kein Eintrag</td>`
                const info = resultLabel(cell.result)
                const key = `${run.id}|${cell.device}|${cell.network}`
                return html`
                  <td>
                    ${cell.trace ? html`
                      <button
                        type="button"
                        class="test-cell-btn ${info.cls}"
                        data-cell="${key}"
                        @click=${() => cb.onSelectTrace(cell.trace!)}
                      >
                        <span aria-hidden="true">${info.shape}</span>
                        <span>${info.word}</span>
                      </button>
                    ` : html`
                      <span class="test-cell-static ${info.cls}" data-cell="${key}">
                        <span aria-hidden="true">${info.shape}</span>
                        <span>${info.word}</span>
                      </span>
                    `}
                  </td>
                `
              })}
            </tr>
          `)}
        </tbody>
      </table>
    </div>
  `
}

export const renderTestsInstrument = (state: State, cb: TestsCallbacks): TemplateResult => {
  const runs = state.evidence.runs
  if (runs.length === 0) return html`<p class="plan-hint">Keine Testläufe vorhanden.</p>`
  const openDefect = state.evidence.defects.find((d) => d.status === 'open')

  return html`
    <div class="tests-stack">
      ${runs.map((r) => renderRunMatrix(r, cb))}
    </div>

    ${openDefect ? html`
      <p class="test-risk-line">
        Freigaberisiko: ${openDefect.id} (${openDefect.title}) ist weiter offen${openDefect.task ? html`,
          <button
            type="button"
            class="prose-link"
            data-task="${openDefect.task}"
            @click=${() => cb.onFocusTask(openDefect.task!)}
          >zur Aufgabe im Zeitplan</button>` : ''}.
      </p>
    ` : ''}
  `
}

export const renderTestsTextAlt = (state: State): TemplateResult => html`
  <table class="alt-table">
    <thead>
      <tr><th>Lauf</th><th>Gerät</th><th>Netz</th><th>Ergebnis</th><th>Protokoll</th></tr>
    </thead>
    <tbody>
      ${state.evidence.runs.flatMap((r) =>
        r.cells.map((c) => html`
          <tr>
            <td>${r.id} (${r.build})</td>
            <td>${c.device}</td>
            <td>${c.network}</td>
            <td>${resultLabel(c.result).word}</td>
            <td>${c.trace ?? 'keines'}</td>
          </tr>
        `),
      )}
    </tbody>
  </table>
`

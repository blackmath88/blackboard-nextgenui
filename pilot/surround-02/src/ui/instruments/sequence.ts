import { html, svg, type TemplateResult } from 'lit-html'
import type { State } from '../../core/journal.ts'
import type { Trace } from '../../core/model.ts'
import { iconChevronLeft, iconChevronRight } from '../icons.ts'
import type { UiState } from '../ui-state.ts'

export interface SequenceCallbacks {
  readonly onSelectTrace: (traceId: string) => void
  readonly onSetStep: (step: number) => void
}

const activeTraceOf = (state: State, ui: UiState): Trace | null => {
  const fig = state.figures.find((f) => f.kind === 'sequence')
  const wantId = fig?.focus.trace ?? ui.sequenceTrace
  return state.evidence.traces.find((t) => t.id === wantId) ?? state.evidence.traces[0] ?? null
}

export const sequenceKeySentence = (state: State, ui: UiState): { text: string; isLate: boolean } => {
  const tr = activeTraceOf(state, ui)
  if (!tr) return { text: 'Keine Protokolle vorhanden.', isLate: false }
  return {
    text: `${tr.id} (${tr.title}): ${tr.assertion.actual} statt ${tr.assertion.expected}.`,
    isLate: !tr.assertion.passed,
  }
}

export const renderSequenceInstrument = (
  state: State,
  ui: UiState,
  cb: SequenceCallbacks,
): TemplateResult => {
  const traces = state.evidence.traces
  const tr = activeTraceOf(state, ui)
  if (!tr) return html`<p class="plan-hint">Keine Protokolle vorhanden.</p>`

  const maxStep = tr.steps.length
  const focusStep = state.figures.find((f) => f.kind === 'sequence')?.focus.step
  const currentStep = Math.min(maxStep, Math.max(1, ui.sequenceStep ?? focusStep ?? maxStep))
  const visibleSteps = tr.steps.slice(0, currentStep)
  const bookings = visibleSteps.filter((s) => s.write).length

  const padL = 78
  const padR = 30
  const svgW = Math.min(640, Math.max(312, (ui.room.get('sequence') ?? 338) - 12))
  const laneW = (svgW - padL - padR) / Math.max(1, tr.lanes.length - 1)
  const topY = 26
  const stepH = 42
  const svgH = topY + tr.steps.length * stepH + 16
  const laneX = (name: string) => {
    const idx = Math.max(0, tr.lanes.indexOf(name))
    return padL + idx * laneW
  }

  let writeCounter = 0

  // Findings from defects referencing this trace (or all findings if none match)
  const allFindings = state.evidence.defects.flatMap((d) => d.findings)
  const matching = allFindings.filter((f) => f.traces.includes(tr.id))
  const shownFindings = matching.length > 0 ? matching : allFindings
  const observed = shownFindings.filter((f) => f.kind === 'observed')
  const suspected = shownFindings.filter((f) => f.kind === 'suspected')

  const elsewhere = allFindings.find((f) => f.kind === 'suspected' && f.traces.length > 0)

  const curStepObj = tr.steps[currentStep - 1]

  return html`
    <div class="seq-bar">
      <label class="sr-only" for="seq-trace-select">Protokoll wählen</label>
      <select
        id="seq-trace-select"
        class="small-select"
        @change=${(e: Event) => cb.onSelectTrace((e.currentTarget as HTMLSelectElement).value)}
      >
        ${traces.map((t) => html`
          <option value="${t.id}" ?selected=${t.id === tr.id}>${t.id}: ${t.title}</option>
        `)}
      </select>
      <span class="seq-count tabular ${bookings > 1 ? 'is-late' : ''}">Buchungen: ${bookings}</span>
    </div>

    <div
      class="seq-diagram-wrap"
      tabindex="0"
      aria-label="Ablaufdiagramm, Pfeiltasten wechseln den Schritt"
      @keydown=${(e: KeyboardEvent) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault()
          cb.onSetStep(Math.min(maxStep, currentStep + 1))
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault()
          cb.onSetStep(Math.max(1, currentStep - 1))
        }
      }}
    >
      <svg class="seq-svg tabular" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">
        <!-- Lanes -->
        ${tr.lanes.map((lane) => {
          const x = laneX(lane)
          return svg`
            <g>
              <text x="${x}" y="14" text-anchor="middle" font-size="11.5" font-weight="600" fill="rgb(13,13,13)">${lane}</text>
              <line x1="${x}" y1="${topY}" x2="${x}" y2="${svgH - 8}" stroke="rgb(215,215,215)" stroke-width="1.2" />
            </g>
          `
        })}

        <!-- Steps -->
        ${tr.steps.map((s, idx) => {
          const y = topY + 18 + idx * stepH
          const active = idx < currentStep
          const isCurrent = idx === currentStep - 1
          const x1 = laneX(s.lane)
          const x2 = s.to ? laneX(s.to) : x1
          if (s.write) writeCounter++
          const isSecondWrite = s.write && writeCounter >= 2
          const lost = s.lost
          const last = tr.lanes.indexOf(s.lane) === tr.lanes.length - 1
          const midX = (x1 + x2) / 2
          const brokenX = x1 + (x2 - x1) * 0.62

          return svg`
            <g opacity="${active ? '1' : '0.24'}" style="cursor: pointer" @click=${() => cb.onSetStep(idx + 1)}>
              <text x="4" y="${y + 3}" font-size="10" fill="rgb(100,100,100)">${s.at}</text>

              ${s.to ? (
                lost ? svg`
                  <line x1="${x1}" y1="${y}" x2="${brokenX}" y2="${y}" stroke="rgb(162,42,42)" stroke-width="1.6" stroke-dasharray="4 3" />
                  <path d="M ${brokenX - 4} ${y - 4} L ${brokenX + 4} ${y + 4} M ${brokenX + 4} ${y - 4} L ${brokenX - 4} ${y + 4}" stroke="rgb(162,42,42)" stroke-width="1.6" />
                ` : svg`
                  <line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${s.fault ? 'rgb(162,42,42)' : 'rgb(37,88,142)'}" stroke-width="${isCurrent ? '2' : '1.4'}" />
                  <path d="M ${x2 + (x1 < x2 ? -6 : 6)} ${y - 3.5} L ${x2} ${y} L ${x2 + (x1 < x2 ? -6 : 6)} ${y + 3.5}" fill="none" stroke="${s.fault ? 'rgb(162,42,42)' : 'rgb(37,88,142)'}" stroke-width="1.5" />
                `
              ) : ''}

              ${s.write ? svg`
                <circle cx="${x1}" cy="${y}" r="5.5" fill="${isSecondWrite ? 'rgb(162,42,42)' : 'rgb(37,88,142)'}" />
              ` : svg`
                <circle cx="${x1}" cy="${y}" r="3.5" fill="#ffffff" stroke="${s.fault ? 'rgb(162,42,42)' : 'rgb(89,89,89)'}" stroke-width="1.4" />
              `}

              <text
                class="plan-label"
                x="${s.to ? Math.min(midX, svgW - s.what.length * 3.1 - 4) : last ? x1 - 11 : x1 + 11}"
                y="${s.to ? y - 7 : y + 4}"
                text-anchor="${s.to ? 'middle' : last ? 'end' : 'start'}"
                font-size="11"
                font-weight="${isCurrent ? '600' : '400'}"
                fill="${isSecondWrite || s.fault ? 'rgb(162,42,42)' : 'rgb(13,13,13)'}"
              >${s.what}</text>
            </g>
          `
        })}
      </svg>
    </div>

    <!-- Stepper + scrubber -->
    <div class="seq-controls">
      <button
        type="button"
        class="step-btn"
        aria-label="Vorheriger Schritt"
        ?disabled=${currentStep <= 1}
        @click=${() => cb.onSetStep(currentStep - 1)}
      >${iconChevronLeft()}</button>
      <input
        type="range"
        class="seq-scrubber"
        min="1"
        max="${maxStep}"
        .value=${String(currentStep)}
        aria-label="Schritt im Ablauf"
        @input=${(e: Event) => cb.onSetStep(Number((e.currentTarget as HTMLInputElement).value))}
      />
      <button
        type="button"
        class="step-btn"
        aria-label="Nächster Schritt"
        ?disabled=${currentStep >= maxStep}
        @click=${() => cb.onSetStep(currentStep + 1)}
      >${iconChevronRight()}</button>
      <span class="tabular seq-step-num">${currentStep}/${maxStep}</span>
    </div>

    ${curStepObj ? html`
      <p class="seq-detail"><strong>${curStepObj.at} · ${curStepObj.what}:</strong> ${curStepObj.detail}</p>
    ` : ''}

    <!-- Failing assertion -->
    <div class="seq-assertion ${tr.assertion.passed ? '' : 'is-late'}">
      <p class="seq-assertion-title">${tr.assertion.passed ? '✓ Bestanden' : '✕ Fehlgeschlagen'}: ${tr.assertion.text}</p>
      <p class="fact-meta">Erwartet: ${tr.assertion.expected} · Tatsächlich: ${tr.assertion.actual}</p>
    </div>

    <!-- Observed vs Suspected -->
    <div class="seq-findings">
      <div>
        <p class="fact-label">Beobachtet</p>
        <ul class="fact-list">
          ${observed.map((f) => html`<li>${f.text}</li>`)}
        </ul>
      </div>
      <div>
        <p class="fact-label">Vermutet</p>
        <ul class="fact-list">
          ${suspected.length ? suspected.map((f) => html`<li>${f.text}</li>`) : elsewhere ? html`<li class="fact-empty">Zu diesem Protokoll keine. Es gibt eine zu ${elsewhere.traces.join(', ')}.</li>` : html`<li class="fact-empty">Keine Vermutung festgehalten.</li>`}
        </ul>
      </div>
    </div>
  `
}

export const renderSequenceTextAlt = (state: State, ui: UiState): TemplateResult => {
  const tr = activeTraceOf(state, ui)
  if (!tr) return html`<p class="plan-hint">Keine Protokolle vorhanden.</p>`
  return html`
    <ol class="alt-list tabular">
      ${tr.steps.map((s) => html`
        <li>${s.at} · ${s.lane}${s.to ? ` → ${s.to}` : ''}: ${s.what} (${s.detail})${s.write ? ' [Buchung]' : ''}${s.fault ? ' [Auffällig]' : ''}${s.lost ? ' [kommt nicht an]' : ''}</li>
      `)}
    </ol>
  `
}

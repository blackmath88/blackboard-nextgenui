import { html, type TemplateResult } from 'lit-html'
import { long, short, workdays } from '../../core/calendar.ts'
import { applyOp, type Proposal, type State } from '../../core/journal.ts'
import { taskOf } from '../../core/model.ts'
import { forecast, options, type Option } from '../../core/schedule.ts'
import type { UiState } from '../ui-state.ts'

export interface OptionsCallbacks {
  readonly onStartAccept: (optId: Option['id'] | null) => void
  readonly onAcceptReasonInput: (text: string) => void
  readonly onConfirmOption: (p: Proposal, reason?: string) => void
  readonly onToggleObjection: (open: boolean) => void
  readonly onObjectionInput: (text: string) => void
  readonly onSubmitObjection: (text: string) => void
}

export const optionsKeySentence = (state: State): { text: string; isLate: boolean } => {
  const opts = options(state.draft)
  const f = forecast(state.draft)
  if (opts.length === 0) return { text: 'Derzeit stehen keine berechneten Möglichkeiten zur Wahl.', isLate: false }
  if (f.slack !== null && f.slack < 0) {
    return { text: `${workdays(f.slack)} zu spät. ${opts.length === 1 ? 'Ein Ausweg ist' : `${opts.length === 2 ? 'Zwei' : opts.length} Auswege sind`} durchgerechnet.`, isLate: true }
  }
  return { text: 'Nach jetzigem Plan hält der Termin.', isLate: false }
}

export const renderOptionsInstrument = (
  state: State,
  ui: UiState,
  cb: OptionsCallbacks,
): TemplateResult => {
  const opts = options(state.draft)
  const openDefects = state.evidence.defects.filter((d) => d.status === 'open')

  if (opts.length === 0) {
    return html`<p class="plan-hint">Keine berechneten Möglichkeiten für den aktuellen Plan.</p>`
  }

  const slack = forecast(state.draft).slack
  const onTime = slack !== null && slack >= 0
  const settled = state.decisions.at(-1)
  if (onTime && state.edits.length === 0 && settled?.kind === 'accepted') {
    return html`<p class="plan-hint">Entschieden: ${settled.title}. Der Plan hält den zugesagten Termin, im Moment ist nichts offen.</p>`
  }

  return html`
    ${onTime ? html`<p class="plan-hint">Der Plan hält den zugesagten Termin. Du musst jetzt nichts entscheiden.</p>` : ''}
    <div class="options-grid">
      ${opts.map((opt) => {
        const simPlan = opt.ops.reduce((p, op) => applyOp(p, op, { name: 'Vorschau', date: state.seed.today }), state.draft)
        const simF = forecast(simPlan)
        const stayTasks = simPlan.tasks.filter((t) => t.scope === 'release')
        const isAccepting = ui.acceptingOption === opt.id

        return html`
          <article class="option-col" data-option="${opt.id}">
            <h4 class="option-title">${opt.title}</h4>
            <dl class="option-dl tabular">
              <div>
                <dt>Zugesagt</dt>
                <dd>${simPlan.milestone ? long(simPlan.milestone.date) : (simF.end ? long(simF.end) : 'offen')}</dd>
              </div>
              <div>
                <dt>Puffer</dt>
                <dd class="${(simF.slack ?? 0) < 0 ? 'is-late' : ''}">
                  ${simF.slack === null ? 'offen' : simF.slack < 0 ? `${workdays(simF.slack)} zu spät` : simF.slack === 0 ? 'keiner' : workdays(simF.slack)}
                </dd>
              </div>
              <div>
                <dt>Bleibt drin</dt>
                <dd>${stayTasks.map((t) => t.name).join(', ') || 'nichts'}</dd>
              </div>
              <div>
                <dt>Verlust</dt>
                <dd>${opt.losses.length ? opt.losses.join(' ') : 'Kein Funktionsverlust.'}</dd>
              </div>
              <div>
                <dt>Bleibt riskant</dt>
                <dd>
                  ${openDefects.length > 0
                    ? openDefects.map((d) => `${d.id}: ${d.title}`).join('; ')
                    : 'Kein offener Fehler verzeichnet.'}
                </dd>
              </div>
            </dl>

            ${isAccepting ? html`
              <form
                class="accept-reason-form"
                @submit=${(e: SubmitEvent) => {
                  e.preventDefault()
                  cb.onConfirmOption({ kind: 'accept-option', option: opt.id }, ui.acceptReason)
                  cb.onStartAccept(null)
                }}
              >
                <label class="sr-only" for="reason-${opt.id}">Warum?</label>
                <input
                  id="reason-${opt.id}"
                  type="text"
                  class="field-input"
                  placeholder="Warum?"
                  .value=${ui.acceptReason}
                  @input=${(e: Event) => cb.onAcceptReasonInput((e.currentTarget as HTMLInputElement).value)}
                />
                <div class="option-btns">
                  <button type="submit" class="btn-primary" data-act="accept">Annehmen</button>
                  <button type="button" class="btn-secondary" @click=${() => cb.onStartAccept(null)}>Abbrechen</button>
                </div>
              </form>
            ` : html`
              <div class="option-btns">
                <button
                  type="button"
                  class="btn-primary"
                  data-act="accept"
                  @click=${() => cb.onStartAccept(opt.id)}
                >Annehmen</button>
                <button
                  type="button"
                  class="btn-secondary"
                  data-act="reject"
                  @click=${() => cb.onConfirmOption({ kind: 'reject-option', option: opt.id })}
                >Ablehnen</button>
              </div>
            `}
          </article>
        `
      })}
    </div>

    <div class="options-foot">
      <button
        type="button"
        class="btn-secondary"
        data-act="defer"
        @click=${() => cb.onConfirmOption({ kind: 'defer' })}
      >Später entscheiden</button>
      <button
        type="button"
        class="btn-secondary"
        @click=${() => cb.onToggleObjection(!ui.objectionOpen)}
      >Einwand festhalten</button>
    </div>

    ${ui.objectionOpen ? html`
      <form
        class="objection-form"
        @submit=${(e: SubmitEvent) => {
          e.preventDefault()
          if (ui.objectionText.trim()) cb.onSubmitObjection(ui.objectionText)
        }}
      >
        <label class="sr-only" for="objection-input">Einwand</label>
        <input
          id="objection-input"
          type="text"
          class="field-input"
          placeholder="Einwand kurz festhalten"
          .value=${ui.objectionText}
          @input=${(e: Event) => cb.onObjectionInput((e.currentTarget as HTMLInputElement).value)}
        />
        <button type="submit" class="btn-primary">Festhalten</button>
      </form>
    ` : ''}
  `
}

export const renderOptionsTextAlt = (state: State): TemplateResult => {
  const opts = options(state.draft)
  return html`
    <ul class="alt-list">
      ${opts.map((o) => {
        const sim = o.ops.reduce((p, op) => applyOp(p, op, { name: 'Vorschau', date: state.seed.today }), state.draft)
        const f = forecast(sim)
        return html`
          <li>
            <strong>${o.title}:</strong> Ende ${f.end ? short(f.end) : 'offen'}.
            ${o.leaves.length ? `Wegfallen: ${o.leaves.map((id) => taskOf(state.draft, id)?.name ?? id).join(', ')}.` : 'Umfang bleibt vollständig.'}
          </li>
        `
      })}
    </ul>
  `
}

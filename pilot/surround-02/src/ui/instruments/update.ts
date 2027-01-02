import { html, type TemplateResult } from 'lit-html'
import { long } from '../../core/calendar.ts'
import type { State } from '../../core/journal.ts'
import type { UiState } from '../ui-state.ts'

export interface UpdateCallbacks {
  readonly onMessageChange: (text: string) => void
  readonly onCopyMessage: (text: string) => void
  readonly onFocusDecision: (decisionId: string) => void
}

export const updateKeySentence = (state: State): { text: string; isLate: boolean } => {
  const latest = state.decisions.at(-1)
  if (latest) return { text: `Bezieht sich auf: ${latest.title}.`, isLate: false }
  return { text: 'Entwurf für das Team, noch nicht versendet.', isLate: false }
}

export const renderUpdateInstrument = (
  state: State,
  ui: UiState,
  cb: UpdateCallbacks,
): TemplateResult => {
  const latest = state.decisions.at(-1)
  const defaultMsg = state.message ?? (
    state.accepted.milestone
      ? `Kurzer Stand zu ${state.seed.name}: ${state.accepted.milestone.name} ist für ${long(state.accepted.milestone.date)} zugesagt.`
      : `Kurzer Stand zu ${state.seed.name}.`
  )
  const copied = Date.now() - ui.copiedAt < 2500

  return html`
    ${latest ? html`
      <p class="update-ref">
        Grundlage:
        <button
          type="button"
          class="prose-link"
          @click=${() => cb.onFocusDecision(latest.id)}
        >${latest.title}</button>
      </p>
    ` : ''}

    <!-- Using contenteditable textbox so the composer remains the sole textarea in the sheet -->
    <div
      class="update-editor"
      contenteditable="true"
      role="textbox"
      aria-multiline="true"
      aria-label="Nachricht ans Team"
      @blur=${(e: Event) => {
        const text = (e.currentTarget as HTMLElement).innerText.trim()
        cb.onMessageChange(text)
      }}
    >${defaultMsg}</div>

    <div class="update-foot">
      <button
        type="button"
        class="btn-secondary"
        @click=${() => cb.onCopyMessage(state.message ?? defaultMsg)}
      >${copied ? 'Kopiert' : 'Kopieren'}</button>
      <span class="update-unsent">Nichts wurde gesendet.</span>
    </div>
  `
}

export const renderUpdateTextAlt = (state: State): TemplateResult => html`
  <p>${state.message ?? 'Noch kein Entwurf geschrieben.'}</p>
`

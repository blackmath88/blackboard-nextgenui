import { html, type TemplateResult } from 'lit-html'
import type { Figure, FigureKind, Place, State } from '../../core/journal.ts'
import { FIGURE_TITLES, figureIcon, iconBeside, iconClose, iconCompact, iconPin, iconWide } from '../icons.ts'
import { figureKeyFact } from '../prose.ts'
import type { UiState } from '../ui-state.ts'
import { capacityKeySentence, renderCapacityInstrument, renderCapacityTextAlt, weekOf, type CapacityCallbacks } from './capacity.ts'
import { graphKeySentence, renderGraphInstrument, renderGraphTextAlt, type GraphCallbacks } from './graph.ts'
import { optionsKeySentence, renderOptionsInstrument, renderOptionsTextAlt, type OptionsCallbacks } from './options.ts'
import { planKeySentence, renderPlanInstrument, renderPlanTextAlt, type PlanCallbacks } from './plan.ts'
import { renderSequenceInstrument, renderSequenceTextAlt, sequenceKeySentence, type SequenceCallbacks } from './sequence.ts'
import { renderTestsInstrument, renderTestsTextAlt, testsKeySentence, type TestsCallbacks } from './tests.ts'
import { renderUpdateInstrument, renderUpdateTextAlt, updateKeySentence, type UpdateCallbacks } from './update.ts'

export interface InstrumentCallbacks
  extends PlanCallbacks,
    GraphCallbacks,
    CapacityCallbacks,
    SequenceCallbacks,
    TestsCallbacks,
    OptionsCallbacks,
    UpdateCallbacks {
  readonly onPlace: (kind: FigureKind, place: Place) => void
  readonly onPin: (kind: FigureKind, on: boolean) => void
  readonly onToggleTextAlt: (kind: FigureKind) => void
  readonly onOpenMobileFull: (kind: FigureKind, returnTurn: string | null) => void
}

const keySentenceFor = (state: State, ui: UiState, kind: FigureKind): { text: string; isLate: boolean } => {
  switch (kind) {
    case 'plan': return planKeySentence(state, ui.planPreviewOp)
    case 'graph': return graphKeySentence(state, ui.selectedTask)
    case 'capacity': return capacityKeySentence(state, weekOf(state, ui))
    case 'sequence': return sequenceKeySentence(state, ui)
    case 'tests': return testsKeySentence(state)
    case 'options': return optionsKeySentence(state)
    case 'update': return updateKeySentence(state)
  }
}

const bodyFor = (state: State, ui: UiState, kind: FigureKind, cb: InstrumentCallbacks): TemplateResult => {
  switch (kind) {
    case 'plan': return renderPlanInstrument(state, ui, cb)
    case 'graph': return renderGraphInstrument(state, ui, cb)
    case 'capacity': return renderCapacityInstrument(state, ui, cb)
    case 'sequence': return renderSequenceInstrument(state, ui, cb)
    case 'tests': return renderTestsInstrument(state, cb)
    case 'options': return renderOptionsInstrument(state, ui, cb)
    case 'update': return renderUpdateInstrument(state, ui, cb)
  }
}

const textAltFor = (state: State, ui: UiState, kind: FigureKind): TemplateResult => {
  switch (kind) {
    case 'plan': return renderPlanTextAlt(state, ui.planPreviewOp)
    case 'graph': return renderGraphTextAlt(state)
    case 'capacity': return renderCapacityTextAlt(state, ui)
    case 'sequence': return renderSequenceTextAlt(state, ui)
    case 'tests': return renderTestsTextAlt(state)
    case 'options': return renderOptionsTextAlt(state)
    case 'update': return renderUpdateTextAlt(state)
  }
}

export const renderCompactInstrument = (
  state: State,
  fig: Figure,
  cb: InstrumentCallbacks,
): TemplateResult => html`
  <div class="panel-compact" data-figure="${fig.kind}" data-place="compact">
    <button
      type="button"
      class="panel-compact-main"
      data-act="beside"
      @click=${() => cb.onPlace(fig.kind, 'beside')}
    >
      <span class="inline-ref-icon">${figureIcon(fig.kind)}</span>
      <span class="panel-compact-name">${FIGURE_TITLES[fig.kind]}</span>
      <span class="panel-compact-fact">${figureKeyFact(state, fig.kind)}</span>
    </button>
    <button
      type="button"
      class="icon-btn"
      data-act="close"
      aria-label="${FIGURE_TITLES[fig.kind]} schliessen"
      @click=${() => cb.onPlace(fig.kind, 'closed')}
    >${iconClose()}</button>
  </div>
`

export const renderInstrumentPanel = (
  state: State,
  ui: UiState,
  fig: Figure,
  cb: InstrumentCallbacks,
  options?: { readonly isMobileFull?: boolean; readonly turnId?: string | null },
): TemplateResult => {
  const place = fig.place
  const isInline = place === 'inline' && !options?.isMobileFull
  const isWide = place === 'wide' && !options?.isMobileFull
  const summary = keySentenceFor(state, ui, fig.kind)
  const textOpen = ui.textAltOpen.has(fig.kind)

  return html`
    <section
      class="panel"
      data-figure="${fig.kind}"
      data-place="${place}"
      aria-label="${FIGURE_TITLES[fig.kind]}"
    >
      <header class="panel-head">
        <div class="panel-title-wrap">
          <span class="inline-ref-icon">${figureIcon(fig.kind)}</span>
          <h3 class="panel-title">${FIGURE_TITLES[fig.kind]}</h3>
        </div>
        <div class="panel-tools">
          ${isInline ? html`
            <button
              type="button"
              class="beside-btn"
              data-act="beside"
              @click=${() => {
                if (window.matchMedia('(max-width: 760px)').matches) {
                  cb.onOpenMobileFull(fig.kind, options?.turnId ?? null)
                } else {
                  cb.onPlace(fig.kind, 'beside')
                }
              }}
            >${iconBeside()} <span class="not-phone">Nach rechts</span><span class="only-phone">Gross öffnen</span></button>
            <button
              type="button"
              class="icon-btn"
              data-act="close"
              aria-label="${FIGURE_TITLES[fig.kind]} schliessen"
              @click=${() => cb.onPlace(fig.kind, 'closed')}
            >${iconClose()}</button>
          ` : options?.isMobileFull ? html`` : html`
            <button
              type="button"
              class="icon-btn ${fig.pinned ? 'is-active' : ''}"
              data-act="pin"
              aria-pressed="${fig.pinned}"
              aria-label="${fig.pinned ? 'Lösen' : 'Anheften'}"
              title="${fig.pinned ? 'Lösen' : 'Anheften'}"
              @click=${() => cb.onPin(fig.kind, !fig.pinned)}
            >${iconPin(fig.pinned)}</button>
            <button
              type="button"
              class="icon-btn ${isWide ? 'is-active' : ''}"
              data-act="${isWide ? 'beside' : 'wide'}"
              aria-label="${isWide ? 'Normalgrösse' : 'Vergrössern'}"
              title="${isWide ? 'Normalgrösse' : 'Vergrössern'}"
              @click=${() => cb.onPlace(fig.kind, isWide ? 'beside' : 'wide')}
            >${iconWide()}</button>
            <button
              type="button"
              class="icon-btn"
              data-act="compact"
              aria-label="Verkleinern"
              title="Verkleinern"
              @click=${() => cb.onPlace(fig.kind, 'compact')}
            >${iconCompact()}</button>
            <button
              type="button"
              class="icon-btn"
              data-act="close"
              aria-label="${FIGURE_TITLES[fig.kind]} schliessen"
              title="Schliessen"
              @click=${() => cb.onPlace(fig.kind, 'closed')}
            >${iconClose()}</button>
          `}
        </div>
      </header>

      <p class="panel-summary ${summary.isLate ? 'is-late' : ''}">${summary.text}</p>

      ${bodyFor(state, ui, fig.kind, cb)}

      <footer class="panel-foot">
        <button
          type="button"
          class="text-act is-muted"
          aria-expanded="${textOpen}"
          @click=${() => cb.onToggleTextAlt(fig.kind)}
        >Als Text</button>
      </footer>

      ${textOpen ? html`
        <div class="text-alt-box">
          ${textAltFor(state, ui, fig.kind)}
        </div>
      ` : ''}
    </section>
  `
}

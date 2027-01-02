import { html, type TemplateResult } from 'lit-html'
import { isDate, long, short, workdays } from '../core/calendar.ts'
import type { EditRecord, Figure, FigureKind, Proposal, State } from '../core/journal.ts'
import type { Source } from '../core/model.ts'
import { forecast } from '../core/schedule.ts'
import type { SaveState } from '../core/store.ts'
import { FIGURE_TITLES, figureIcon, iconArrowUp, iconChevronDown, iconChevronLeft, iconChevronRight, iconClose, iconUndo } from './icons.ts'
import { renderCompactInstrument, renderInstrumentPanel, type InstrumentCallbacks } from './instruments/index.ts'
import { figureKeyFact, renderProse, type LinkTarget } from './prose.ts'
import type { UiState } from './ui-state.ts'

export interface FrameCallbacks extends InstrumentCallbacks {
  readonly onToggleProjectMenu: () => void
  readonly onSelectProject: (id: string) => void
  readonly onNewProject: () => void
  readonly onUndo: (editId?: string) => void
  readonly onWithhold: (editId: string, on: boolean) => void
  readonly onAcceptDraft: () => void
  readonly onDiscardDraft: () => void
  readonly onConfirmProposal: (p: Proposal) => void
  readonly onDismissNotice: () => void
  readonly onAsk: (text: string) => void
  readonly onStop: () => void
  readonly onComposerInput: (value: string) => void
  readonly onConversationScroll: (scrollTop: number) => void
  readonly onLink: (target: LinkTarget) => void
  readonly onToggleDecision: (id: string) => void
  readonly onMobileTab: (tab: 'facts' | 'chat' | 'tools') => void
  readonly onCloseMobileFull: () => void
  readonly onToggleOverlay: () => void
}

const proposalLabel = (p: Proposal): string => {
  switch (p.kind) {
    case 'accept-option':
      return p.option === 'move-date' ? 'Termin verschieben annehmen' : 'Umfang verkleinern annehmen'
    case 'reject-option':
      return p.option === 'move-date' ? 'Termin verschieben ablehnen' : 'Umfang verkleinern ablehnen'
    case 'accept-draft':
      return 'Geänderten Plan übernehmen'
    case 'discard-draft':
      return 'Entwurf verwerfen'
    case 'defer':
      return 'Später entscheiden'
    case 'undo':
      return 'Letzte Änderung rückgängig'
  }
}

const saveMessage = (save: SaveState): string | null => {
  switch (save) {
    case 'saved': return null
    case 'failed': return 'Änderungen konnten nicht gespeichert werden.'
    case 'elsewhere': return 'Dieses Projekt wurde in einem anderen Fenster geändert. Bitte neu laden.'
    case 'unreadable': return 'Gespeicherte Daten waren unlesbar und wurden getrennt gesichert.'
  }
}

const collectSources = (state: State): Source[] => {
  const seen = new Map<string, Source>()
  const add = (s: Source) => {
    const key = `${s.name}|${s.date}`
    if (!seen.has(key)) seen.set(key, s)
  }
  if (state.accepted.milestone) add(state.accepted.milestone.source)
  for (const t of state.accepted.tasks) add(t.source)
  for (const a of state.accepted.availability) add(a.source)
  for (const d of state.evidence.defects) add(d.source)
  for (const r of state.evidence.runs) add(r.source)
  return [...seen.values()]
}

/** ISO dates never reach the page. */
const day = (d: string): string => (isDate(d) ? short(d).replaceAll(' ', '\u00a0') : d)

const decisionKindLabel = (kind: 'accepted' | 'rejected' | 'deferred'): string =>
  kind === 'accepted' ? 'Angenommen' : kind === 'rejected' ? 'Abgelehnt' : 'Vertagt'

export const renderLeftColumn = (state: State, ui: UiState, cb: FrameCallbacks): TemplateResult => {
  const m = state.accepted.milestone
  const decisions = [...state.decisions].reverse()
  const missingEstimates = state.draft.tasks.filter((t) => t.scope === 'release' && t.days === null)
  const openDefects = state.evidence.defects.filter((d) => d.status === 'open')
  const notRunCells = state.evidence.runs.flatMap((r) =>
    r.cells.filter((c) => c.result === 'not-run').map((c) => ({ run: r, cell: c })),
  )
  const sources = collectSources(state)
  const hasOpenQuestions = missingEstimates.length > 0 || openDefects.length > 0 || notRunCells.length > 0 || state.objections.length > 0

  return html`
    <aside class="col-left ${ui.mobileTab === 'facts' ? 'is-mobile-active' : ''}" aria-label="Was feststeht">
      <h2 class="col-heading">Was feststeht</h2>

      <section class="fact-section">
        <p class="fact-label">Zugesagter Termin</p>
        ${m ? html`
          <p class="fact-value tabular">${m.name}: ${long(m.date)}</p>
          <p class="fact-meta">${m.source.name}, ${day(m.source.date)}</p>
        ` : html`
          <p class="fact-empty">Kein Termin zugesagt.</p>
        `}
      </section>

      <section class="fact-section">
        <p class="fact-label">Entscheidungen</p>
        ${decisions.length === 0 ? html`
          <p class="fact-empty">Noch keine Entscheidungen festgehalten.</p>
        ` : html`
          <ul class="fact-list">
            ${decisions.map((d) => {
              const open = ui.expandedDecisions.has(d.id)
              return html`
                <li data-decision="${d.id}">
                  <button
                    type="button"
                    class="decision-btn"
                    aria-expanded="${open}"
                    @click=${() => cb.onToggleDecision(d.id)}
                  >
                    <span>
                      <span class="decision-title">${d.title}</span><br />
                      <span class="decision-kind">${decisionKindLabel(d.kind)}${d.end ? ` · ${short(d.end)}` : ''}</span>
                    </span>
                    <span>${open ? iconChevronDown() : iconChevronRight()}</span>
                  </button>
                  ${open ? html`
                    <div class="decision-detail">
                      ${d.reason ? html`<p><strong>Grund:</strong> ${d.reason}</p>` : ''}
                      <p><strong>Stand:</strong> Plan #${d.planRevision}, Belege #${d.evidenceRevision}</p>
                      <p><strong>Prognose damals:</strong> ${d.end ? long(d.end) : 'offen'}${d.slack !== null ? ` (${d.slack < 0 ? `${workdays(d.slack)} zu spät` : d.slack === 0 ? 'kein Puffer' : `${workdays(d.slack)} Puffer`})` : ''}</p>
                      ${d.evidence.defects.length || d.evidence.runs.length ? html`
                        <p><strong>Belege damals:</strong></p>
                        <ul class="decision-evidence">
                          ${d.evidence.defects.map((x) => html`<li>${x.id}, ${x.title}: ${x.status === 'open' ? 'offen' : 'behoben'}</li>`)}
                          ${d.evidence.runs.map((r) => {
                            const n = (k: string) => r.cells.filter((c) => c.result === k)
                            return html`<li>
                              ${r.id}, ${r.label} (${day(r.source.date)}): ${n('pass').length} bestanden${n('fail').length ? `, fehlgeschlagen: ${n('fail').map((c) => `${c.device}, ${c.network}`).join('; ')}` : ''}${n('not-run').length ? `, nicht ausgeführt: ${n('not-run').map((c) => `${c.device}, ${c.network}`).join('; ')}` : ''}.
                            </li>`
                          })}
                        </ul>
                        ${d.evidence.runs.length ? html`<button type="button" class="text-act" @click=${() => cb.onLink({ kind: 'run', id: d.evidence.runs.at(-1)!.id, label: '' })}>Testläufe öffnen</button>` : ''}
                      ` : html`<p>Es lagen keine Belege vor.</p>`}
                    </div>
                  ` : ''}
                </li>
              `
            })}
          </ul>
        `}
      </section>

      <section class="fact-section">
        <p class="fact-label">Offene Punkte</p>
        ${!hasOpenQuestions ? html`
          <p class="fact-empty">Keine offenen Punkte.</p>
        ` : html`
          <ul class="fact-list">
            ${missingEstimates.map((t) => html`
              <li>
                <button type="button" class="fact-link" data-task="${t.id}" @click=${() => cb.onLink({ kind: 'task', id: t.id, label: t.name })}>
                  ${t.name}<span class="fact-meta">Schätzung fehlt</span>
                </button>
              </li>
            `)}
            ${openDefects.map((d) => html`
              <li>
                <button type="button" class="fact-link" @click=${() => cb.onLink({ kind: 'defect', id: d.id, label: d.title })}>
                  ${d.title}<span class="fact-meta">Offener Fehler ${d.id}</span>
                </button>
              </li>
            `)}
            ${notRunCells.map(({ run, cell }) => html`
              <li>
                <button type="button" class="fact-link" @click=${() => cb.onLink({ kind: 'run', id: run.id, label: run.label })}>
                  ${cell.device}, ${cell.network}<span class="fact-meta">Nicht getestet in ${run.build}</span>
                </button>
              </li>
            `)}
            ${state.objections.map((o) => html`
              <li>Einwand: ${o.text}</li>
            `)}
          </ul>
        `}
      </section>

      <section class="fact-section">
        <p class="fact-label">Quellen</p>
        ${sources.length === 0 ? html`
          <p class="fact-empty">Noch keine Quellen.</p>
        ` : html`
          <ul class="fact-list">
            ${sources.map((s) => html`
              <li class="tabular">${s.name} <span class="fact-meta">${day(s.date)}</span></li>
            `)}
          </ul>
        `}
      </section>
    </aside>
  `
}

export const renderRightColumn = (
  state: State,
  ui: UiState,
  cb: FrameCallbacks,
  rightFigures: ReadonlyArray<Figure>,
): TemplateResult => html`
  <aside
    class="col-right ${ui.mobileTab === 'tools' ? 'is-mobile-active' : ''} ${ui.overlayOpen ? 'is-overlay-open' : ''}"
    aria-label="Was wir prüfen"
  >
    <h2 class="col-heading">Was wir prüfen</h2>
    <div class="col-right-scroll">
      ${rightFigures.length === 0 ? html`
        <p class="col-right-empty">Noch kein Werkzeug geöffnet.</p>
      ` : rightFigures.map((fig) =>
        fig.place === 'compact'
          ? renderCompactInstrument(state, fig, cb)
          : renderInstrumentPanel(state, ui, fig, cb),
      )}
    </div>
  </aside>
`

export const renderApp = (
  state: State,
  saveState: SaveState,
  notice: string | null,
  draftText: string,
  ui: UiState,
  cb: FrameCallbacks,
): TemplateResult => {
  const rightFigures = state.figures.filter((f) => f.place === 'beside' || f.place === 'wide' || f.place === 'compact')
  const toolCount = rightFigures.length
  const saveErr = saveMessage(saveState)
  const standingSinceQ = state.edits.filter((e) => e.sinceQuestion || e.withheld)
  const hasDraftDiff = state.edits.length > 0
  const late = (forecast(state.draft).slack ?? 0) < 0
  const hasWide = rightFigures.some((f) => f.place === 'wide')

  const editLine = (e: EditRecord) => html`
                  <div class="status-line">
                    <span class="status-line-text ${e.withheld ? 'is-withheld' : ''}">${e.label}: ${e.before} → ${e.after}${e.withheld ? ' (wird nicht mitgeschickt)' : ''}</span>
                    <span class="status-actions">
                      <button
                        type="button"
                        class="text-act is-muted"
                        data-act="withhold"
                        @click=${() => cb.onWithhold(e.id, !e.withheld)}
                      >${e.withheld ? 'doch mitschicken' : 'nicht mitschicken'}</button>
                      <button
                        type="button"
                        class="text-act is-muted"
                        data-act="undo"
                        @click=${() => cb.onUndo(e.id)}
                      >Rückgängig</button>
                    </span>
                  </div>
                `

  // Map each FigureKind to the latest turn request that brought it, so older inline turns show as references.
  const latestTurnForKind = new Map<FigureKind, string>()
  for (const t of state.turns) {
    if (t.answer?.figure) latestTurnForKind.set(t.answer.figure.kind, t.request)
  }

  const mobileFullFig = ui.mobileFullFigure
    ? state.figures.find((f) => f.kind === ui.mobileFullFigure!.kind) ?? {
        kind: ui.mobileFullFigure.kind,
        place: 'beside' as const,
        pinned: false,
        focus: {},
        origin: null,
      }
    : null

  return html`
    <div class="shell">
      <header class="topbar">
        <div class="topbar-left">
          <div class="project-wrap">
            <button
              type="button"
              class="project-trigger"
              aria-haspopup="menu"
              aria-expanded="${ui.projectMenuOpen}"
              @click=${cb.onToggleProjectMenu}
            >
              <span>${state.seed.name}</span>
              ${iconChevronDown()}
            </button>
            ${ui.projectMenuOpen ? html`
              <div class="project-menu" role="menu">
                ${ui.projects.map((p) => html`
                  <button
                    type="button"
                    role="menuitem"
                    class="project-menu-item ${p.id === ui.activeProjectId ? 'is-active' : ''}"
                    @click=${() => cb.onSelectProject(p.id)}
                  >${p.name}</button>
                `)}
                <div class="project-menu-sep"></div>
                <button
                  type="button"
                  role="menuitem"
                  class="project-menu-item"
                  @click=${cb.onNewProject}
                >Neues Projekt</button>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="topbar-right">
          <button
            type="button"
            class="top-btn overlay-toggle"
            aria-expanded="${ui.overlayOpen}"
            @click=${cb.onToggleOverlay}
          >Werkzeuge${toolCount > 0 ? ` ${toolCount}` : ''}</button>

          <button
            type="button"
            class="top-btn"
            data-act="undo"
            ?disabled=${state.edits.length === 0}
            @click=${() => cb.onUndo()}
          >${iconUndo()} Rückgängig</button>
        </div>
      </header>

      <div class="workspace ${hasWide ? 'has-wide' : ''} ${ui.overlayOpen ? 'is-tools-open' : ''}">
        ${renderLeftColumn(state, ui, cb)}

        <main class="sheet ${ui.mobileTab === 'chat' ? 'is-mobile-active' : ''}" aria-label="Gespräch">
          <div
            class="conversation"
            @scroll=${(e: Event) => cb.onConversationScroll((e.currentTarget as HTMLElement).scrollTop)}
          >
            ${state.turns.length === 0 ? html`
              <div class="empty-sheet">
                ${state.seed.starters.length > 0 ? html`
                  <p class="empty-question">Womit beginnen wir bei ${state.seed.name}?</p>
                  <div class="starter-list">
                    ${state.seed.starters.slice(0, 2).map((q) => html`
                      <button type="button" class="starter-btn" @click=${() => cb.onAsk(q)}>${q}</button>
                    `)}
                  </div>
                ` : ''}
              </div>
            ` : html`
              <div class="turns">
                ${state.turns.map((turn) => {
                  const figSpec = turn.answer?.figure ?? null
                  const figState = figSpec ? state.figures.find((f) => f.kind === figSpec.kind) : undefined
                  const isLatestForKind = figSpec ? latestTurnForKind.get(figSpec.kind) === turn.request : false
                  const showInline = Boolean(figSpec && figState && figState.place === 'inline' && isLatestForKind && ui.mobileFullFigure?.kind !== figSpec.kind)

                  // A suggestion belongs to the newest answer. The options view has its own buttons, so they are not repeated.
                  const optionsOpen = state.figures.some((f) => f.kind === 'options' && ['inline', 'beside', 'wide'].includes(f.place))
                  const proposals = turn !== state.turns.at(-1) ? [] : (turn.answer?.propose ?? []).filter((p) =>
                    p.kind === 'undo' || p.kind === 'accept-draft' || p.kind === 'discard-draft' ? state.edits.length > 0 : !optionsOpen && late)

                  return html`
                    <article class="turn" data-turn="${turn.request}">
                      <div class="user-msg-row">
                        <div class="user-bubble">${turn.text}</div>
                      </div>

                      ${turn.answer ? html`
                        <div class="answer-block">
                          ${turn.answer.text.map((p) => html`
                            <p class="answer-p">
                              ${renderProse(p, cb.onLink, cb.onHoverTask, ui.selectedTask, ui.hoveredTask)}
                            </p>
                          `)}

                          ${figSpec ? (
                            showInline && figState
                              ? renderInstrumentPanel(state, ui, figState, cb, { turnId: turn.request })
                              : html`
                                <button
                                  type="button"
                                  class="inline-ref"
                                  data-ref-figure="${figSpec.kind}"
                                  @click=${() => {
                                    if (window.matchMedia('(max-width: 760px)').matches) {
                                      cb.onOpenMobileFull(figSpec.kind, turn.request)
                                    } else {
                                      cb.onPlace(figSpec.kind, 'beside')
                                    }
                                  }}
                                >
                                  <span class="inline-ref-icon">${figureIcon(figSpec.kind)}</span>
                                  <span class="inline-ref-name">${FIGURE_TITLES[figSpec.kind]}</span>
                                  ${isLatestForKind ? html`<span class="inline-ref-fact">${figureKeyFact(state, figSpec.kind)}</span>` : ''}
                                  <span class="inline-ref-chev">${iconChevronRight()}</span>
                                </button>
                              `
                          ) : ''}

                          ${proposals.length > 0 ? html`
                            <div class="proposal-row">
                              ${proposals.map((p) => html`
                                <button
                                  type="button"
                                  class="proposal-btn"
                                  @click=${() => cb.onConfirmProposal(p)}
                                >${proposalLabel(p)}</button>
                              `)}
                            </div>
                          ` : ''}

                          ${turn.answer.next.length > 0 ? html`
                            <div class="next-row">
                              ${turn.answer.next.slice(0, 2).map((q) => html`
                                <button type="button" class="next-btn" @click=${() => cb.onAsk(q)}>${q}</button>
                              `)}
                            </div>
                          ` : ''}
                        </div>
                      ` : turn.failed ? html`
                        <div class="failed-line">
                          <span>${turn.failed}</span>
                          <button type="button" class="text-act" @click=${() => cb.onAsk(turn.text)}>Nochmals fragen</button>
                        </div>
                      ` : html`
                        <div class="pending-line">
                          <span>Antwort wird vorbereitet…</span>
                          <button type="button" class="text-act is-muted" @click=${cb.onStop}>Abbrechen</button>
                        </div>
                      `}
                    </article>
                  `
                })}
              </div>
            `}
          </div>

          <div class="composer-dock">
            ${(saveErr || notice || standingSinceQ.length > 0 || hasDraftDiff) ? html`
              <div class="status-strip">
                ${saveErr ? html`
                  <div class="status-line is-error" role="alert">
                    <span class="status-line-text">${saveErr}</span>
                  </div>
                ` : ''}

                ${notice ? html`
                  <div class="status-line is-error" role="status">
                    <span class="status-line-text">${notice}</span>
                    <button type="button" class="icon-btn" aria-label="Hinweis schliessen" @click=${cb.onDismissNotice}>${iconClose()}</button>
                  </div>
                ` : ''}

                ${standingSinceQ.length > 2 ? html`
                  <details class="status-more">
                    <summary>${standingSinceQ.length} Änderungen ${state.edits.some((e) => e.withheld) ? 'neu oder zurückgehalten' : 'seit deiner letzten Frage'}</summary>
                    ${standingSinceQ.map(editLine)}
                  </details>
                ` : standingSinceQ.map(editLine)}

                ${hasDraftDiff ? html`
                  <div class="status-line">
                    <span class="status-line-text">Entwurf weicht vom zugesagten Plan ab.</span>
                    <span class="status-actions">
                      <button type="button" class="text-act" @click=${cb.onAcceptDraft}>Übernehmen</button>
                      <button type="button" class="text-act is-muted" @click=${cb.onDiscardDraft}>Verwerfen</button>
                    </span>
                  </div>
                ` : ''}
              </div>
            ` : ''}

            <form
              class="composer-box"
              @submit=${(e: SubmitEvent) => {
                e.preventDefault()
                if (draftText.trim()) cb.onAsk(draftText)
              }}
            >
              <textarea
                class="composer-input"
                rows="1"
                placeholder="Fragen, einwenden, entscheiden"
                aria-label="Fragen, einwenden, entscheiden"
                .value=${draftText}
                @input=${(e: Event) => {
                  const ta = e.currentTarget as HTMLTextAreaElement
                  ta.style.height = 'auto'
                  ta.style.height = `${Math.min(140, ta.scrollHeight)}px`
                  cb.onComposerInput(ta.value)
                }}
                @keydown=${(e: KeyboardEvent) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    if (draftText.trim()) cb.onAsk(draftText)
                  }
                }}
              ></textarea>
              <span class="composer-foot">Offline, ohne Modell</span>
              <button
                type="submit"
                class="composer-send"
                aria-label="Senden"
                ?disabled=${!draftText.trim()}
              >${iconArrowUp()}</button>
            </form>
          </div>
        </main>

        ${renderRightColumn(state, ui, cb, rightFigures)}
      </div>

      <div
        class="overlay-backdrop ${ui.overlayOpen ? 'is-open' : ''}"
        @click=${cb.onToggleOverlay}
      ></div>

      <nav class="mobile-nav" aria-label="Bereiche">
        <button
          type="button"
          class="mobile-nav-btn ${ui.mobileTab === 'facts' ? 'is-active' : ''}"
          @click=${() => cb.onMobileTab('facts')}
        >Steht fest</button>
        <button
          type="button"
          class="mobile-nav-btn ${ui.mobileTab === 'chat' ? 'is-active' : ''}"
          @click=${() => cb.onMobileTab('chat')}
        >Gespräch</button>
        <button
          type="button"
          class="mobile-nav-btn ${ui.mobileTab === 'tools' ? 'is-active' : ''}"
          @click=${() => cb.onMobileTab('tools')}
        >Werkzeuge${toolCount > 0 ? ` ${toolCount}` : ''}</button>
      </nav>

      ${mobileFullFig ? html`
        <div class="mobile-full-instrument" role="dialog" aria-label="${FIGURE_TITLES[mobileFullFig.kind]}">
          <div class="mobile-full-bar">
            <button type="button" class="mobile-back-btn" @click=${cb.onCloseMobileFull}>
              ${iconChevronLeft()} Zurück zur Antwort
            </button>
          </div>
          <div class="mobile-full-body">
            ${renderInstrumentPanel(state, ui, mobileFullFig, cb, { isMobileFull: true })}
          </div>
        </div>
      ` : ''}

      <div class="sr-only" aria-live="polite" aria-atomic="true">${ui.announcement}</div>
    </div>
  `
}

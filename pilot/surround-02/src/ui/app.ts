import { render } from 'lit-html'
import { respond } from '../brain/brain.ts'
import type { FigureKind, Place, Proposal } from '../core/journal.ts'
import { short } from '../core/calendar.ts'
import { taskOf, type Op } from '../core/model.ts'
import { tooEarly } from '../core/schedule.ts'
import { Store, type Disk } from '../core/store.ts'
import { renderApp, type FrameCallbacks } from './frame.ts'
import type { LinkTarget } from './prose.ts'
import {
  createUiState,
  loadPersistedUi,
  loadProjects,
  savePersistedUi,
  saveProjects,
  seedForProject,
  type PersistedUi,
  type ProjectMeta,
} from './ui-state.ts'

const disk: Disk = {
  get: (k) => localStorage.getItem(k),
  set: (k, v) => localStorage.setItem(k, v),
}

export const mountApp = (root: HTMLElement): void => {
  const projects = loadProjects()
  const persisted: PersistedUi = loadPersistedUi()
  const initialProject = projects.find((p) => p.id === persisted.projectId) ?? projects[0]!
  persisted.projectId = initialProject.id
  const ui = createUiState(projects, initialProject.id)

  let store = new Store(seedForProject(initialProject), disk, respond)
  let unsubscribe = () => {}
  let scrollRestorePending = true

  const announce = (msg: string) => {
    ui.announcement = ''
    paint()
    requestAnimationFrame(() => {
      ui.announcement = msg
      paint()
    })
  }

  const getDraft = () => persisted.drafts[ui.activeProjectId] ?? ''

  const setDraft = (val: string) => {
    persisted.drafts[ui.activeProjectId] = val
    savePersistedUi(persisted)
  }

  const isReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

  /** FLIP animation for an instrument moving between inline and right column. */
  const withFlip = (kind: FigureKind, action: () => void) => {
    const beforeEl = root.querySelector(`[data-figure="${kind}"]`) as HTMLElement | null
    const beforeRect = beforeEl && !isReducedMotion() ? beforeEl.getBoundingClientRect() : null
    action()
    if (!beforeRect) return
    const afterEl = root.querySelector(`[data-figure="${kind}"]`) as HTMLElement | null
    if (!afterEl) return
    const afterRect = afterEl.getBoundingClientRect()
    const dx = beforeRect.left - afterRect.left
    const dy = beforeRect.top - afterRect.top
    const sx = beforeRect.width / Math.max(1, afterRect.width)
    const sy = beforeRect.height / Math.max(1, afterRect.height)
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return
    afterEl.style.transformOrigin = 'top left'
    afterEl.style.transition = 'none'
    afterEl.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`
    afterEl.getBoundingClientRect()
    afterEl.style.transition = 'transform 220ms cubic-bezier(0.2, 0, 0, 1)'
    afterEl.style.transform = ''
    const cleanup = () => {
      afterEl.style.transition = ''
      afterEl.style.transform = ''
      afterEl.style.transformOrigin = ''
    }
    afterEl.addEventListener('transitionend', cleanup, { once: true })
    setTimeout(cleanup, 260)
  }

  /** Keep at most 2 full panels (`beside` or `wide`) in the right column; compact oldest unpinned if exceeded. */
  const enforceRightCapacity = (justOpened: FigureKind) => {
    const full = store.state.figures.filter(
      (f) => f.kind !== justOpened && (f.place === 'beside' || f.place === 'wide'),
    )
    if (full.length >= 2) {
      const candidate = full.find((f) => !f.pinned)
      if (candidate) store.place(candidate.kind, 'compact')
    }
  }

  const ensureVisible = (kind: FigureKind) => {
    const fig = store.state.figures.find((f) => f.kind === kind)
    if (window.matchMedia('(max-width: 760px)').matches) {
      ui.mobileFullFigure = { kind, returnTurn: null, returnFocusSelector: null }
      paint()
      return
    }
    if (!fig || (fig.place !== 'beside' && fig.place !== 'wide')) {
      enforceRightCapacity(kind)
      store.place(kind, 'beside')
    }
    if (window.matchMedia('(max-width: 1099px)').matches) {
      ui.overlayOpen = true
      paint()
    }
  }

  const openProject = (meta: ProjectMeta) => {
    unsubscribe()
    ui.activeProjectId = meta.id
    ui.projectMenuOpen = false
    ui.selectedTask = null
    ui.hoveredTask = null
    ui.planPreviewOp = null
    ui.planNote = null
    ui.planKeyboardTask = null
    ui.mobileFullFigure = null
    ui.overlayOpen = false
    ui.acceptingOption = null
    ui.objectionOpen = false
    ui.capacityWeek = null
    ui.sequenceTrace = null
    ui.sequenceStep = null
    persisted.projectId = meta.id
    savePersistedUi(persisted)
    store = new Store(seedForProject(meta), disk, respond)
    unsubscribe = store.subscribe(() => paint())
    scrollRestorePending = true
    paint()
  }

  const cb: FrameCallbacks = {
    onToggleProjectMenu: () => {
      ui.projectMenuOpen = !ui.projectMenuOpen
      paint()
    },
    onSelectProject: (id) => {
      const found = ui.projects.find((p) => p.id === id)
      if (found) openProject(found)
    },
    onNewProject: () => {
      const n = ui.projects.length
      const today = new Date().toISOString().slice(0, 10)
      const meta: ProjectMeta = { id: `projekt-${Date.now()}`, name: `Projekt ${n}`, today }
      ui.projects = [...ui.projects, meta]
      saveProjects(ui.projects)
      openProject(meta)
      requestAnimationFrame(() => {
        const ta = root.querySelector<HTMLTextAreaElement>('.composer-input')
        ta?.focus()
      })
    },
    onUndo: (editId) => {
      store.undo(editId)
      announce('Änderung rückgängig gemacht.')
    },
    onWithhold: (editId, on) => {
      store.withhold(editId, on)
    },
    onAcceptDraft: () => {
      store.confirm({ kind: 'accept-draft' })
      announce('Geänderter Plan übernommen.')
    },
    onDiscardDraft: () => {
      store.discard()
      announce('Entwurf verworfen.')
    },
    onConfirmProposal: (p: Proposal) => {
      if (p.kind === 'accept-option') {
        ui.acceptingOption = p.option
        ui.acceptReason = ''
        ensureVisible('options')
        paint()
        return
      }
      store.confirm(p)
      announce('Vorschlag ausgeführt.')
    },
    onDismissNotice: () => {
      store.dismissNotice()
    },
    onAsk: (text) => {
      setDraft('')
      const ta = root.querySelector<HTMLTextAreaElement>('.composer-input')
      if (ta) ta.style.height = 'auto'
      ui.sequenceStep = null
      ui.planNote = null
      // Bring the question to the top, so a long answer is read from its beginning.
      const show = () => {
        const conv = root.querySelector<HTMLElement>('.conversation')
        const turn = [...root.querySelectorAll<HTMLElement>('[data-turn]')].at(-1)
        if (conv && turn) {
          conv.scrollTop += turn.getBoundingClientRect().top - conv.getBoundingClientRect().top - 20
          persisted.scrolls[ui.activeProjectId] = conv.scrollTop
          savePersistedUi(persisted)
        }
      }
      const answered = store.ask(text)
      show()
      void answered.then(show)
    },
    onStop: () => {
      store.stop()
    },
    onComposerInput: (value) => {
      setDraft(value)
      paint()
    },
    onConversationScroll: (scrollTop) => {
      persisted.scrolls[ui.activeProjectId] = scrollTop
      savePersistedUi(persisted)
    },
    onLink: (target: LinkTarget) => {
      if (target.kind === 'task') {
        ui.selectedTask = target.id
        const planningVisible = store.state.figures.find(
          (f) => (f.kind === 'plan' || f.kind === 'graph' || f.kind === 'capacity') &&
            (f.place === 'inline' || f.place === 'beside' || f.place === 'wide'),
        )
        const targetKind: FigureKind = planningVisible ? planningVisible.kind : 'plan'
        store.focus(targetKind, { task: target.id })
        if (!planningVisible) ensureVisible('plan')
        else paint()
      } else if (target.kind === 'trace') {
        ui.sequenceTrace = target.id
        ui.sequenceStep = null
        store.focus('sequence', { trace: target.id })
        ensureVisible('sequence')
      } else if (target.kind === 'run') {
        ensureVisible('tests')
      } else if (target.kind === 'defect') {
        ensureVisible('sequence')
      } else if (target.kind === 'decision') {
        ui.expandedDecisions.add(target.id)
        if (window.matchMedia('(max-width: 760px)').matches) ui.mobileTab = 'facts'
        paint()
      }
    },
    onToggleDecision: (id) => {
      if (ui.expandedDecisions.has(id)) ui.expandedDecisions.delete(id)
      else ui.expandedDecisions.add(id)
      paint()
    },
    onMobileTab: (tab) => {
      ui.mobileTab = tab
      paint()
    },
    onOpenMobileFull: (kind, returnTurn) => {
      ui.mobileFullFigure = { kind, returnTurn, returnFocusSelector: `[data-ref-figure="${kind}"]` }
      paint()
    },
    onCloseMobileFull: () => {
      const ret = ui.mobileFullFigure
      ui.mobileFullFigure = null
      ui.mobileTab = 'chat'
      paint()
      requestAnimationFrame(() => {
        if (ret?.returnTurn) {
          const turnEl = root.querySelector<HTMLElement>(`[data-turn="${ret.returnTurn}"]`)
          turnEl?.scrollIntoView({ block: 'nearest' })
          const btn = turnEl?.querySelector<HTMLElement>('button')
          btn?.focus()
        }
      })
    },
    onToggleOverlay: () => {
      ui.overlayOpen = !ui.overlayOpen
      paint()
    },
    onPlace: (kind: FigureKind, place: Place) => {
      const prevFocused = document.activeElement as HTMLElement | null
      const focusTask = prevFocused?.getAttribute('data-task')
      withFlip(kind, () => {
        if (place === 'beside' || place === 'wide') {
          enforceRightCapacity(kind)
          if (window.matchMedia('(max-width: 1099px)').matches) ui.overlayOpen = true
        }
        store.place(kind, place)
      })
      requestAnimationFrame(() => {
        if (place === 'closed') {
          const ref = root.querySelector<HTMLElement>(`[data-ref-figure="${kind}"]`)
          ref?.focus()
        } else if (focusTask) {
          const el = root.querySelector<HTMLElement>(`[data-figure="${kind}"] [data-task="${focusTask}"]`)
          el?.focus()
        } else if (!document.activeElement || document.activeElement === document.body) {
          // The pressed button is gone with the old place: go on at the view itself.
          const fig = `[data-figure="${kind}"]`
          root.querySelector<HTMLElement>(place === 'compact' ? `${fig} .panel-compact-main` : `${fig} [data-act="${place === 'wide' ? 'beside' : 'wide'}"]`)?.focus()
        }
      })
    },
    onPin: (kind, on) => {
      store.pin(kind, on)
    },
    onToggleTextAlt: (kind) => {
      if (ui.textAltOpen.has(kind)) ui.textAltOpen.delete(kind)
      else ui.textAltOpen.add(kind)
      paint()
    },
    onSelectTask: (taskId) => {
      if (ui.selectedTask !== taskId) {
        ui.selectedTask = taskId
        paint()
      }
    },
    onHoverTask: (taskId) => {
      if (ui.hoveredTask !== taskId) {
        ui.hoveredTask = taskId
        paint()
      }
    },
    onPreview: (op: Op | null, keyboardTask?: string | null) => {
      ui.planPreviewOp = op
      if (keyboardTask !== undefined) ui.planKeyboardTask = keyboardTask
      paint()
    },
    onCommitEdit: (op: Op, announceText?: string) => {
      ui.planNote = null
      const held = op.op === 'start' ? tooEarly(store.state.draft, op.task, op.start) : null
      if (held && op.op === 'start') {
        const name = (id: string) => taskOf(store.state.draft, id)?.name ?? id
        ui.planNote = `${name(op.task)} kann nicht vor ${short(held.start)} beginnen: Vorher muss ${name(held.by)} fertig sein.`
        paint()
        return
      }
      const id = store.edit(op, 'hand')
      if (id && announceText) announce(announceText)
    },
    onSetConnectFrom: (taskId) => {
      ui.graphConnectFrom = taskId
      paint()
    },
    onChangeWeek: (weekMonday) => {
      ui.capacityWeek = weekMonday
      store.focus('capacity', { week: weekMonday })
      paint()
    },
    onSelectTrace: (traceId) => {
      ui.sequenceTrace = traceId
      ui.sequenceStep = null
      store.focus('sequence', { trace: traceId })
      ensureVisible('sequence')
      paint()
    },
    onSetStep: (step) => {
      ui.sequenceStep = step
      paint()
    },
    onFocusTask: (taskId) => {
      ui.selectedTask = taskId
      store.focus('plan', { task: taskId })
      ensureVisible('plan')
      paint()
    },
    onStartAccept: (optId) => {
      ui.acceptingOption = optId
      ui.acceptReason = ''
      paint()
      if (optId) {
        requestAnimationFrame(() => {
          const input = root.querySelector<HTMLInputElement>(`#reason-${optId}`)
          input?.focus()
        })
      }
    },
    onAcceptReasonInput: (text) => {
      ui.acceptReason = text
    },
    onConfirmOption: (p, reason = '') => {
      store.confirm(p, reason)
      ui.acceptingOption = null
      ui.acceptReason = ''
      announce('Entscheidung festgehalten.')
    },
    onToggleObjection: (open) => {
      ui.objectionOpen = open
      ui.objectionText = ''
      paint()
    },
    onObjectionInput: (text) => {
      ui.objectionText = text
    },
    onSubmitObjection: (text) => {
      store.object(text, null)
      ui.objectionOpen = false
      ui.objectionText = ''
      announce('Einwand festgehalten.')
    },
    onMessageChange: (text) => {
      store.message(text)
    },
    onCopyMessage: (text) => {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(text).catch(() => {})
      }
      ui.copiedAt = Date.now()
      announce('Nachricht kopiert.')
      paint()
      setTimeout(() => paint(), 2600)
    },
    onFocusDecision: (decisionId) => {
      ui.expandedDecisions.add(decisionId)
      if (window.matchMedia('(max-width: 760px)').matches) ui.mobileTab = 'facts'
      paint()
      requestAnimationFrame(() => {
        const el = root.querySelector<HTMLElement>(`[data-decision="${decisionId}"]`)
        el?.scrollIntoView({ block: 'nearest' })
      })
    },
  }

  const draw = () => render(renderApp(store.state, store.save, store.notice, getDraft(), ui, cb), root)
  /** True when an instrument got a different width than it was drawn for. */
  const measure = (): boolean => {
    let changed = false
    for (const el of root.querySelectorAll<HTMLElement>('.panel[data-figure]')) {
      const room = el.clientWidth - 32, kind = el.dataset.figure as FigureKind
      if (room > 0 && Math.abs((ui.room.get(kind) ?? 0) - room) > 3) { ui.room.set(kind, room); changed = true }
    }
    return changed
  }
  const paint = () => {
    draw()
    if (measure()) draw()
    if (scrollRestorePending) {
      scrollRestorePending = false
      requestAnimationFrame(() => {
        const conv = root.querySelector<HTMLElement>('.conversation')
        const savedScroll = persisted.scrolls[ui.activeProjectId]
        if (conv && typeof savedScroll === 'number') {
          conv.scrollTop = savedScroll
        }
      })
    }
  }

  // Global Escape handler: closes the topmost thing
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    if (ui.projectMenuOpen) {
      ui.projectMenuOpen = false
      paint()
    } else if (ui.planPreviewOp) {
      ui.planPreviewOp = null
      ui.planKeyboardTask = null
      paint()
    } else if (ui.mobileFullFigure) {
      cb.onCloseMobileFull()
    } else if (ui.overlayOpen) {
      ui.overlayOpen = false
      paint()
    } else {
      const wide = store.state.figures.find((f) => f.place === 'wide')
      if (wide) store.place(wide.kind, 'beside')
    }
  })

  // Close project menu on outside click
  window.addEventListener('click', (e) => {
    if (!ui.projectMenuOpen) return
    const target = e.target as HTMLElement
    if (!target.closest('.project-wrap')) {
      ui.projectMenuOpen = false
      paint()
    }
  })

  window.addEventListener('resize', () => paint())
  unsubscribe = store.subscribe(() => paint())
  paint()
}

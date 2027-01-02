import type { FigureKind } from '../core/journal.ts'
import type { Op, Seed } from '../core/model.ts'
import { empty, leihregal } from '../core/seed.ts'

export interface ProjectMeta {
  readonly id: string
  readonly name: string
  readonly today: string
  readonly builtIn?: boolean
}

export interface PersistedUi {
  projectId: string
  drafts: Record<string, string>
  scrolls: Record<string, number>
}

const PROJECTS_KEY = 'surround02.ui.projects.v1'
const UI_KEY = 'surround02.ui.state.v1'

const safeGet = (key: string): string | null => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const safeSet = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Ignore UI preference storage errors; Store tracks its own save state.
  }
}

export const loadProjects = (): ProjectMeta[] => {
  const base: ProjectMeta = { id: leihregal.id, name: leihregal.name, today: leihregal.today, builtIn: true }
  const raw = safeGet(PROJECTS_KEY)
  if (!raw) return [base]
  try {
    const parsed = JSON.parse(raw) as ProjectMeta[]
    if (!Array.isArray(parsed)) return [base]
    const extras = parsed.filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.id !== leihregal.id)
    return [base, ...extras]
  } catch {
    return [base]
  }
}

export const saveProjects = (projects: ReadonlyArray<ProjectMeta>): void => {
  safeSet(PROJECTS_KEY, JSON.stringify(projects.filter((p) => !p.builtIn)))
}

export const seedForProject = (meta: ProjectMeta): Seed => {
  if (meta.id === leihregal.id) return leihregal
  return { ...empty(meta.today), id: meta.id, name: meta.name }
}

export const loadPersistedUi = (): PersistedUi => {
  const fallback: PersistedUi = { projectId: leihregal.id, drafts: {}, scrolls: {} }
  const raw = safeGet(UI_KEY)
  if (!raw) return fallback
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedUi>
    return {
      projectId: typeof parsed.projectId === 'string' ? parsed.projectId : leihregal.id,
      drafts: parsed.drafts && typeof parsed.drafts === 'object' ? parsed.drafts : {},
      scrolls: parsed.scrolls && typeof parsed.scrolls === 'object' ? parsed.scrolls : {},
    }
  } catch {
    return fallback
  }
}

export const savePersistedUi = (ui: PersistedUi): void => {
  safeSet(UI_KEY, JSON.stringify(ui))
}

export interface UiState {
  projects: ProjectMeta[]
  activeProjectId: string
  projectMenuOpen: boolean
  selectedTask: string | null
  hoveredTask: string | null
  expandedDecisions: Set<string>
  textAltOpen: Set<FigureKind>
  /** Hypothetical live edit while dragging or stepping with keyboard in plan. */
  planPreviewOp: Op | null
  /** Why a move had no effect. */
  planNote: string | null
  /** Live keyboard editing mode for plan task */
  planKeyboardTask: string | null
  /** Mobile bottom tab: 'facts' | 'chat' | 'tools' */
  mobileTab: 'facts' | 'chat' | 'tools'
  /** Full-page instrument on 390px screens, plus return target */
  mobileFullFigure: { kind: FigureKind; returnTurn: string | null; returnFocusSelector: string | null } | null
  /** Overlay panel open on 761..1099px screens */
  overlayOpen: boolean
  /** Pending accept-option reason input */
  acceptingOption: 'move-date' | 'cut-scope' | null
  acceptReason: string
  /** Pending objection form in options */
  objectionOpen: boolean
  objectionText: string
  /** Selected capacity week (Monday ISO) */
  capacityWeek: string | null
  /** Selected sequence trace & step */
  sequenceTrace: string | null
  sequenceStep: number | null
  /** Graph drag-to-connect state */
  graphConnectFrom: string | null
  /** Live region announcement */
  announcement: string
  /** Inner width of each open instrument, measured after painting. */
  room: Map<FigureKind, number>
  /** Copied indicator for update */
  copiedAt: number
}

export const createUiState = (projects: ProjectMeta[], activeProjectId: string): UiState => ({
  projects,
  activeProjectId,
  projectMenuOpen: false,
  selectedTask: null,
  hoveredTask: null,
  expandedDecisions: new Set(),
  textAltOpen: new Set(),
  planPreviewOp: null,
  planNote: null,
  planKeyboardTask: null,
  mobileTab: 'chat',
  mobileFullFigure: null,
  overlayOpen: false,
  acceptingOption: null,
  acceptReason: '',
  objectionOpen: false,
  objectionText: '',
  capacityWeek: null,
  sequenceTrace: null,
  sequenceStep: null,
  graphConnectFrom: null,
  announcement: '',
  copiedAt: 0,
  room: new Map(),
})

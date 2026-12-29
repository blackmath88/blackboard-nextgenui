// The deterministic gate for assistant proposals. Pure. It answers, per proposal: may this exist, here, now?
// Order: stale basis → permission (experience policy) → known module / existing reference → typed bounds → layout rules.
// A proposal that passes is still only a proposal: the host applies it by policy or on the user's click.
import type { WorkspaceOp } from '../assistant/contract.ts'
import { CATALOGUE } from './catalogue.ts'
import type { ExperienceDefinition } from './experiences.ts'
import type { Mode, ModuleId, Region } from './journal.ts'

export interface Instance { readonly id: string; readonly module: ModuleId; readonly mode: Mode; readonly region: Region; readonly pinned?: boolean }

/** What the validator may consult about the board. Supplied by the host from the engine bridge. */
export interface BoardFacts {
  readonly kindOf: (id: string) => string | null
  readonly isOption: (id: string) => boolean
  readonly assumptionBounds: (id: string) => { readonly min: number; readonly max: number } | null
}

export interface Verdict { readonly ok: boolean; readonly reason: string }
const ok: Verdict = { ok: true, reason: '' }
const no = (reason: string): Verdict => ({ ok: false, reason })

export interface Context {
  readonly experience: ExperienceDefinition
  readonly instances: ReadonlyArray<Instance>
  /** The layout revision when the question was sent, the one the proposal claims to have read, and the one now. */
  readonly capturedLayout: number
  readonly basisLayout: number
  readonly currentLayout: number
  readonly board: BoardFacts
}

/** Composed for a layout that is no longer there. The same for panels and for figures. */
export const stale = (ctx: Pick<Context, 'basisLayout' | 'capturedLayout' | 'currentLayout'>): Verdict | null =>
  ctx.basisLayout !== ctx.capturedLayout ? no(`stale: read layout ${ctx.basisLayout}, the request saw ${ctx.capturedLayout}`)
    : ctx.currentLayout !== ctx.capturedLayout ? no(`stale: the workspace changed while waiting (layout ${ctx.capturedLayout} → ${ctx.currentLayout})`) : null

export const validateOp = (op: WorkspaceOp, ctx: Context): Verdict => {
  const late = stale(ctx)
  if (late) return late
  if (!ctx.experience.assistant.propose.includes(op.op)) return no(`the assistant may not propose "${op.op}" in this experience`)
  const inst = (id: string) => ctx.instances.find((i) => i.id === id)
  switch (op.op) {
    case 'mount': {
      if (!ctx.experience.modules.includes(op.module)) return no(`${op.module} is not part of this experience`)
      const c = CATALOGUE[op.module]
      if (!c.modes.includes(op.mode)) return no(`${op.module} has no ${op.mode} mode`)
      if (!c.regions.includes(op.region)) return no(`${op.module} cannot sit ${op.region === 'inline' ? 'inline' : `on the ${op.region}`}`)
      if (ctx.instances.some((i) => i.module === op.module)) return no(`${op.module} is already in the workspace`)
      return ok
    }
    case 'unmount': {
      const i = inst(op.instance)
      if (!i) return no(`unknown instance ${op.instance}`)
      if (i.module === 'conversation') return no('the conversation stays: only the user can close it')
      if (i.pinned) return no('pinned by you: only you can put it away')
      return ok
    }
    case 'present': {
      const i = inst(op.instance)
      if (!i) return no(`unknown instance ${op.instance}`)
      const c = CATALOGUE[i.module]
      if (!c.modes.includes(op.mode)) return no(`${i.module} has no ${op.mode} mode`)
      if (!c.regions.includes(op.region)) return no(`${i.module} cannot sit ${op.region}`)
      if (i.mode === op.mode && i.region === op.region) return no('already presented that way')
      return ok
    }
    case 'adjust': {
      const b = ctx.board.assumptionBounds(op.assumption)
      if (!b) return no(`unknown assumption ${op.assumption}`)
      if (op.value < b.min || op.value > b.max) return no(`value ${op.value} is outside ${b.min}–${b.max}`)
      return ok
    }
    case 'select':
      return ctx.board.isOption(op.entity) ? ok : no(`unknown option ${op.entity}`)
    case 'review':
      return ctx.board.kindOf(op.decision) === 'decision' ? ok : no(`unknown decision ${op.decision}`)
  }
}

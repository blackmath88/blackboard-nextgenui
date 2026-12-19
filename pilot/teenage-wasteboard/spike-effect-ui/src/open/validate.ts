// The gate for an open session's assistant operations. Pure. On top of the layout checks every experience gets,
// it enforces the open-session rules:
//   - an alternative or criterion can be laid out only if the person named it (no invented options);
//   - a rating needs the person's own words as its quote (no invented facts);
//   - weights and choices are suggestions that wait for the person (policy, see experiences.ts);
//   - a pinned instrument is never removed by anyone but the person.
import type { WorkspaceOp } from '../assistant/contract.ts'
import type { ModuleId } from '../workspace/journal.ts'
import { type BoardFacts, type Instance, validateOp, type Verdict } from '../workspace/validate.ts'
import type { ExperienceDefinition } from '../workspace/experiences.ts'
import { type FrameSpec, norm, saidBy } from './frame.ts'
import type { OpenOp } from './protocol.ts'

export interface OpenContext {
  readonly experience: ExperienceDefinition
  readonly instances: ReadonlyArray<Instance>
  readonly capturedLayout: number
  readonly basisLayout: number
  readonly currentLayout: number
  readonly board: BoardFacts
  readonly frame: FrameSpec | null
  /** Everything the person has typed in this session (their words, for the said-by rule). */
  readonly said: ReadonlyArray<string>
  readonly weights: ReadonlyArray<{ readonly label: string; readonly value: number }>
}

const no = (reason: string): Verdict => ({ ok: false, reason })
const ok: Verdict = { ok: true, reason: '' }

/** A frame entry by label, case and punctuation ignored. */
export const resolve = (list: ReadonlyArray<{ key: string; label: string }>, label: string) =>
  list.find((n) => norm(n.label) === norm(label)) ?? null

export const validateOpen = (op: OpenOp, ctx: OpenContext): Verdict => {
  if (!ctx.experience.assistant.propose.includes(op.op)) return no(`the assistant may not propose "${op.op}" here`)
  switch (op.op) {
    case 'mount': case 'present': case 'unmount': {
      if (op.op === 'unmount' && ctx.instances.find((i) => i.id === op.instance)?.pinned) return no('pinned by you: only you can put it away')
      return validateOp(op as WorkspaceOp, ctx)
    }
    case 'frame': {
      const unnamed = [...op.options, ...op.criteria].filter((l) => !saidBy(l, ctx.said))
      if (unnamed.length) return no(`not named by you: ${unnamed.map((u) => `"${u}"`).join(', ')}`)
      const fresh = [...op.options.filter((o) => !resolve(ctx.frame?.options ?? [], o)), ...op.criteria.filter((c) => !resolve(ctx.frame?.criteria ?? [], c))]
      if (fresh.length === 0) return no('nothing new to lay out')
      // Counted on the merged frame: at most 8 alternatives and 8 criteria in one comparison.
      const opts = (ctx.frame?.options.length ?? 0) + op.options.filter((o) => !resolve(ctx.frame?.options ?? [], o)).length
      const crits = (ctx.frame?.criteria.length ?? 0) + op.criteria.filter((c) => !resolve(ctx.frame?.criteria ?? [], c)).length
      if (opts > 8) return no('too many alternatives for one comparison (8 at most)')
      if (crits > 8) return no('too many criteria for one comparison (8 at most)')
      return ok
    }
    case 'rate': {
      if (!ctx.frame) return no('there is no comparison yet')
      if (!resolve(ctx.frame.options, op.option)) return no(`unknown alternative "${op.option}"`)
      if (!resolve(ctx.frame.criteria, op.criterion)) return no(`unknown criterion "${op.criterion}"`)
      if (!saidBy(op.quote, ctx.said)) return no('the quote is not something you said')
      return ok
    }
    case 'weigh': {
      if (!ctx.frame) return no('there is no comparison yet')
      const c = resolve(ctx.frame.criteria, op.criterion)
      if (!c) return no(`unknown criterion "${op.criterion}"`)
      if (ctx.weights.find((w) => norm(w.label) === norm(c.label))?.value === op.value) return no('that is already the weight')
      return ok
    }
    case 'choose':
      if (!ctx.frame) return no('there is no comparison yet')
      return resolve(ctx.frame.options, op.option) ? ok : no(`unknown alternative "${op.option}"`)
  }
}

/** Words that name an instrument. A module the person closed or declined comes back only when they name it. */
const NAMES: Partial<Record<ModuleId, ReadonlyArray<string>>> = {
  comparison: ['comparison', 'compare', 'comparing', 'ranking', 'rank', 'scores', 'table', 'faders', 'weights'],
  summary: ['summary', 'record', 'what we decided', 'decisions'],
  activity: ['activity', 'log', 'history', 'receipts'],
}
export const namesModule = (text: string, m: ModuleId): boolean => (NAMES[m] ?? [m]).some((w) => ` ${norm(text)} `.includes(` ${norm(w)} `))

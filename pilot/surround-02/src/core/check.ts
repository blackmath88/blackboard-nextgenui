// The boundary for everything an assistant returns, offline rules and models alike. Unknown things are refused, whole.
import { refuse, applyOp, type Answer, type Focus, type State } from './journal.ts'
import { options } from './schedule.ts'
import { taskOf } from './model.ts'

export interface Envelope { readonly request: string; readonly revision: number; readonly answer: unknown }
const KINDS = new Set(['plan', 'graph', 'capacity', 'sequence', 'tests', 'options', 'update'])
const PROPOSALS = new Set(['accept-option', 'reject-option', 'accept-draft', 'discard-draft', 'defer', 'undo'])
const FOCUS = new Set(['task', 'who', 'week', 'trace', 'step', 'cell', 'option'])
const OPS = new Set(['start', 'days', 'after', 'scope', 'who', 'available', 'add', 'milestone'])
const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const strings = (x: unknown, max: number): x is string[] => Array.isArray(x) && x.length <= max && x.every((s) => typeof s === 'string' && s.length <= 4000)
const only = (x: Record<string, unknown>, keys: ReadonlyArray<string>) => Object.keys(x).every((k) => keys.includes(k))

export const focusOk = (s: State, f: Focus): boolean => {
  const e = s.evidence
  return Object.keys(f).every((k) => FOCUS.has(k))
    && (f.task === undefined || !!taskOf(s.draft, f.task)) && (f.trace === undefined || e.traces.some((t) => t.id === f.trace))
    && (f.cell === undefined || (obj(f.cell) && e.runs.some((r) => r.id === f.cell!.run && r.cells.some((c) => c.device === f.cell!.device && c.network === f.cell!.network))))
}
/** The checked answer, or why it was refused. */
export const check = (s: State, env: Envelope): { readonly ok: true; readonly answer: Answer } | { readonly ok: false; readonly why: string } => {
  const no = (why: string) => ({ ok: false as const, why })
  if (env.request !== s.pending) return no('Diese Antwort gehört zu keiner offenen Frage.')
  if (env.revision !== s.revision) return no('Der Plan hat sich während der Antwort geändert.')
  const a = env.answer
  if (!obj(a) || !only(a, ['text', 'figure', 'apply', 'propose', 'next', 'draft'])) return no('Die Antwort hat eine unbekannte Form.')
  if (!strings(a.text, 12) || a.text.length === 0 || !strings(a.next, 2) || !(a.draft === null || (typeof a.draft === 'string' && a.draft.length <= 4000))) return no('Die Antwort ist unvollständig.')
  if (a.figure !== null && !(obj(a.figure) && only(a.figure, ['kind', 'focus', 'asked']) && typeof a.figure.asked === 'boolean' && KINDS.has(a.figure.kind as string) && obj(a.figure.focus) && focusOk(s, a.figure.focus))) return no('Die Antwort verweist auf etwas, das es nicht gibt.')
  if (!Array.isArray(a.apply) || a.apply.length > 20 || !Array.isArray(a.propose) || a.propose.length > 4) return no('Die Antwort ist unvollständig.')
  let plan = s.draft
  for (const op of a.apply) {
    if (!obj(op) || !OPS.has(op.op as string)) return no('Die Antwort enthält eine unbekannte Änderung.')
    if (op.op === 'milestone' && plan.milestone) return no('Einen zugesagten Termin verschiebst nur du.')
    let bad: string | null; try { bad = refuse(plan, op as never) } catch { bad = 'Die Antwort enthält eine ungültige Änderung.' }
    if (bad) return no(bad)
    plan = applyOp(plan, op as never, { name: 'Von dir', date: s.seed.today })
  }
  const open = options(plan)
  for (const p of a.propose) {
    if (!obj(p) || !PROPOSALS.has(p.kind as string) || !only(p, ['kind', 'option'])) return no('Die Antwort enthält einen unbekannten Vorschlag.')
    if ((p.kind === 'accept-option' || p.kind === 'reject-option') && !open.some((o) => o.id === p.option)) return no('Diese Möglichkeit steht nicht zur Wahl.')
  }
  return { ok: true, answer: a as unknown as Answer }
}

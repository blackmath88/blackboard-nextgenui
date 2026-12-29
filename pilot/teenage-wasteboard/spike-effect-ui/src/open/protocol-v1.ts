// The reply format of version 1 and 2 records, FROZEN. Saved replies are never rewritten: replay checks them again on
// every load, with the format they were written in, and converts them in memory. Do not change this file; a new format
// is a new protocol number on the reply entry (src/workspace/journal.ts).
import { Schema } from 'effect'
import type { OpenOp, OpenReply } from './protocol.ts'

const ModuleId = Schema.Literals(['conversation', 'comparison', 'timeline', 'decisions', 'evidence', 'tasks', 'summary', 'activity'])
const Mode = Schema.Literals(['full', 'compact'])
const Region = Schema.Literals(['left', 'right', 'inline'])
const Label = Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(60))

const OpenOpV1 = Schema.Union([
  /** Lay out a comparison from alternatives and criteria the person named. */
  Schema.Struct({ op: Schema.Literal('frame'), noun: Schema.optionalKey(Label), options: Schema.Array(Label).check(Schema.isMaxLength(8)), criteria: Schema.Array(Label).check(Schema.isMaxLength(8)) }),
  /** A rating the person stated; `quote` must be their verbatim words. */
  Schema.Struct({ op: Schema.Literal('rate'), option: Label, criterion: Label, value: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 5 })), quote: Schema.String.check(Schema.isMinLength(2), Schema.isMaxLength(200)) }),
  /** Suggest a weight. Always waits for the person. */
  Schema.Struct({ op: Schema.Literal('weigh'), criterion: Label, value: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 3 })) }),
  /** Suggest recording a choice. Always waits for the person. */
  Schema.Struct({ op: Schema.Literal('choose'), option: Label }),
  /** Remove an alternative the person asked to remove. Always waits for the person. */
  Schema.Struct({ op: Schema.Literal('drop'), option: Label }),
  /** A schedule the person stated: tasks in order, the weeks they gave, an optional deadline in weeks from today. */
  Schema.Struct({
    op: Schema.Literal('plan'),
    tasks: Schema.Array(Schema.Struct({ label: Label, weeks: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 52 })) })).check(Schema.isMaxLength(12)),
    deadlineWeeks: Schema.optionalKey(Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 104 }))),
  }),
  /** Undo one of the person's own earlier board changes (by event id from `events` or `history`). Waits for the person. */
  Schema.Struct({ op: Schema.Literal('revert'), event: Schema.String.check(Schema.isMaxLength(40)) }),
  Schema.Struct({ op: Schema.Literal('mount'), module: ModuleId, mode: Mode, region: Region }),
  Schema.Struct({ op: Schema.Literal('unmount'), instance: Schema.String }),
  Schema.Struct({ op: Schema.Literal('present'), instance: Schema.String, mode: Mode, region: Region }),
])
type OpenOpV1 = typeof OpenOpV1.Type

const OpenReplyV1 = Schema.Struct({
  say: Schema.String.check(Schema.isMaxLength(2400)),
  ops: Schema.Array(OpenOpV1).check(Schema.isMaxLength(10)),
  /** The layout revision the reply was composed against; a different current layout makes layout ops stale. */
  basis: Schema.Struct({ layout: Schema.Number }),
})
const decode = (raw: unknown) => Schema.decodeUnknownResult(OpenReplyV1)(raw, { onExcessProperty: 'error' })

/** Old conversations had one comparison and one plan. They are always these two figures; new ones start at f3. */
export const OLD_COMPARISON = 'f1', OLD_TIMELINE = 'f2'

const convert = (op: OpenOpV1): OpenOp | OldLayoutOp => {
  switch (op.op) {
    case 'frame': case 'rate': case 'weigh': case 'choose': case 'drop': return { ...op, figure: OLD_COMPARISON }
    case 'plan': return {
      op: 'plan', figure: OLD_TIMELINE, tasks: op.tasks.map((t) => ({ label: t.label, length: t.weeks, unit: 'week' as const })),
      ...(op.deadlineWeeks === undefined ? {} : { deadline: { length: op.deadlineWeeks, unit: 'week' as const } }),
    }
    default: return op
  }
}
/** Old replies placed the comparison and the timeline themselves. Kept as they were, for the transcript only. */
export type OldLayoutOp = Extract<OpenOpV1, { op: 'mount' | 'present' }>

export const decodeOldReply = (raw: unknown): { readonly say: string; readonly ops: ReadonlyArray<OpenOp | OldLayoutOp>; readonly basis: OpenReply['basis'] } | null => {
  const r = decode(raw)
  return r._tag === 'Failure' ? null : { ...r.success, ops: r.success.ops.map(convert) }
}

// The old number check: the number alone, without its unit ("3 days" passed as 3 weeks). Old plans were accepted
// under it, so they are read back under it.
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const WORTE = ['null', '(?:einer?|1) woche', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf']
export const saidNumber = (n: number, said: ReadonlyArray<string>): boolean =>
  said.some((t) => (WORTE[n] !== undefined && new RegExp(`(?<!\\p{L})${WORTE[n]}(?!\\p{L})`, 'iu').test(t)) || new RegExp(`(^|[^\\d.])${n}([^\\d]|$)`).test(t) || (WORDS[n] !== undefined && new RegExp(`\\b${WORDS[n]}\\b`, 'i').test(t)))

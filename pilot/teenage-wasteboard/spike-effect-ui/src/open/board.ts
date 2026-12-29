// What an open session's board says, read through the engine: rankings, the projection a provider may see, and the
// explanation of a change. Pure; the numbers are the engine's own (src/project/comparison via the bridge).
import * as B from '../bridge/engine.ts'
import type { FrameSpec, Rating } from './frame.ts'
import type { BoardProjection, InteractionEvent, RankedOption } from './protocol.ts'

/** Ranked alternatives. Only fully rated ones get a score and a rank; the rest are listed, unscored, in frame order. */
export const ranking = (state: B.State, frame: FrameSpec | null): RankedOption[] => {
  if (!frame || frame.options.length === 0) return []
  const data = B.comparisonData(state)
  const nCrit = data.criteria.length
  const rows = data.rows.filter((r) => nCrit > 0 && r.scores.length === nCrit).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
  const scored = rows.map((r, i) => ({ key: keyFor(frame, r.label), label: r.label, score: r.value, rank: i + 1 }))
  const rest = frame.options.filter((o) => !scored.some((s) => s.key === o.key)).map((o) => ({ key: o.key, label: o.label, score: null, rank: null }))
  return [...scored, ...rest]
}

const keyFor = (frame: FrameSpec, label: string) => frame.options.find((o) => o.label === label)?.key ?? label

export const projection = (state: B.State, frame: FrameSpec | null, ratings: ReadonlyArray<Rating>): BoardProjection | null => {
  if (!frame) return null
  const data = B.comparisonData(state)
  const weight = (label: string) => data.weights.find((w) => w.label === label.toUpperCase())?.value ?? 1
  const chosen = B.selected(state)
  return {
    noun: frame.noun,
    options: ranking(state, frame).map((r) => ({ ...r, ratedCount: ratings.filter((x) => x.option === r.key).length })),
    criteria: frame.criteria.map((c) => ({ key: c.key, label: c.label, weight: weight(c.label) })),
    ratings: ratings.map((r) => ({ option: r.option, criterion: r.criterion, value: r.value })),
    chosen: chosen ? B.labelOf(state, chosen) : null,
  }
}

const place = (n: number | null) => (n === null ? 'unranked' : ['1st', '2nd', '3rd'][n - 1] ?? `${n}th`)

/**
 * Explain what a board event did to the ranking, from its recorded before/after (the engine's numbers). Never claims
 * movement that did not happen. Used by the rule-based provider; a live model receives the same facts in the request.
 */
export const explainChange = (e: InteractionEvent, board: BoardProjection | null): string => {
  const what = e.kind === 'weight' ? `${e.subject} weight from ×${e.before} to ×${e.after}`
    : e.kind === 'rating' ? `${e.subject} from ${e.before ?? 'unrated'} to ${e.after}`
      : e.kind === 'choice' ? `the choice to ${e.after ?? 'nothing'}`
        : `${e.subject}`
  if (!e.ranking) return `You changed ${what}. That does not affect the ranking.`
  const { before, after } = e.ranking
  const moved = after.filter((a) => {
    const b = before.find((x) => x.key === a.key)
    return b && (b.rank !== a.rank || b.score !== a.score)
  })
  if (moved.length === 0) return `You changed ${what}. The ranking did not move: every score stayed the same.`
  const lines = moved
    .map((a) => ({ a, b: before.find((x) => x.key === a.key)! }))
    .sort((x, y) => (x.a.rank ?? 99) - (y.a.rank ?? 99))
    .map(({ a, b }) => `${a.label} ${b.rank === a.rank ? `stays ${place(a.rank)}` : `${place(b.rank)} → ${place(a.rank)}`} (${b.score ?? '–'} → ${a.score ?? '–'})`)
  const scoredBefore = before.filter((r) => r.score !== null)
  const wasTied = scoredBefore.length > 1 && scoredBefore.every((r) => r.score === scoredBefore[0]!.score)
  const order = after.filter((r) => r.rank !== null)
  const lead = order[0]
  // Why: for a weight change, each alternative's rating on that criterion decides whether it gains or loses.
  let why = ''
  if (e.kind === 'weight' && board) {
    const crit = board.criteria.find((c) => c.label.toUpperCase() === e.subject.toUpperCase())
    if (crit) {
      const rated = board.ratings.filter((r) => r.criterion === crit.key)
      const label = (k: string) => board.options.find((o) => o.key === k)?.label ?? k
      const hi = [...rated].sort((a, b) => b.value - a.value)
      if (hi.length > 1) {
        const up = Number(e.after) > Number(e.before)
        why = ` On ${crit.label} ${label(hi[0]!.option)} rates ${hi[0]!.value} and ${label(hi[hi.length - 1]!.option)} rates ${hi[hi.length - 1]!.value}, so ${up ? 'raising' : 'lowering'} that weight ${up ? 'favours' : 'costs'} ${label(hi[0]!.option)} most.`
      }
    }
  }
  const tie = wasTied ? ` Before, all ${scoredBefore.length} were tied at ${scoredBefore[0]!.score}, so the order shown was alphabetical.` : ''
  const tiedNow = order.length > 1 && order.every((r) => r.score === order[0]!.score)
  const outcome = tiedNow ? ` Now all ${order.length} are tied at ${order[0]!.score}.` : lead ? ` ${lead.label} now leads with ${lead.score}.` : ''
  return `You changed ${what}.${tie} ${lines.join('; ')}.${why}${outcome}`
}

const later = (days: number) => `${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} ${days > 0 ? 'later' : 'earlier'}`
/** Explain what a change to a plan did, from its recorded before and after. Never a reason why. */
export const explainSchedule = (e: InteractionEvent): string => {
  if (!e.schedule) return ''
  const { before, after } = e.schedule
  const what = e.subject.startsWith('before ') && before.days === after.days ? `the free time ${e.subject} from ${e.before} to ${e.after}` : `${e.subject} from ${e.before} to ${e.after}`
  const moved = after.starts.flatMap((s, i) => { const d = s.startDay - before.starts[i]!.startDay; return d ? [{ ...s, d }] : [] })
  const end = after.finishDay - before.finishDay
  return [
    `You changed ${what}.`,
    end ? `The plan now ends ${later(end)}, on ${after.finish}.` : `The plan still ends on ${after.finish}.`,
    moved.length ? `${moved.map((s) => `${s.label} now starts on ${s.start}`).join(', ')}.` : '',
    after.margin !== null && after.margin !== before.margin ? `Against the deadline: ${before.margin} before, ${after.margin} now.` : '',
  ].filter(Boolean).join(' ')
}

// Section 8 · reversible composition. Six scales of the same activity, each expressed ONLY as layout entries on top
// of one shared record of human decisions. No module code differs between scales; tests/scales.test.ts checks that
// the accepted state is identical at every scale and that going 01 → 06 returns to where it started.
import * as B from '../bridge/engine.ts'
import * as A from './actions.ts'
import { derive } from './derive.ts'
import { experienceById } from './experiences.ts'
import type { Entry, LayoutOp, ModuleId } from './journal.ts'

export interface Scale { readonly n: number; readonly name: string; readonly host: 'comparison-app' | 'workspace'; readonly layout: ReadonlyArray<LayoutOp> }

const m = (module: ModuleId, mode: 'full' | 'compact', region: 'left' | 'right' | 'inline'): LayoutOp => ({ op: 'mount', module, mode, region })

export const SCALES: ReadonlyArray<Scale> = [
  { n: 1, name: 'Standalone comparison app', host: 'comparison-app', layout: [] },
  { n: 2, name: 'Compact comparison inside the conversation', host: 'workspace', layout: [m('comparison', 'compact', 'inline')] },
  { n: 3, name: 'Full comparison instrument beside the conversation', host: 'workspace', layout: [m('comparison', 'full', 'right')] },
  { n: 4, name: 'Comparison with timeline', host: 'workspace', layout: [m('comparison', 'full', 'right'), m('timeline', 'full', 'right')] },
  { n: 5, name: 'Project workspace', host: 'workspace', layout: [m('comparison', 'compact', 'right'), m('timeline', 'full', 'right'), m('decisions', 'full', 'left'), m('tasks', 'full', 'right'), m('summary', 'compact', 'left')] },
  { n: 6, name: 'Back to the standalone comparison app', host: 'comparison-app', layout: [] },
]

/** The shared record every scale starts from: three human decisions made earlier, wherever. */
export const baseJournal = (): ReadonlyArray<Entry> => {
  const x = experienceById('technology-selection')
  const s = derive(x, []).state
  const lumen = B.options(s).find((o) => o.label === 'Lumen')!.id
  const teach = B.adjustable(s).find((a) => a.label === 'TEACH')!.assumption
  return A.applyAll([], [
    (j) => A.human(j, 'comparison', { kind: 'assumption', assumption: teach, value: 3 }),
    (j) => A.human(j, 'comparison', { kind: 'select', entity: lumen }),
  ])
}

export const scaleJournal = (n: number): ReadonlyArray<Entry> => {
  const s = SCALES.find((v) => v.n === n) ?? SCALES[0]!
  return A.applyAll(baseJournal(), s.layout.map((op) => (j: ReadonlyArray<Entry>) => A.layout(j, op)))
}

/** A fingerprint of what was decided (not of what is shown). Equal at every scale or the composition leaked. */
export const acceptedFingerprint = (journal: ReadonlyArray<Entry>): string => {
  const s = derive(experienceById('technology-selection'), journal).state
  return JSON.stringify({ selected: s.accepted.selected, assumptions: s.accepted.assumptions, decisions: s.accepted.decisions, project: s.accepted.project })
}

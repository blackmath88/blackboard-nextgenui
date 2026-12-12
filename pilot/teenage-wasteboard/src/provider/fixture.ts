import { facts, plan, ranked, type Board, type Store } from '../domain.ts'
export const prompts = [
  'What are our options for a new learning platform?',
  'What speaks against this one?',
  'Could we introduce it before the autumn semester?',
  'How could we compensate for that?',
  'Turn this into a project plan',
]
export const request = (s: Store, q: string, chips: readonly string[]) => ({
  q,
  step: s.turns.length,
  ...(s.sharing ? { board: s.board, chips } : {}),
})
export type Request = ReturnType<typeof request>
export function respond(r: Request) {
  if (r.step === 0)
    return 'Three platforms meet the SSO, Moodle import and Swiss hosting requirements.\n\nHarbor is easiest to operate. Kiln has the lowest licence cost. Lumen offers the strongest teaching experience and the longest migration.\n\nAdjust the weights and choose a platform on the board.'
  if (!r.board) return 'Board context is off. This guided example needs your selection to continue.'
  const b: Board = r.board,
    n = b.selected ?? 'Lumen',
    f = facts[n],
    p = plan(b)
  switch (r.step) {
    case 1:
      return (
        n +
        ' ranks ' +
        (ranked(b).findIndex((x) => x.name === n) + 1) +
        ' of three. Two risks deserve attention.\n\n' +
        f.con.join('. ') +
        '.\n\nThe vendor and the university disagree about ' +
        f.risk +
        '. ' +
        f.conflict.join(' versus ') +
        '. Select the disputed claim to carry it forward.'
      )
    case 2:
      return (
        'Procurement takes six weeks. The pilot takes another six, followed by ' +
        f.weeks +
        ' weeks of migration and four weeks of training.\n\n' +
        n +
        ' would go live on ' +
        p.date +
        ', ' +
        p.summary +
        '. Move the ochre pilot bar to test a delay.'
      )
    case 3:
      return (
        'With the pilot ' +
        (b.delay ? 'delayed by ' + b.delay + ' weeks' : 'as planned') +
        ', go-live is ' +
        p.date +
        ', ' +
        p.summary +
        '.\n\nParallel training can save three weeks. Starting migration during the pilot can save two. Both are proposals. Accept or undo them on the timeline.'
      )
    case 4:
      return (
        'Nine tasks for ' +
        n +
        ' are on the left, linked to the questions they came from. The current launch date is ' +
        p.date +
        '. Owners are yours to assign.\n\nMove a task, or select a different platform to explore an alternative.'
      )
    default:
      return 'End of the five-turn study.'
  }
}

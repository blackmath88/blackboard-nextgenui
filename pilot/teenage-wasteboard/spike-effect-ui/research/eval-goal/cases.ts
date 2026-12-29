// The goal test's cases: a ready-rated board, one weight changed by hand, one question. Format: docs/briefs/01.
// `node cases.ts <file>` checks a file's arithmetic and shape and prints OK or what is wrong, never a case's text.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export interface Case {
  readonly id: string
  readonly lang: 'en' | 'de'
  /** `why`: asked right after the change. `earlier`: one unrelated turn later. `unrelated`: nothing to do with it. */
  readonly kind: 'why' | 'earlier' | 'unrelated'
  readonly board: {
    readonly options: ReadonlyArray<string>; readonly criteria: ReadonlyArray<string>
    readonly ratings: Readonly<Record<string, Readonly<Record<string, number>>>>
    /** Before the change. */
    readonly weights: Readonly<Record<string, number>>
  }
  readonly edit: { readonly criterion: string; readonly from: number; readonly to: number }
  /** `earlier` only: the unrelated message in between. */
  readonly between?: string
  readonly question: string
  /** Null: a tie at the top. */
  readonly expect: { readonly leaderBefore: string | null; readonly leaderAfter: string | null }
}

const leader = (c: Case, weights: Readonly<Record<string, number>>): string | null => {
  const s = c.board.options.map((o) => [o, c.board.criteria.reduce((n, k) => n + weights[k]! * c.board.ratings[o]![k]!, 0)] as const)
  const top = Math.max(...s.map((x) => x[1]))
  const first = s.filter((x) => x[1] === top)
  return first.length === 1 ? first[0]![0] : null
}

export const problems = (cs: ReadonlyArray<Case>): string[] => {
  const bad: string[] = []
  for (const c of cs) {
    const need = (ok: boolean, why: string) => { if (!ok) bad.push(`${c.id}: ${why}`) }
    try {
      const { options, criteria, ratings, weights } = c.board
      const after = { ...weights, [c.edit.criterion]: c.edit.to }
      need(['en', 'de'].includes(c.lang) && ['why', 'earlier', 'unrelated'].includes(c.kind), 'lang or kind')
      need(options.length >= 2 && options.length <= 4 && criteria.length >= 2 && criteria.length <= 3, 'board size')
      need(options.every((o) => criteria.every((k) => [1, 2, 3, 4, 5].includes(ratings[o]![k]!))), 'a rating is missing or outside 1-5')
      need(criteria.every((k) => [0, 1, 2, 3].includes(weights[k]!) && [0, 1, 2, 3].includes(after[k]!)), 'a weight is missing or outside 0-3')
      need(criteria.includes(c.edit.criterion) && weights[c.edit.criterion] === c.edit.from && c.edit.from !== c.edit.to, 'edit')
      need(criteria.some((k) => after[k]! > 0), 'every weight is 0 after the change')
      need(leader(c, weights) === c.expect.leaderBefore, 'leaderBefore is not what the board computes')
      need(leader(c, after) === c.expect.leaderAfter, 'leaderAfter is not what the board computes')
      need((c.kind === 'earlier') === (typeof c.between === 'string'), '`between` belongs to `earlier` cases, and only there')
      if (c.kind !== 'unrelated') need(![...options, ...criteria].some((n) => c.question.toLowerCase().includes(n.toLowerCase())), 'the question names the board')
    } catch (e) { bad.push(`${c.id}: ${e instanceof Error ? e.message : 'unreadable'}`) }
  }
  if (new Set(cs.map((c) => c.id)).size !== cs.length) bad.push('ids are not unique')
  if (new Set(cs.map((c) => c.question.toLowerCase())).size !== cs.length) bad.push('a question is repeated')
  return bad
}

export const load = (file: string | URL): ReadonlyArray<Case> => JSON.parse(readFileSync(file, 'utf8'))

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const bad = problems(load(process.argv[2]!))
  console.log(bad.join('\n') || 'OK')
  process.exitCode = bad.length ? 1 : 0
}

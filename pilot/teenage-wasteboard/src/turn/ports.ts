// S1·B · What the turn loop needs from the store and from legality. Injected, so the loop is testable with fakes.
import type { Actor, Atom, AtomKind, Id } from '../contract/atoms.ts'
import type { State, Specimen } from '../contract/state.ts'
import type { Legality } from '../contract/turn.ts'

// An event to append. The store assigns the log id, baseRevision and bumps revision.
// Draft atoms / views ride along as payload; before resolveLocalRefs their ids may be reply-local (`f#0`, `p#1`, `t#2`, `v#0`).
export interface EventInput {
  readonly actor: Actor
  readonly type: State['events'][number]['type']
  readonly subjects: ReadonlyArray<string>
  readonly at: string
  readonly fromMessage: string | null
  readonly note: string
  readonly atoms?: ReadonlyArray<Atom> // fact-proposed (claim|quantity), decision-proposed (decision), project-drafted (tasks)
  readonly supersedes?: Id | null // fact-proposed: the old fact it reports a change to (kept; never rebinds)
  readonly project?: { readonly subject: Id; readonly tasks: ReadonlyArray<string> } // project-drafted (draft, not adopted)
  readonly view?: { readonly id: string; readonly specimen: Specimen; readonly refs: ReadonlyArray<string>; readonly target: Id | null }
}

export interface Engine {
  readonly applyEvent: (state: State, event: EventInput) => State
  // Host id source. `kind` is an atom kind or 'view'; the store picks the prefix.
  readonly mint: (state: State, kind: AtomKind | 'view') => readonly [Id, State]
  readonly legal: Legality
}

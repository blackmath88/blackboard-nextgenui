// C0 · State layers + events. Only human or system events may write `accepted`; a model event never can.
import { Schema as S } from 'effect'
import { Actor, Atom, Id } from './atoms.ts'

export const Specimen = S.Literals(['summary', 'comparison', 'evidence', 'timeline', 'decisions', 'tasks'])
export type Specimen = typeof Specimen.Type

// A view = specimen + the atom ids it projects + local view state. Placement is decided by the host from
// the specimen (left: memory/work · right: what you vary), never from a turn number.
export const View = S.Struct({
  id: Id, specimen: Specimen, refs: S.Array(Id), compact: S.Boolean, pinned: S.Boolean,
  revision: S.Number, bornIn: S.String, // message id of the reply that created it
  history: S.Array(S.Array(Id)), // previous ref sets, newest first, max 5
})
export type View = typeof View.Type

// Commitments. Written only by events with actor human|system.
export const Accepted = S.Struct({
  selected: S.NullOr(Id), // chosen option (entity id)
  decisions: S.Array(Id), // accepted decision ids
  taskStatus: S.Record(S.String, S.Literals(['todo', 'doing', 'done'])), // project task id → status
  assumptions: S.Record(S.String, S.Number), // assumption id → human value
  project: S.NullOr(S.Struct({ subject: Id, tasks: S.Array(Id) })), // adopted project
  // Explicit computation bindings → the duration quantity a schedule task uses. Keys: `<taskId>` for fixed tasks,
  // `<taskId>@<optionId>` for `durationFrom` tasks (one binding per option, so selecting an option picks its
  // binding). Seeded at load from the fixture; changed ONLY by accepting a `duration` decision (rebind to
  // `basedOn`). Accepting or superseding a fact never changes a binding.
  bindings: S.Record(S.String, Id),
})
export type Accepted = typeof Accepted.Type

// A hypothetical overlay on a base revision. Never mutates `accepted`; discard deletes it, adopt is an event.
export const Scenario = S.Struct({
  id: Id, label: S.String, baseRevision: S.Number,
  patch: S.Struct({ selected: S.NullOr(Id), assumptions: S.Record(S.String, S.Number), decisions: S.Array(Id), bindings: S.Record(S.String, Id) }),
  tasks: S.Array(Id), // scenario-only tasks get fresh ids (a Harbor request is a new identity)
})
export type Scenario = typeof Scenario.Type

export const EventType = S.Literals([
  'loaded', 'selected', 'assumption-set', 'decision-proposed', 'decision-accepted', 'decision-withdrawn',
  'fact-proposed', 'fact-accepted', 'fact-rejected', 'view-placed', 'view-updated', 'view-compacted',
  'task-moved', 'project-drafted', 'project-adopted', 'scenario-opened', 'scenario-discarded', 'scenario-adopted',
  'undo', 'reply-rejected', 'focus',
])
export const Event = S.Struct({
  id: S.String, actor: Actor, type: EventType, baseRevision: S.Number, subjects: S.Array(Id),
  at: S.String, fromMessage: S.NullOr(S.String), note: S.String, // note: display text only, never parsed
  // Host-only machine data (inverse values for undo, minted ids). Written by the store from validated inputs;
  // never derived from model text; never shown.
  payload: S.String,
})
export type Event = typeof Event.Type

export const State = S.Struct({
  revision: S.Number, // = number of applied events
  nextId: S.Record(S.String, S.Number), // per-prefix counters; the only id source
  atoms: S.Record(S.String, Atom), // facts layer: every atom by id (claims keep source + time)
  accepted: Accepted,
  scenarios: S.Array(Scenario), // at most one open in the UI
  focus: S.Array(Id), // ephemeral selection; not persisted as commitment
  views: S.Array(View),
  events: S.Array(Event),
  sharing: S.Boolean,
  // The one request in flight, captured by the host when it sent the packet. A reply applies only if it answers
  // this request and nothing changed since: stale = state.revision !== capturedRevision. Cancel clears it;
  // a late completion for any other requestId is dropped.
  inFlight: S.NullOr(S.Struct({ requestId: S.String, capturedRevision: S.Number, sharing: S.Boolean })),
  // N2 · Host-owned UI nouns from the fixture (e.g. what an option is called: "Platform", "Family"). Display copy only:
  // never in a packet, never written by a reply, never read by a computation. Absent in older saved boards.
  labels: S.optionalKey(S.Struct({ option: S.String.check(S.isMinLength(1), S.isMaxLength(24)) })),
})
export type State = typeof State.Type

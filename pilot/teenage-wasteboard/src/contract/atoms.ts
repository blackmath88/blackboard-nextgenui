// C0 · Atoms: domain-free kinds. Every id is minted by the host (store), never by a model or a data file.
import { Schema as S } from 'effect'

// Host-minted id: `<kind-prefix>-<n>` (e.g. `en-1`, `cl-4`). Data files use local `key`s; the loader maps key → id.
export const Id = S.String.check(S.isPattern(/^[a-z]{2}-[0-9]{1,5}$/))
export type Id = typeof Id.Type

export const Actor = S.Literals(['human', 'model', 'system'])
export type Actor = typeof Actor.Type

// Where a fact came from. `reportedBy` records who told us (the user may report a vendor statement).
export const Source = S.Struct({
  who: S.String, // "Lumen (vendor)", "Reference university", "You"
  kind: S.Literals(['vendor', 'reference', 'user', 'requirement', 'model']),
  reportedBy: Actor,
  at: S.String, // ISO time the fact was recorded
  fromMessage: S.NullOr(S.String), // chat message id when it came from a turn
})
export type Source = typeof Source.Type

export const Status = S.Literals(['proposed', 'accepted', 'rejected', 'superseded'])

export const Entity = S.TaggedStruct('entity', { id: Id, label: S.String, role: S.String }) // role: "option"
export const Criterion = S.TaggedStruct('criterion', { id: Id, label: S.String })
// A claim about a subject; `contradicts` links to a claim with a different source on the same point.
export const Claim = S.TaggedStruct('claim', {
  id: Id, subject: Id, point: S.String, text: S.String, polarity: S.Literals(['pro', 'con', 'neutral']),
  source: Source, status: Status, contradicts: S.NullOr(Id), quote: S.NullOr(S.String),
})
// A number about a subject on a criterion or a named measure (e.g. score 1..5, migration weeks).
// Same lifecycle as claims: a model-reported value is `proposed` (inert), the old value is kept; a human accepting
// the fact marks the old one `superseded` but does NOT rebind the schedule (that needs its own decision).
export const Quantity = S.TaggedStruct('quantity', {
  id: Id, subject: Id, measure: S.String, criterion: S.NullOr(Id), value: S.Number, unit: S.String, source: Source,
  status: Status, quote: S.NullOr(S.String), supersedes: S.NullOr(Id),
})
// Tasks: schedule tasks carry duration + dependencies; project tasks carry a status. Identity = id + subject.
export const Task = S.TaggedStruct('task', {
  id: Id, subject: S.NullOr(Id), title: S.String, status: S.Literals(['todo', 'doing', 'done']),
  // Duration = the accepted `duration` quantity whose subject is this task, or (durationFrom set) the selected
  // option's quantity with that measure (e.g. 'migration'). Durations are sourced facts, so they can be superseded.
  durationFrom: S.NullOr(S.String),
  dependsOn: S.Array(Id), flexible: S.Boolean, origin: S.NullOr(S.String),
})
export const Relation = S.TaggedStruct('relation', { id: Id, from: Id, to: Id, type: S.String })
// Human-owned value (Studio HumanValue semantics): the human edit wins; `proposed` is the default.
export const Assumption = S.TaggedStruct('assumption', {
  id: Id, label: S.String, subject: S.NullOr(Id), value: S.Number, proposed: S.Number, min: S.Number, max: S.Number,
  step: S.Number, unit: S.String,
})
// A decision/proposal with a consequence on a schedule task (e.g. parallel training: training −3 wks).
export const Decision = S.TaggedStruct('decision', {
  id: Id, label: S.String, status: Status, consequence: S.NullOr(S.Struct({
    task: Id, effect: S.Literals(['start', 'duration']), deltaWeeks: S.NullOr(S.Number), basedOn: S.NullOr(Id),
  })),
  fromMessage: S.NullOr(S.String), author: Actor,
})
// The deadline and other anchors are recorded as an event-kind atom (date facts).
// role 'start' anchors the schedule; role 'deadline' is the one date every margin derives from.
export const Milestone = S.TaggedStruct('event', {
  id: Id, label: S.String, date: S.String, role: S.Literals(['start', 'deadline', 'other']), source: Source,
})

export const Atom = S.Union([Entity, Criterion, Claim, Quantity, Task, Relation, Assumption, Decision, Milestone])
export type Atom = typeof Atom.Type
export type AtomKind = Atom['_tag']

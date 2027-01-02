// The one project model. Every view and every answer reads this; nobody keeps a second copy.
/** Where a fact comes from. Every fact has one. */
export interface Source { readonly name: string; readonly date: string }

export interface Task {
  readonly id: string; readonly name: string; readonly who: string | null
  /** Earliest start. The forecast may be later, never earlier. */
  readonly start: string
  /** Working days. null: nobody has estimated it. */
  readonly days: number | null
  /** Ids of tasks that must end first. */
  readonly after: ReadonlyArray<string>
  /** 'later': taken out of this release. */
  readonly scope: 'release' | 'later'
  /** What people lose when this moves to a later release. null: cannot be left out. */
  readonly loss: string | null
  readonly source: Source
}
/** A promised date. Only the person changes it, by accepting a decision. `needs`: tasks that must be finished for it. Empty: everything in this release. */
export interface Milestone { readonly name: string; readonly date: string; readonly needs: ReadonlyArray<string>; readonly source: Source }
/** Days a person is there in one week (`week` is its Monday). Not listed: 5 days, as an assumption. */
export interface Availability { readonly who: string; readonly week: string; readonly days: number; readonly source: Source }
export interface Plan { readonly tasks: ReadonlyArray<Task>; readonly milestone: Milestone | null; readonly availability: ReadonlyArray<Availability> }

/** One step of a recorded event sequence. `write`: this step stored a booking. */
export interface TraceStep {
  readonly n: number; readonly at: string; readonly lane: string; readonly to: string | null
  readonly what: string; readonly detail: string; readonly write: boolean; readonly fault: boolean
  /** The message never arrived. Everything else that has a `to` did. */
  readonly lost: boolean
}
export interface Trace {
  readonly id: string; readonly title: string; readonly lanes: ReadonlyArray<string>; readonly steps: ReadonlyArray<TraceStep>
  readonly assertion: { readonly text: string; readonly expected: string; readonly actual: string; readonly passed: boolean }
  readonly source: Source
}
export type Result = 'pass' | 'fail' | 'not-run'
export interface TestCell { readonly device: string; readonly network: string; readonly result: Result; readonly trace: string | null }
export interface TestRun { readonly id: string; readonly label: string; readonly build: string; readonly cells: ReadonlyArray<TestCell>; readonly source: Source }
/** `observed` is in a trace or a run. `suspected` is someone's explanation and stays labelled as one. */
export interface Finding { readonly id: string; readonly kind: 'observed' | 'suspected'; readonly text: string; readonly traces: ReadonlyArray<string>; readonly source: Source }
export interface Defect {
  readonly id: string; readonly title: string; readonly status: 'open' | 'resolved'
  /** The task that is meant to fix it: this is how a defect reaches the release. */
  readonly task: string | null
  readonly findings: ReadonlyArray<Finding>; readonly before: string | null; readonly after: string | null; readonly source: Source
}
/** Observed results. Never changed by planning. A new run is a new revision, the old one stays. */
export interface Evidence { readonly revision: number; readonly defects: ReadonlyArray<Defect>; readonly traces: ReadonlyArray<Trace>; readonly runs: ReadonlyArray<TestRun> }
export interface Seed { readonly id: string; readonly name: string; readonly today: string; readonly plan: Plan; readonly evidence: Evidence; readonly starters: ReadonlyArray<string> }

/** A change to the plan. The only way to change it, for hands, words and accepted options alike. */
export type Op =
  | { readonly op: 'start'; readonly task: string; readonly start: string }
  | { readonly op: 'days'; readonly task: string; readonly days: number | null }
  | { readonly op: 'after'; readonly task: string; readonly after: ReadonlyArray<string> }
  | { readonly op: 'scope'; readonly task: string; readonly scope: 'release' | 'later' }
  | { readonly op: 'who'; readonly task: string; readonly who: string | null }
  | { readonly op: 'available'; readonly who: string; readonly week: string; readonly days: number }
  | { readonly op: 'add'; readonly task: Task }
  /** Consequential: moves or sets the promise itself. Applies directly only while there is none yet. */
  | { readonly op: 'milestone'; readonly name: string; readonly date: string; readonly needs: ReadonlyArray<string> }

export const taskOf = (p: Plan, id: string) => p.tasks.find((t) => t.id === id)

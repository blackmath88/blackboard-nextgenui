// The module catalogue as plain typed data (no registry, no loader, no DSL: a second integration has not asked for
// one). The validator reads it to know what may exist; the abstraction matrix and the docs read it to show what each
// module is. Every claim here points at a file and a test that back it; `npm run check` verifies the paths exist.
import type { Mode, ModuleId, Region } from './journal.ts'

export type Family = 'capture' | 'inspect' | 'transform' | 'compare' | 'review' | 'decide' | 'organize' | 'execute'
export type Level = 'L1' | 'L2' | 'L3' | 'L4' | 'L5' | 'L6'

export interface ModuleContract {
  readonly id: ModuleId
  readonly title: string
  readonly family: Family
  /** Where it sits on the ladder primitive → control → pattern → capability → workflow → application. */
  readonly level: Level
  readonly modes: ReadonlyArray<Mode>
  readonly regions: ReadonlyArray<Region>
  /** Typed props, named as in the module's schema.ts. */
  readonly inputs: ReadonlyArray<string>
  /** Outcome events the host receives (requests; the module applies none of them). */
  readonly events: ReadonlyArray<string>
  /** Effect services the module itself requires. The workspace's capabilities are listed separately. */
  readonly requires: ReadonlyArray<string>
  /** Rights the host can grant per experience; a right not granted means the control is not offered. */
  readonly mandate: ReadonlyArray<string>
  readonly state: { readonly local: ReadonlyArray<string>; readonly authoritative: ReadonlyArray<string> }
  /** What survives when the instance is removed. */
  readonly survivesRemoval: string
  readonly failure: string
  /** How much of it is Wasteboard-specific. */
  readonly domain: 'generic' | 'projection-shaped' | 'engine-specific'
  readonly files: ReadonlyArray<string>
  readonly tests: ReadonlyArray<string>
  /** Only one instance per workspace (the conversation). */
  readonly singleton: boolean
}

const AUTH_JOURNAL = 'journal entries (host)'

export const CATALOGUE: Readonly<Record<ModuleId, ModuleContract>> = {
  conversation: {
    id: 'conversation', title: 'Conversation', family: 'execute', level: 'L5',
    modes: ['full', 'compact'], regions: ['left', 'right'],
    inputs: ['entries', 'pending', 'context', 'suggestions', 'mandate', 'mode', 'assistantLabel'],
    events: ['RequestedSend', 'RequestedCancel', 'RequestedRetry', 'RequestedProposal', 'RequestedFigure'],
    requires: [], mandate: ['ask', 'accept'],
    state: { local: ['draft text', 'elapsed seconds while waiting', 'open disclosure'], authoritative: ['questions, replies, outcomes: ' + AUTH_JOURNAL] },
    survivesRemoval: 'The whole transcript (it is derived from the journal). The unsent draft is lost. A request in flight is cancelled and its late reply ignored.',
    failure: 'Shows the failure kind with Retry; a refused reply is shown with its check and the board stays unchanged.',
    domain: 'projection-shaped',
    files: ['src/modules/conversation/Turn.ts', 'src/modules/conversation/Composer.ts', 'src/modules/conversation/schema.ts'],
    tests: ['tests/conversation.story.test.ts', 'tests/conversation.scene.test.ts'],
    singleton: true,
  },
  comparison: {
    id: 'comparison', title: 'Comparison', family: 'compare', level: 'L4',
    modes: ['full', 'compact'], regions: ['right', 'left', 'inline'],
    inputs: ['optionNoun', 'criteria', 'weights', 'rows', 'mandate', 'mode'],
    events: ['RequestedWeight', 'RequestedSelect'],
    requires: [], mandate: ['select', 'weigh'],
    state: { local: ['hovered row'], authoritative: ['weights, selection: ' + AUTH_JOURNAL] },
    survivesRemoval: 'Weights and selection. Hover resets.',
    failure: 'A failing instance shows a fallback line; the rest of the workspace keeps working (failure boundary).',
    domain: 'projection-shaped',
    files: ['src/modules/comparison/Comparison.ts', 'src/modules/comparison/schema.ts'],
    tests: ['tests/comparison.story.test.ts', 'tests/comparison.scene.test.ts'],
    singleton: false,
  },
  timeline: {
    id: 'timeline', title: 'Timeline', family: 'organize', level: 'L4',
    modes: ['full', 'compact'], regions: ['right', 'left', 'inline'],
    inputs: ['subjectLabel', 'plan', 'unavailable', 'spanWeeks', 'months', 'shift', 'mandate', 'mode'],
    events: ['RequestedShift'],
    requires: [], mandate: ['shift'],
    state: { local: ['none'], authoritative: ['shift value: ' + AUTH_JOURNAL] },
    survivesRemoval: 'The shift. The module holds no state of its own.',
    failure: 'Shows why there is no plan (in the host\'s words) instead of an empty chart.',
    domain: 'projection-shaped',
    // Open conversations draw their plans in days with the plan module; the guided examples keep the week chart.
    files: ['src/modules/timeline/Timeline.ts', 'src/modules/timeline/schema.ts', 'src/modules/plan/Plan.ts', 'src/modules/plan/schema.ts'],
    tests: ['tests/timeline.story.test.ts', 'tests/timeline.scene.test.ts', 'tests/plan.module.test.ts'],
    singleton: false,
  },
  decisions: {
    id: 'decisions', title: 'Decision record', family: 'decide', level: 'L4',
    modes: ['full', 'compact'], regions: ['left', 'right', 'inline'],
    inputs: ['selection', 'weights', 'assumptions', 'items', 'focus', 'revision', 'mandate', 'mode'],
    events: ['RequestedDecision', 'RequestedSource'],
    requires: [], mandate: ['decide'],
    state: { local: ['expanded item'], authoritative: ['accepted and withdrawn decisions with author and source message: ' + AUTH_JOURNAL] },
    survivesRemoval: 'Every decision, its author, its source message and the revision. Reopening shows the same record.',
    failure: 'A decision the engine refuses leaves a REFUSED receipt and the record unchanged.',
    domain: 'projection-shaped',
    files: ['src/modules/decisions/Decisions.ts', 'src/modules/decisions/schema.ts'],
    tests: ['tests/decisions.story.test.ts'],
    singleton: false,
  },
  evidence: {
    id: 'evidence', title: 'Evidence inspector', family: 'inspect', level: 'L4',
    modes: ['full', 'compact'], regions: ['right', 'left', 'inline'],
    inputs: ['subject', 'subjectLabel', 'options', 'pro', 'con', 'conflicts', 'proposed', 'proposedQuantities', 'mandate', 'mode'],
    events: ['RequestedFact'],
    requires: [], mandate: ['judge'],
    state: { local: ['which option is inspected'], authoritative: ['accepted / rejected reported facts: ' + AUTH_JOURNAL] },
    survivesRemoval: 'Fact acceptances. The inspected option resets to the selected one.',
    failure: 'An option without claims says so; conflicts are shown side by side with their source kinds.',
    domain: 'projection-shaped',
    files: ['src/modules/evidence/Evidence.ts', 'src/modules/evidence/schema.ts'],
    tests: ['tests/evidence.story.test.ts'],
    singleton: false,
  },
  tasks: {
    id: 'tasks', title: 'Project tasks', family: 'organize', level: 'L4',
    modes: ['full', 'compact'], regions: ['left', 'right'],
    inputs: ['subjectLabel', 'adopted', 'drafted', 'cards', 'mandate', 'mode'],
    events: ['RequestedAdopt', 'RequestedMove'],
    requires: [], mandate: ['adopt', 'move'],
    state: { local: ['none'], authoritative: ['adoption and task status: ' + AUTH_JOURNAL] },
    survivesRemoval: 'Adoption and every task status.',
    failure: 'Without a drafted project it says how to get one.',
    domain: 'projection-shaped',
    files: ['src/modules/tasks/Tasks.ts'],
    tests: ['tests/modules.scene.test.ts'],
    singleton: false,
  },
  summary: {
    id: 'summary', title: 'Summary', family: 'review', level: 'L3',
    modes: ['full', 'compact'], regions: ['left', 'right', 'inline'],
    inputs: ['title', 'lines', 'decided', 'mode'],
    events: [],
    requires: [], mandate: [],
    state: { local: ['none'], authoritative: ['none (read-only projection)'] },
    survivesRemoval: 'Nothing to keep: it is a view of the record.',
    failure: 'Read-only: it cannot fail a write.',
    domain: 'generic',
    files: ['src/modules/summary/Summary.ts'],
    tests: ['tests/modules.scene.test.ts'],
    singleton: false,
  },
  activity: {
    id: 'activity', title: 'Activity', family: 'review', level: 'L3',
    modes: ['full', 'compact'], regions: ['left', 'right'],
    inputs: ['receipts', 'mode'],
    events: [],
    requires: [], mandate: [],
    state: { local: ['none'], authoritative: ['receipts (derived from the journal)'] },
    survivesRemoval: 'Every receipt (they are derived from the journal).',
    failure: 'Read-only.',
    domain: 'generic',
    files: ['src/modules/activity/Activity.ts'],
    tests: ['tests/modules.scene.test.ts'],
    singleton: false,
  },
}

export const MODULE_IDS = Object.keys(CATALOGUE) as ReadonlyArray<ModuleId>

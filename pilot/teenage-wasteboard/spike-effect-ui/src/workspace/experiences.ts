// Three experiences assembled from the same catalogue. What differs is data: the fixture, which modules may exist,
// what each module may ask for, what the assistant may propose, and which proposals apply without a click.
import learning from '../../../fixtures/learning-platform.json' with { type: 'json' }
import events from '../../../fixtures/event-planning.json' with { type: 'json' }
import discovery from '../../../fixtures/project-discovery.json' with { type: 'json' }
import type { WorkspaceOp } from '../assistant/contract.ts'
import type { ModuleId } from './journal.ts'
import type { OpenOp } from '../open/protocol.ts'
import { EMPTY_FIXTURE } from '../open/frame.ts'

export interface Mandates {
  readonly conversation: { readonly ask: boolean; readonly accept: boolean }
  readonly comparison: { readonly select: boolean; readonly weigh: boolean; readonly rate?: boolean; readonly remove?: boolean }
  readonly timeline: { readonly shift: boolean }
  readonly decisions: { readonly decide: boolean }
  readonly evidence: { readonly judge: boolean }
  readonly tasks: { readonly adopt: boolean; readonly move: boolean }
}

export interface ExperienceDefinition {
  readonly id: string
  readonly title: string
  readonly purpose: string
  readonly fixture: unknown
  /** Modules that may exist in this experience. Anything else is refused, whoever asks. */
  readonly modules: ReadonlyArray<ModuleId>
  readonly mandates: Mandates
  readonly assistant: {
    /** What the assistant may propose at all. */
    readonly propose: ReadonlyArray<WorkspaceOp['op'] | OpenOp['op']>
    /** Proposals applied as soon as they validate. Everything else waits for the user. adjust/select/weigh/choose never auto-apply. */
    readonly autoApply: ReadonlyArray<'mount' | 'present' | 'unmount' | 'frame' | 'rate' | 'plan'>
  }
  readonly starters: ReadonlyArray<string>
  /** `open`: no fixture and no scenario; the board is framed from the conversation (src/open). */
  readonly kind?: 'open'
}

const ALL: Mandates = {
  conversation: { ask: true, accept: true },
  comparison: { select: true, weigh: true },
  timeline: { shift: true },
  decisions: { decide: true },
  evidence: { judge: true },
  tasks: { adopt: true, move: true },
}

export const EXPERIENCES: ReadonlyArray<ExperienceDefinition> = [
  {
    id: 'technology-selection',
    title: 'Technology selection',
    purpose: 'Choose a learning platform for a university',
    fixture: learning,
    modules: ['conversation', 'comparison', 'timeline', 'decisions', 'evidence', 'tasks', 'summary', 'activity'],
    mandates: ALL,
    assistant: { propose: ['mount', 'unmount', 'present', 'adjust', 'select', 'review'], autoApply: ['mount', 'present'] },
    starters: [
      'Help me choose a learning platform.',
      'Show me the differences in a comparison.',
      'Include the consequences for our timeline.',
      'What happens if we prioritise teaching?',
      'Turn the selected option into a project.',
      'Give me a compact management summary.',
      'Remove the planning tools and return to our discussion.',
    ],
  },
  {
    id: 'event-planning',
    title: 'Event planning',
    purpose: 'Plan a community repair café festival',
    fixture: events,
    modules: ['conversation', 'timeline', 'comparison', 'decisions', 'tasks', 'summary', 'activity'],
    // The committee fixed the weighting; the planner moves the schedule and owns the decisions.
    mandates: { ...ALL, comparison: { select: true, weigh: false } },
    assistant: { propose: ['mount', 'unmount', 'present', 'adjust', 'select', 'review'], autoApply: ['mount', 'present'] },
    starters: [
      'When could the festival be ready?',
      'Compare the venues.',
      'What happens if we prioritise access?',
      'How could we compensate for that?',
      'Turn this into a project plan.',
      'Remove the planning tools and return to our discussion.',
    ],
  },
  {
    id: 'project-discovery',
    title: 'Project discovery',
    purpose: 'Should our town library start a tool-lending service?',
    fixture: discovery,
    modules: ['conversation', 'evidence', 'decisions', 'comparison', 'summary', 'activity'],
    // Discovery is evidence-led: the assistant may propose, but nothing changes the workspace without a click.
    mandates: { ...ALL, timeline: { shift: false } },
    assistant: { propose: ['mount', 'unmount', 'present', 'select', 'review'], autoApply: [] },
    starters: [
      'What speaks against the lending shelf pilot?',
      'Compare the approaches.',
      'What happens if we prioritise impact?',
      'Give me a compact management summary.',
      'Remove the planning tools and return to our discussion.',
    ],
  },
]

/**
 * The default: an empty conversation. No scenario, no starters, no instruments. A comparison is framed only from
 * alternatives and criteria the person names; ratings only from their words or the instrument. Layout follows policy
 * (instruments may appear and recede), but weights and choices always wait for the person.
 */
export const OPEN: ExperienceDefinition = {
  id: 'open',
  title: 'Open conversation',
  purpose: '',
  fixture: EMPTY_FIXTURE,
  modules: ['conversation', 'comparison', 'timeline', 'tasks', 'decisions', 'evidence', 'summary', 'activity'],
  mandates: { ...ALL, comparison: { select: true, weigh: true, rate: true, remove: true } },
  // `rate` is auto-applied only when the quote states the number outright (actions.ts explicitRating); `plan` only
  // carries tasks and numbers the person stated. Weights, choices, removals and undo always wait for the person.
  assistant: { propose: ['frame', 'rate', 'weigh', 'choose', 'drop', 'plan', 'revert', 'mount', 'unmount', 'present'], autoApply: ['frame', 'rate', 'plan', 'mount', 'present', 'unmount'] },
  starters: [],
  kind: 'open',
}

export const experienceById = (id: string | null): ExperienceDefinition => (id === 'open' ? OPEN : EXPERIENCES.find((x) => x.id === id)) ?? EXPERIENCES[0]!

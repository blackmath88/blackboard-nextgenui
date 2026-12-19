// The abstraction matrix's rows below the module level. Only things that exist in this repository, with the file
// that holds them and an honest note on reuse. Nothing here is aspirational: a missing layer is listed as missing.
import type { Family, Level } from '../workspace/catalogue.ts'

export interface Piece {
  readonly name: string
  readonly level: Level
  readonly families: ReadonlyArray<Family>
  readonly where: string
  readonly reuse: 'shared' | 'duplicated' | 'single use' | 'missing'
  readonly note: string
}

export const LEVELS: Readonly<Record<Level, string>> = {
  L1: 'Primitive', L2: 'Control', L3: 'Pattern', L4: 'Capability module', L5: 'Workflow', L6: 'Application',
}

export const FAMILIES: ReadonlyArray<Family> = ['capture', 'inspect', 'transform', 'compare', 'review', 'decide', 'organize', 'execute']

export const PIECES: ReadonlyArray<Piece> = [
  { name: 'Colour, type and spacing tokens', level: 'L1', families: FAMILIES, where: 'src/style.css (:root)', reuse: 'shared', note: 'One file, CSS custom properties. Not a package; every module depends on the class names it styles.' },
  { name: 'Segment / pip display', level: 'L1', families: ['compare', 'inspect'], where: 'src/modules/comparison/Comparison.ts', reuse: 'single use', note: 'Drawn inline by the comparison. Nothing else reads scores this way yet.' },
  { name: 'Range control as fader', level: 'L2', families: ['compare', 'organize'], where: 'Comparison.ts, Timeline.ts', reuse: 'duplicated', note: 'Native <input type=range>, written twice with the same "hidden outside the mandate" rule. Candidate for a shared control; not extracted (two uses).' },
  { name: 'Score bar', level: 'L2', families: ['compare'], where: 'Comparison.ts (full and compact)', reuse: 'shared', note: 'Same class in both faces of one module.' },
  { name: 'Accept / withdraw toggle', level: 'L2', families: ['decide', 'inspect', 'execute'], where: 'Decisions.ts, Evidence.ts, Conversation.ts', reuse: 'duplicated', note: 'Three hand-written button pairs with the same semantics (a request, never an apply).' },
  { name: 'Instance chrome (title, compact, move, remove)', level: 'L3', families: FAMILIES, where: 'src/workspace/Workspace.ts', reuse: 'shared', note: 'Host-owned, so every module gets it without knowing. Uses the same LayoutOp vocabulary as assistant proposals.' },
  { name: 'Controlled props + request events', level: 'L3', families: FAMILIES, where: 'every src/modules/*', reuse: 'shared', note: 'A convention, not code: the module renders what it is given and emits requests. Enforced by review and tests, not by a type.' },
  { name: 'Proposal list (apply / dismiss)', level: 'L3', families: ['execute', 'decide'], where: 'Conversation.ts', reuse: 'single use', note: 'Only the conversation shows proposals; the decision record shows board decisions its own way.' },
  { name: 'Receipt', level: 'L3', families: ['review'], where: 'src/workspace/derive.ts, Activity.ts', reuse: 'shared', note: 'Derived from the journal; one shape for human, assistant and host actions.' },
  { name: 'Generic list/table pattern', level: 'L3', families: ['inspect', 'organize'], where: '—', reuse: 'missing', note: 'Each module draws its own list. No evidence yet that a shared one would be cheaper (see research/eval-weighting).' },
  { name: 'Conversation + Workspace host + Ask', level: 'L5', families: ['execute', 'decide'], where: 'src/workspace/*, src/modules/conversation', reuse: 'shared', note: 'One host serves three experiences. Domain-free except through the engine bridge.' },
  { name: 'Proposal validator', level: 'L5', families: ['decide', 'review'], where: 'src/workspace/validate.ts', reuse: 'shared', note: 'Pure; reads the catalogue and the experience policy.' },
  { name: 'Technology selection', level: 'L6', families: ['compare', 'decide', 'organize'], where: 'src/workspace/experiences.ts', reuse: 'shared', note: 'Data: fixture + module list + mandates + assistant policy.' },
  { name: 'Event planning', level: 'L6', families: ['organize', 'decide'], where: 'src/workspace/experiences.ts', reuse: 'shared', note: 'Weights fixed by the committee (no weigh right). No evidence module.' },
  { name: 'Project discovery', level: 'L6', families: ['inspect', 'decide'], where: 'src/workspace/experiences.ts', reuse: 'shared', note: 'No timeline, no tasks; nothing auto-applies.' },
]

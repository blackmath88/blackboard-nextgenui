// Authoritative task status: `accepted.taskStatus` for adopted/recorded tasks; drafts and scenario tasks are marked.
import type { Atom } from '../contract/atoms.ts'
import type { State } from '../contract/state.ts'

export type TaskStatus = 'todo' | 'doing' | 'done'
/** accepted: recorded commitment · draft: drafted, not adopted · preview: belongs to an open scenario · plan: fixture task. */
export type TaskProvenance = 'accepted' | 'draft' | 'preview' | 'plan'
export interface TaskStatusView { readonly status: TaskStatus; readonly provenance: TaskProvenance }

export const taskStatusOf = (state: State, t: Extract<Atom, { _tag: 'task' }>): TaskStatusView => {
  const recorded = state.accepted.taskStatus[t.id]
  if (state.scenarios.some((s) => s.tasks.includes(t.id))) return { status: recorded ?? t.status, provenance: 'preview' }
  if (recorded !== undefined) return { status: recorded, provenance: 'accepted' }
  if (state.accepted.project?.tasks.includes(t.id)) return { status: t.status, provenance: 'accepted' }
  if (t.origin === 'fixture') return { status: t.status, provenance: 'plan' }
  return { status: t.status, provenance: 'draft' }
}

/** Status text for packets and explanations: `done`, `todo (draft)`, `todo (preview)`. */
export const taskStatusText = (v: TaskStatusView): string =>
  v.provenance === 'draft' || v.provenance === 'preview' ? `${v.status} (${v.provenance})` : v.status

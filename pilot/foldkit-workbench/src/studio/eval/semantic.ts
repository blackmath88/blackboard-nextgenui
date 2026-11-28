/**
 * Semantic validation of a WorkspacePatch.
 *
 * `decodePatch` (spec.ts) establishes shape only. A model can produce a patch that decodes and is still
 * broken: an edge to a node that does not exist, a card in an unknown lane, a slider outside its own range,
 * two objects with one id. This module finds those. It is pure and offline; the Session 02 transport is meant
 * to run it between `parseModelReply` and `applyPatch`, and the evaluation harness uses it as the
 * "composition validity" measure.
 */
import { objectIndex, type Expr, type Node, type Representation, type WorkspacePatch } from '../spec.js'

export type SemanticIssue = { readonly rep: string; readonly code: IssueCode; readonly detail: string }
export type IssueCode =
  | 'duplicate-representation' | 'duplicate-id' | 'dangling-focus' | 'dangling-edge' | 'dangling-lane'
  | 'dangling-score' | 'score-range' | 'dangling-assumption' | 'dangling-derived' | 'dangling-source'
  | 'assumption-range' | 'timeline-range' | 'grid-columns' | 'empty' | 'dangling-reference'

export const leaves = (node: Node): Node[] =>
  node.type === 'section' || node.type === 'grid' ? node.children.flatMap(leaves) : [node]

const exprRefs = (expr: Expr): string[] =>
  'ref' in expr ? [expr.ref] : 'num' in expr ? [] : expr.args.flatMap(exprRefs)

/**
 * The ids each component declares. One object may appear in two components of a representation (an option
 * as a record and as a matrix column — the shipped fixtures do this on purpose), so duplicates are only an
 * error inside a single component, where two rows or two nodes would become indistinguishable.
 */
const declaredIds = (n: Node): string[] => {
  switch (n.type) {
    case 'table': return n.rows.map((r) => r.id)
    case 'matrix': return [...n.options.map((o) => o.id), ...n.criteria.map((c) => c.id)]
    case 'bars': return n.items.map((i) => i.id)
    case 'diagram': return n.nodes.map((x) => x.id)
    case 'timeline': return n.items.map((i) => i.id)
    case 'board': return [...n.cards.map((c) => c.id)]
    case 'records': return n.items.map((i) => i.id)
    case 'sources': return n.items.map((i) => i.id)
    case 'assumptions': return n.items.map((i) => i.id)
    default: return []
  }
}

const validateRepresentation = (rep: Representation, knownSources: ReadonlySet<string>): SemanticIssue[] => {
  const issues: SemanticIssue[] = []
  const add = (code: IssueCode, detail: string) => issues.push({ rep: rep.id, code, detail })
  const all = leaves(rep.root)
  if (all.length === 0) add('empty', 'no content')

  for (const n of all) {
    const seen = new Set<string>()
    for (const id of declaredIds(n)) {
      if (seen.has(id)) add('duplicate-id', `${n.type}: ${id}`)
      seen.add(id)
    }
  }
  // Human-owned values are keyed by id across the whole workspace: two sliders must never share one.
  const sliderIds = all.flatMap((n) => (n.type === 'assumptions' ? n.items.map((i) => i.id) : []))
  for (const id of new Set(sliderIds)) if (sliderIds.filter((x) => x === id).length > 1) add('duplicate-id', `assumptions: ${id}`)

  const assumptionIds = new Set(all.flatMap((n) => (n.type === 'assumptions' ? n.items.map((i) => i.id) : [])))
  const derivedNames = new Set(Object.keys(rep.derived ?? {}))
  const valueName = (id: string) => assumptionIds.has(id) || derivedNames.has(id)
  const sourceIds = new Set([...knownSources, ...all.flatMap((n) => (n.type === 'sources' ? n.items.map((i) => i.id) : []))])

  for (const [name, expr] of Object.entries(rep.derived ?? {})) {
    for (const ref of exprRefs(expr)) if (!valueName(ref)) add('dangling-derived', `${name} → ${ref}`)
  }
  const walk = (node: Node) => {
    if (node.type === 'grid' && (node.columns < 1 || node.columns > 4 || !Number.isInteger(node.columns))) add('grid-columns', String(node.columns))
    if (node.type === 'section' || node.type === 'grid') node.children.forEach(walk)
  }
  walk(rep.root)

  for (const n of all) {
    switch (n.type) {
      case 'callout':
        if (n.showIf && !valueName(n.showIf.ref)) add('dangling-derived', `callout.showIf → ${n.showIf.ref}`)
        break
      case 'metric':
        if (n.derived !== undefined && !valueName(n.derived)) add('dangling-derived', `${n.id} → ${n.derived}`)
        if (n.derived === undefined && n.value === undefined) add('empty', `${n.id} has neither value nor derived`)
        break
      case 'matrix': {
        const options = new Set(n.options.map((o) => o.id)), criteria = new Set(n.criteria.map((c) => c.id))
        for (const [o, row] of Object.entries(n.scores)) {
          if (!options.has(o)) add('dangling-score', `option ${o}`)
          for (const [c, s] of Object.entries(row)) {
            if (!criteria.has(c)) add('dangling-score', `criterion ${c}`)
            if (s < 0 || s > 5) add('score-range', `${o}/${c} = ${s}`)
          }
        }
        for (const o of options) for (const c of criteria) if (n.scores[o]?.[c] === undefined) add('dangling-score', `missing ${o}/${c}`)
        for (const c of n.criteria) if (c.assumption !== undefined && !assumptionIds.has(c.assumption)) add('dangling-assumption', `${c.id} → ${c.assumption}`)
        break
      }
      case 'bars':
        for (const i of n.items) {
          if (i.assumption !== undefined && !valueName(i.assumption)) add('dangling-assumption', `${i.id} → ${i.assumption}`)
          if (i.assumption === undefined && i.value === undefined) add('empty', `${i.id} has neither value nor assumption`)
        }
        break
      case 'diagram': {
        const ids = new Set(n.nodes.map((x) => x.id))
        for (const e of n.edges) {
          if (!ids.has(e.from)) add('dangling-edge', `from ${e.from}`)
          if (!ids.has(e.to)) add('dangling-edge', `to ${e.to}`)
        }
        for (const x of n.nodes) if (x.layer < 0 || !Number.isInteger(x.layer) || x.layer > 11) add('timeline-range', `layer ${x.id} = ${x.layer}`)
        break
      }
      case 'timeline':
        for (const i of n.items) if (i.start < 0 || i.length < 1 || i.start + i.length > n.span) add('timeline-range', `${i.id}: ${i.start}+${i.length} > ${n.span}`)
        break
      case 'board': {
        const lanes = new Set(n.lanes.map((l) => l.id))
        for (const c of n.cards) if (!lanes.has(c.lane)) add('dangling-lane', `${c.id} → ${c.lane}`)
        break
      }
      case 'records':
        for (const i of n.items) for (const s of i.sources ?? []) if (!sourceIds.has(s)) add('dangling-source', `${i.id} → ${s}`)
        break
      case 'assumptions':
        for (const i of n.items) if (!(i.min < i.max) || i.value < i.min || i.value > i.max || !(i.step > 0)) add('assumption-range', `${i.id}: ${i.min} ≤ ${i.value} ≤ ${i.max}, step ${i.step}`)
        break
      default: break
    }
  }
  return issues
}

export type WorkspaceView = {
  /** Ids of representations already on the Blackboard. */
  readonly paneIds: ReadonlySet<string>
  /** Every selectable object id already on the Blackboard (for `[[id]]` references and cross-pane sources). */
  readonly objectIds: ReadonlySet<string>
}
export const emptyWorkspace: WorkspaceView = { paneIds: new Set(), objectIds: new Set() }

/** `[[id]]` references in the reply text. */
export const references = (markdown: string): string[] => [...markdown.matchAll(/\[\[([^\]\s]+)\]\]/g)].map((m) => m[1]!)

/** All semantic problems of one reply: its patch, and the references its text makes. */
export const validateSemantics = (markdown: string, patch: WorkspacePatch | null, workspace: WorkspaceView = emptyWorkspace): SemanticIssue[] => {
  const issues: SemanticIssue[] = []
  const upsert = patch?.upsert ?? []
  const ids = new Set<string>()
  for (const rep of upsert) {
    if (ids.has(rep.id)) issues.push({ rep: rep.id, code: 'duplicate-representation', detail: rep.id })
    ids.add(rep.id)
  }
  // Sources may live in a sibling representation of the same patch or already on the Blackboard.
  const patchObjects = new Set(upsert.flatMap((rep) => [...objectIndex(rep.root).keys()]))
  const knownSources = new Set([...workspace.objectIds, ...patchObjects])
  for (const rep of upsert) issues.push(...validateRepresentation(rep, knownSources))
  if (patch?.focus !== undefined && !ids.has(patch.focus) && !workspace.paneIds.has(patch.focus)) {
    issues.push({ rep: patch.focus, code: 'dangling-focus', detail: patch.focus })
  }
  const known = new Set([...workspace.objectIds, ...workspace.paneIds, ...patchObjects, ...ids])
  for (const ref of new Set(references(markdown))) if (!known.has(ref)) issues.push({ rep: '', code: 'dangling-reference', detail: ref })
  return issues
}

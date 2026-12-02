/**
 * Did the model compose a layout, or pick a template?
 *
 * A representation is reduced to a structural signature (its tree of component kinds, ignoring all text and
 * ids). Novelty is measured against the hand-written fixtures the studio ships: a reply that reproduces one of
 * those shapes scores near 0, a reply that arranges the catalogue differently scores higher. Novelty alone is
 * not quality — a random tree is novel — so it is reported next to "linkage": how many of the parts are
 * actually wired to each other (a metric fed by a slider, a bar bound to an assumption, a finding citing a
 * source). A composed layout is both unfamiliar in shape and internally connected.
 */
import { archMap, archOptions, archPlan, budgetPlan, learnPlan, researchEvidence, researchFindings } from '../scenarios.js'
import type { Node, Representation } from '../spec.js'
import { leaves } from './semantic.js'

const kindOf = (node: Node): string => (node.type === 'records' ? `records:${node.variant}` : node.type)

/** e.g. `section(records:option,matrix,assumptions)` */
export const signature = (node: Node): string =>
  node.type === 'section' || node.type === 'grid' ? `${node.type}(${node.children.map(signature).join(',')})` : kindOf(node)

/** Parent>child pairs plus the leaf kinds: the features two layouts are compared on. */
export const features = (node: Node, parent = 'root', into: Set<string> = new Set()): Set<string> => {
  into.add(`${parent}>${kindOf(node)}`)
  if (node.type === 'section' || node.type === 'grid') node.children.forEach((child) => features(child, node.type, into))
  else into.add(kindOf(node))
  return into
}

const jaccard = (a: ReadonlySet<string>, b: ReadonlySet<string>): number => {
  const both = [...a].filter((x) => b.has(x)).length
  const either = new Set([...a, ...b]).size
  return either === 0 ? 1 : both / either
}

/** The shapes the application already knows how to draw by hand. */
export const fixtureTemplates = (): ReadonlyArray<Representation> =>
  [archMap, archOptions, archPlan, budgetPlan(), researchFindings, researchEvidence, learnPlan]

export type Composition = {
  readonly signature: string
  readonly leafKinds: ReadonlyArray<string>
  /** 0 = identical in shape to a shipped fixture, 1 = shares nothing with any of them. */
  readonly novelty: number
  readonly nearestTemplate: string
  /** Live connections between parts: derived metrics, bound bars, weighted criteria, cited sources, state-aware callouts. */
  readonly links: number
  /** `links` relative to the parts that could carry one. */
  readonly linkage: number
}

export const describeComposition = (rep: Representation, templates: ReadonlyArray<Representation> = fixtureTemplates()): Composition => {
  const own = features(rep.root)
  let nearest = { id: '', similarity: 0 }
  for (const t of templates) {
    const similarity = jaccard(own, features(t.root))
    if (similarity >= nearest.similarity) nearest = { id: t.id, similarity }
  }
  const all = leaves(rep.root)
  let links = 0, linkable = 0
  for (const n of all) {
    switch (n.type) {
      case 'metric': linkable++; if (n.derived !== undefined) links++; break
      case 'callout': linkable++; if (n.showIf) links++; break
      case 'bars': linkable += n.items.length; links += n.items.filter((i) => i.assumption !== undefined).length; break
      case 'matrix': linkable += n.criteria.length; links += n.criteria.filter((c) => c.assumption !== undefined).length; break
      case 'records': linkable += n.items.length; links += n.items.filter((i) => (i.sources?.length ?? 0) > 0).length; break
      default: break
    }
  }
  return {
    signature: signature(rep.root),
    leafKinds: [...new Set(all.map(kindOf))].sort(),
    novelty: Number((1 - nearest.similarity).toFixed(3)),
    nearestTemplate: nearest.id,
    links,
    linkage: linkable === 0 ? 0 : Number((links / linkable).toFixed(3)),
  }
}

/**
 * The bar journey 5 sets: a layout that is not one of ours (novelty ≥ 0.5), uses at least three different
 * kinds of component, and wires at least two of them together. Thresholds are frozen with the eval set.
 */
export const isNovelComposition = (c: Composition): boolean => c.novelty >= 0.5 && c.leafKinds.length >= 3 && c.links >= 2

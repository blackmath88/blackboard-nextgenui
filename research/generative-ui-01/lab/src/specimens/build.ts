/**
 * Authoring helper for the scripted specimens.
 *
 * Specimens are written as a nested tree because that is comfortable for a
 * person; `surface()` flattens it into the wire form (an adjacency list) and
 * the result is then treated exactly like untrusted input: it goes through
 * `validateSurface` before anything renders it. Nothing here is trusted
 * because it was written by hand.
 */

import { factsDigest } from '../facts/digest.js'

export type E = unknown
export interface Spec { readonly id: string; readonly type: string; readonly props: Readonly<Record<string, unknown>>; readonly children?: ReadonlyArray<Spec> | undefined }

export const n = (type: string, id: string, props: Readonly<Record<string, unknown>> = {}, children?: ReadonlyArray<Spec>): Spec => ({ id, type, props, children })

export const P = (path: string): E => ({ path })
export const S = (state: string): E => ({ state })
export const I = (item = '', of?: string): E => (of ? { item, of } : { item })
export const op = (name: string, ...args: ReadonlyArray<E>): E => ({ op: name, args })
export const q = (query: string, args: Readonly<Record<string, E>> = {}): E => ({ query, args })

export interface SurfaceSpec {
  readonly id: string
  readonly title: string
  readonly purpose?: string
  readonly state?: ReadonlyArray<Readonly<Record<string, unknown>>>
  readonly root: Spec
}

export const flatten = (root: Spec): ReadonlyArray<Readonly<Record<string, unknown>>> => {
  const out: Array<Record<string, unknown>> = []
  const visit = (spec: Spec): void => {
    out.push({ id: spec.id, type: spec.type, ...spec.props, ...(spec.children ? { children: spec.children.map((c) => c.id) } : {}) })
    spec.children?.forEach(visit)
  }
  visit(root)
  return out
}

/** The wire form. Typed `unknown` on purpose: only the validator may call it a Surface. */
export const surface = (spec: SurfaceSpec): unknown => ({
  id: spec.id,
  title: spec.title,
  ...(spec.purpose ? { purpose: spec.purpose } : {}),
  facts: factsDigest,
  root: spec.root.id,
  state: spec.state ?? [],
  nodes: flatten(spec.root),
})

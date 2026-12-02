/**
 * Expression evaluation: total, budgeted, side-effect free.
 *
 * `evaluate` never throws and never loops: an unknown reference, a wrong
 * type or an exhausted budget yields `undefined` (rendered as "—"). The
 * operation set is closed; there is no way to name a function that is not in
 * `ops` or a query that is not in the host registry.
 */

import { queries } from '../facts/queries.js'
import type { Expr } from './schema.js'

export type Value = unknown
export interface Scope {
  readonly facts: unknown
  readonly state: Readonly<Record<string, Value>>
  /** Enclosing collection items by alias; `$` is the innermost. */
  readonly items: Readonly<Record<string, Value>>
  /** Shared across one render so a hostile surface cannot spend unbounded work. */
  readonly budget: { left: number }
}

export const RenderBudget = 60_000

export const makeScope = (facts: unknown, state: Readonly<Record<string, Value>>, budget = RenderBudget): Scope =>
  ({ facts, state, items: {}, budget: { left: budget } })

export const withItem = (scope: Scope, alias: string | undefined, item: Value): Scope =>
  ({ ...scope, items: { ...scope.items, $: item, ...(alias ? { [alias]: item } : {}) } })

export const withState = (scope: Scope, patch: Readonly<Record<string, Value>>): Scope =>
  ({ ...scope, state: { ...scope.state, ...patch } })

const isRec = (v: unknown): v is Readonly<Record<string, unknown>> => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: Value): number => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : Number.NaN)
const text = (v: Value): string => (v === null || v === undefined ? '' : typeof v === 'string' ? v : typeof v === 'number' ? (Number.isFinite(v) ? String(v) : '') : typeof v === 'boolean' ? (v ? 'ja' : 'nein') : '')
const truthy = (v: Value): boolean => (Array.isArray(v) ? v.length > 0 : typeof v === 'number' ? Number.isFinite(v) && v !== 0 : Boolean(v))
const list = (v: Value): ReadonlyArray<Value> => (Array.isArray(v) ? v : [])
const same = (a: Value, b: Value): boolean => a === b || (typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b))

const safeKey = (key: string): boolean => key !== '__proto__' && key !== 'constructor' && key !== 'prototype'
const field = (v: Value, key: string): Value => {
  if (!safeKey(key)) return undefined
  if (Array.isArray(v)) return /^\d+$/.test(key) ? v[Number(key)] : undefined
  return isRec(v) && Object.prototype.hasOwnProperty.call(v, key) ? v[key] : undefined
}

/** RFC 6901 pointer lookup; missing segments yield undefined. */
export const pointer = (doc: unknown, path: string): Value =>
  path.split('/').slice(1).reduce<Value>((at, raw) => field(at, raw.replace(/~1/g, '/').replace(/~0/g, '~')), doc)

const nf0 = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 })
const nf1 = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 1 })
export const formatNumber = (value: number, unit?: string): string => {
  if (!Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  const body = unit === 'CHF' && abs >= 100_000 ? `${nf1.format(value / 1000)}k` : abs >= 100 || Number.isInteger(value) ? nf0.format(value) : nf1.format(value)
  const signed = body.replace('-', '−')
  return unit ? `${signed} ${unit}` : signed
}

type Op = (args: ReadonlyArray<Value>) => Value
const fold = (f: (a: number, b: number) => number): Op => (a) => (a.length === 0 ? Number.NaN : a.map(num).reduce(f))

export const ops: Readonly<Record<string, { readonly arity: readonly [number, number]; readonly run: Op; readonly about: string }>> = {
  add: { arity: [1, 8], run: fold((a, b) => a + b), about: 'sum of numbers' },
  sub: { arity: [2, 2], run: ([a, b]) => num(a) - num(b), about: 'a − b' },
  mul: { arity: [1, 8], run: fold((a, b) => a * b), about: 'product' },
  div: { arity: [2, 2], run: ([a, b]) => (num(b) === 0 ? Number.NaN : num(a) / num(b)), about: 'a ÷ b (NaN when b is 0)' },
  min: { arity: [1, 8], run: fold(Math.min), about: 'smallest' },
  max: { arity: [1, 8], run: fold(Math.max), about: 'largest' },
  round: { arity: [1, 2], run: ([a, d]) => { const p = 10 ** Math.max(0, Math.min(4, Number.isFinite(num(d)) ? num(d) : 0)); return Math.round(num(a) * p) / p }, about: 'round a to d decimals' },
  abs: { arity: [1, 1], run: ([a]) => Math.abs(num(a)), about: 'absolute value' },
  eq: { arity: [2, 2], run: ([a, b]) => same(a, b), about: 'a equals b' },
  neq: { arity: [2, 2], run: ([a, b]) => !same(a, b), about: 'a differs from b' },
  gt: { arity: [2, 2], run: ([a, b]) => num(a) > num(b), about: 'a > b' },
  gte: { arity: [2, 2], run: ([a, b]) => num(a) >= num(b), about: 'a ≥ b' },
  lt: { arity: [2, 2], run: ([a, b]) => num(a) < num(b), about: 'a < b' },
  lte: { arity: [2, 2], run: ([a, b]) => num(a) <= num(b), about: 'a ≤ b' },
  and: { arity: [1, 8], run: (a) => a.every(truthy), about: 'all true' },
  or: { arity: [1, 8], run: (a) => a.some(truthy), about: 'any true' },
  not: { arity: [1, 1], run: ([a]) => !truthy(a), about: 'negation' },
  if: { arity: [3, 3], run: ([c, a, b]) => (truthy(c) ? a : b), about: 'c ? a : b' },
  coalesce: { arity: [1, 8], run: (a) => a.find((v) => v !== undefined && v !== null && v !== '' && !(typeof v === 'number' && Number.isNaN(v))), about: 'first present value' },
  concat: { arity: [1, 8], run: (a) => a.map(text).join('').slice(0, 1600), about: 'join as text' },
  fmt: { arity: [1, 2], run: ([a, u]) => formatNumber(num(a), typeof u === 'string' && u ? u : undefined), about: 'number as text with optional unit' },
  len: { arity: [1, 1], run: ([a]) => (typeof a === 'string' ? a.length : isRec(a) ? Object.keys(a).length : list(a).length), about: 'length of a list or text' },
  has: { arity: [2, 2], run: ([a, b]) => (typeof a === 'string' ? a.toLocaleLowerCase('de').includes(text(b).toLocaleLowerCase('de')) : list(a).some((v) => same(v, b))), about: 'list contains value, or text contains text (case-insensitive)' },
  get: { arity: [2, 2], run: ([a, k]) => field(a, text(k)), about: 'field k of record a, or index k of list a' },
  find: { arity: [2, 2], run: ([a, id]) => list(a).find((v) => isRec(v) && v['id'] === id), about: 'the item of list a whose id equals the value' },
  pick: { arity: [2, 2], run: ([a, k]) => list(a).map((v) => field(v, text(k))), about: 'field k of every item of list a' },
  sum: { arity: [1, 1], run: ([a]) => list(a).map(num).filter(Number.isFinite).reduce((s, v) => s + v, 0), about: 'sum of a list of numbers' },
  unique: { arity: [1, 1], run: ([a]) => [...new Set(list(a).filter((v) => typeof v === 'string' || typeof v === 'number'))], about: 'distinct texts or numbers of a list, in first-seen order' },
  count: { arity: [3, 3], run: ([a, k, v]) => list(a).filter((x) => same(field(x, text(k)), v)).length, about: 'how many items of list a have field k equal to v' },
  empty: { arity: [1, 1], run: ([a]) => a === undefined || a === null || a === '' || (Array.isArray(a) && a.length === 0), about: 'value is missing or empty' },
}

export const evaluate = (expr: Expr | undefined, scope: Scope, depth = 0): Value => {
  if (expr === undefined || expr === null) return expr
  if (typeof expr !== 'object') return expr
  if (depth > 12 || --scope.budget.left < 0) return undefined
  if ('path' in expr) return pointer(scope.facts, expr.path)
  if ('state' in expr) return field(scope.state, expr.state)
  if ('item' in expr) {
    const base = scope.items[expr.of ?? '$']
    return expr.item === '' ? base : expr.item.split('.').reduce<Value>(field, base)
  }
  if ('op' in expr) {
    const def = Object.prototype.hasOwnProperty.call(ops, expr.op) ? ops[expr.op] : undefined
    if (!def) return undefined
    // `if` is lazy so a guarded branch costs nothing and cannot fail.
    if (expr.op === 'if') return evaluate(truthy(evaluate(expr.args[0], scope, depth + 1)) ? expr.args[1] : expr.args[2], scope, depth + 1)
    return def.run(expr.args.map((a) => evaluate(a, scope, depth + 1)))
  }
  if ('query' in expr) {
    const def = Object.prototype.hasOwnProperty.call(queries, expr.query) ? queries[expr.query] : undefined
    if (!def) return undefined
    scope.budget.left -= 40
    const args: Record<string, Value> = {}
    for (const name of def.args) args[name] = evaluate(expr.args?.[name], scope, depth + 1)
    return def.run(scope.facts, args)
  }
  return undefined
}

export const asNumber = (v: Value): number => num(v)
export const asText = (v: Value): string => text(v)
export const asList = list
export const asBool = truthy
export const isRecord = isRec

export interface SourceSpec {
  readonly from: Expr
  readonly as?: string | undefined
  readonly where?: Expr | undefined
  readonly sortBy?: Expr | undefined
  readonly desc?: boolean | undefined
  readonly limit?: number | undefined
}

export const MaxItems = 60

/** Stable key for a collection item: its id when it has one, else its position. */
export const itemKey = (item: Value, index: number): string => (isRec(item) && typeof item['id'] === 'string' ? item['id'] : typeof item === 'string' ? item : `#${index}`)

/** Resolve a collection: filter, order, bound. Always at most MaxItems. */
export const collect = (source: SourceSpec, scope: Scope): ReadonlyArray<{ readonly key: string; readonly item: Value; readonly scope: Scope }> => {
  const all = list(evaluate(source.from, scope)).slice(0, 400)
  let rows = all.map((item, index) => ({ key: itemKey(item, index), item, scope: withItem(scope, source.as, item) }))
  if (source.where !== undefined) rows = rows.filter((r) => truthy(evaluate(source.where, r.scope)))
  if (source.sortBy !== undefined) {
    const keyed = rows.map((r) => ({ r, k: evaluate(source.sortBy, r.scope) }))
    keyed.sort((a, b) => (typeof a.k === 'number' && typeof b.k === 'number' ? a.k - b.k : text(a.k).localeCompare(text(b.k), 'de')))
    rows = keyed.map((x) => x.r)
  }
  if (source.desc) rows = [...rows].reverse()
  return rows.slice(0, Math.min(MaxItems, source.limit ?? MaxItems))
}

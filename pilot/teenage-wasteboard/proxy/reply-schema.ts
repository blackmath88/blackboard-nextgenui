// A0 · The reply JSON Schema handed to every adapter, generated from the host's own decoder schema.
// Provider-ready: the root schema (not the document wrapper), every object closed (`additionalProperties: false`,
// as the host decodes with onExcessProperty: 'error'), and the id / reply-local ref patterns the host enforces.
// The host still decodes strictly; this schema only steers the provider. tests/provider/schema.test.ts checks it.
import { Schema as S } from 'effect'
import { Reply } from '../src/contract/turn.ts'

const ID = '^[a-z]{2}-[0-9]{1,5}$' // src/contract/atoms.ts Id
const LOCAL = '^[ptf]#[0-9]{1,2}$' // src/contract/turn.ts LocalRef
const ID_FIELDS = new Set(['subject', 'supersedes', 'task', 'target'])
const REF_FIELDS = new Set(['refs', 'basedOn'])
// Effect 4.1.4's toJsonSchemaDocument emits `minLength` one short when a string has both a min and a max check
// (isMinLength(3) + isMaxLength(240) → minLength 2). The host's minima, from src/contract/turn.ts, restated here and
// probed against the strict decoder in tests/provider/adapter-a0.test.ts, so a drift in either side fails a test.
export const MIN_LENGTH: Readonly<Record<string, number>> = { text: 3, quote: 3, label: 3, sourceWho: 2, measure: 1, unit: 1 }

type Json = { [k: string]: unknown }
const isObj = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x)

// Put `pattern` on every string branch of a (possibly nullable / anyOf) property schema.
const pattern = (node: unknown, p: string): void => {
  if (!isObj(node)) return
  if (node.type === 'string' && node.enum === undefined) node.pattern = p
  for (const k of ['anyOf', 'oneOf']) if (Array.isArray(node[k])) for (const n of node[k]) pattern(n, p)
}
// Id | LocalRef unions come out as anyOf [Id-string, LocalRef-string] in declaration order.
const refPattern = (node: unknown): void => {
  if (!isObj(node)) return
  if (isObj(node.items)) return refPattern(node.items)
  const branches = Array.isArray(node.anyOf) ? node.anyOf.filter((n) => isObj(n) && n.type === 'string') : []
  if (branches.length === 2) (branches[0] as Json).pattern = ID, (branches[1] as Json).pattern = LOCAL
}

const close = (node: unknown): void => {
  if (Array.isArray(node)) return node.forEach(close)
  if (!isObj(node)) return
  if (node.type === 'object' && isObj(node.properties)) {
    node.additionalProperties = false
    for (const [k, v] of Object.entries(node.properties)) {
      if (ID_FIELDS.has(k)) pattern(v, ID)
      if (REF_FIELDS.has(k)) refPattern(v)
      if (k in MIN_LENGTH && isObj(v) && v.type === 'string') v.minLength = MIN_LENGTH[k]
    }
  }
  for (const v of Object.values(node)) close(v)
}

export const replySchemaJson = (): Json => {
  const doc = S.toJsonSchemaDocument(Reply) as unknown as { schema: Json; definitions?: Json }
  const schema = structuredClone(doc.schema)
  const defs = doc.definitions && Object.keys(doc.definitions).length > 0 ? { $defs: structuredClone(doc.definitions) } : {}
  const out: Json = { ...schema, ...defs }
  close(out)
  return out
}

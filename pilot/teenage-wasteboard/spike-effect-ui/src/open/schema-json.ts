// The JSON Schema a live model is given, generated from the host's own decoder (protocol.ts). Every object is closed,
// as the host decodes strictly. `node scripts/gen-open-schema.ts` writes it; tests/open.schema.test.ts fails on drift.
import { Schema } from 'effect'
import { OpenReply } from './protocol.ts'

type Json = { [k: string]: unknown }
const isObj = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x)

// What toJsonSchemaDocument leaves out in effect 4.2.1: patterns, and one of a minimum when there is also a maximum.
// Restated from protocol.ts; tests/open.schema.test.ts probes each against the decoder.
const FIGURE = { pattern: '^(?:new|f[1-9][0-9]*)$' }, DAY = { pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' }
const RESTATED: Readonly<Record<string, Json>> = { figure: FIGURE, start: DAY, date: DAY, quote: { minLength: 2 } }

/** One plain shape: no `$ref`, checks folded into the node they check, objects closed. Providers read this best. */
const plain = (node: unknown, defs: Json): unknown => {
  if (Array.isArray(node)) return node.map((n) => plain(n, defs))
  if (!isObj(node)) return node
  if (typeof node.$ref === 'string') return plain(defs[node.$ref.split('/').at(-1)!], defs)
  const { allOf, ...rest } = node
  const out: Json = {}
  for (const n of [rest, ...(Array.isArray(allOf) ? allOf : [])]) for (const [k, v] of Object.entries(n as Json)) out[k] = plain(v, defs)
  if (out.type === 'object') {
    out.additionalProperties = false
    for (const [k, v] of Object.entries(out.properties as Json)) if (RESTATED[k] && isObj(v)) Object.assign(v, RESTATED[k])
  }
  return out
}

export const openSchemaJson = (): unknown => {
  const doc = Schema.toJsonSchemaDocument(OpenReply) as unknown as { schema: Json; definitions?: Json }
  return JSON.parse(JSON.stringify(plain(doc.schema, doc.definitions ?? {})))
}

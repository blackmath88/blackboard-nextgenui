// A0 · Adapter contract. An adapter maps (packet, replySchemaJson, capability) → raw JSON + usage.
// The proxy never decodes against the contract and never checks ids, quotes or consent: the host does that
// (src/turn/check.ts). The proxy only turns provider output into one JSON value or a typed error.
//
// An adapter is a plain object, chosen by the proxy from its *capabilities*, never by its name:
//   {
//     id: string,                                   // routing key (?provider=<id>); never read by the engine
//     capabilities: ReadonlyArray<'structured' | 'tools' | 'plain'>,
//     call: ({ system, user, schema, capability, signal, repair }) => Promise<Attempt>,
//   }
// Attempt = { text: string, usage: { input: number, output: number } }       // text = the model's JSON output
//   - 'structured': the provider enforces the JSON Schema natively; text is the JSON document.
//   - 'tools':      the schema is offered as the single tool's parameters; text is the tool call's arguments.
//   - 'plain':      the schema is described in the prompt; text may wrap the JSON (a fenced block is accepted).
// `repair` (plain only) = { previous: string, error: string }: the one retry sends the parse error back.
// An adapter throws AdapterError for every failure; `kind` is what the proxy and the UI branch on.

export const CAPABILITIES = /** @type {const} */ (['structured', 'tools', 'plain'])

/** Failure kinds. `schema-rejected` = the provider refused the schema itself (the proxy then downgrades). */
export const ERROR_KINDS = /** @type {const} */ ([
  'schema-rejected', 'malformed', 'http', 'network', 'timeout', 'budget', 'cancelled', 'config',
])

export class AdapterError extends Error {
  /** @param {(typeof ERROR_KINDS)[number]} kind @param {string} message @param {{input:number,output:number}} [usage] */
  constructor(kind, message, usage = { input: 0, output: 0 }) {
    super(message)
    this.name = 'AdapterError'
    this.kind = kind
    this.usage = usage
  }
}

/** Capabilities in preference order that this adapter declares. */
export const capabilityOrder = (adapter) => CAPABILITIES.filter((c) => adapter.capabilities.includes(c))

/** One JSON value from model text: the whole text, else the single fenced block. Throws a parse message. */
export const parseJsonText = (text) => {
  const t = String(text ?? '').trim()
  const fenced = /^```(?:json)?\s*\n([\s\S]*?)\n```$/i.exec(t)
  return JSON.parse(fenced ? fenced[1] : t)
}

const total = (kind, message, usage) => Object.assign(new AdapterError(kind, message, usage), { total: true })
const addUsage = (a, b) => ({ input: a.input + (b?.input ?? 0), output: a.output + (b?.output ?? 0) })

/**
 * Run one reply through an adapter, choosing the capability from what it declares.
 * structured → tools → plain; a `schema-rejected` failure downgrades to the next declared capability.
 * Plain gets exactly ONE repair retry on unparseable text, then fails `malformed`. Nothing else retries.
 * @returns {Promise<{ raw: unknown, usage: {input:number,output:number}, capability: string, attempts: number }>}
 */
export const runAdapter = async (adapter, { system, user, schema, signal }) => {
  const order = capabilityOrder(adapter)
  if (order.length === 0) throw new AdapterError('config', 'adapter declares no capability')
  let usage = { input: 0, output: 0 }
  let attempts = 0
  for (const capability of order) {
    try {
      attempts++
      const first = await adapter.call({ system, user, schema, capability, signal, repair: null })
      usage = addUsage(usage, first.usage)
      try {
        return { raw: parseJsonText(first.text), usage, capability, attempts }
      } catch (e) {
        if (capability !== 'plain') throw total('malformed', `${capability} output is not JSON`, usage)
        attempts++
        const error = e instanceof Error ? e.message : 'not JSON'
        const second = await adapter.call({ system, user, schema, capability, signal, repair: { previous: first.text, error } })
        usage = addUsage(usage, second.usage)
        try {
          return { raw: parseJsonText(second.text), usage, capability, attempts }
        } catch {
          throw total('malformed', 'output is not JSON after one repair', usage)
        }
      }
    } catch (e) {
      if (e instanceof AdapterError && e.kind === 'schema-rejected') {
        usage = addUsage(usage, e.usage)
        continue
      }
      // Our own `malformed` already carries the running total; an adapter's error carries only its own call.
      if (e instanceof AdapterError) throw e.total ? e : total(e.kind, e.message, addUsage(usage, e.usage))
      throw e
    }
  }
  throw new AdapterError('schema-rejected', 'every declared capability was rejected', usage)
}

/** Header-safe log line: never includes an Authorization value or anything that looks like a key. */
export const redact = (line) =>
  String(line)
    .replace(/(authorization\s*[:=]\s*)(bearer\s+)?[^\s,"'}]+/gi, '$1[REDACTED]')
    .replace(/(bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, '$1[REDACTED]')
    .replace(/((?:api[_-]?key|token|secret)["']?\s*[:=]\s*["']?)[^\s,"'}]+/gi, '$1[REDACTED]')

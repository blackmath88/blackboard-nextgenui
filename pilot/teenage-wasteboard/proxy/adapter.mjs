// A0 · Adapter contract. An adapter maps (packet, replySchemaJson, capability) → raw JSON + usage.
// The proxy never decodes against the contract and never checks ids, quotes or consent: the host does that
// (src/turn/check.ts). The proxy only turns provider output into one JSON value or a typed error.
//
// An adapter is a plain object, chosen by the proxy from its *capabilities*, never by its name:
//   {
//     id: string,                                   // routing key (?provider=<id>); never read by the engine
//     capabilities: ReadonlyArray<'structured' | 'tools' | 'plain'>,
//     limits?: { timeoutMs?: number, maxTokens?: number },   // instead of the proxy's defaults, for this model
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
  'schema-rejected', 'malformed', 'cut-off', 'http', 'network', 'timeout', 'budget', 'cancelled', 'config',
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

const addUsage = (a, b) => ({ input: a.input + (b?.input ?? 0), output: a.output + (b?.output ?? 0) })

/**
 * Run one reply through an adapter, choosing the capability from what it declares.
 * structured → tools → plain; a `schema-rejected` failure downgrades to the next declared capability.
 * Plain gets exactly ONE repair retry when the text does not parse or `validate(raw)` returns an error (the host's
 * strict decode, used only as a hint); unparseable after the repair fails `malformed`. Nothing else retries.
 * Terminal errors carry `usage` (all calls) and `attempts` (calls made), like successes.
 * @returns {Promise<{ raw: unknown, usage: {input:number,output:number}, capability: string, attempts: number }>}
 */
export const runAdapter = async (adapter, { system, user, schema, signal, validate = () => null }) => {
  const order = capabilityOrder(adapter)
  if (order.length === 0) throw new AdapterError('config', 'adapter declares no capability')
  let usage = { input: 0, output: 0 }
  let attempts = 0
  const terminal = (kind, message) => Object.assign(new AdapterError(kind, message, usage), { total: true, attempts })
  // Parse, then (plain only) the host's strict decode as a *repair hint*: a reply that parses but does not decode
  // spends the one repair with the decode error. The host still decodes and checks whatever comes back.
  const problem = (text) => {
    try {
      const raw = parseJsonText(text)
      return { raw, error: validate(raw) }
    } catch (e) {
      return { raw: undefined, error: `not JSON: ${e instanceof Error ? e.message : 'parse error'}`, unparsed: true }
    }
  }
  for (const capability of order) {
    try {
      attempts++
      const first = await adapter.call({ system, user, schema, capability, signal, repair: null })
      usage = addUsage(usage, first.usage)
      const p1 = problem(first.text)
      if (p1.unparsed && capability !== 'plain') throw terminal('malformed', 'the provider output is not JSON')
      if (p1.error === null || capability !== 'plain') return { raw: p1.raw, usage, capability, attempts }
      attempts++
      const second = await adapter.call({ system, user, schema, capability, signal, repair: { previous: first.text, error: String(p1.error).slice(0, 600) } })
      usage = addUsage(usage, second.usage)
      const p2 = problem(second.text)
      if (p2.unparsed) throw terminal('malformed', 'the provider output is not JSON after one repair')
      // Parsed but still not decodable: hand it to the host, which refuses it at `decode` with the reason shown.
      return { raw: p2.raw, usage, capability, attempts }
    } catch (e) {
      if (e instanceof AdapterError && e.kind === 'schema-rejected' && !e.total) {
        usage = addUsage(usage, e.usage)
        continue
      }
      if (e instanceof AdapterError && e.total) throw e
      if (e instanceof AdapterError) {
        usage = addUsage(usage, e.usage)
        throw terminal(e.kind, e.message)
      }
      throw terminal('network', 'adapter failed unexpectedly')
    }
  }
  throw terminal('schema-rejected', 'every declared capability was rejected')
}

/** Header-safe log line: never includes an Authorization value or anything that looks like a key. */
const keepQuotes = (value) => (/^["']/.test(value) ? `${value[0]}[REDACTED]${value[0]}` : '[REDACTED]')
export const redact = (line) =>
  String(line)
    // the whole header value, any scheme, quoted or bare, in header or JSON form
    .replace(/(["']?(?:proxy-)?authorization["']?\s*[:=]\s*)("[^"]*"|'[^']*'|[^\r\n,}]*)/gi, (_, k, v) => k + keepQuotes(v))
    .replace(/\b(bearer|basic)\s+(?!\[REDACTED\])[A-Za-z0-9._~+/=-]{4,}/gi, '$1 [REDACTED]')
    .replace(/(["']?(?:x-)?(?:api[_-]?key|token|secret|password)["']?\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,}]+)/gi, (_, k, v) => k + keepQuotes(v))

/** Fixed public text per failure kind: what leaves the proxy. Diagnostics stay in the (redacted) log. */
export const PUBLIC_MESSAGE = {
  'schema-rejected': 'the provider refused every reply format',
  malformed: 'the provider output was not one JSON object',
  'cut-off': 'the answer was cut off before it was complete',
  http: 'the provider answered with an error',
  network: 'the provider could not be reached',
  timeout: 'the provider did not answer in time',
  budget: 'the live budget for this run is spent',
  cancelled: 'the request was cancelled',
  config: 'the live provider is not configured for this request',
}

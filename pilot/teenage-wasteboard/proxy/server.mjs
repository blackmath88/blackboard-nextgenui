// A1 · Local live proxy (Node built-ins only). The ONLY process that reads a provider key, from its own env, at call time.
//   POST /reply?provider=<adapter id>&model=<model>   body = the packet JSON
//     200 → { raw, usage: { input, output } | null (not reported by the provider), latencyMs, capability, attempts }
//     4xx/5xx → { error: { kind, message } }
//   GET /health → { ok, adapters: { <id>: { ready } } }   (presence only, never a value)
// Listens on 127.0.0.1 only. CORS for http://127.0.0.1:4341 only; any other Origin gets no CORS headers and is refused.
// The proxy never decodes or checks the reply against the contract: the host does (src/turn/check.ts).
// Run: node proxy/server.mjs [--port 4350] [--max-calls 10]
//   --max-calls counts every upstream call ever recorded in the budget file, retries included; it can only lower the cap.
import http from 'node:http'
import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { AdapterError, PUBLIC_MESSAGE, capabilityOrder, redact, runAdapter } from './adapter.mjs'
import { decodeReply } from '../src/contract/turn.ts'
import { create as mistral } from './adapters/mistral.mjs'
import { create as openaiCompat } from './adapters/openai-compat.mjs'
import { create as morrow } from './adapters/morrow.mjs'
import { MAX_TOKENS, scrub } from './adapters/chat.mjs'
import { CAPS, createBudget } from './budget.mjs'
import { configuredSecrets } from './credentials.mjs'

export const HOST = '127.0.0.1'
export const DEFAULT_PORT = 4350
export const ALLOWED_ORIGIN = 'http://127.0.0.1:4341'
/** The Foldkit app (4341) and the Effect UI workspace (4342), both loopback. */
export const ALLOWED_ORIGINS = new Set([ALLOWED_ORIGIN, 'http://127.0.0.1:4342'])
export const TIMEOUT_MS = 30_000
export const MAX_BODY_BYTES = 64 * 1024
export const NAME = /^[A-Za-z0-9._:-]{1,64}$/
export const ADAPTERS = Object.freeze({ mistral, 'openai-compat': openaiCompat, morrow })
export { SECRET_VARS } from './credentials.mjs'

const here = (p) => fileURLToPath(new URL(p, import.meta.url))
export const DEFAULT_BUDGET_PATH = here('../judge/budget.json')
export const SYSTEM_PROMPT = readFileSync(here('./prompt.md'), 'utf8')
// The host's strict decode, used ONLY as the plain repair hint. The host decodes and checks again on arrival.
const decodeHint = (raw) => {
  const r = decodeReply(raw)
  return r._tag === 'Success' ? null : String(r.failure?.message ?? r.failure).slice(0, 600)
}
export const REPLY_SCHEMA = JSON.parse(readFileSync(here('./reply.schema.json'), 'utf8'))
// The open-conversation protocol (spike-effect-ui/src/open/protocol.ts): its own prompt and reply schema. The
// workspace decodes and validates every reply again on arrival; the schema here only shapes the provider's output.
export const OPEN_PROMPT = readFileSync(here('./open-prompt.md'), 'utf8')
export const OPEN_SCHEMA = JSON.parse(readFileSync(here('./open.schema.json'), 'utf8'))
const openHint = (raw) => (raw && typeof raw === 'object' && typeof raw.say === 'string' && Array.isArray(raw.ops) ? null : 'expected {"say": string, "ops": [...], "basis": {"layout": number}}')

const STATUS = { config: 400, budget: 429, timeout: 504, malformed: 502, 'cut-off': 502, http: 502, network: 502, 'schema-rejected': 502, cancelled: 499 }

/**
 * @param {{
 *   port?: number, budgetPath?: string, caps?: { calls: number, tokens: number }, timeoutMs?: number,
 *   env?: Record<string, string | undefined>, log?: (line: string) => void, maxBodyBytes?: number,
 *   adapters?: Record<string, Function>, adapterOptions?: Record<string, object>, maxTokens?: number,
 * }} [o]
 */
export const createProxy = (o = {}) => {
  const env = o.env ?? process.env
  const maxBody = o.maxBodyBytes ?? MAX_BODY_BYTES
  const adapters = o.adapters ?? ADAPTERS
  const adapterOptions = o.adapterOptions ?? {}
  // An explicit option wins, then what the adapter asks for this model, then the default.
  const limitsOf = (adapter) => ({ timeoutMs: o.timeoutMs ?? adapter.limits?.timeoutMs ?? TIMEOUT_MS, maxTokens: o.maxTokens ?? adapter.limits?.maxTokens ?? MAX_TOKENS })
  const secrets = () => configuredSecrets(env) // read at call time; never logged
  const budget = createBudget({ path: o.budgetPath ?? DEFAULT_BUDGET_PATH, caps: o.caps ?? CAPS })
  const sink = o.log ?? ((line) => process.stderr.write(line + '\n'))
  // Every log line: known secret values scrubbed literally, then Authorization/bearer/key patterns redacted.
  const log = (line) => sink(scrub(redact(line), secrets()))
  let port = o.port ?? DEFAULT_PORT
  // Capabilities a provider+model refused with `schema-rejected` in this process: skipped on later calls so a
  // rejected schema does not cost one wasted (budgeted) call per reply. Learned from outcomes, never from names.
  const refused = new Map()
  const learn = (key, adapter, used) => {
    const order = capabilityOrder(adapter)
    const before = order.slice(0, Math.max(0, order.indexOf(used)))
    if (before.length > 0) refused.set(key, new Set([...(refused.get(key) ?? []), ...before]))
  }
  const narrowed = (key, adapter) => {
    const skip = refused.get(key)
    return skip ? { ...adapter, capabilities: adapter.capabilities.filter((c) => !skip.has(c)) } : adapter
  }

  const send = (res, status, body, cors) => {
    if (res.writableEnded || res.destroyed) return
    const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...cors }
    res.writeHead(status, headers)
    res.end(JSON.stringify(body))
  }
  const fail = (res, cors, kind, message, status = STATUS[kind] ?? 502) =>
    send(res, status, { error: { kind, message: scrub(message, secrets()) } }, cors)

  const adapterFor = (id, model) => {
    if (!Object.hasOwn(adapters, id)) return null
    return adapters[id]({ model, env, maxTokens: o.maxTokens ?? MAX_TOKENS, ...(adapterOptions[id] ?? {}) })
  }

  // Token reservation for one upstream call, an UPPER bound: every UTF-8 byte sent counts as one token (a token is
  // never shorter than one byte), plus 512 for message framing, plus the request's max_tokens. Reconciled after.
  const bytes = (x) => Buffer.byteLength(typeof x === 'string' ? x : JSON.stringify(x ?? ''), 'utf8')
  const estimate = (args, maxTokens) =>
    Math.ceil((bytes(args.system) + bytes(args.user) + bytes(args.schema) + bytes(args.repair?.previous ?? '') + bytes(args.repair?.error ?? '') + 512)) + maxTokens

  const withBudget = (adapter, seen) => ({
    ...adapter,
    call: async (a) => {
      const args = { ...a, maxTokens: limitsOf(adapter).maxTokens }
      if (args.signal?.aborted) throw new AdapterError(args.signal.reason?.kind === 'timeout' ? 'timeout' : 'cancelled', 'aborted before the call')
      const r = await budget.reserve(estimate(args, args.maxTokens))
      if (!r.ok) throw new AdapterError('budget', r.reason)
      // Errors keep the whole reservation (conservative: a failed call may still have been billed).
      const out = await adapter.call(args)
      if (out.usage === null || out.usage === undefined) seen.usageMissing = true
      await budget.settle(r.reservation, out.usage ?? null)
      return out
    },
  })

  /** Does any string anywhere in v contain a configured secret value? */
  const carriesSecret = (v) => {
    const s = secrets()
    if (s.length === 0) return false
    const text = JSON.stringify(v ?? null)
    return s.some((k) => text.includes(k) || text.includes(JSON.stringify(k).slice(1, -1)))
  }

  const readBody = (req) => new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (c) => {
      size += c.length
      if (size > maxBody) { reject(Object.assign(new Error('body too large'), { tooLarge: true })); req.resume(); return }
      chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })

  const handle = async (req, res) => {
    const origin = req.headers.origin
    const cors = origin !== undefined && ALLOWED_ORIGINS.has(origin) ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {}
    const host = String(req.headers.host ?? '')
    if (host !== `${HOST}:${port}` && host !== `localhost:${port}`) return fail(res, {}, 'config', 'unexpected Host header', 421)
    if (origin !== undefined && !ALLOWED_ORIGINS.has(origin)) return fail(res, {}, 'config', 'origin not allowed', 403)
    const url = new URL(req.url ?? '/', `http://${HOST}`)

    if (req.method === 'OPTIONS') {
      res.writeHead(204, { ...cors, 'access-control-allow-methods': 'POST, GET, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' })
      return res.end()
    }
    if (req.method === 'GET' && url.pathname === '/health') {
      const status = Object.fromEntries(Object.keys(adapters).map((id) => [id, { ready: adapterFor(id, 'health')?.ready?.() === null }]))
      return send(res, 200, { ok: true, adapters: status }, cors)
    }
    if (req.method !== 'POST' || (url.pathname !== '/reply' && url.pathname !== '/open')) return fail(res, cors, 'config', 'not found', 404)
    const route = url.pathname === '/open' ? { system: OPEN_PROMPT, schema: OPEN_SCHEMA, validate: openHint } : { system: SYSTEM_PROMPT, schema: REPLY_SCHEMA, validate: decodeHint }

    const provider = url.searchParams.get('provider') ?? ''
    const model = url.searchParams.get('model') ?? ''
    if (!NAME.test(provider)) return fail(res, cors, 'config', 'provider must match ' + NAME.source)
    if (!NAME.test(model)) return fail(res, cors, 'config', 'model must match ' + NAME.source)
    if (!/^application\/json\b/i.test(String(req.headers['content-type'] ?? ''))) return fail(res, cors, 'config', 'content-type must be application/json', 415)
    const adapter = adapterFor(provider, model)
    if (!adapter) return fail(res, cors, 'config', `unknown provider adapter`, 400)

    let packet
    try {
      packet = JSON.parse(await readBody(req))
    } catch (e) {
      return e?.tooLarge ? fail(res, cors, 'config', `body exceeds ${maxBody} bytes`, 413) : fail(res, cors, 'config', 'body is not JSON')
    }
    if (packet === null || typeof packet !== 'object' || Array.isArray(packet)) return fail(res, cors, 'config', 'body must be a packet object')
    const notReady = adapter.ready?.() ?? null
    if (notReady) {
      log(`[proxy] refused provider=${provider} model=${model} kind=config reason=${notReady}`)
      return fail(res, cors, 'config', notReady, 503)
    }

    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort({ kind: 'timeout' }), limitsOf(adapter).timeoutMs)
    const onClose = () => { if (!res.writableFinished) ctrl.abort({ kind: 'cancelled' }) }
    res.on('close', onClose)
    const started = performance.now()
    try {
      const key = `${provider}/${model}`
      const effective = narrowed(key, adapter)
      const seen = { usageMissing: false }
      const out = await runAdapter(withBudget(effective, seen), { system: route.system, user: JSON.stringify(packet), schema: route.schema, signal: ctrl.signal, validate: route.validate })
      learn(key, effective, out.capability)
      const latencyMs = Math.round(performance.now() - started)
      // A reply that echoes a configured secret is never forwarded (and so never recorded): fixed text, kind malformed.
      if (carriesSecret(out.raw) || carriesSecret(out.usage)) {
        log(`[proxy] error provider=${provider} model=${model} kind=malformed attempts=${out.attempts} latencyMs=${latencyMs} detail=the reply contained a configured secret; withheld`)
        return fail(res, cors, 'malformed', PUBLIC_MESSAGE.malformed)
      }
      const usage = seen.usageMissing ? null : out.usage
      log(`[proxy] ok provider=${provider} model=${model} capability=${out.capability} attempts=${out.attempts} in=${usage?.input ?? 'n/a'} out=${usage?.output ?? 'n/a'} latencyMs=${latencyMs}`)
      send(res, 200, { raw: out.raw, usage, latencyMs, capability: out.capability, attempts: out.attempts }, cors)
    } catch (e) {
      const latencyMs = Math.round(performance.now() - started)
      const kind = e instanceof AdapterError ? e.kind : 'network'
      const detail = e instanceof AdapterError ? e.message : 'internal proxy error'
      const calls = e instanceof AdapterError ? e.attempts ?? 0 : 0
      log(`[proxy] error provider=${provider} model=${model} kind=${kind} attempts=${calls} in=${e?.usage?.input || 'n/a'} out=${e?.usage?.output || 'n/a'} latencyMs=${latencyMs} detail=${detail}`)
      // Only a fixed text per kind leaves the proxy; the diagnostic stays in the redacted log line above.
      fail(res, cors, kind, PUBLIC_MESSAGE[kind] ?? 'the provider failed')
    } finally {
      clearTimeout(timer)
      res.off('close', onClose)
    }
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch(() => fail(res, {}, 'network', 'internal proxy error', 500))
  })
  return {
    server,
    budget,
    get port() { return port },
    listen: () => new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(port, HOST, () => { port = server.address().port; resolve(port) })
    }),
    close: () => new Promise((resolve) => { server.closeAllConnections?.(); server.close(() => resolve()) }),
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf('--port')
  const port = i > 0 ? Number(process.argv[i + 1]) : DEFAULT_PORT
  const m = process.argv.indexOf('--max-calls')
  const calls = m > 0 ? Number(process.argv[m + 1]) : CAPS.calls
  if (!Number.isSafeInteger(calls) || calls < 0 || calls > CAPS.calls) {
    process.stderr.write(`[proxy] --max-calls must be a whole number from 0 to ${CAPS.calls}\n`)
    process.exit(2)
  }
  const proxy = createProxy({ port, caps: { ...CAPS, calls } })
  proxy.listen().then((p) => {
    const ready = Object.keys(ADAPTERS).map((id) => `${id}:${ADAPTERS[id]({ model: 'x', env: process.env }).ready() === null ? 'ready' : 'not-configured'}`)
    process.stderr.write(`[proxy] listening on http://${HOST}:${p} · budget ${DEFAULT_BUDGET_PATH} · at most ${calls} calls, ${proxy.budget.read().calls} used · ${ready.join(' ')}\n`)
  })
}

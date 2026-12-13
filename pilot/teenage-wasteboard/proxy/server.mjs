// A1 · Local live proxy (Node built-ins only). The ONLY process that reads a provider key, from its own env, at call time.
//   POST /reply?provider=<adapter id>&model=<model>   body = the packet JSON
//     200 → { raw, usage: { input, output }, latencyMs, capability, attempts }
//     4xx/5xx → { error: { kind, message } }
//   GET /health → { ok, adapters: { <id>: { ready } } }   (presence only, never a value)
// Listens on 127.0.0.1 only. CORS for http://127.0.0.1:4341 only; any other Origin gets no CORS headers and is refused.
// The proxy never decodes or checks the reply against the contract: the host does (src/turn/check.ts).
// Run: node proxy/server.mjs [--port 4350]
import http from 'node:http'
import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { AdapterError, PUBLIC_MESSAGE, capabilityOrder, redact, runAdapter } from './adapter.mjs'
import { decodeReply } from '../src/contract/turn.ts'
import { create as mistral } from './adapters/mistral.mjs'
import { create as openaiCompat } from './adapters/openai-compat.mjs'
import { scrub } from './adapters/chat.mjs'
import { CAPS, createBudget } from './budget.mjs'

export const HOST = '127.0.0.1'
export const DEFAULT_PORT = 4350
export const ALLOWED_ORIGIN = 'http://127.0.0.1:4341'
export const TIMEOUT_MS = 30_000
export const MAX_BODY_BYTES = 64 * 1024
export const NAME = /^[A-Za-z0-9._:-]{1,64}$/
export const ADAPTERS = Object.freeze({ mistral, 'openai-compat': openaiCompat })
export const SECRET_VARS = ['MISTRAL_API_KEY', 'OPENAI_COMPAT_API_KEY']

const here = (p) => fileURLToPath(new URL(p, import.meta.url))
export const DEFAULT_BUDGET_PATH = here('../judge/budget.json')
export const SYSTEM_PROMPT = readFileSync(here('./prompt.md'), 'utf8')
// The host's strict decode, used ONLY as the plain repair hint. The host decodes and checks again on arrival.
const decodeHint = (raw) => {
  const r = decodeReply(raw)
  return r._tag === 'Success' ? null : String(r.failure?.message ?? r.failure).slice(0, 600)
}
export const REPLY_SCHEMA = JSON.parse(readFileSync(here('./reply.schema.json'), 'utf8'))

const STATUS = { config: 400, budget: 429, timeout: 504, malformed: 502, http: 502, network: 502, 'schema-rejected': 502, cancelled: 499 }

/**
 * @param {{
 *   port?: number, budgetPath?: string, caps?: { calls: number, tokens: number }, timeoutMs?: number,
 *   env?: Record<string, string | undefined>, log?: (line: string) => void, maxBodyBytes?: number,
 *   adapters?: Record<string, Function>, adapterOptions?: Record<string, object>,
 * }} [o]
 */
export const createProxy = (o = {}) => {
  const env = o.env ?? process.env
  const timeoutMs = o.timeoutMs ?? TIMEOUT_MS
  const maxBody = o.maxBodyBytes ?? MAX_BODY_BYTES
  const adapters = o.adapters ?? ADAPTERS
  const adapterOptions = o.adapterOptions ?? {}
  const budget = createBudget({ path: o.budgetPath ?? DEFAULT_BUDGET_PATH, caps: o.caps ?? CAPS })
  const sink = o.log ?? ((line) => process.stderr.write(line + '\n'))
  // Every log line: known secret values scrubbed literally, then Authorization/bearer/key patterns redacted.
  const log = (line) => sink(scrub(redact(line), SECRET_VARS.map((v) => env[v])))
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
    send(res, status, { error: { kind, message: scrub(message, SECRET_VARS.map((v) => env[v])) } }, cors)

  const adapterFor = (id, model) => {
    if (!Object.hasOwn(adapters, id)) return null
    return adapters[id]({ model, env, ...(adapterOptions[id] ?? {}) })
  }

  const withBudget = (adapter) => ({
    ...adapter,
    call: async (args) => {
      if (args.signal?.aborted) throw new AdapterError(args.signal.reason?.kind === 'timeout' ? 'timeout' : 'cancelled', 'aborted before the call')
      const r = await budget.reserve()
      if (!r.ok) throw new AdapterError('budget', r.reason)
      try {
        const out = await adapter.call(args)
        await budget.spend(out.usage)
        return out
      } catch (e) {
        if (e instanceof AdapterError) await budget.spend(e.usage)
        throw e
      }
    },
  })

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
    const cors = origin === ALLOWED_ORIGIN ? { 'access-control-allow-origin': ALLOWED_ORIGIN, vary: 'Origin' } : {}
    const host = String(req.headers.host ?? '')
    if (host !== `${HOST}:${port}` && host !== `localhost:${port}`) return fail(res, {}, 'config', 'unexpected Host header', 421)
    if (origin !== undefined && origin !== ALLOWED_ORIGIN) return fail(res, {}, 'config', 'origin not allowed', 403)
    const url = new URL(req.url ?? '/', `http://${HOST}`)

    if (req.method === 'OPTIONS') {
      res.writeHead(204, { ...cors, 'access-control-allow-methods': 'POST, GET, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '600' })
      return res.end()
    }
    if (req.method === 'GET' && url.pathname === '/health') {
      const status = Object.fromEntries(Object.keys(adapters).map((id) => [id, { ready: adapterFor(id, 'health')?.ready?.() === null }]))
      return send(res, 200, { ok: true, adapters: status }, cors)
    }
    if (req.method !== 'POST' || url.pathname !== '/reply') return fail(res, cors, 'config', 'not found', 404)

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
    const timer = setTimeout(() => ctrl.abort({ kind: 'timeout' }), timeoutMs)
    const onClose = () => { if (!res.writableFinished) ctrl.abort({ kind: 'cancelled' }) }
    res.on('close', onClose)
    const started = performance.now()
    try {
      const key = `${provider}/${model}`
      const effective = narrowed(key, adapter)
      const out = await runAdapter(withBudget(effective), { system: SYSTEM_PROMPT, user: JSON.stringify(packet), schema: REPLY_SCHEMA, signal: ctrl.signal, validate: decodeHint })
      learn(key, effective, out.capability)
      const latencyMs = Math.round(performance.now() - started)
      log(`[proxy] ok provider=${provider} model=${model} capability=${out.capability} attempts=${out.attempts} in=${out.usage.input} out=${out.usage.output} latencyMs=${latencyMs}`)
      send(res, 200, { raw: out.raw, usage: out.usage, latencyMs, capability: out.capability, attempts: out.attempts }, cors)
    } catch (e) {
      const latencyMs = Math.round(performance.now() - started)
      const kind = e instanceof AdapterError ? e.kind : 'network'
      const detail = e instanceof AdapterError ? e.message : 'internal proxy error'
      const calls = e instanceof AdapterError ? e.attempts ?? 0 : 0
      log(`[proxy] error provider=${provider} model=${model} kind=${kind} attempts=${calls} latencyMs=${latencyMs} detail=${detail}`)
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
  const proxy = createProxy({ port })
  proxy.listen().then((p) => {
    const ready = Object.keys(ADAPTERS).map((id) => `${id}:${ADAPTERS[id]({ model: 'x', env: process.env }).ready() === null ? 'ready' : 'not-configured'}`)
    process.stderr.write(`[proxy] listening on http://${HOST}:${p} · budget ${DEFAULT_BUDGET_PATH} · ${ready.join(' ')}\n`)
  })
}

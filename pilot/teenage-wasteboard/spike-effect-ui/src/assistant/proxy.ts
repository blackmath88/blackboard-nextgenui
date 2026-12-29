// Live models through the pilot's existing owner-run loopback proxy (../proxy/server.mjs, adapters mistral and
// openai-compat — the latter also serves a local Ollama/LM Studio endpoint). Not started by this workspace and not
// commissioned by this mission: no key was read and no paid request was sent. See README § Commissioning a live model.
//
// The proxy speaks the engine's existing reply contract (board channel only). The envelope is built here:
// `{ board: raw }` with no workspace channel, so the host turns the views the model placed into mount *proposals*
// (src/workspace/derive.ts) — validated like any other proposal. Nothing from the model is patched or repaired.
import { Effect, Layer } from 'effect'
import { isOpenRequest } from '../open/protocol.ts'
import { Assistant, AssistantError, type AssistantFailure } from './Assistant.ts'

const LOOPBACK = /^http:\/\/(127\.0\.0\.1|localhost):[0-9]{1,5}$/

const failureOf = (kind: unknown): AssistantFailure =>
  kind === 'budget' || kind === 'timeout' || kind === 'malformed' || kind === 'config' ? kind : 'unavailable'

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

export const unwrap = (status: number, body: unknown): { ok: true; raw: unknown } | { ok: false; failure: AssistantFailure; message: string } => {
  if (status >= 200 && status < 300 && isRecord(body) && Object.hasOwn(body, 'raw')) return { ok: true, raw: body['raw'] }
  const err = isRecord(body) && isRecord(body['error']) ? body['error'] : null
  if (err) return { ok: false, failure: failureOf(err['kind']), message: typeof err['message'] === 'string' ? err['message'].slice(0, 300) : `proxy answered ${status}` }
  return { ok: false, failure: 'unavailable', message: `proxy answered ${status} without a reply envelope` }
}

/** A model behind the proxy cannot say who it is. */
const unsigned = (raw: unknown) => { if (!isRecord(raw)) return raw; const { by: _, ...rest } = raw; return rest }

export interface ProxyOptions { readonly origin: string; readonly provider: string; readonly model: string; readonly fetch?: typeof fetch }

export const proxyLayer = (o: ProxyOptions) => Layer.succeed(Assistant)({
  label: `live · ${o.provider}/${o.model}`,
  respond: (req) => {
    if (!LOOPBACK.test(o.origin)) return Effect.fail(new AssistantError({ failure: 'config', message: 'the proxy must be on a loopback origin' }))
    // Open sessions use the proxy's /open route (open protocol, own prompt and schema); the reply is the raw object.
    const open = isOpenRequest(req)
    const url = `${o.origin}/${open ? 'open' : 'reply'}?provider=${encodeURIComponent(o.provider)}&model=${encodeURIComponent(o.model)}`
    return Effect.tryPromise({
      try: async (signal) => {
        const res = await (o.fetch ?? fetch)(url, { method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' }, body: JSON.stringify(open ? req : req.packet), signal })
        let body: unknown = null
        try { body = await res.json() } catch { body = null }
        return unwrap(res.status, body)
      },
      catch: (e) => new AssistantError({ failure: 'unavailable', message: e instanceof Error ? e.message.slice(0, 200) : 'network error' }),
    }).pipe(Effect.flatMap((r) => (r.ok ? Effect.succeed(open ? unsigned(r.raw) : { board: r.raw }) : Effect.fail(new AssistantError({ failure: r.failure, message: r.message })))))
  },
})

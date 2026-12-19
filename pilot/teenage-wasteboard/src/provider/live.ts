// S1·B · Live provider: posts the packet to an owner-run loopback route, and only if one is configured.
// N2·A1 · `liveFor` talks to the local proxy (proxy/server.mjs) with an explicit adapter + model. The proxy answers
// with an envelope { raw, usage, latencyMs, capability, attempts } or { error: { kind, message } }. This file strips
// the envelope and hands ONLY `raw` to the engine: it never validates, patches or "fixes" a reply. The host decodes
// and checks `raw` (src/turn/check.ts) exactly as it does for the mock.
import { Effect, Layer } from 'effect'
import type { Packet } from '../contract/turn.ts'
import { Provider, ProviderError, type ProviderFailure, type ProviderShape } from './service.ts'

const LOOPBACK = /^http:\/\/(127\.0\.0\.1|localhost):[0-9]{1,5}(\/[^\s]*)?$/

export const isLoopbackRoute = (route: string | null | undefined): route is string => typeof route === 'string' && LOOPBACK.test(route)

// Proxy error kinds → what the UI distinguishes. Anything else (http, network, schema-rejected, cancelled) = unavailable.
export const failureOf = (kind: unknown): ProviderFailure => {
  switch (kind) {
    case 'budget': return 'budget'
    case 'timeout': return 'timeout'
    case 'malformed': return 'malformed'
    case 'config': return 'config'
    default: return 'unavailable'
  }
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

class Refusal extends Error {
  readonly kind: ProviderFailure
  constructor(kind: ProviderFailure, message: string) {
    super(message)
    this.kind = kind
  }
}

/** Envelope → raw reply, or a typed refusal. Exported for tests. */
export const unwrap = (status: number, body: unknown): unknown => {
  if (status >= 200 && status < 300 && isRecord(body) && Object.hasOwn(body, 'raw')) return body['raw']
  const err = isRecord(body) && isRecord(body['error']) ? body['error'] : null
  if (err) throw new Refusal(failureOf(err['kind']), typeof err['message'] === 'string' ? err['message'].slice(0, 300) : `proxy answered ${status}`)
  throw new Refusal('unavailable', `proxy answered ${status} without a reply envelope`)
}

export interface LiveOptions {
  readonly fetch?: typeof fetch
}

export const liveProvider = (route: string | null | undefined, options: LiveOptions = {}): ProviderShape => ({
  reply: (packet: Packet) =>
    isLoopbackRoute(route)
      ? Effect.tryPromise({
          try: async (signal) => {
            const res = await (options.fetch ?? fetch)(route, {
              method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(packet), signal,
            })
            let body: unknown = null
            try { body = await res.json() } catch { body = null }
            return unwrap(res.status, body)
          },
          catch: (e) => e instanceof Refusal
            ? new ProviderError({ kind: e.kind, message: e.message })
            : new ProviderError({ kind: 'unavailable', message: 'the local proxy did not answer' }),
        })
      : Effect.fail(new ProviderError({ kind: 'config', message: 'no live route' })),
})

export const liveLayer = (route: string | null | undefined) => Layer.succeed(Provider, liveProvider(route))

export const PROXY = 'http://127.0.0.1:4350'
export const routeFor = (choice: { readonly adapter: string; readonly model: string }, base: string = PROXY): string =>
  `${base}/reply?provider=${encodeURIComponent(choice.adapter)}&model=${encodeURIComponent(choice.model)}`

/** One explicit adapter + model on the local proxy. */
export const liveFor = (choice: { readonly adapter: string; readonly model: string }, options: LiveOptions & { readonly base?: string } = {}): ProviderShape =>
  liveProvider(routeFor(choice, options.base ?? PROXY), options.fetch ? { fetch: options.fetch } : {})

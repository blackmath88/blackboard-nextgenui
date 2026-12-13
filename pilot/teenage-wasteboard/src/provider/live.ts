// S1·B · Live provider stub: posts the packet to an owner-run loopback route, and only if one is configured.
// Tonight LIVE_ROUTE is NONE, so `liveProvider(null)` fails every call with ProviderError('no live route').
import { Effect, Layer } from 'effect'
import type { Packet } from '../contract/turn.ts'
import { Provider, ProviderError, type ProviderShape } from './service.ts'

const LOOPBACK = /^http:\/\/(127\.0\.0\.1|localhost):[0-9]{1,5}(\/[^\s]*)?$/

export const isLoopbackRoute = (route: string | null | undefined): route is string => typeof route === 'string' && LOOPBACK.test(route)

export const liveProvider = (route: string | null | undefined): ProviderShape => ({
  reply: (packet: Packet) =>
    isLoopbackRoute(route)
      ? Effect.tryPromise({
          try: async () => {
            const res = await fetch(route, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(packet) })
            if (!res.ok) throw new Error(`live route answered ${res.status}`)
            return (await res.json()) as unknown
          },
          catch: (e) => new ProviderError({ message: e instanceof Error ? e.message : 'live route failed' }),
        })
      : Effect.fail(new ProviderError({ message: 'no live route' })),
})

export const liveLayer = (route: string | null | undefined) => Layer.succeed(Provider, liveProvider(route))

// N2 · Placeholder until Track A lands the proxy client: one explicit adapter + model on the local proxy.
export const PROXY = 'http://127.0.0.1:4350'
export const liveFor = (choice: { readonly adapter: string; readonly model: string }): ProviderShape =>
  liveProvider(`${PROXY}/reply?provider=${encodeURIComponent(choice.adapter)}&model=${encodeURIComponent(choice.model)}`)

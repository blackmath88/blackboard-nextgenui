// URL → which Assistant implementation the workspace gets. Default: replay. Live needs an explicit query AND a
// loopback proxy the owner runs; it is never chosen implicitly.
//   ?assistant=device            rules first, then the model on this Mac (served by device/serve.mjs)
//   ?assistant=replay | fault:<kind> | live&provider=<adapter>&model=<model>[&proxy=http://127.0.0.1:4350]
import type { Layer } from 'effect'
import type { Assistant } from './Assistant.ts'
import { deviceLayer } from './device.ts'
import { FAULTS, type Fault, faultLayer } from './faults.ts'
import { proxyLayer } from './proxy.ts'
import { replayLayer } from './replay.ts'

export const choose = (search: string, usual = 'replay'): { readonly layer: Layer.Layer<Assistant>; readonly label: string } => {
  const p = new URLSearchParams(search)
  const a = p.get('assistant') ?? usual
  if (a.startsWith('fault:')) {
    const f = a.slice(6)
    if ((FAULTS as ReadonlyArray<string>).includes(f)) return { layer: faultLayer(f as Fault), label: `fault · ${f}` }
  }
  if (a === 'device') return { layer: deviceLayer, label: 'device' }
  if (a === 'live') {
    const provider = p.get('provider'), model = p.get('model')
    if (provider && model) return { layer: proxyLayer({ origin: p.get('proxy') ?? 'http://127.0.0.1:4350', provider, model }), label: `live · ${provider}/${model}` }
  }
  return { layer: replayLayer, label: 'replay' }
}

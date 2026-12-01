/**
 * Laboratory state. One pure surface host per specimen, plus the loop page's
 * conversation. Hosts are plain data (see host/host.ts); the Foldkit Model
 * holds them opaquely and the accessors below restore their types.
 */
import { Schema } from 'effect'

import type { Packet } from '../compose/state.js'
import { emptyDraft, toStream, type Draft } from '../compose/stream.js'
import { validateSurface, type Verdict } from '../compose/validate.js'
import { facts } from '../facts/fixture.js'
import { emptyHost, step, type Host, type HostEvent } from '../host/host.js'
import { adversarial } from '../specimens/adversarial.js'
import { specimens } from '../specimens/library.js'

export const Page = Schema.Literals(['specimens', 'loop', 'refused'])
export type Page = typeof Page.Type
export const InspectorTab = Schema.Literals(['composition', 'state', 'context', 'checks'])
export type InspectorTab = typeof InspectorTab.Type

export interface Entry {
  readonly role: 'user' | 'assistant'
  readonly text: string
  readonly packet?: Packet
  readonly fromSurface?: boolean
  readonly refused?: string
  readonly task?: string
  readonly revision?: number
}

export interface Streaming {
  readonly prose: string
  readonly task: string
  readonly text: string
  readonly chunks: ReadonlyArray<string>
  readonly at: number
  readonly draft: Draft
}

export interface Loop {
  readonly host: Host
  readonly events: ReadonlyArray<HostEvent>
  readonly entries: ReadonlyArray<Entry>
  readonly streaming: Streaming | null
  readonly draft: string
  readonly inspect: number | null
}

export const Model = Schema.Struct({
  page: Page,
  specimen: Schema.String,
  refused: Schema.String,
  inspector: InspectorTab,
  inspectorOpen: Schema.Boolean,
  /** Record<string, Host> — opaque to the schema. */
  hosts: Schema.Record(Schema.String, Schema.Unknown),
  /** Loop — opaque to the schema. */
  loop: Schema.Unknown,
})
export type Model = typeof Model.Type

export const verdicts: Readonly<Record<string, Verdict>> = Object.fromEntries([
  ...specimens.map((s) => [s.id, validateSurface(s.surface, { facts })] as const),
  ...adversarial.filter((a) => a.input !== null).map((a) => [a.id, validateSurface(a.input, { facts })] as const),
])

/** Every specimen enters through the stream, exactly like a generated one would. */
const boot = (id: string): Host => {
  const verdict = verdicts[id]
  return verdict?.ok ? step(emptyHost, { _tag: 'Stream', text: toStream(verdict.surface, 0) }, facts) : emptyHost
}

export const emptyLoop: Loop = { host: emptyHost, events: [], entries: [], streaming: null, draft: '', inspect: null }

export const initialModel = (): Model => ({
  page: 'specimens',
  specimen: specimens[0]?.id ?? '',
  refused: adversarial[0]?.id ?? '',
  inspector: 'composition',
  inspectorOpen: true,
  hosts: Object.fromEntries([...specimens.map((s) => s.id), ...adversarial.filter((a) => a.containment.by === 'runtime').map((a) => a.id)].map((id) => [id, boot(id)])),
  loop: emptyLoop,
})

export const hostOf = (model: Model, key: string): Host => (key === 'loop' ? loopOf(model).host : ((model.hosts[key] as Host | undefined) ?? emptyHost))
export const loopOf = (model: Model): Loop => model.loop as Loop
export const emptyStreamDraft = emptyDraft

/**
 * One pure update. Surface interactions are local: they change the host and
 * never start a turn. A turn starts only from the composer, a suggested
 * prompt, or a surface button whose declared action is `ask`.
 */
import type { Return } from 'foldkit/update'

import { emptyDraft, feed } from '../compose/stream.js'
import { facts } from '../facts/fixture.js'
import { chunk, respond } from '../generator/scripted.js'
import { emptyHost, packetFor, step, type Host, type HostEvent } from '../host/host.js'
import type { Effect } from '../render/render.js'
import { Message } from './message.js'
import { emptyLoop, hostOf, initialModel, loopOf, type Entry, type Loop, type Model } from './model.js'

type Result = Return<Model, Message>

const setHost = (model: Model, key: string, host: Host, event?: HostEvent): Model => {
  if (key !== 'loop') return { ...model, hosts: { ...model.hosts, [key]: host } }
  const loop = loopOf(model)
  return { ...model, loop: { ...loop, host, events: event ? [...loop.events, event] : loop.events } satisfies Loop }
}

const drive = (model: Model, key: string, event: HostEvent): Model => setHost(model, key, step(hostOf(model, key), event, facts), event)

/** Begin a conversational turn: compose the packet, ask the (scripted) generator, start streaming. */
export const beginTurn = (model: Model, request: string, fromSurface: boolean): Model => {
  const loop = loopOf(model)
  const text = request.trim().slice(0, 1200)
  if (!text || loop.streaming) return model
  const packet = packetFor(loop.host, text)
  const reply = respond(packet)
  const user: Entry = { role: 'user', text, packet, fromSurface }
  if (reply.stream === null) {
    return { ...model, loop: { ...loop, draft: '', entries: [...loop.entries, user, { role: 'assistant', text: reply.prose, task: reply.task }] } satisfies Loop }
  }
  return { ...model, loop: { ...loop, draft: '', entries: [...loop.entries, user], streaming: { prose: reply.prose, task: reply.task, text: reply.stream, chunks: chunk(reply.stream), at: 0, draft: emptyDraft } } satisfies Loop }
}

const tick = (model: Model): Model => {
  const loop = loopOf(model)
  const s = loop.streaming
  if (!s) return model
  if (s.at < s.chunks.length) {
    return { ...model, loop: { ...loop, streaming: { ...s, at: s.at + 1, draft: feed(s.draft, s.chunks[s.at] ?? '') } } satisfies Loop }
  }
  // The stream has ended. Acceptance is decided once, by the host, on the whole text.
  const event: HostEvent = { _tag: 'Stream', text: s.text }
  const host = step(loop.host, event, facts)
  const refused = host.refusals.length > loop.host.refusals.length ? host.refusals.at(-1)?.reason : undefined
  const entry: Entry = { role: 'assistant', text: s.prose, task: s.task, ...(refused ? { refused } : { revision: host.held?.revision ?? 0 }) }
  return { ...model, loop: { ...loop, host, events: [...loop.events, event], streaming: null, entries: [...loop.entries, entry] } satisfies Loop }
}

export const update = (model: Model, message: Message): Result => Message.match(message, {
  OpenedPage: ({ page }) => ({ model: { ...model, page } }),
  SelectedSpecimen: ({ id }) => ({ model: { ...model, specimen: id } }),
  SelectedRefused: ({ id }) => ({ model: { ...model, refused: id } }),
  SelectedInspector: ({ tab }) => ({ model: { ...model, inspector: tab, inspectorOpen: true } }),
  ToggledInspector: () => ({ model: { ...model, inspectorOpen: !model.inspectorOpen } }),
  ResetSpecimen: ({ id }) => ({ model: { ...model, hosts: { ...model.hosts, [id]: initialModel().hosts[id] ?? emptyHost } } }),

  SurfaceEvent: ({ host, node, effect }) => {
    const next = drive(model, host, { _tag: 'Effect', node, effect: effect as Effect })
    // A question from a surface on the loop page becomes a visible turn.
    const asked = host === 'loop' ? hostOf(next, 'loop').asked : null
    return { model: asked ? beginTurn(drive(next, 'loop', { _tag: 'TookQuestion' }), asked, true) : next }
  },
  ConfirmedApproval: ({ host }) => ({ model: drive(model, host, { _tag: 'Confirmed' }) }),
  DeclinedApproval: ({ host }) => ({ model: drive(model, host, { _tag: 'Declined' }) }),
  DismissedQuestion: ({ host }) => ({ model: drive(model, host, { _tag: 'TookQuestion' }) }),

  ChangedDraft: ({ value }) => ({ model: { ...model, loop: { ...loopOf(model), draft: value.slice(0, 1200) } satisfies Loop } }),
  SubmittedDraft: () => ({ model: beginTurn(model, loopOf(model).draft, false) }),
  ClickedPrompt: ({ prompt }) => ({ model: beginTurn(model, prompt, false) }),
  TickedStream: () => ({ model: tick(model) }),
  InspectedPacket: ({ index }) => ({ model: { ...model, loop: { ...loopOf(model), inspect: index } satisfies Loop } }),
  ResetLoop: () => ({ model: { ...model, loop: emptyLoop } }),
})

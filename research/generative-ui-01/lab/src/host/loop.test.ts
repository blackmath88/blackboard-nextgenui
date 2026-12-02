/**
 * The generative loop, end to end, in pure functions:
 *   request → proposal (stream) → validation → composition → interaction →
 *   typed state → context for the next turn → evolved interface.
 * The generator is scripted; everything downstream of it is the real path.
 */
import { describe, expect, it } from 'vitest'

import { facts } from '../facts/fixture.js'
import { chunk, respond } from '../generator/scripted.js'
import { emptyDraft, feed, preview } from '../compose/stream.js'
import { emptyHost, packetFor, replay, step, type Host, type HostEvent } from './host.js'

const events: HostEvent[] = []
const run = (host: Host, event: HostEvent): Host => { events.push(event); return step(host, event, facts) }
const turn = (host: Host, request: string) => {
  const packet = packetFor(host, request)
  const reply = respond(packet)
  return { packet, reply, host: reply.stream === null ? host : run(host, { _tag: 'Stream', text: reply.stream }) }
}
const types = (host: Host) => [...new Set(host.held!.surface.nodes.map((n) => n.type))].sort()
const ids = (host: Host) => host.held!.surface.nodes.map((n) => n.id)

describe('the loop', () => {
  let host = emptyHost

  it('1–3: a request yields a proposal that is validated and composed', () => {
    const t = turn(host, 'Vergleiche die drei Varianten.')
    expect(t.packet.surface).toBeNull()
    expect(t.reply.origin).toBe('scripted')
    host = t.host
    expect(host.held).toMatchObject({ revision: 1, touched: [] })
    expect(types(host)).toEqual(['bars', 'each', 'matrix', 'prose', 'region', 'slider', 'stack'])
  })

  it('a proposal can be painted while it arrives, without becoming accepted', () => {
    const reply = respond(packetFor(emptyHost, 'Vergleiche die drei Varianten.'))
    let draft = emptyDraft
    let painted = 0
    for (const c of chunk(reply.stream!, 97)) {
      draft = feed(draft, c)
      if (preview(draft, null)) painted++
    }
    expect(painted).toBeGreaterThan(10)
    expect(draft.done).toBe(true)
  })

  it('4–5: interaction updates typed state locally, with no turn', () => {
    host = run(host, { _tag: 'Effect', node: 'levers.slider', effect: { kind: 'set', writes: [{ state: 'weights', key: 'crit.didactics', value: 1 }] } })
    host = run(host, { _tag: 'Effect', node: 'levers.slider', effect: { kind: 'set', writes: [{ state: 'weights', key: 'crit.ops', value: 5 }] } })
    host = run(host, { _tag: 'Effect', node: 'ranking', effect: { kind: 'toggle', state: 'option', value: 'opt.hosted' } })
    expect(host.held!.state).toEqual({ weights: { 'crit.didactics': 1, 'crit.ops': 5 }, option: 'opt.hosted' })
    expect([...host.held!.touched].sort()).toEqual(['option', 'weights'])
    expect(host.held!.revision).toBe(1)
    expect(host.log).toHaveLength(3)
  })

  it('6: the next turn receives the interaction context', () => {
    const packet = packetFor(host, 'Was spricht dagegen?')
    expect(packet.surface).toMatchObject({ id: 'work', revision: 1 })
    expect(packet.changed).toEqual([
      { name: 'weights', label: 'Gewichte der Kriterien', value: { 'crit.didactics': 1, 'crit.ops': 5 }, proposed: {} },
      { name: 'option', label: 'Gewählte Variante', value: 'opt.hosted', proposed: null },
    ])
    expect(packet.recent.map((r) => r.kind)).toEqual(['set', 'set', 'toggle'])
  })

  it('7: the interface evolves by patch and the human state survives', () => {
    const before = ids(host)
    const t = turn(host, 'Was spricht dagegen?')
    expect(t.reply.prose).toContain('Gehostete Suite')
    // Incremental: the patch carries the changed nodes, not the surface.
    const sent = t.reply.stream!.split('\n').filter((l) => l.includes('"op":"node"')).map((l) => (JSON.parse(l) as { node: { id: string } }).node.id)
    expect(sent.filter((id) => before.includes(id))).toEqual(['root', 'lead'])
    expect(sent).not.toContain('levers.slider')
    host = t.host
    expect(host.held!.revision).toBe(2)
    expect(host.held!.state).toEqual({ weights: { 'crit.didactics': 1, 'crit.ops': 5 }, option: 'opt.hosted' })
    expect(host.lastReconcile).toMatchObject({ kept: ['weights', 'option'], dropped: [] })
    expect(ids(host)).toContain('against')
    expect(ids(host)).not.toContain('matrix')
    // Stable identity: nodes that were not resent are the very same objects.
    expect(ids(host)).toContain('levers.slider')
  })

  it('a different task recomposes the surface and still keeps what the human set', () => {
    const t = turn(host, 'Schaffen wir damit den Semesterstart?')
    host = t.host
    expect(host.held!.revision).toBe(3)
    expect(types(host)).toContain('gantt')
    expect(ids(host)).not.toContain('against')
    expect(host.held!.state['option']).toBe('opt.hosted')
    expect(host.held!.state['weights']).toEqual({ 'crit.didactics': 1, 'crit.ops': 5 })
    expect([...host.lastReconcile!.added].sort()).toEqual(['extra', 'task'])
  })

  it('a further turn adds to the surface by resending one parent', () => {
    host = run(host, { _tag: 'Effect', node: 'whatif.slider', effect: { kind: 'set', writes: [{ state: 'extra', key: 't.content', value: 4 }] } })
    const t = turn(host, 'Und was kostet das?')
    host = t.host
    expect(host.held!.revision).toBe(4)
    expect(ids(host)).toEqual(expect.arrayContaining(['gantt', 'cost', 'cost.bars']))
    expect(host.held!.state['extra']).toEqual({ 't.content': 4 })
  })

  it('prose stays prose when no representation helps', () => {
    const t = turn(host, 'Wer entscheidet eigentlich?')
    expect(t.reply.stream).toBeNull()
    expect(t.host).toBe(host)
  })

  it('recovery: a cut-off, a stale and an overreaching reply each leave the surface exactly as it was', () => {
    for (const [request, reason] of [['Bitte mit Abbruch', /endete, bevor/], ['Bitte veraltet: Zeitplan', /Fassung 3 entworfen; aktuell ist Fassung 4/], ['Bitte mit Übergriff', /nicht registrierte Aktion/]] as const) {
      const t = turn(host, request)
      expect(t.host.held).toBe(host.held)
      expect(t.host.refusals.at(-1)!.reason).toMatch(reason)
      host = t.host
    }
  })

  it('replay: the recorded events rebuild the identical host', () => {
    expect(replay(events, facts)).toEqual(host)
    expect(events.filter((e) => e._tag === 'Stream')).toHaveLength(7)
  })
})

/**
 * Experience 01 — persistent generative design conversation.
 *
 * Drives the real update loop: starter → replayed model-format reply → parse → catalogue decode →
 * deterministic stream → commit. Every assertion is about state the host owns; nothing here mocks
 * the renderer or bypasses the validator.
 */
import { describe, expect, it } from 'vitest'

import { buildPacket, MaxPacketBytes, packetBytes, surfaceOf } from './context.js'
import { fromRaw, respond, starters } from './director.js'
import { Message } from './message.js'
import { active, initialModel, type Conversation, type Model } from './model.js'
import { parseModelReply } from './catalogue.js'
import { DesignPaneId, designPrompts, designReply, specimenRep } from './replay-design.js'
import { choiceIndex, decodePatch, decodeRepresentation, type SpecimenNode } from './spec.js'
import { contrast, familyOf, Ink, inkOn, layout, palette, Paper, resolve, specimenDiff } from './specimen.js'
import { encodeStudio, makeStudioUpdate, restoreStudio } from './update.js'
import { specimenValues } from './view-specimen.js'
import { specimenIn } from './context.js'

let clock = 0
const update = makeStudioUpdate({ now: () => new Date(Date.UTC(2026, 10, 29, 9, 0, clock++)).toISOString() })
const run = (model: Model, ...messages: Message[]) => messages.reduce((m, msg) => update(m, msg).model, model)
const settle = (model: Model) => {
  let m = model
  for (let i = 0; i < 4000 && m.streaming; i++) m = update(m, Message.TickedStream({})).model
  return m
}
const say = (model: Model, text: string) => settle(run(model, Message.ChangedDraft({ value: text }), Message.SubmittedDraft()))
const design = starters.find((s) => s.label === 'Gestaltung vergleichen')!
const open = () => settle(run(initialModel('2026-11-29T08:00:00.000Z'), Message.ClickedStarter({ prompt: design.prompt })))
const pane = (c: Conversation, id: string) => c.panes.find((p) => p.rep.id === id)!
const specimen = (c: Conversation, id: string): typeof SpecimenNode.Type => specimenIn(pane(c, id).rep.root)!
const pick = (model: Model, id: string, value: number, paneId = DesignPaneId) => run(model, Message.ChangedAssumption({ paneId, id, value }))
const lastPacket = (c: Conversation) => JSON.parse([...c.messages].reverse().find((m) => m.role === 'user')!.packet!)
const lastAssistant = (c: Conversation) => [...c.messages].reverse().find((m) => m.role === 'assistant')!

describe('specimen catalogue', () => {
  it('decodes the replayed specimen and refuses colours outside the hex vocabulary', () => {
    expect(decodeRepresentation(specimenRep(DesignPaneId, 'calm', 1.5))._tag).toBe('Success')
    const bad = specimenRep(DesignPaneId, 'calm', 1.5) as { root: { children: Array<Record<string, unknown>> } }
    const node = bad.root.children[0]! as { params: Array<Record<string, unknown>> }
    for (const color of ['red', '#fff', 'url(https://example.org/x)', '#00000g', '#000000;x:y']) {
      const patched = { ...bad, root: { ...bad.root, children: [{ ...node, params: [{ ...node.params[0]!, choices: [{ label: 'X', color }] }] }] } }
      expect(decodeRepresentation(patched)._tag, color).toBe('Failure')
    }
    expect(decodeRepresentation({ ...bad, root: { ...node, lines: [] } })._tag).toBe('Failure')
  })

  it('computes contrast and ink deterministically', () => {
    expect(contrast(Paper, Ink)).toBeGreaterThan(18)
    expect(inkOn('#F2B400')).toBe(Ink)
    expect(inkOn('#2438C9')).toBe(Paper)
    expect(palette('signal', '#2438C9').ratio).toBeGreaterThan(7)
    const node = specimenIn(specimenRep('x', 'calm', 1.5).root as never)!
    const calm = layout(node, resolve(node, specimenValues(node, {})))
    const strong = layout({ ...node, hierarchy: 'strong' }, resolve(node, specimenValues(node, {})))
    expect(strong.headline.size).toBeGreaterThan(calm.headline.size)
    expect(strong.headline.weight).toBeGreaterThan(calm.headline.weight)
    // the headline never exceeds the measure, whatever the scale
    const huge = layout(node, { ...resolve(node, {}), scale: 2 })
    expect(huge.headline.size * 0.56 * 6).toBeLessThanOrEqual(400 - 64 + 1)
  })
})

describe('one surface, two presentations', () => {
  it('the answer and the Blackboard refer to one pane with one identity', () => {
    const m = open()
    const c = active(m)
    const answer = lastAssistant(c)
    expect(c.scenario).toBe('design')
    expect(answer.origin).toBe('replay')
    expect(answer.refused).toBeUndefined()
    expect(answer.touched).toEqual([DesignPaneId])
    // the inline presentation renders the pane whose turn is this answer — not a copy in the message
    expect(pane(c, DesignPaneId).turnId).toBe(answer.id)
    expect(JSON.stringify(answer)).not.toContain('"specimen"')
    expect(c.focusPaneId).toBe(DesignPaneId)
  })

  it('a local edit changes the one store, records an interaction and needs no turn', () => {
    const m0 = open()
    const before = active(m0).messages.length
    const m = pick(m0, 'sp.accent', 1)
    const c = active(m)
    expect(m.streaming).toBeNull()
    expect(c.messages.length).toBe(before)
    expect(c.assumptions['sp.accent']).toMatchObject({ value: 1, proposed: 0 })
    expect(c.interactions.at(-1)).toMatchObject({ type: 'edit-assumption', explicit: false, objectIds: ['sp.accent'], paneId: DesignPaneId })
    const node = specimen(c, DesignPaneId)
    expect(resolve(node, specimenValues(node, c.assumptions)).accent).toBe('#2438C9')
    // an out-of-range value (e.g. a stale keyboard event) is clamped by the host
    expect(active(pick(m, 'sp.accent', 99)).assumptions['sp.accent']!.value).toBe(3)
    expect(choiceIndex(node.params[0]!, -4)).toBe(0)
    // returning to the proposal removes the human value instead of storing a copy of it
    expect(active(pick(m, 'sp.accent', 0)).assumptions['sp.accent']).toBeUndefined()
  })
})

describe('pin, revise, keep', () => {
  const edited = () => pick(pick(open(), 'sp.accent', 1), 'sp.scale', 1.34)

  it('the explicit follow-up receives the surface, its revision and who owns each value', () => {
    const m = say(run(edited(), Message.ToggledPin({ paneId: DesignPaneId })), designPrompts.stronger)
    const c = active(m)
    const packet = lastPacket(c)
    expect(packet.surface).toMatchObject({ id: DesignPaneId, revision: 1, pinned: true })
    const params = Object.fromEntries(packet.surface.specimen.params.map((p: { id: string }) => [p.id, p]))
    expect(params['sp.accent']).toMatchObject({ owner: 'human', value: 1, proposed: 0, choice: 'Ultramarin' })
    expect(params['sp.scale']).toMatchObject({ owner: 'human', value: 1.34 })
    expect(params['sp.layout']).toMatchObject({ owner: 'proposal', choice: 'Achse' })
    expect(packet.humanEdits.map((e: { id: string }) => e.id).sort()).toEqual(['sp.accent', 'sp.scale'])
    expect(lastAssistant(c).markdown).toContain('Ultramarin')
  })

  it('a pinned surface stays frozen; the revision opens beside it and keeps the human values', () => {
    const m = say(run(edited(), Message.ToggledPin({ paneId: DesignPaneId })), designPrompts.stronger)
    const c = active(m)
    const v1 = pane(c, DesignPaneId)
    const v2 = pane(c, `${DesignPaneId}.v2`)
    expect(v1.pinned).toBe(true)
    expect(specimen(c, DesignPaneId).hierarchy).toBe('calm')
    expect(v2.revision).toBe(2)
    expect(specimen(c, `${DesignPaneId}.v2`).hierarchy).toBe('strong')
    expect(c.focusPaneId).toBe(`${DesignPaneId}.v2`)
    // the produced row of the revising answer points at the pane it actually created
    expect(lastAssistant(c).touched).toEqual([`${DesignPaneId}.v2`])
    expect(v2.turnId).toBe(lastAssistant(c).id)
    expect(v1.turnId).toBe(c.messages.find((x) => x.role === 'assistant')!.id)
    // human values survive the revision and apply to both versions
    expect(c.assumptions['sp.accent']!.value).toBe(1)
    for (const id of [DesignPaneId, `${DesignPaneId}.v2`]) {
      const node = specimen(c, id)
      expect(resolve(node, specimenValues(node, c.assumptions)).accent, id).toBe('#2438C9')
    }
  })

  it('an unproposed value stays pane-local: the frozen version keeps its own proposal', () => {
    const m = say(run(pick(open(), 'sp.accent', 2), Message.ToggledPin({ paneId: DesignPaneId })), designPrompts.stronger)
    const c = active(m)
    const v1 = specimen(c, DesignPaneId)
    const v2 = specimen(c, `${DesignPaneId}.v2`)
    expect(specimenValues(v1, c.assumptions)['sp.scale']).toBe(1.5)
    expect(specimenValues(v2, c.assumptions)['sp.scale']).toBe(1.62)
    expect(surfaceOf(c, pane(c, DesignPaneId))!.specimen!.params[1]).toMatchObject({ value: 1.5, owner: 'proposal' })
  })

  it('without a pin the revision evolves in place, the previous one stays restorable', () => {
    const m = say(pick(open(), 'sp.accent', 3), designPrompts.stronger)
    const c = active(m)
    const p = pane(c, DesignPaneId)
    expect(c.panes.filter((x) => x.rep.id.startsWith(DesignPaneId))).toHaveLength(1)
    expect(p.revision).toBe(2)
    expect(p.history).toHaveLength(1)
    const restored = active(run(m, Message.RestoredRevision({ paneId: DesignPaneId })))
    expect(specimen(restored, DesignPaneId).hierarchy).toBe('calm')
    expect(restored.assumptions['sp.accent']!.value).toBe(3)
    // the first answer no longer owns the pane: its inline presentation steps aside
    expect(pane(c, DesignPaneId).turnId).not.toBe(c.messages.find((x) => x.role === 'assistant')!.id)
  })

  it('pinned surfaces are reachable from any conversation without the chat', () => {
    const m0 = run(open(), Message.ToggledPin({ paneId: DesignPaneId }), Message.StartedConversation())
    expect(active(m0).panes).toHaveLength(0)
    const m = run(m0, Message.OpenedRecentPane({ conversationId: 'c-1', paneId: DesignPaneId }))
    expect(m.activeId).toBe('c-1')
    expect(active(m).focusPaneId).toBe(DesignPaneId)
    expect(m.narrowView).toBe('board')
  })
})

describe('reload and isolation', () => {
  it('survives a reload with identity, pins, revisions and human values', () => {
    const m = say(pick(run(pick(open(), 'sp.accent', 1), Message.ToggledPin({ paneId: DesignPaneId })), 'sp.layout', 2), designPrompts.stronger)
    const { model: restored, restored: ok } = restoreStudio(encodeStudio(m), '2026-11-29T12:00:00.000Z')
    expect(ok).toBe(true)
    const a = active(m)
    const b = active(restored)
    expect(b.panes.map((p) => [p.rep.id, p.revision, p.pinned, p.turnId])).toEqual(a.panes.map((p) => [p.rep.id, p.revision, p.pinned, p.turnId]))
    expect(b.assumptions).toEqual(a.assumptions)
    expect(b.messages.map((x) => x.touched)).toEqual(a.messages.map((x) => x.touched))
    expect(b.scenario).toBe('design')
    // and it keeps working after the reload
    const after = active(pick(restored, 'sp.accent', 2, `${DesignPaneId}.v2`))
    expect(after.assumptions['sp.accent']!.value).toBe(2)
  })

  it('refuses a corrupted saved specimen visibly instead of loading it', () => {
    const raw = encodeStudio(open()).replace('"#2438C9"', '"javascript:alert(1)"')
    const { restored, ignored } = restoreStudio(raw, '2026-11-29T12:00:00.000Z')
    expect(restored).toBe(false)
    expect(ignored).toBe(true)
  })

  it('two design conversations do not share values or context', () => {
    const one = pick(open(), 'sp.accent', 1)
    const two = settle(run(one, Message.StartedConversation(), Message.ClickedStarter({ prompt: design.prompt })))
    const second = active(two)
    expect(second.id).not.toBe('c-1')
    expect(second.assumptions).toEqual({})
    const edited = pick(two, 'sp.accent', 3)
    const first = edited.conversations.find((x) => x.id === 'c-1')!
    expect(first.assumptions['sp.accent']!.value).toBe(1)
    const packet = buildPacket(active(edited), 'x', null, [])
    expect(packet.surface!.specimen!.params[0]).toMatchObject({ value: 3, choice: 'Tannengrün' })
    // switching back finds the first conversation exactly as it was left
    const back = active(run(edited, Message.SelectedConversation({ id: 'c-1' })))
    expect(back.assumptions['sp.accent']!.value).toBe(1)
    expect(back.focusPaneId).toBe(DesignPaneId)
  })

  it('a conversation cannot be switched while an answer streams into it', () => {
    const m0 = run(open(), Message.StartedConversation())
    const streaming = run(m0, Message.SelectedConversation({ id: 'c-1' }), Message.ChangedDraft({ value: designPrompts.stronger }), Message.SubmittedDraft())
    expect(streaming.streaming?.conversationId).toBe('c-1')
    const other = streaming.conversations.find((x) => x.id !== 'c-1')!.id
    expect(run(streaming, Message.SelectedConversation({ id: other })).activeId).toBe('c-1')
  })
})

describe('explicit follow-ups through the existing actions', () => {
  it('"Auswirkungen besprechen" sends the edit and the surface, answers in text only', () => {
    const m0 = pick(open(), 'sp.accent', 2)
    const m = settle(run(m0, Message.ClickedAction({ action: 'edit-assumption' })))
    const c = active(m)
    const packet = lastPacket(c)
    expect(packet.interaction).toMatchObject({ type: 'edit-assumption', pane: DesignPaneId, paneRevision: 1 })
    expect(packet.surface.specimen.params[0]).toMatchObject({ choice: 'Signalgelb', owner: 'human' })
    const answer = lastAssistant(c)
    expect(answer.touched).toEqual([])
    expect(answer.markdown).toMatch(/Schwarze Schrift auf Signalgelb/)
    expect(pane(c, DesignPaneId).revision).toBe(1)
  })

  it('selecting a variant offers "Warum?" and the answer is about that variant', () => {
    const m0 = run(open(), Message.ToggledObject({ paneId: DesignPaneId, objectId: 'sp.signal' }))
    expect(active(m0).selection).toEqual([expect.objectContaining({ objectId: 'sp.signal', kind: 'Option', label: 'Starke Signalfarbe' })])
    const c = active(settle(run(m0, Message.ClickedAction({ action: 'ask-why' }))))
    expect(lastPacket(c).selection[0]).toMatchObject({ id: 'sp.signal', pane: DesignPaneId })
    expect(lastAssistant(c).markdown).toContain('[[sp.signal]]')
  })
})

describe('the accepted workspace survives bad generation', () => {
  const snapshot = (c: Conversation) => JSON.stringify({ panes: c.panes, assumptions: c.assumptions, focus: c.focusPaneId })

  it('refuses a stale proposal before it streams', () => {
    const m0 = pick(open(), 'sp.accent', 1)
    const before = snapshot(active(m0))
    const c = active(say(m0, designPrompts.outdated))
    expect(lastAssistant(c).refused).toMatch(/Fassung 0 .* Fassung 1/)
    expect(lastAssistant(c).touched).toEqual([])
    expect(snapshot(c)).toBe(before)
  })

  it('refuses a proposal that became stale while it streamed', () => {
    const revised = say(open(), designPrompts.stronger)
    expect(pane(active(revised), DesignPaneId).revision).toBe(2)
    let m = run(revised, Message.ChangedDraft({ value: designPrompts.stronger }), Message.SubmittedDraft())
    expect(m.streaming).not.toBeNull()
    m = run(m, Message.RestoredRevision({ paneId: DesignPaneId }))
    const before = snapshot(active(m))
    const c = active(settle(m))
    expect(lastAssistant(c).refused).toMatch(/Fassung 2 .* Fassung 3/)
    expect(snapshot(c)).toBe(before)
    expect(specimen(c, DesignPaneId).hierarchy).toBe('calm')
  })

  it('refuses an unsafe colour and a truncated workspace without throwing', () => {
    const m0 = pick(open(), 'sp.accent', 1)
    const before = snapshot(active(m0))
    for (const prompt of [designPrompts.unsafe, designPrompts.truncated]) {
      const c = active(say(m0, prompt))
      expect(lastAssistant(c).refused, prompt).toBeDefined()
      expect(lastAssistant(c).origin).toBe('replay')
      expect(snapshot(c), prompt).toBe(before)
    }
    expect(parseModelReply(designReply(buildPacket(active(m0), designPrompts.truncated, null, []), 'design')!)._tag).toBe('Refused')
  })

  it('stopping mid-stream keeps the text and drops the revision', () => {
    const m0 = pick(open(), 'sp.accent', 1)
    const before = snapshot(active(m0))
    let m = run(m0, Message.ChangedDraft({ value: designPrompts.stronger }), Message.SubmittedDraft())
    for (let i = 0; i < 40; i++) m = update(m, Message.TickedStream({})).model
    const c = active(run(m, Message.StoppedStream()))
    expect(lastAssistant(c).stopped).toBe(true)
    expect(snapshot(c)).toBe(before)
  })
})

describe('review findings (fresh-context review of 14db371)', () => {
  const pinnedAndRevised = () => say(run(open(), Message.ToggledPin({ paneId: DesignPaneId })), designPrompts.stronger)

  it('an edit on the successor is resolved against the successor, not the pinned predecessor', () => {
    const m = pinnedAndRevised()
    const v2 = `${DesignPaneId}.v2`
    // 1.5 is v1's proposal but a real choice on v2 (which proposes 1.62): it must be kept
    const kept = active(pick(m, 'sp.scale', 1.5, v2))
    expect(kept.assumptions['sp.scale']).toMatchObject({ value: 1.5, proposed: 1.62 })
    expect(specimenValues(specimen(kept, v2), kept.assumptions)['sp.scale']).toBe(1.5)
    // returning to v2's own proposal removes the human value; each version shows its own proposal again
    const back = active(pick(pick(m, 'sp.scale', 1.5, v2), 'sp.scale', 1.62, v2))
    expect(back.assumptions['sp.scale']).toBeUndefined()
    expect(specimenValues(specimen(back, DesignPaneId), back.assumptions)['sp.scale']).toBe(1.5)
    expect(surfaceOf(kept, pane(kept, v2))!.specimen!.params[1]).toMatchObject({ value: 1.5, proposed: 1.62, owner: 'human' })
  })

  it('revising the pinned original again evolves its successor with history, never overwrites it', () => {
    const m = run(pinnedAndRevised(), Message.FocusedPane({ paneId: DesignPaneId }))
    const c = active(say(m, designPrompts.stronger))
    const v2 = pane(c, `${DesignPaneId}.v2`)
    expect(v2.revision).toBe(3)
    expect(v2.history).toHaveLength(1)
    expect(c.panes.map((p) => p.rep.id)).toEqual([DesignPaneId, `${DesignPaneId}.v2`])
  })

  it('a pinned successor is skipped and ids derive from the base, so they never nest', () => {
    let m = run(pinnedAndRevised(), Message.ToggledPin({ paneId: `${DesignPaneId}.v2` }))
    m = say(m, designPrompts.stronger)
    const ids = active(m).panes.map((p) => p.rep.id)
    expect(ids).toContain(`${DesignPaneId}.v3`)
    expect(ids.every((id) => !/\.v\d+\.v\d+/.test(id))).toBe(true)
    const { restored } = restoreStudio(encodeStudio(m), '2026-11-29T12:00:00.000Z')
    expect(restored).toBe(true)
  })

  it('a restored revision no longer claims the answer that produced the replaced one', () => {
    const m = say(open(), designPrompts.stronger)
    const reviser = lastAssistant(active(m)).id
    const c = active(run(m, Message.RestoredRevision({ paneId: DesignPaneId })))
    expect(pane(c, DesignPaneId).turnId).not.toBe(reviser)
    expect(c.messages.some((x) => x.id === pane(c, DesignPaneId).turnId)).toBe(false)
  })

  it('a later question about colour does not reset an existing surface', () => {
    const m = say(open(), designPrompts.stronger)
    const c = active(say(m, 'Welche Signalfarbe passt besser?'))
    expect(pane(c, DesignPaneId).revision).toBe(2)
    expect(specimen(c, DesignPaneId).hierarchy).toBe('strong')
  })
})

describe('compact version comparison', () => {
  it('names what the newer proposal changed, not the human values', () => {
    const c = active(say(run(pick(open(), 'sp.accent', 1), Message.ToggledPin({ paneId: DesignPaneId })), designPrompts.stronger))
    const diff = specimenDiff(specimen(c, DesignPaneId), specimen(c, `${DesignPaneId}.v2`))
    expect(diff).toEqual(['Hierarchie: ruhig → stark', 'Typografische Skala, Vorschlag: 1,50 → 1,62'])
    expect(diff.join(' ')).not.toMatch(/Ultramarin|Signalfarbe/)
    expect(specimenDiff(specimen(c, DesignPaneId), specimen(c, DesignPaneId))).toEqual([])
  })

  it('treats a pinned original and its successors as one family', () => {
    expect(familyOf('design.specimen')).toBe('design.specimen')
    expect(familyOf('design.specimen.v2')).toBe('design.specimen')
    expect(familyOf('design.specimen.v12')).toBe('design.specimen')
    expect(familyOf('db.decision')).not.toBe(familyOf('design.specimen'))
  })

  it('split with the pinned original keeps both versions and edits once for both', () => {
    let m = say(run(open(), Message.ToggledPin({ paneId: DesignPaneId })), designPrompts.stronger)
    m = run(m, Message.ToggledSplit())
    expect(m.split).toBe(true)
    const c = active(pick(m, 'sp.accent', 3, `${DesignPaneId}.v2`))
    for (const id of [DesignPaneId, `${DesignPaneId}.v2`]) expect(resolve(specimen(c, id), specimenValues(specimen(c, id), c.assumptions)).accent, id).toBe('#0B6B43')
  })
})

describe('routing inside the design conversation', () => {
  it('other replays still answer; the design fallback only catches what nothing else does', () => {
    const m = say(open(), 'Sollen wir für den Sitzungsspeicher PostgreSQL oder SQLite verwenden?')
    const c = active(m)
    expect(c.focusPaneId).toBe('db.decision')
    expect(pane(c, DesignPaneId).revision).toBe(1)
    expect(lastAssistant(active(say(m, 'Und sonst?'))).markdown).toMatch(/synthetischen Modus/)
  })
})

describe('artboard geometry', () => {
  it('the headline never crosses the rule or runs into the meta lines, in any composition or hierarchy', () => {
    const base = specimenIn(specimenRep('x', 'calm', 1.5).root as never)!
    for (const hierarchy of ['calm', 'strong'] as const) for (const layoutIndex of [0, 1, 2]) for (const scale of [1.2, 1.5, 1.8]) {
      const node = { ...base, hierarchy }
      const L = layout(node, resolve(node, { 'sp.scale': scale, 'sp.layout': layoutIndex }))
      const capTop = L.headline.y - L.headline.size * 0.72
      const lastBaseline = L.headline.y + L.headline.leading * (node.lines.length - 1)
      const label = `${hierarchy}/${layoutIndex}/${scale}`
      if (layoutIndex === 1) expect(capTop, label).toBeGreaterThan(L.rule.y)
      else expect(lastBaseline, label).toBeLessThan(L.rule.y)
      expect(lastBaseline, label).toBeLessThan(L.meta.y - 20)
      if (L.disc) expect(L.disc.r, label).toBeGreaterThan(0)
    }
  })
})

describe('bounded context', () => {
  it('stays under the UTF-8 byte bound even with multi-byte text', () => {
    let m = open()
    for (let i = 0; i < 6; i++) m = say(m, `${'Ünïcödé — „Grün“ 🟩 '.repeat(40)} ${designPrompts.stronger}`)
    const packet = buildPacket(active(m), designPrompts.stronger, null, [])
    expect(packetBytes(packet)).toBeLessThanOrEqual(MaxPacketBytes)
    // the surface survives trimming: conversation lines go first
    expect(packet.surface?.specimen).toBeDefined()
  })

  it('the replayed design reply depends only on the packet', () => {
    const c = active(pick(open(), 'sp.accent', 1))
    const packet = buildPacket(c, designPrompts.stronger, null, [])
    const fromPacket = respond(c, packet)
    const again = fromRaw(designReply(JSON.parse(JSON.stringify(packet)), 'design')!, c, 'design')
    expect(again.markdown).toBe(fromPacket.markdown)
    expect(decodePatch(again.patch)._tag).toBe('Success')
  })
})

describe('measured cost of the generative path (synthetic, Node, not a browser)', () => {
  it('parses and validates a full specimen reply well within a frame', () => {
    const c = active(open())
    const raw = designReply(buildPacket(c, designPrompts.stronger, null, []), 'design')!
    const samples: number[] = []
    for (let i = 0; i < 200; i++) {
      const t0 = performance.now()
      const parsed = parseModelReply(raw)
      if (parsed._tag !== 'WithPatch') throw new Error('expected a patch')
      samples.push(performance.now() - t0)
    }
    samples.sort((a, b) => a - b)
    const median = samples[100]!
    const p95 = samples[190]!
    console.log(`[experience] parse+decode specimen reply (${raw.length} chars): median ${median.toFixed(3)} ms, p95 ${p95.toFixed(3)} ms, n=200`)
    expect(median).toBeLessThan(16)
  })
})

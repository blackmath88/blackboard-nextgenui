import { describe, expect, it } from 'vitest'
import { changedWeight, journeys, queueCriteria, queueOptions } from './journeys.js'
import { firstExperimentBudget, newLedger, runJourney, stubTransport, worstCaseCost, type Transport, type TransportRequest } from './runner.js'
import { summarise } from './score.js'

const comparison = journeys.find((j) => j.id === 'comparison')!
const reply = (markdown: string, patch: unknown) => `${markdown}\n<workspace>\n${JSON.stringify(patch)}`
const optionId = (label: string) => `opt.${label.toLowerCase()}`
const matrix = (withSliders = true) => ({
  focus: 'queue.vergleich',
  upsert: [{
    id: 'queue.vergleich', title: 'Warteschlangen', root: { type: 'section', children: [
      { type: 'matrix', id: 'queue.matrix',
        options: queueOptions.map((o) => ({ id: optionId(o.label), label: o.label })),
        criteria: queueCriteria.map((c) => ({ id: `kr.${c.key}`, label: c.label, weight: c.weight, ...(withSliders ? { assumption: `w.${c.key}` } : {}) })),
        scores: Object.fromEntries(queueOptions.map((o) => [optionId(o.label), Object.fromEntries(queueCriteria.map((c) => [`kr.${c.key}`, o.scores[c.key]]))])) },
      ...(withSliders ? [{ type: 'assumptions', id: 'queue.gewichte', items: queueCriteria.map((c) => ({ id: `w.${c.key}`, label: c.label, value: c.weight, min: 0, max: 5, step: 1 })) }] : []),
    ] },
  }],
})
const good = {
  one: reply('Ich empfehle [[opt.lumen]] mit 31 Punkten, vor Tessera (28) und Kontor (22).', matrix()),
  two: `Mit Kosten auf ${changedWeight.value} kippt die Empfehlung: [[opt.tessera]] liegt jetzt mit 48 Punkten vorn, Lumen folgt mit 39.`,
  three: reply('Tessera (48) schlägt Lumen (39) vor allem bei Kosten und Durchsatz.', matrix()),
  four: 'Eine Nachricht kann mehrfach ankommen; der Empfänger muss Duplikate vertragen.',
}
const recording = (inner: Transport) => {
  const seen: TransportRequest[] = []
  const transport: Transport = async (request) => { seen.push(request); return inner(request) }
  return { seen, transport }
}
const run = (transport: Transport, budget = firstExperimentBudget, ledger = newLedger()) =>
  runJourney(comparison, transport, { model: 'claude-sonnet-5-5', budget, ledger, now: () => '2026-11-28T20:00:00.000Z' }).then((r) => ({ ...r, ledger }))

describe('headless journey runner (offline rehearsal with a stub transport)', () => {
  it('plays the comparison journey: the human edit and the selection reach the model, and survive its patches', async () => {
    const { seen, transport } = recording(stubTransport(good))
    const { records, conversation, ledger } = await run(transport)
    expect(records.map((r) => [r.outcome, r.applied, r.interactionUnavailable])).toEqual([
      ['scored', true, false], ['scored', false, false], ['scored', true, false], ['scored', false, false],
    ])
    expect(records.every((r) => r.score!.valid), JSON.stringify(records.map((r) => r.score))).toBe(true)
    // Step 2: the human's weight is in the session state the model receives, next to the model's own proposal.
    expect(seen[1]!.system).toContain(`"humanEdits":[{"id":"w.kosten","label":"Kosten","proposed":1,"value":${changedWeight.value}}]`)
    expect(seen[1]!.system).toContain('"type":"edit-assumption"')
    // Step 3: both selected options, qualified by their pane.
    expect(seen[2]!.system).toContain('"id":"opt.lumen"')
    expect(seen[2]!.system).toContain('"id":"opt.tessera"')
    expect(seen[2]!.system).toContain('"pane":"queue.vergleich"')
    // The full question is the user turn, not the clipped copy inside the packet.
    expect(seen[0]!.user).toBe(comparison.steps[0]!.prompt)
    // The later patch proposed weight 1 again; the human value is still 5 and the pane is on its second version.
    expect(conversation.assumptions['w.kosten']).toMatchObject({ value: changedWeight.value, proposed: 1 })
    expect(conversation.panes.map((p) => [p.rep.id, p.revision])).toEqual([['queue.vergleich', 2]])
    expect(ledger.calls).toBe(4)
    expect(ledger.entries.at(-1)!.spentUsd).toBe(ledger.spentUsd)
    expect(summarise(records.map((r) => r.score!))).toMatchObject({ validRate: 1, factRate: 1, contradictions: 0, unsupportedNumbers: 0 })
  })

  it('stops before a call that could cross the spend line, and before the call allowance is exceeded', async () => {
    const worst = worstCaseCost('claude-sonnet-5-5', 20_000, 6000)
    const tight = await run(stubTransport(good), { ...firstExperimentBudget, capUsd: worst / 2 })
    expect(tight.records.map((r) => r.outcome)).toEqual(['budget-stop'])
    expect(tight.ledger).toMatchObject({ calls: 0, spentUsd: 0 })
    const twoCalls = await run(stubTransport(good), { ...firstExperimentBudget, maxCalls: 2 })
    expect(twoCalls.records.map((r) => r.outcome)).toEqual(['scored', 'scored', 'budget-stop'])
    expect(twoCalls.ledger.calls).toBe(2)
  })

  it('a failed call ends the journey: no retry, no other route', async () => {
    let calls = 0
    const failing: Transport = async () => { calls++; throw new Error('529') }
    const { records, ledger } = await run(failing)
    expect(records.map((r) => r.outcome)).toEqual(['transport-error'])
    expect(calls).toBe(1)
    expect(ledger.spentUsd).toBe(0)
    const unknown = await runJourney(comparison, stubTransport(good), { model: 'something-else', budget: firstExperimentBudget, ledger: newLedger() })
    expect(unknown.records.map((r) => r.outcome)).toEqual(['unknown-model'])
  })

  it('a patch that decodes but is semantically broken is not applied; the workspace stays as it was', async () => {
    const broken = matrix()
    ;(broken.upsert[0]!.root.children[0] as { scores: Record<string, unknown> }).scores['opt.geist'] = { 'kr.kosten': 3 }
    const { records, conversation } = await run(stubTransport({ one: good.one, two: good.two, three: reply('Tessera (48) vor Lumen (39).', broken), four: good.four }))
    expect(records[2]).toMatchObject({ outcome: 'scored', applied: false })
    expect(records[2]!.score!.semanticIssues.map((i) => i.code)).toEqual(['dangling-score'])
    expect(conversation.panes.map((p) => p.revision)).toEqual([1])
  })

  it('records when the model did not expose what the next human step needs', async () => {
    const { records, conversation } = await run(stubTransport({ ...good, one: reply('Ich empfehle [[opt.lumen]] mit 31 Punkten, vor Tessera und Kontor.', matrix(false)) }))
    expect(records[0]!.score!.kindsMet).toBe(false)
    expect(records[1]!.interactionUnavailable).toBe(true)
    expect(conversation.assumptions).toEqual({})
  })
})

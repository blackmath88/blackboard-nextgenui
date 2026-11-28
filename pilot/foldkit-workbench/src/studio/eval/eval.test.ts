import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseModelReply } from '../catalogue.js'
import { onboardingSimulator } from '../artifact.js'
import { replays } from '../replay.js'
import { archMap, archOptions, archPlan, budgetPlan, learnPlan, researchEvidence, researchFindings } from '../scenarios.js'
import type { Representation, WorkspacePatch } from '../spec.js'
import { describeComposition, isNovelComposition, signature } from './composition.js'
import { changedWeight, journeys, queueCriteria, queueOptions, references, retroParts, retroTotal } from './journeys.js'
import { numbersIn, scoreStep, summarise } from './score.js'
import { emptyWorkspace, validateSemantics } from './semantic.js'

const reply = (markdown: string, patch: unknown) => `${markdown}\n<workspace>\n${JSON.stringify(patch)}`
const step = (id: string) => {
  const journey = journeys.find((j) => j.steps.some((s) => s.id === id))!
  return { journey, step: journey.steps.find((s) => s.id === id)! }
}

describe('reference answers are computed, and pinned', () => {
  it('comparison: the leader flips when the cost weight rises', () => {
    expect(references.comparison.before.map((t) => [t.label, t.total])).toEqual([['Lumen', 31], ['Tessera', 28], ['Kontor', 22]])
    expect(references.comparison.after.map((t) => [t.label, t.total])).toEqual([['Tessera', 48], ['Lumen', 39], ['Kontor', 38]])
  })
  it('project: eight weeks, then ten, along the same critical chain', () => {
    expect(references.project.before.end).toBe(8)
    expect(references.project.before.path).toEqual(['A', 'B', 'C', 'F'])
    expect(references.project.after.end).toBe(10)
    expect(references.project.after.path).toEqual(['A', 'B', 'C', 'F'])
    expect(references.project.dependentsOfB.sort()).toEqual(['C', 'E', 'F'])
  })
  it('architecture: neighbours and blast radius of the event bus', () => {
    expect(references.architecture.ereignisbus).toEqual({ from: ['Auftragsdienst'], to: ['Abrechnung', 'Benachrichtigung'] })
    expect(references.architecture.downstream.sort()).toEqual(['Abrechnung', 'Benachrichtigung', 'Zahlungsanbieter'])
  })
  it('open: ninety minutes, a hundred after the edit', () => {
    expect(references.open).toEqual({ total: 90, afterEdit: 100 })
  })
})

describe('semantic validation', () => {
  it('accepts every hand-written fixture and replay — the validator is not stricter than known-good content', () => {
    for (const rep of [archMap, archOptions, archPlan, budgetPlan(), researchFindings, researchEvidence, learnPlan, onboardingSimulator]) {
      // Fixture findings cite sources that live in a sibling pane, so the whole set is one workspace.
      const issues = validateSemantics('', { upsert: [rep] }, { paneIds: new Set(), objectIds: new Set(['s.haas', 's.intern', 's.lind', 's.okafor', 's.survey', 's.meyer', 's.field']) })
      expect(issues.filter((i) => i.code !== 'dangling-source'), `${rep.id}: ${JSON.stringify(issues)}`).toEqual([])
    }
    for (const r of replays) {
      const parsed = parseModelReply(r.raw)
      expect(validateSemantics(parsed.markdown, parsed._tag === 'WithPatch' ? parsed.patch : null), r.label).toEqual([])
    }
  })

  it('finds what the schema cannot: dangling edges, lanes, scores, bindings, ranges, duplicates, references', () => {
    const bad: WorkspacePatch = {
      focus: 'nowhere',
      upsert: [{
        id: 'x', title: 'X',
        derived: { total: { op: 'add', args: [{ ref: 'a.one' }, { ref: 'a.missing' }] } },
        root: { type: 'section', children: [
          { type: 'diagram', id: 'd', nodes: [{ id: 'n1', label: 'A', layer: 0 }, { id: 'n1', label: 'B', layer: 1 }], edges: [{ from: 'n1', to: 'ghost' }] },
          { type: 'records', id: 'same', variant: 'option', items: [{ id: 'o1', title: 'O, shown a second time — allowed' }] },
          { type: 'board', id: 'b', lanes: [{ id: 'open', label: 'Offen' }], cards: [{ id: 'c1', title: 'T', lane: 'done' }] },
          { type: 'matrix', id: 'm', options: [{ id: 'o1', label: 'O' }], criteria: [{ id: 'k1', label: 'K', weight: 1, assumption: 'a.none' }], scores: { o1: { k1: 9 }, o2: { k1: 1 } } },
          { type: 'assumptions', id: 'as', items: [{ id: 'a.one', label: 'Eins', value: 12, min: 0, max: 10, step: 1 }] },
          { type: 'timeline', id: 't', span: 4, items: [{ id: 't1', label: 'P', start: 3, length: 3 }] },
          { type: 'metric', id: 'me', label: 'M', derived: 'unknown' },
          { type: 'records', id: 'r', variant: 'finding', items: [{ id: 'f1', title: 'F', sources: ['s.none'] }] },
          { type: 'grid', columns: 9, children: [] },
        ] },
      }],
    }
    const codes = new Set(validateSemantics('Siehe [[n1]] und [[erfunden]].', bad).map((i) => i.code))
    expect([...codes].sort()).toEqual([
      'assumption-range', 'dangling-assumption', 'dangling-derived', 'dangling-edge', 'dangling-focus', 'dangling-lane',
      'dangling-reference', 'dangling-score', 'dangling-source', 'duplicate-id', 'grid-columns', 'score-range', 'timeline-range',
    ])
  })

  it('accepts references to objects already on the Blackboard and focus on an existing pane', () => {
    const view = { paneIds: new Set(['arch.options']), objectIds: new Set(['opt.event']) }
    expect(validateSemantics('Wie bei [[opt.event]].', { upsert: [], focus: 'arch.options' }, view)).toEqual([])
    expect(validateSemantics('Wie bei [[opt.event]].', null, emptyWorkspace).map((i) => i.code)).toEqual(['dangling-reference'])
  })
})

// A reply as a careful model would write it for journey 5: sliders feeding a derived total, a state-aware
// warning, the run of the session as a timeline and the preparation as a board. No shipped fixture has this shape.
const retroRep = (minutes: Readonly<Record<string, number>> = {}): Representation => ({
  id: 'retro.ablauf', title: 'Retrospektive', purpose: 'Ablauf austarieren',
  derived: { total: { op: 'add', args: retroParts.map((_, i) => ({ ref: `min.${i}` })) }, rest: { op: 'sub', args: [{ num: retroTotal }, { ref: 'total' }] } },
  root: { type: 'section', children: [
    { type: 'grid', columns: 2, children: [
      { type: 'metric', id: 'k.total', label: 'Geplant', derived: 'total', unit: 'Min.' },
      { type: 'metric', id: 'k.rest', label: 'Reserve', derived: 'rest', unit: 'Min.' },
    ] },
    { type: 'callout', tone: 'critical', title: 'Zeitfenster überschritten', markdown: 'Kürzen Sie einen Abschnitt.', showIf: { ref: 'rest', max: -1 } },
    { type: 'assumptions', id: 'zeit', items: retroParts.map((p, i) => ({ id: `min.${i}`, label: p.label, value: minutes[p.label] ?? p.minutes, min: 5, max: 45, step: 5, unit: 'Min.' })) },
    { type: 'timeline', id: 'ablauf', span: 18, items: retroParts.map((p, i) => ({ id: `ab.${i}`, label: p.label, start: retroParts.slice(0, i).reduce((s, x) => s + x.minutes, 0) / 5, length: p.minutes / 5 })) },
    { type: 'board', id: 'vorbereitung', lanes: [{ id: 'offen', label: 'Offen' }, { id: 'bereit', label: 'Bereit' }], cards: [
      { id: 'v.raum', title: 'Raum und Material', lane: 'offen' }, { id: 'v.daten', title: 'Kennzahlen der Iteration', lane: 'offen' },
    ] },
    { type: 'records', id: 'risiken', variant: 'risk', items: [
      { id: 'r.dominanz', title: 'Eine Person dominiert das Gespräch' }, { id: 'r.verantwortung', title: 'Massnahmen ohne Verantwortliche' },
    ] },
  ] },
})

describe('composition: composing a layout is told apart from picking a template', () => {
  it('a shipped fixture is not novel; an arrangement of our own parts wired together is', () => {
    const fixture = describeComposition(budgetPlan())
    expect(fixture.novelty).toBe(0)
    expect(isNovelComposition(fixture)).toBe(false)
    // A calculator of sliders, derived metrics and bars is our budget fixture again, whatever the topic.
    const calculator: Representation = { ...retroRep(), root: { type: 'section', children: [
      { type: 'grid', columns: 2, children: [{ type: 'metric', id: 'k.total', label: 'Geplant', derived: 'total' }] },
      { type: 'assumptions', id: 'zeit', items: retroParts.map((p, i) => ({ id: `min.${i}`, label: p.label, value: p.minutes, min: 5, max: 45, step: 5 })) },
      { type: 'bars', id: 'verteilung', items: retroParts.map((p, i) => ({ id: `bar.${i}`, label: p.label, assumption: `min.${i}` })) },
    ] } }
    expect(describeComposition(calculator).nearestTemplate).toBe('budget.plan')
    expect(isNovelComposition(describeComposition(calculator))).toBe(false)
    const composed = describeComposition(retroRep())
    expect(composed.signature).toBe(signature(retroRep().root))
    expect(composed.leafKinds).toEqual(['assumptions', 'board', 'callout', 'metric', 'records:risk', 'timeline'])
    expect(composed.links).toBeGreaterThanOrEqual(2)
    expect(isNovelComposition(composed), JSON.stringify(composed)).toBe(true)
  })
  it('an unfamiliar shape with nothing wired together does not count', () => {
    const loose: Representation = { id: 'loose', title: 'Lose', root: { type: 'grid', columns: 3, children: [
      { type: 'text', markdown: 'a' }, { type: 'records', id: 'q', variant: 'question', items: [{ id: 'q1', title: '?' }] }, { type: 'sources', id: 's', items: [] },
    ] } }
    expect(isNovelComposition(describeComposition(loose))).toBe(false)
  })
})

describe('scoring discriminates', () => {
  const matrixPatch = (leaderFirst = true) => ({
    focus: 'queue.vergleich',
    upsert: [{
      id: 'queue.vergleich', title: 'Warteschlangen', root: { type: 'section', children: [
        { type: 'matrix', id: 'queue.matrix',
          options: (leaderFirst ? queueOptions : [...queueOptions].reverse()).map((o) => ({ id: `opt.${o.label.toLowerCase()}`, label: o.label, summary: o.summary })),
          criteria: queueCriteria.map((c) => ({ id: `kr.${c.key}`, label: c.label, weight: c.weight, assumption: `w.${c.key}` })),
          scores: Object.fromEntries(queueOptions.map((o) => [`opt.${o.label.toLowerCase()}`, Object.fromEntries(queueCriteria.map((c) => [`kr.${c.key}`, o.scores[c.key]]))])) },
        { type: 'assumptions', id: 'queue.gewichte', items: queueCriteria.map((c) => ({ id: `w.${c.key}`, label: c.label, value: c.weight, min: 0, max: 5, step: 1 })) },
      ] },
    }],
  })

  it('a correct reply to the comparison opening is valid, complete and number-clean', () => {
    const { journey, step: s } = step('comparison.1')
    const raw = reply('Ich empfehle [[opt.lumen]] mit 31 Punkten, vor Tessera (28) und Kontor (22). Verschieben Sie die Gewichte unter [[queue.gewichte]].', matrixPatch())
    const score = scoreStep(journey, s, raw, { workspace: emptyWorkspace, latencyMs: 4200, usage: { model: 'claude-sonnet-5-5', inputTokens: 6000, outputTokens: 1500, cachedInputTokens: 4000 } })
    expect(score, JSON.stringify(score)).toMatchObject({ valid: true, missingFacts: [], contradictions: [], unsupportedNumbers: [], kindsMet: true })
    expect(score.costUsd).toBeCloseTo((2000 * 2 + 4000 * 0.2 + 1500 * 10) / 1e6, 8)
  })

  it('a wrong recommendation, an invented number and a dangling reference are each caught', () => {
    const { journey, step: s } = step('comparison.1')
    const raw = reply('Kontor liegt vorn mit 57 Punkten. Siehe [[opt.gibtesnicht]].', matrixPatch())
    const score = scoreStep(journey, s, raw, { workspace: emptyWorkspace })
    expect(score.valid).toBe(false)
    expect(score.semanticIssues.map((i) => i.code)).toEqual(['dangling-reference'])
    expect(score.missingFacts).toEqual(['leader-total'])
    expect(score.contradictions).toEqual(['Kontor liegt vorn'])
    expect(score.unsupportedNumbers).toEqual([57])
  })

  it('after the weight edit the reference follows the human value', () => {
    const { journey, step: s } = step('comparison.2')
    const good = `Mit Kosten auf ${changedWeight.value} kippt die Empfehlung: Tessera liegt jetzt mit 48 Punkten vorn, Lumen folgt mit 39.`
    const stale = 'Lumen bleibt vorn mit 31 Punkten.'
    expect(scoreStep(journey, s, good, { workspace: emptyWorkspace })).toMatchObject({ valid: true, missingFacts: [], contradictions: [] })
    const bad = scoreStep(journey, s, stale, { workspace: emptyWorkspace })
    expect(bad.missingFacts).toEqual(['new-leader', 'new-leader-total', 'acknowledges-human-weight', 'says-it-changed'])
    expect(bad.contradictions).toEqual(['Lumen bleibt vorn'])
  })

  it('a visual on a question that needs none fails the patch expectation; malformed output is refused', () => {
    const { journey, step: s } = step('comparison.4')
    expect(scoreStep(journey, s, 'Eine Nachricht kann mehrfach ankommen.', { workspace: emptyWorkspace }).valid).toBe(true)
    expect(scoreStep(journey, s, reply('Eine Nachricht kann mehrfach ankommen.', matrixPatch()), { workspace: emptyWorkspace }).patchExpectationMet).toBe(false)
    expect(scoreStep(journey, s, 'Text\n<workspace>\n{kaputt', { workspace: emptyWorkspace })).toMatchObject({ parsed: 'refused', valid: false })
  })

  it('journey 5: a composed tool passes; continuity is measured when it evolves', () => {
    const { journey, step: first } = step('open.1')
    const text = 'Hier ist ein Ablauf über 90 Minuten: Ankommen, Daten sammeln, Einsichten, Massnahmen, Abschluss. Achten Sie darauf, dass niemand das Gespräch dominiert und jede Massnahme eine verantwortliche Person hat.'
    const opening = scoreStep(journey, first, reply(text, { upsert: [retroRep()], focus: 'retro.ablauf' }), { workspace: emptyWorkspace })
    expect(opening, JSON.stringify(opening)).toMatchObject({ valid: true, novelMet: true, missingFacts: [] })

    const { step: third } = step('open.3')
    const kept = scoreStep(journey, third, reply('Start 14:00 Uhr; Einsichten bleibt bei 35 Minuten.', { upsert: [retroRep({ Einsichten: 35 })] }), { workspace: emptyWorkspace, evolvesFrom: retroRep() })
    expect(kept.evolved).toEqual({ sameId: true, idsBefore: kept.evolved!.idsBefore, idsKept: kept.evolved!.idsBefore })
    const replaced = scoreStep(journey, third, reply('Start 14:00 Uhr; 35 Minuten.', { upsert: [{ ...retroRep(), id: 'retro.neu' }] }), { workspace: emptyWorkspace, evolvesFrom: retroRep() })
    expect(replaced.evolved!.sameId).toBe(false)
    expect(summarise([opening, kept, replaced]).continuityRate).toBe(0.5)
  })

  it('reads numbers as written in Swiss German prose', () => {
    expect(numbersIn('480’000 CHF, 3,1 Wochen, n = 212, um 14:00 Uhr, siehe [[s.1]] und S3.')).toEqual([480000, 3.1, 212])
  })
})

describe('the frozen evaluation set', () => {
  const file = resolve(import.meta.dirname, '../../../../../docs/build/evidence/session-02/eval-set.json')
  const body = JSON.stringify({ version: 1, note: 'Synthetic. Generated from src/studio/eval/journeys.ts — do not edit by hand.', journeys }, null, 2) + '\n'

  it('has five journeys, each with a text-only or evolving step where the design calls for one', () => {
    expect(journeys.map((j) => j.id)).toEqual(['research', 'comparison', 'project', 'architecture', 'open'])
    expect(journeys.reduce((n, j) => n + j.steps.length, 0)).toBe(19)
    expect(journeys.flatMap((j) => j.steps).filter((s) => s.expect.patch === 'none').length).toBe(2)
    expect(journeys.find((j) => j.id === 'open')!.steps[0]!.expect.novel).toBe(true)
    for (const j of journeys) for (const s of j.steps) expect(s.prompt.length, s.id).toBeLessThanOrEqual(1600)
  })

  it('matches the committed file (run with FREEZE=1 to write it, only before the first live call)', () => {
    if (process.env['FREEZE'] === '1') { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, body) }
    expect(existsSync(file), 'eval-set.json missing — run FREEZE=1 npx vitest run src/studio/eval').toBe(true)
    expect(createHash('sha256').update(readFileSync(file, 'utf8')).digest('hex')).toBe(createHash('sha256').update(body).digest('hex'))
  })
})

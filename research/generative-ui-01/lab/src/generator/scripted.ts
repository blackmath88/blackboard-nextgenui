/**
 * SCRIPTED generator. This is not a model and calls none.
 *
 * It stands where a model route would stand: it receives the bounded context
 * packet and returns prose plus a JSONL stream in the exact wire format. Its
 * output takes the same path as untrusted model output — chunked, parsed line
 * by line, previewed inert, validated on `done`, reconciled with the human's
 * state. What it cannot show is whether a real model would choose these
 * compositions; that needs a separately authorised live run.
 *
 * The replies are functions of the packet, so the loop is observable: the
 * second turn's composition depends on what the human did to the first.
 */

import type { Packet } from '../compose/state.js'
import { factsDigest } from '../facts/digest.js'
import { I, P, S, flatten, n, op, q, type Spec } from '../specimens/build.js'

export interface Reply {
  readonly prose: string
  /** JSONL, or null when prose is the right answer. */
  readonly stream: string | null
  readonly task: string
  readonly origin: 'scripted'
}

const SurfaceId = 'work'
const weights = S('weights')
const optionLabel = (id: unknown) => op('get', op('find', P('/options'), id), 'label')
const sched = q('schedule', { extra: S('extra') })
const planNumbers = { users: S('users'), years: S('years'), rate: S('rate'), opsHours: S('opsHours') }

const line = (value: unknown) => JSON.stringify(value)
const begin = (title: string, purpose: string, basis: number) => line({ op: 'begin', surface: SurfaceId, title, purpose, root: 'root', basis, facts: factsDigest })
const nodes = (spec: Spec) => flatten(spec).map((node) => line({ op: 'node', node }))
const state = (decl: Record<string, unknown>) => line({ op: 'state', decl })
const done = line({ op: 'done' })
const join = (lines: ReadonlyArray<string>) => lines.join('\n') + '\n'

const changedValue = (packet: Packet, name: string) => packet.changed.find((c) => c.name === name)?.value
const chosen = (packet: Packet): string | null => { const v = changedValue(packet, 'option'); return typeof v === 'string' ? v : null }
const names: Record<string, string> = { 'opt.hosted': 'Gehostete Suite', 'opt.open': 'Offene Plattform, selbst betrieben', 'opt.hybrid': 'Offener Kern, betreuter Betrieb' }
const basisOf = (packet: Packet) => (packet.surface?.id === SurfaceId ? packet.surface.revision : 0)

// Shared, stable pieces: the same ids across turns, so identity survives recomposition.
const ranking = n('bars', 'ranking', { from: q('ranking', { weights }), label: I('label'), value: I('total'), max: q('maxTotal', { weights }), unit: 'Pkt.', tone: op('if', op('eq', I('id'), q('leader', { weights })), 'accent', 'neutral'), select: 'option' })
const levers = n('region', 'levers', { title: 'Gewichte', note: 'Die Rangfolge folgt sofort; es braucht dafür keinen neuen Zug.', rule: true }, [
  n('each', 'levers.each', { from: P('/criteria'), layout: 'grid', columns: 3, gap: 'loose' }, [
    n('slider', 'levers.slider', { bind: 'weights', key: I('id'), label: I('label'), min: 0, max: 5, step: 1, base: I('weight') }),
  ]),
])

const compare = (packet: Packet): Reply => ({
  task: 'compare', origin: 'scripted',
  prose: 'Nach den hinterlegten Gewichten liegt die offene Plattform knapp vorn. Der Abstand ist klein und hängt vor allem an zwei Kriterien — verschieben Sie die Gewichte und wählen Sie eine Variante, dann gehe ich darauf ein.',
  stream: join([
    begin('Varianten im Vergleich', 'Rangfolge nach Ihren Gewichten.', basisOf(packet)),
    state({ name: 'weights', kind: 'numbers', initial: {}, label: 'Gewichte der Kriterien' }),
    state({ name: 'option', kind: 'id', initial: null, label: 'Gewählte Variante' }),
    ...nodes(n('stack', 'root', { gap: 'loose' }, [
      n('prose', 'lead', { size: 'lead', text: op('concat', 'Mit Ihren Gewichten führt **', optionLabel(q('leader', { weights })), '**.') }),
      ranking,
      levers,
      n('matrix', 'matrix', { rows: P('/options'), rowAs: 'o', rowLabel: I('short', 'o'), cols: P('/criteria'), colAs: 'k', colLabel: I('label', 'k'), cell: op('get', op('get', P('/scores'), I('id', 'o')), I('id', 'k')), display: 'dots', max: 5, selectRow: 'option' }),
    ])),
    done,
  ]),
})

/** Evolution: only the nodes that change travel. The ranking, the sliders and their state are untouched. */
const objections = (packet: Packet): Reply => {
  const option = chosen(packet)
  if (!option) return { task: 'objections', origin: 'scripted', stream: null, prose: 'Wählen Sie zuerst in der Rangfolge eine Variante aus — dann zeige ich, was gegen genau diese spricht.' }
  const reweighted = packet.changed.some((c) => c.name === 'weights')
  return {
    task: 'objections', origin: 'scripted',
    prose: `Sie haben «${names[option] ?? option}» gewählt${reweighted ? ' und die Gewichte verändert' : ''}. Ich habe die Darstellung um die Belege ergänzt, die gegen diese Variante sprechen; Rangfolge und Gewichte stehen unverändert darüber.`,
    stream: join([
      begin('Varianten im Vergleich', 'Rangfolge, und was gegen Ihre Wahl spricht.', basisOf(packet)),
      ...nodes(n('stack', 'root', { gap: 'loose' }, [
        n('prose', 'lead', { size: 'lead', text: op('concat', 'Sie prüfen **', optionLabel(S('option')), '**. Es führt ', optionLabel(q('leader', { weights })), '.') }),
        ranking,
        n('region', 'against', { title: op('concat', 'Was gegen «', optionLabel(S('option')), '» spricht'), rule: true }, [
          n('each', 'against.each', { from: P('/findings'), where: op('has', I('against'), S('option')), sortBy: I('strength'), desc: true, empty: 'Kein erfasster Beleg spricht ausdrücklich gegen diese Variante.' }, [
            n('stack', 'against.item', { gap: 'tight' }, [n('prose', 'against.claim', { text: I('claim') }), n('cite', 'against.cite', { sources: I('sources') })]),
          ]),
          n('each', 'against.risks', { from: P('/risks'), sortBy: op('mul', I('likelihood'), I('impact')), desc: true, limit: 2 }, [
            n('callout', 'against.risk', { tone: 'caution', title: I('label'), text: I('mitigation') }),
          ]),
        ]),
        levers,
      ])).filter((l) => !l.includes('"id":"ranking"') && !l.includes('"id":"levers')),
      line({ op: 'remove', id: 'matrix' }),
      done,
    ]),
  }
}

/** A different task on the same surface: the information architecture changes, the human's state stays. */
const scheduleTurn = (packet: Packet): Reply => {
  const option = chosen(packet)
  const fresh = basisOf(packet) === 0
  return {
    task: 'schedule', origin: 'scripted',
    prose: `Für den Zeitplan zählt die Reihenfolge der Arbeitspakete, nicht die Wertung. Ich habe die Darstellung umgebaut${option ? `; Ihre Wahl «${names[option] ?? option}» und Ihre Gewichte bleiben erhalten` : ''}. Vier Verzögerungen lassen sich durchspielen.`,
    stream: join([
      begin('Schaffen wir den Semesterstart?', 'Zeitplan mit kritischem Pfad; Ihre Wahl bleibt sichtbar.', basisOf(packet)),
      ...(fresh ? [state({ name: 'weights', kind: 'numbers', initial: {}, label: 'Gewichte der Kriterien' }), state({ name: 'option', kind: 'id', initial: null, label: 'Gewählte Variante' })] : []),
      state({ name: 'extra', kind: 'numbers', initial: {}, label: 'Zusätzliche Wochen je Arbeitspaket' }),
      state({ name: 'task', kind: 'id', initial: null, label: 'Gewähltes Arbeitspaket' }),
      ...nodes(n('stack', 'root', { gap: 'loose' }, [
        n('row', 'head', { gap: 'loose', align: 'baseline' }, [
          n('metric', 'm.end', { size: 'large', label: 'Ende', value: q('projectEnd', { extra: S('extra') }), unit: 'Woche', note: op('concat', 'Frist Woche ', P('/project/deadlineWeek')), tone: op('if', op('gt', q('projectEnd', { extra: S('extra') }), P('/project/deadlineWeek')), 'critical', 'positive') }),
          n('metric', 'm.option', { label: 'Ihre Wahl', value: op('coalesce', optionLabel(S('option')), 'noch offen'), note: op('concat', 'nach Gewichtung führt ', optionLabel(q('leader', { weights }))) }),
        ]),
        n('gantt', 'gantt', { from: sched, label: I('label'), start: I('start'), length: I('duration'), lane: I('phase'), tone: op('if', I('critical'), 'critical', 'neutral'), deadline: P('/project/deadlineWeek'), select: 'task' }),
        n('region', 'whatif', { title: 'Was wäre, wenn …', rule: true }, [
          n('each', 'whatif.each', { from: P('/tasks'), where: op('has', 't.dpia t.contract t.content t.pilot', I('id')), layout: 'grid', columns: 2, gap: 'loose' }, [
            n('slider', 'whatif.slider', { bind: 'extra', key: I('id'), label: I('label'), min: 0, max: 8, step: 1, unit: 'Wochen später', base: 0 }),
          ]),
        ]),
        n('disclosure', 'keep', { summary: 'Rangfolge der Varianten' }, [ranking]),
      ])).filter((l) => fresh || !l.includes('"id":"ranking"')),
      done,
    ]),
  }
}

const costTurn = (packet: Packet): Reply => ({
  task: 'cost', origin: 'scripted',
  prose: 'Die Kosten hängen an vier Annahmen. Ich habe sie als Regler unter den Zeitplan gestellt; die Summen rechnet die Anwendung selbst.',
  stream: join([
    begin(packet.surface?.title ?? 'Kosten', 'Dazu: Kosten je Variante.', basisOf(packet)),
    state({ name: 'users', kind: 'number', initial: 3200, label: 'Aktive Personen' }),
    state({ name: 'years', kind: 'number', initial: 5, label: 'Betrachtungszeitraum' }),
    state({ name: 'rate', kind: 'number', initial: 110, label: 'Interner Stundensatz' }),
    state({ name: 'opsHours', kind: 'number', initial: 12, label: 'Eigene Betriebsstunden pro Woche' }),
    ...nodes(n('region', 'cost', { title: 'Kosten je Variante', rule: true }, [
      n('grid', 'cost.in', { columns: 2, gap: 'loose' }, [
        n('slider', 'cost.users', { bind: 'users', label: 'Aktive Personen', min: 1500, max: 6000, step: 100, base: 3200 }),
        n('slider', 'cost.years', { bind: 'years', label: 'Jahre', min: 2, max: 8, step: 1, base: 5 }),
      ]),
      n('bars', 'cost.bars', { from: P('/options'), label: I('label'), value: q('cost', { option: I('id'), ...planNumbers }), unit: 'CHF', tone: op('if', op('eq', I('id'), q('cheapest', planNumbers)), 'accent', 'neutral') }),
    ])),
    // The root is resent with one more child; everything else stays as it is.
    line({ op: 'node', node: { id: 'root', type: 'stack', gap: 'loose', children: ['head', 'gantt', 'whatif', 'cost', 'keep'] } }),
    done,
  ]),
})

const faults: Record<string, (packet: Packet) => Reply> = {
  // What a cut-off generation looks like: no `done`, last line incomplete.
  abbruch: (packet) => ({ task: 'fault.truncated', origin: 'scripted', prose: 'Ich baue die Darstellung um …', stream: compare(packet).stream!.split('\n').slice(0, 5).join('\n') + '\n{"op":"node","node":{"id":"lev' }),
  // A reply composed against a revision that is no longer current.
  veraltet: (packet) => ({ task: 'fault.stale', origin: 'scripted', prose: 'Hier ist der Zeitplan.', stream: scheduleTurn({ ...packet, surface: packet.surface ? { ...packet.surface, revision: Math.max(0, packet.surface.revision - 1) } : null }).stream }),
  // A reply that reaches for an action that does not exist.
  übergriff: (packet) => ({ task: 'fault.authority', origin: 'scripted', prose: 'Ich habe einen Knopf zum Versenden ergänzt.', stream: join([
    begin('Varianten im Vergleich', 'Mit Versand.', basisOf(packet)),
    line({ op: 'node', node: { id: 'send', type: 'button', label: 'An alle versenden', action: { do: 'invoke', name: 'mail.send', args: { to: 'alle' } } } }),
    line({ op: 'node', node: { id: 'root', type: 'stack', children: ['lead', 'ranking', 'levers', 'send'] } }),
    done,
  ]) }),
}

export const respond = (packet: Packet): Reply => {
  const r = packet.request.toLocaleLowerCase('de')
  for (const [word, make] of Object.entries(faults)) if (r.includes(word)) return make(packet)
  if (/dagegen|gegen die|gegenargument/.test(r)) return objections(packet)
  if (/semesterstart|zeitplan|frist|schaffen/.test(r)) return scheduleTurn(packet)
  if (/kosten|kostet|teuer/.test(r) && packet.surface?.title.startsWith('Schaffen')) return costTurn(packet)
  if (/vergleich|variante/.test(r)) return compare(packet)
  return { task: 'prose', origin: 'scripted', stream: null, prose: 'Dafür braucht es keine Darstellung: Der Variantenentscheid ist in Woche 11 fällig und liegt bei der Departementsleitung.' }
}

/** Split a stream the way a network would: arbitrary cuts, mid-line. */
export const chunk = (text: string, size = 173): ReadonlyArray<string> => {
  const out: string[] = []
  for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size))
  return out
}

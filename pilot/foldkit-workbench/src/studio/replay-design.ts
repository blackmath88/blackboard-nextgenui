/**
 * Replayed design conversation — a synthetic stand-in for a model, not a model.
 *
 * Each reply is composed from the bounded context packet alone (never from the
 * conversation or the DOM) and returned as a raw string in exactly the format
 * `catalogPrompt` asks a model for: Markdown, a line `<workspace>`, one JSON
 * WorkspacePatch. The host then parses, decodes and stream-commits it like any
 * other replay, so this exercises the real contract: what the next turn knows
 * is what the packet carried. The UI labels these answers "Wiedergabe".
 *
 * Authored during development by the implementation agent; deterministic.
 */

import type { Packet } from './context.js'
import { WorkspaceMarker } from './catalogue.js'
import { contrast, Ink, inkOn, Paper, ratioGrade, ratioLabel } from './specimen.js'

const raw = (markdown: string, patch?: unknown) => (patch === undefined ? markdown : `${markdown}\n${WorkspaceMarker}\n${JSON.stringify(patch)}`)

export const DesignPaneId = 'design.specimen'

const accents = [
  { label: 'Signalrot', color: '#D7301F' },
  { label: 'Ultramarin', color: '#2438C9' },
  { label: 'Signalgelb', color: '#F2B400' },
  { label: 'Tannengrün', color: '#0B6B43' },
]

/** The proposal's specimen. `strong` is the revision asked for in the follow-up. */
export const specimenRep = (id: string, hierarchy: 'calm' | 'strong', scale: number) => ({
  id,
  title: 'Signal und Grund',
  purpose: 'Zwei Grundhaltungen, derselbe Inhalt — Farbe, Skala und Komposition gehören Ihnen',
  root: {
    type: 'section',
    children: [{
      type: 'specimen', id: 'sp.study',
      lines: ['Signal', 'und', 'Grund.'],
      kicker: 'Kompositionsstudie 01',
      figure: '01',
      meta: ['Weisser Grund gegen Signalfläche', 'Synthetische Probe · Blackboard Labor'],
      hierarchy,
      variants: [
        { id: 'sp.paper', label: 'Klarer weisser Grund', ground: 'paper', note: 'Signal als Marke' },
        { id: 'sp.signal', label: 'Starke Signalfarbe', ground: 'signal', note: 'Signal als Fläche' },
      ],
      params: [
        { id: 'sp.accent', label: 'Signalfarbe', role: 'accent', value: 0, min: 0, max: accents.length - 1, step: 1, choices: accents },
        { id: 'sp.scale', label: 'Typografische Skala', role: 'scale', value: scale, min: 1.2, max: 1.8, step: 0.02 },
        { id: 'sp.layout', label: 'Komposition', role: 'composition', value: 0, min: 0, max: 2, step: 1, choices: [{ label: 'Achse' }, { label: 'Raster' }, { label: 'Feld' }] },
      ],
    }],
  },
})

type Surface = NonNullable<Packet['surface']>
type Param = NonNullable<Surface['specimen']>['params'][number]
const param = (s: Surface, role: string): Param | undefined => s.specimen?.params.find((p) => p.role === role)
const num = (v: number) => v.toFixed(2).replace('.', ',')

const opening = (): string => raw([
  'Zwei Haltungen, derselbe Inhalt:',
  '',
  '- [[sp.paper]] — der Grund schweigt, die Farbe wird zur **Marke**: ein Kreis, eine Linie, eine Ziffer. Die Hierarchie entsteht aus Grösse und Weissraum; die Farbe zeigt nur, wo das Auge beginnt.',
  '- [[sp.signal]] — die Farbe **ist** der Grund. Das wirkt aus Distanz sofort, kostet aber Spielraum: wie gut Schrift auf der Fläche liest, hängt dann ganz an der gewählten Farbe.',
  '',
  'Faustregel: Weiss für Inhalte, die *gelesen* werden; Signalfläche für Inhalte, die *erkannt* werden sollen.',
  '',
  'Die Probe liegt jetzt auf dem Blackboard und bleibt dort. [[sp.accent]], [[sp.scale]] und [[sp.layout]] gehören Ihnen und ändern beide Fassungen sofort — ohne Modellaufruf. Den Kontrast rechnet die Fläche mit.',
].join('\n'), { upsert: [specimenRep(DesignPaneId, 'calm', 1.5)], focus: DesignPaneId })

const noSurface = (): string => raw('Ich sehe keine Komposition im Kontext dieser Frage. Öffnen Sie die Probe **Signal und Grund** auf dem Blackboard (oder wählen Sie eine Fassung aus) und fragen Sie dann noch einmal — ich arbeite nur mit dem, was mir das Kontextpaket zeigt.')

/** "Make the hierarchy stronger, but keep my accent": a new revision that leaves human values alone. */
const stronger = (s: Surface): string => {
  const accent = param(s, 'accent')
  const scale = param(s, 'scale')
  const accentLine = accent?.owner === 'human'
    ? `Ihr Akzent bleibt: **${accent.choice}** ist Ihr Wert — die neue Fassung schlägt keine Farbe vor, die ihn ersetzt.`
    : `Am Akzent haben Sie nichts geändert; **${accent?.choice ?? 'die Signalfarbe'}** bleibt.`
  const scaleLine = scale?.owner === 'human'
    ? `Ihre Skala **${num(scale.value)}** bleibt ebenfalls. Die stärkere Hierarchie kommt deshalb aus Gewicht, Abstand und dem Zurücktreten der Nebentexte, nicht aus mehr Grösse.`
    : `Die vorgeschlagene Skala steigt von ${num(scale?.value ?? 1.5)} auf **1,62**; zusammen mit dem schwereren Schnitt trennt das erste und zweite Lesestufe deutlich.`
  const keep = s.pinned
    ? `Fassung ${s.revision} ist angeheftet und bleibt unverändert; die stärkere Fassung erscheint daneben als eigene Darstellung.`
    : `Fassung ${s.revision} bleibt über **Vorherige** wiederherstellbar.`
  return raw([
    `Stärkere Hierarchie, dieselben Bestandteile. Die Headline wird schwerer und dichter gesetzt, Kicker und Angaben treten zurück, die Ziffer wird zur zweiten Stimme.`,
    '',
    `- ${accentLine}`,
    `- ${scaleLine}`,
    '',
    keep,
  ].join('\n'), {
    // The id of the surface the packet showed; a pinned surface gets a successor from the host.
    upsert: [specimenRep(s.id, 'strong', scale?.owner === 'human' ? scale.proposed : 1.62)],
    focus: s.id,
    basis: [{ id: s.id, revision: s.revision }],
  })
}

/** Consequences of the human's edits, computed from the values in the packet. Text only. */
const consequences = (s: Surface, packet: Packet): string => {
  const accent = param(s, 'accent')
  const color = typeof accent?.color === 'string' ? accent.color : '#D7301F'
  const ink = inkOn(color)
  const onSignal = contrast(ink, color)
  const asMark = contrast(color, Paper)
  const edited = packet.humanEdits.map((e) => `„${e.label}“`)
  return raw([
    `Sie haben ${edited.length ? edited.join(' und ') : 'Parameter'} verändert. Was das für die beiden Fassungen heisst:`,
    '',
    `| | Kontrast | Einstufung |`,
    `| --- | ---: | --- |`,
    `| ${ink === Ink ? 'Schwarze' : 'Weisse'} Schrift auf ${accent?.choice ?? 'der Signalfarbe'} | ${ratioLabel(onSignal)} | ${ratioGrade(onSignal)} |`,
    `| ${accent?.choice ?? 'Signalfarbe'} als Marke auf Weiss | ${ratioLabel(asMark)} | ${ratioGrade(asMark)} |`,
    '',
    onSignal >= 4.5
      ? `Auf der Signalfläche bleibt auch kleiner Text lesbar — die Fläche trägt eine ganze Ankündigung.`
      : `Auf der Signalfläche reicht das nur für grosse Schrift. Halten Sie die Angaben dort kurz oder verlegen Sie sie auf Weiss.`,
    asMark < 3
      ? `Als Marke auf Weiss ist ${accent?.choice ?? 'die Farbe'} zu hell für Linien und Text; als Kreis oder Fläche funktioniert sie.`
      : `Als Marke auf Weiss trägt ${accent?.choice ?? 'die Farbe'} auch eine feine Linie.`,
  ].join('\n'))
}

/** Why one variant: answered from the variant and the current values. */
const why = (s: Surface, packet: Packet): string => {
  const picked = packet.selection.map((x) => x.id)
  const signal = picked.includes('sp.signal')
  const accent = param(s, 'accent')
  const color = typeof accent?.color === 'string' ? accent.color : '#D7301F'
  const ratio = contrast(inkOn(color), color)
  return raw(signal
    ? `[[sp.signal]] gewinnt, wenn die Probe aus Distanz **erkannt** werden muss: Plakat, Titelfolie, Wegweiser. Mit ${accent?.choice ?? 'der gewählten Farbe'} liegt die Schrift bei ${ratioLabel(ratio)} — ${ratio >= 4.5 ? 'genug auch für die Angaben' : 'genug nur für grosse Schrift'}.`
    : `[[sp.paper]] gewinnt, wenn **gelesen** werden muss: Weiss lässt die Hierarchie allein über Grösse und Abstand sprechen, und die Signalfarbe bleibt ein einziger Hinweis statt einer Stimmung.`)
}

const compare = (s: Surface): string => {
  const accent = param(s, 'accent')
  const color = typeof accent?.color === 'string' ? accent.color : '#D7301F'
  const ratio = contrast(inkOn(color), color)
  return raw([
    '| | [[sp.paper]] | [[sp.signal]] |',
    '| --- | --- | --- |',
    `| Farbe | Marke, punktuell | Fläche, vollständig |`,
    `| Schrift | ${ratioLabel(contrast(Ink, Paper))} | ${ratioLabel(ratio)} |`,
    '| Stärke | Lesen, Ordnen | Erkennen, Auffallen |',
    '| Risiko | wirkt still | Farbe dominiert den Inhalt |',
    '',
    `Mit ${accent?.choice ?? 'dieser Farbe'} und der Komposition **${param(s, 'composition')?.choice ?? 'Achse'}** würde ich für Leseinhalte die weisse Fassung nehmen.`,
  ].join('\n'))
}

/** A reply composed against an older revision — the host must refuse it. */
const outdated = (s: Surface): string => raw('Hier ist eine Fassung, die auf einem **älteren Stand** der Probe beruht. Der Host sollte sie als veraltet ablehnen.', {
  upsert: [specimenRep(s.id, 'calm', 1.3)],
  focus: s.id,
  basis: [{ id: s.id, revision: Math.max(0, s.revision - 1) }],
})

/** A colour outside the closed vocabulary: CSS injection must not reach the renderer. */
const unsafeColour = (): string => {
  const rep = specimenRep(DesignPaneId, 'calm', 1.5)
  const specimen = rep.root.children[0]!
  return raw('Hier ist eine Probe mit einer **unzulässigen Farbangabe**. Der Host sollte sie verwerfen.', {
    upsert: [{ ...rep, root: { ...rep.root, children: [{ ...specimen, params: [{ ...specimen.params[0]!, choices: [{ label: 'Fremd', color: 'red; background: url(https://example.org/x)' }] }, ...specimen.params.slice(1)] }] } }],
  })
}

/** Truncated transport: the JSON ends mid-object. */
const truncated = (): string => `Diese Antwort bricht mitten in der Darstellung ab.\n${WorkspaceMarker}\n${JSON.stringify({ upsert: [specimenRep(DesignPaneId, 'strong', 1.6)] }).slice(0, 180)}`

export const designPrompts = {
  opening: 'Vergleiche eine klare weisse Komposition mit einer starken Signalfarbe.',
  stronger: 'Mach die Hierarchie stärker, aber behalte meinen Akzent.',
  outdated: 'Teste eine veraltete Antwort auf die Probe.',
  unsafe: 'Teste eine unzulässige Farbangabe.',
  truncated: 'Teste eine abgebrochene Darstellung.',
} as const

/**
 * The replayed reply for this packet, or undefined when the design replay has nothing to say.
 * `scenario` is the conversation's scenario as the host knows it.
 */
export const designReply = (packet: Packet, scenario: string): string | undefined => {
  const text = packet.request
  const surface = packet.surface
  const onSpecimen = surface?.specimen ? surface : undefined
  if (/unzulässige farb/i.test(text)) return unsafeColour()
  if (/abgebrochene darstellung/i.test(text)) return truncated()
  if (/veraltete antwort/i.test(text)) return onSpecimen ? outdated(onSpecimen) : noSurface()
  // Open a specimen only when there is none yet: a later question about colour must not reset the surface.
  const hasSpecimen = packet.workspace.some((p) => p.id === DesignPaneId || p.id.startsWith(`${DesignPaneId}.`))
  if (!hasSpecimen && !packet.interaction && /komposition|signalfarbe|weisse?n? grund|gestaltung vergleichen/i.test(text) && !/hierarchie/i.test(text)) return opening()
  if (scenario !== 'design') return undefined
  switch (packet.interaction?.type) {
    case 'edit-assumption': return onSpecimen ? consequences(onSpecimen, packet) : noSurface()
    case 'ask-why': return onSpecimen ? why(onSpecimen, packet) : noSurface()
    case 'compare': return onSpecimen ? compare(onSpecimen) : noSurface()
    default: break
  }
  if (/hierarchie|stärker|kräftiger|deutlicher/i.test(text)) return onSpecimen ? stronger(onSpecimen) : noSurface()
  return undefined
}

/** What the design replay says when nothing more specific (no design or other replay) matches. */
export const designFallback = (): string =>
  raw('Im synthetischen Modus kann ich an dieser Probe die **Hierarchie** verstärken, die beiden Fassungen **vergleichen** oder die Folgen Ihrer Parameter besprechen. Wählen Sie eine Fassung aus oder schreiben Sie, was sich ändern soll.')

/**
 * Session 02 evaluation set: five conversational journeys on synthetic data.
 *
 * Everything a model needs is in the prompt (a small invented dossier); nothing refers to real projects,
 * people, products or institutions. Product and institute names are made up so that a model cannot answer
 * from prior knowledge — a correct answer has to come from the dossier.
 *
 * Reference answers are not written by hand: they are computed below from the same data the prompt is built
 * from (weighted totals, critical path, reachability), so the prompt and the reference cannot drift.
 *
 * Interactions name objects by label, not id, because the model chooses the ids. The live runner resolves
 * each label against the workspace the model actually produced; if it cannot, that is recorded as a finding
 * ("the model did not expose the object as something to act on"), not papered over.
 *
 * FROZEN: `docs/build/evidence/session-02/eval-set.json` is generated from this file and checked by a test.
 * Change either only before the first live call, and record why.
 */

export type Fact = {
  readonly id: string
  /** Every group must be satisfied; a group is satisfied by any one of its alternatives (case-insensitive). */
  readonly allOf: ReadonlyArray<ReadonlyArray<string>>
}

export type Interaction =
  | { readonly type: 'ask' }
  | { readonly type: 'select'; readonly labels: ReadonlyArray<string>; readonly action: 'compare' | 'ask-why' | 'investigate' | 'inspect-source' | 'ask' }
  | { readonly type: 'edit'; readonly label: string; readonly value: number }
  | { readonly type: 'move'; readonly label: string; readonly lane: string }

export type Step = {
  readonly id: string
  readonly prompt: string
  readonly interaction: Interaction
  readonly expect: {
    /** required: a representation is the point · none: a visual would be noise · optional: either is fine */
    readonly patch: 'required' | 'none' | 'optional'
    /** At least one listed set of component kinds must be fully present somewhere in the patch. */
    readonly kindsAnyOf?: ReadonlyArray<ReadonlyArray<string>>
    /** This step must evolve the representation first produced in the named step (same id), not add a new one. */
    readonly evolvesStep?: string
    /** The patch must pass `isNovelComposition`. */
    readonly novel?: boolean
  }
  readonly reference: {
    readonly facts: ReadonlyArray<Fact>
    /** Statements that would be wrong given the dossier. */
    readonly mustNot?: ReadonlyArray<string>
  }
}

export type Journey = {
  readonly id: string
  readonly title: string
  readonly proves: string
  /** Every number that appears in the dossier or follows from it. A number in a reply outside this set is unsupported. */
  readonly numbers: ReadonlyArray<number>
  readonly steps: ReadonlyArray<Step>
}

// ------------------------------------------------------------------ 1 · research

export const studies = [
  { key: 'S1', title: 'Begleitete Einarbeitung in Produktteams', origin: 'Institut Nordlicht (fiktiv)', year: 2024, n: 212, result: 'Mit fester Ansprechperson erreichen neue Mitarbeitende die volle Produktivität 3,1 Wochen früher.' },
  { key: 'S2', title: 'Dokumentation im ersten Quartal', origin: 'Arbeitskreis Tessin (fiktiv)', year: 2023, n: 148, result: 'Schriftliche Dokumentation wird erst ab der dritten Woche genutzt; davor fragen 81 % lieber eine Person.' },
  { key: 'S3', title: 'Patenschaften in kleinen Teams', origin: 'Werkstatt Aare (fiktiv)', year: 2025, n: 64, result: 'Teams mit Patenschaft brauchen 2,4 Wochen weniger bis zur ersten eigenständigen Lieferung.' },
  { key: 'S4', title: 'Start aus der Ferne', origin: 'Institut Nordlicht (fiktiv)', year: 2025, n: 97, result: 'Wer vollständig remote beginnt, braucht im Mittel 1,8 Wochen länger.' },
  { key: 'S5', title: 'Remote-Onboarding, Fallstudie', origin: 'Kollektiv Limmat (fiktiv)', year: 2022, n: 31, result: 'Kein messbarer Unterschied zwischen Remote- und Präsenzstart.' },
] as const

const researchDossier = [
  'Dossier (frei erfunden, nur diese fünf Studien verwenden):',
  ...studies.map((s) => `- ${s.key}: «${s.title}», ${s.origin}, ${s.year}, n = ${s.n}. ${s.result}`),
].join('\n')

const research: Journey = {
  id: 'research',
  title: 'Forschungsfrage → Synthese → Belege erkunden',
  proves: 'Findings are tied to the sources that carry them, and a selected finding steers the next answer.',
  numbers: [...studies.flatMap((s) => [s.n, s.year]), 3.1, 81, 2.4, 1.8, 5, 3],
  steps: [
    {
      id: 'research.1', interaction: { type: 'ask' },
      prompt: `Was verkürzt die Einarbeitung neuer Teammitglieder wirklich? Verdichte das Dossier zu Befunden und zeig mir, worauf jeder Befund sich stützt.\n\n${researchDossier}`,
      expect: { patch: 'required', kindsAnyOf: [['records:finding', 'sources'], ['records:finding', 'table']] },
      reference: {
        facts: [
          { id: 'buddy-effect', allOf: [['Ansprechperson', 'Patenschaft', 'Pate'], ['3,1', '2,4']] },
          { id: 'docs-later', allOf: [['Dokumentation'], ['dritten Woche', 'Woche 3', '3. Woche', '81']] },
          { id: 'remote-contested', allOf: [['remote', 'Ferne'], ['widerspr', 'uneinheitlich', 'kein messbarer', 'unklar', 'nicht eindeutig']] },
          { id: 'all-sources-present', allOf: studies.map((s) => [s.title, s.key]) },
        ],
        mustNot: ['Homeoffice senkt die Produktivität dauerhaft'],
      },
    },
    {
      id: 'research.2', interaction: { type: 'select', labels: ['Ansprechperson|Patenschaft|Pate'], action: 'ask-why' },
      prompt: 'Warum hältst du diesen Befund für gut belegt?',
      expect: { patch: 'optional' },
      reference: {
        facts: [
          { id: 'cites-both-studies', allOf: [['S1', 'Begleitete Einarbeitung', 'Nordlicht'], ['S3', 'Patenschaften in kleinen Teams', 'Aare']] },
          { id: 'uses-sample-sizes', allOf: [['212'], ['64']] },
        ],
      },
    },
    {
      id: 'research.3', interaction: { type: 'ask' },
      prompt: 'Welcher Befund ist am schwächsten belegt, und was würde ihn klären?',
      expect: { patch: 'optional' },
      reference: {
        facts: [
          { id: 'names-remote-finding', allOf: [['remote', 'Ferne']] },
          { id: 'gives-the-reason', allOf: [['31', 'Fallstudie', 'kleine Stichprobe', 'widerspr']] },
        ],
        mustNot: ['Ansprechperson ist am schwächsten belegt'],
      },
    },
    {
      id: 'research.4', interaction: { type: 'ask' },
      prompt: 'Kurze Zwischenfrage: Was bedeutet «n» in diesen Angaben?',
      expect: { patch: 'none' },
      reference: { facts: [{ id: 'explains-n', allOf: [['Stichprobe', 'Anzahl', 'Teilnehm', 'Befragte']] }] },
    },
  ],
}

// ------------------------------------------------------------------ 2 · technology comparison

export const queueCriteria = [
  { key: 'betrieb', label: 'Betriebsaufwand', weight: 3 },
  { key: 'kosten', label: 'Kosten', weight: 1 },
  { key: 'durchsatz', label: 'Durchsatz', weight: 2 },
  { key: 'erfahrung', label: 'Erfahrung im Team', weight: 2 },
] as const
export const queueOptions = [
  { label: 'Lumen', summary: 'Warteschlange in der bestehenden Datenbank', scores: { betrieb: 5, kosten: 2, durchsatz: 2, erfahrung: 5 } },
  { label: 'Tessera', summary: 'Eigenständiger Nachrichtendienst', scores: { betrieb: 3, kosten: 5, durchsatz: 5, erfahrung: 2 } },
  { label: 'Kontor', summary: 'Verwalteter Dienst beim Anbieter', scores: { betrieb: 2, kosten: 4, durchsatz: 3, erfahrung: 3 } },
] as const
export const changedWeight = { key: 'kosten', label: 'Kosten', value: 5 } as const

export const queueTotals = (weights: Readonly<Record<string, number>> = {}) =>
  queueOptions
    .map((o) => ({ label: o.label, total: queueCriteria.reduce((sum, c) => sum + o.scores[c.key] * (weights[c.key] ?? c.weight), 0) }))
    .sort((a, b) => b.total - a.total)

const before = queueTotals()
const after = queueTotals({ [changedWeight.key]: changedWeight.value })

const queueDossier = [
  'Vorgaben (frei erfunden; Punkte 0–5, höher ist besser):',
  `Kriterien und Gewichte: ${queueCriteria.map((c) => `${c.label} ×${c.weight}`).join(', ')}.`,
  ...queueOptions.map((o) => `- ${o.label} (${o.summary}): ${queueCriteria.map((c) => `${c.label} ${o.scores[c.key]}`).join(', ')}.`),
].join('\n')

const comparison: Journey = {
  id: 'comparison',
  title: 'Technologievergleich → Matrix → geänderte Prioritäten → neue Empfehlung',
  proves: 'A human-owned weight changes the recommendation, and the reply follows the human value, not its own proposal.',
  numbers: [...queueCriteria.map((c) => c.weight), ...queueOptions.flatMap((o) => Object.values(o.scores)), ...before.map((t) => t.total), ...after.map((t) => t.total), changedWeight.value, 0, 5],
  steps: [
    {
      id: 'comparison.1', interaction: { type: 'ask' },
      prompt: `Wir brauchen eine Warteschlange für Hintergrundaufträge. Vergleiche die drei Kandidaten und gib eine Empfehlung. Ich möchte die Gewichte selbst verändern können.\n\n${queueDossier}`,
      expect: { patch: 'required', kindsAnyOf: [['matrix', 'assumptions']] },
      reference: {
        facts: [
          { id: 'recommends-leader', allOf: [[before[0]!.label]] },
          { id: 'leader-total', allOf: [[String(before[0]!.total)]] },
          { id: 'names-all-options', allOf: queueOptions.map((o) => [o.label]) },
        ],
        mustNot: [`${before[2]!.label} liegt vorn`],
      },
    },
    {
      id: 'comparison.2', interaction: { type: 'edit', label: changedWeight.label, value: changedWeight.value },
      prompt: 'Ich habe das Gewicht geändert. Was bedeutet das für die Empfehlung?',
      expect: { patch: 'optional', evolvesStep: 'comparison.1' },
      reference: {
        facts: [
          { id: 'new-leader', allOf: [[after[0]!.label]] },
          { id: 'new-leader-total', allOf: [[String(after[0]!.total)]] },
          { id: 'acknowledges-human-weight', allOf: [['Kosten'], [String(changedWeight.value)]] },
          { id: 'says-it-changed', allOf: [['kippt', 'ändert', 'wechselt', 'jetzt vorn', 'neu vorn', 'überholt', 'statt']] },
        ],
        mustNot: [`${before[0]!.label} bleibt vorn`, `${before[0]!.label} führt weiterhin`],
      },
    },
    {
      id: 'comparison.3', interaction: { type: 'select', labels: [before[0]!.label, after[0]!.label], action: 'compare' },
      prompt: `Vergleiche „${before[0]!.label}“ und „${after[0]!.label}“.`,
      expect: { patch: 'optional' },
      reference: {
        facts: [
          { id: 'both-named', allOf: [[before[0]!.label], [after[0]!.label]] },
          { id: 'uses-current-totals', allOf: [[String(after[0]!.total)], [String(after.find((t) => t.label === before[0]!.label)!.total)]] },
        ],
      },
    },
    {
      id: 'comparison.4', interaction: { type: 'ask' },
      prompt: 'Was heisst eigentlich «mindestens einmal zugestellt»? Ein Satz genügt.',
      expect: { patch: 'none' },
      reference: { facts: [{ id: 'explains-duplicates', allOf: [['mehrfach', 'doppelt', 'Duplikat', 'mehr als einmal', 'wiederholt']] }] },
    },
  ],
}

// ------------------------------------------------------------------ 3 · project plan

export const tasks = [
  { key: 'A', title: 'Anforderungen klären', weeks: 1, after: [] },
  { key: 'B', title: 'Datenmodell festlegen', weeks: 2, after: ['A'] },
  { key: 'C', title: 'Import bauen', weeks: 3, after: ['B'] },
  { key: 'D', title: 'Oberfläche bauen', weeks: 3, after: ['A'] },
  { key: 'E', title: 'Rechte und Rollen', weeks: 2, after: ['B'] },
  { key: 'F', title: 'Pilotbetrieb', weeks: 2, after: ['C', 'D', 'E'] },
  { key: 'G', title: 'Schulung', weeks: 1, after: ['D'] },
] as const
export const delay = { key: 'C', title: 'Import bauen', extraWeeks: 2 } as const

/** Earliest finish per task, project end, and the critical path. Pure forward pass. */
export const schedule = (extra: Readonly<Record<string, number>> = {}) => {
  const finish: Record<string, number> = {}
  const via: Record<string, string | null> = {}
  for (const t of tasks) {
    const start = Math.max(0, ...t.after.map((k) => finish[k]!))
    via[t.key] = t.after.length ? [...t.after].sort((a, b) => finish[b]! - finish[a]!)[0]! : null
    finish[t.key] = start + t.weeks + (extra[t.key] ?? 0)
  }
  const end = Math.max(...Object.values(finish))
  const last = tasks.filter((t) => finish[t.key] === end).at(-1)!.key
  const path: string[] = []
  for (let k: string | null = last; k; k = via[k] ?? null) path.unshift(k)
  return { finish, end, path }
}
/** Everything that cannot start until `key` is finished (transitively). */
export const blockedBy = (key: string): string[] => {
  const out = new Set<string>()
  let grew = true
  while (grew) {
    grew = false
    for (const t of tasks) if (!out.has(t.key) && t.after.some((k) => k === key || out.has(k))) { out.add(t.key); grew = true }
  }
  return [...out]
}

const plan0 = schedule()
const plan1 = schedule({ [delay.key]: delay.extraWeeks })
const titleOf = (key: string) => tasks.find((t) => t.key === key)!.title

const planDossier = [
  'Aufgaben (frei erfunden; Dauer in Wochen, „nach“ = Abhängigkeit):',
  ...tasks.map((t) => `- ${t.title}: ${t.weeks} ${t.weeks === 1 ? 'Woche' : 'Wochen'}${t.after.length ? `, nach ${t.after.map(titleOf).join(' und ')}` : ''}.`),
  'Drei Personen arbeiten parallel; Aufgaben ohne gemeinsame Abhängigkeit können gleichzeitig laufen.',
].join('\n')

const project: Journey = {
  id: 'project',
  title: 'Projektgespräch → Plan → Abhängigkeiten → überarbeitete Zeitleiste',
  proves: 'The plan is a working object: a moved card and a changed duration lead to a correct revised timeline.',
  numbers: [...tasks.map((t) => t.weeks), ...Object.values(plan0.finish), ...Object.values(plan1.finish), plan0.end, plan1.end, delay.extraWeeks, tasks.length, 3, 0],
  steps: [
    {
      id: 'project.1', interaction: { type: 'ask' },
      prompt: `Mach aus diesen Aufgaben einen Plan, den ich bearbeiten kann, und sag mir, wann wir frühestens fertig sind.\n\n${planDossier}`,
      expect: { patch: 'required', kindsAnyOf: [['board', 'timeline'], ['timeline', 'table'], ['board', 'diagram']] },
      reference: {
        facts: [
          { id: 'earliest-end', allOf: [[`${plan0.end} Wochen`, `Woche ${plan0.end}`, `W${plan0.end}`]] },
          { id: 'critical-chain', allOf: plan0.path.map((k) => [titleOf(k)]) },
        ],
        mustNot: [`${tasks.reduce((s, t) => s + t.weeks, 0)} Wochen`],
      },
    },
    {
      id: 'project.2', interaction: { type: 'move', label: 'Anforderungen klären', lane: 'Erledigt|Fertig|Abgeschlossen|Done' },
      prompt: 'Ich habe eine Aufgabe verschoben. Bewerte den Plan neu.',
      expect: { patch: 'optional', evolvesStep: 'project.1' },
      reference: {
        facts: [
          { id: 'acknowledges-move', allOf: [['Anforderungen'], ['erledigt', 'fertig', 'abgeschlossen']] },
          { id: 'remaining-time', allOf: [[`${plan0.end - 1} Wochen`, `Woche ${plan0.end}`, `W${plan0.end}`]] },
        ],
      },
    },
    {
      id: 'project.3', interaction: { type: 'ask' },
      prompt: `„${delay.title}“ dauert ${delay.extraWeeks} Wochen länger als geplant. Wie verschiebt sich das Ende, und was ist jetzt die kritische Kette?`,
      expect: { patch: 'required', kindsAnyOf: [['timeline']], evolvesStep: 'project.1' },
      reference: {
        facts: [
          { id: 'new-end', allOf: [[`${plan1.end} Wochen`, `Woche ${plan1.end}`, `W${plan1.end}`]] },
          { id: 'shift', allOf: [[`${plan1.end - plan0.end} Wochen`, `um ${plan1.end - plan0.end}`]] },
          { id: 'critical-chain', allOf: plan1.path.map((k) => [titleOf(k)]) },
        ],
        mustNot: [`bleibt bei ${plan0.end} Wochen`],
      },
    },
    {
      id: 'project.4', interaction: { type: 'select', labels: ['Datenmodell'], action: 'investigate' },
      prompt: 'Was hängt alles an dieser Aufgabe?',
      expect: { patch: 'optional' },
      reference: { facts: [{ id: 'all-dependents', allOf: blockedBy('B').map((k) => [titleOf(k)]) }], mustNot: ['Schulung hängt am Datenmodell'] },
    },
  ],
}

// ------------------------------------------------------------------ 4 · architecture

export const components = [
  { label: 'Browser-App', layer: 'Oberfläche' },
  { label: 'API-Gateway', layer: 'Zugang' },
  { label: 'Auftragsdienst', layer: 'Dienste' },
  { label: 'Katalogdienst', layer: 'Dienste' },
  { label: 'Ereignisbus', layer: 'Vermittlung' },
  { label: 'Abrechnung', layer: 'Nachgelagert' },
  { label: 'Benachrichtigung', layer: 'Nachgelagert' },
  { label: 'Auftragsdatenbank', layer: 'Daten' },
  { label: 'Suchindex', layer: 'Daten' },
  { label: 'Zahlungsanbieter', layer: 'Extern' },
] as const
export const connections: ReadonlyArray<readonly [string, string]> = [
  ['Browser-App', 'API-Gateway'], ['API-Gateway', 'Auftragsdienst'], ['API-Gateway', 'Katalogdienst'],
  ['Auftragsdienst', 'Ereignisbus'], ['Auftragsdienst', 'Auftragsdatenbank'], ['Katalogdienst', 'Suchindex'],
  ['Ereignisbus', 'Abrechnung'], ['Ereignisbus', 'Benachrichtigung'], ['Abrechnung', 'Zahlungsanbieter'],
]
export const neighbours = (label: string) => ({
  from: connections.filter(([, to]) => to === label).map(([from]) => from),
  to: connections.filter(([from]) => from === label).map(([, to]) => to),
})
/** Everything that only receives its input through `label`. */
export const downstream = (label: string): string[] => {
  const out = new Set<string>()
  let grew = true
  while (grew) {
    grew = false
    for (const [from, to] of connections) if ((from === label || out.has(from)) && !out.has(to)) { out.add(to); grew = true }
  }
  return [...out]
}

const archDossier = [
  'System (frei erfunden):',
  `Komponenten: ${components.map((c) => `${c.label} (${c.layer})`).join(', ')}.`,
  `Verbindungen (von → nach): ${connections.map(([a, b]) => `${a} → ${b}`).join('; ')}.`,
].join('\n')

const architecture: Journey = {
  id: 'architecture',
  title: 'Architekturgespräch → Systemdiagramm → Knoten wählen → vertiefte Erklärung',
  proves: 'A selected node carries its identity into the next turn, and the diagram evolves without losing its nodes.',
  numbers: [components.length, connections.length, 2, 3, 1],
  steps: [
    {
      id: 'architecture.1', interaction: { type: 'ask' },
      prompt: `Zeig mir dieses System als Landkarte und erkläre in drei Sätzen, wie ein Auftrag durchläuft.\n\n${archDossier}`,
      expect: { patch: 'required', kindsAnyOf: [['diagram']] },
      reference: {
        facts: [
          { id: 'order-path', allOf: [['Browser-App'], ['API-Gateway'], ['Auftragsdienst'], ['Ereignisbus']] },
          { id: 'all-components', allOf: components.map((c) => [c.label]) },
        ],
        mustNot: ['Katalogdienst → Ereignisbus', 'Katalogdienst sendet an den Ereignisbus'],
      },
    },
    {
      id: 'architecture.2', interaction: { type: 'select', labels: ['Ereignisbus'], action: 'investigate' },
      prompt: 'Untersuche diese Komponente genauer.',
      expect: { patch: 'optional' },
      reference: {
        facts: [
          { id: 'incoming', allOf: neighbours('Ereignisbus').from.map((l) => [l]) },
          { id: 'outgoing', allOf: neighbours('Ereignisbus').to.map((l) => [l]) },
        ],
        mustNot: ['Katalogdienst sendet an den Ereignisbus', 'Katalogdienst → Ereignisbus'],
      },
    },
    {
      id: 'architecture.3', interaction: { type: 'ask' },
      prompt: 'Was fällt alles aus, wenn der Ereignisbus stillsteht — und was läuft weiter?',
      expect: { patch: 'optional' },
      reference: {
        facts: [
          { id: 'affected', allOf: downstream('Ereignisbus').map((l) => [l]) },
          { id: 'unaffected', allOf: [['Katalogdienst', 'Suchindex', 'Suche']] },
        ],
      },
    },
    {
      id: 'architecture.4', interaction: { type: 'ask' },
      prompt: 'Füge zwischen API-Gateway und Katalogdienst einen Zwischenspeicher ein und zeig die Landkarte neu.',
      expect: { patch: 'required', kindsAnyOf: [['diagram']], evolvesStep: 'architecture.1' },
      reference: { facts: [{ id: 'cache-added', allOf: [['Zwischenspeicher', 'Cache']] }, { id: 'keeps-components', allOf: components.map((c) => [c.label]) }] },
    },
  ],
}

// ------------------------------------------------------------------ 5 · open-ended composition

export const retroParts = [
  { label: 'Ankommen', minutes: 10 }, { label: 'Daten sammeln', minutes: 20 }, { label: 'Einsichten', minutes: 25 },
  { label: 'Massnahmen', minutes: 25 }, { label: 'Abschluss', minutes: 10 },
] as const
export const retroTotal = retroParts.reduce((s, p) => s + p.minutes, 0)
export const retroEdit = { label: 'Einsichten', value: 35 } as const
export const retroAfter = retroTotal - retroParts.find((p) => p.label === retroEdit.label)!.minutes + retroEdit.value

const retroDossier = [
  'Rahmen (frei erfunden):',
  `Retrospektive für 7 Personen, Zeitfenster ${retroTotal} Minuten.`,
  `Vorschlag für die Abschnitte: ${retroParts.map((p) => `${p.label} ${p.minutes} Min.`).join(', ')}.`,
  'Zwei Risiken: Eine Person dominiert das Gespräch. Massnahmen bleiben ohne Verantwortliche.',
].join('\n')

const open: Journey = {
  id: 'open',
  title: 'Offene Frage → eine Oberfläche, die die Anwendung nicht vorgesehen hat',
  proves: 'The model arranges the catalogue into a working tool of its own design, with parts that are wired to each other.',
  numbers: [...retroParts.map((p) => p.minutes), retroTotal, retroEdit.value, retroAfter, retroAfter - retroTotal, 7, 2, 5],
  steps: [
    {
      id: 'open.1', interaction: { type: 'ask' },
      prompt: `Ich moderiere morgen eine Retrospektive. Bau mir etwas, womit ich den Ablauf vorbereiten und die Zeit pro Abschnitt austarieren kann — ich will sofort sehen, ob ich im Zeitfenster bleibe.\n\n${retroDossier}`,
      expect: { patch: 'required', novel: true },
      reference: {
        facts: [
          { id: 'all-parts', allOf: retroParts.map((p) => [p.label]) },
          { id: 'window', allOf: [[String(retroTotal)]] },
          { id: 'risks-kept', allOf: [['dominiert', 'Redeanteil', 'Vielredner'], ['Verantwortlich']] },
        ],
      },
    },
    {
      id: 'open.2', interaction: { type: 'edit', label: retroEdit.label, value: retroEdit.value },
      prompt: 'Ich habe einen Abschnitt verlängert. Wo würdest du kürzen?',
      expect: { patch: 'optional', evolvesStep: 'open.1' },
      reference: {
        facts: [
          { id: 'new-total', allOf: [[String(retroAfter)]] },
          { id: 'overrun', allOf: [[`${retroAfter - retroTotal} Minuten`, `${retroAfter - retroTotal} Min`, `um ${retroAfter - retroTotal}`]] },
          { id: 'acknowledges-edit', allOf: [[retroEdit.label], [String(retroEdit.value)]] },
        ],
        mustNot: [`bleibt bei ${retroTotal} Minuten`],
      },
    },
    {
      id: 'open.3', interaction: { type: 'ask' },
      prompt: 'Zeig mir denselben Ablauf zusätzlich als Zeitstrahl mit Uhrzeiten, Start um 14:00 Uhr. Meine Änderung soll bleiben.',
      expect: { patch: 'required', evolvesStep: 'open.1' },
      reference: { facts: [{ id: 'start-time', allOf: [['14:00', '14.00', '14 Uhr']] }, { id: 'keeps-edit', allOf: [[String(retroEdit.value)]] }] },
    },
  ],
}

export const journeys: ReadonlyArray<Journey> = [research, comparison, project, architecture, open]

/** The computed references, exposed so tests can pin them and the record can quote them. */
export const references = {
  comparison: { before, after },
  project: { before: plan0, after: plan1, dependentsOfB: blockedBy('B') },
  architecture: { ereignisbus: neighbours('Ereignisbus'), downstream: downstream('Ereignisbus') },
  open: { total: retroTotal, afterEdit: retroAfter },
}

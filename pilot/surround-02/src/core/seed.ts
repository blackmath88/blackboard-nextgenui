// Invented data. "Leihregal" is an app for lending tools in a neighbourhood. Nothing here describes a real project.
import type { Evidence, Seed, Source, Trace, TraceStep } from './model.ts'

const src = (name: string, date: string): Source => ({ name, date })
const PLANNING = src('Planungsrunde', '2027-01-08')
const S = 'Server', H = 'Handy', T = 'Tablet'
const step = (n: number, at: string, lane: string, to: string | null, what: string, detail: string, mark = ''): TraceStep => ({ n, at, lane, to, what, detail, write: mark.includes('w'), fault: mark.includes('f'), lost: mark.includes('l') })

const traces: ReadonlyArray<Trace> = [
  { id: 'V-101', title: 'Handy, offline und dann WLAN', lanes: [H, T, S], source: src('Testlauf 41, Protokoll V-101', '2027-01-07'), steps: [
    step(1, '10:02:11', H, null, 'Rückgabe ohne Netz', 'Bohrmaschine 7, in der Warteschlange gespeichert'),
    step(2, '10:04:30', H, S, 'Wieder im WLAN, Rückgabe gesendet', 'Anfrage r-1, ohne feste Vorgangsnummer'),
    step(3, '10:04:31', S, null, 'Buchung gespeichert', 'Buchung 5501, Bohrmaschine 7 zurück', 'w'),
    step(4, '10:04:36', H, S, 'Warteschlange noch einmal gesendet', 'Anfrage r-2, gleicher Inhalt, neue Nummer', 'f'),
    step(5, '10:04:37', S, null, 'Zweite Buchung gespeichert', 'Buchung 5502, Bohrmaschine 7 zurück', 'wf'),
    step(6, '10:05:02', T, S, 'Bestand geladen', 'Zeigt zwei Rückgaben für eine Bohrmaschine'),
  ], assertion: { text: 'Eine Rückgabe ergibt genau eine Buchung', expected: '1 Buchung', actual: '2 Buchungen', passed: false } },
  { id: 'V-102', title: 'Handy, Abbruch beim Senden', lanes: [H, T, S], source: src('Testlauf 41, Protokoll V-102', '2027-01-07'), steps: [
    step(1, '10:11:05', H, S, 'Rückgabe gesendet', 'Anfrage r-3, Leiter 2'),
    step(2, '10:11:06', S, null, 'Buchung gespeichert', 'Buchung 5503, Leiter 2 zurück', 'w'),
    step(3, '10:11:06', S, H, 'Antwort geht verloren', 'Verbindung bricht ab, das Handy erfährt nichts', 'fl'),
    step(4, '10:11:16', H, S, 'Nach 10 Sekunden neu versucht', 'Anfrage r-4, neue Nummer'),
    step(5, '10:11:17', S, null, 'Zweite Buchung gespeichert', 'Buchung 5504, Leiter 2 zurück', 'wf'),
  ], assertion: { text: 'Eine Rückgabe ergibt genau eine Buchung', expected: '1 Buchung', actual: '2 Buchungen', passed: false } },
  { id: 'V-103', title: 'Tablet, Abbruch beim Senden', lanes: [H, T, S], source: src('Testlauf 41, Protokoll V-103', '2027-01-07'), steps: [
    step(1, '10:20:40', T, S, 'Rückgabe gesendet', 'Anfrage r-5, Stichsäge 1'),
    step(2, '10:20:41', S, null, 'Buchung gespeichert', 'Buchung 5505, Stichsäge 1 zurück', 'w'),
    step(3, '10:20:41', S, T, 'Antwort geht verloren', 'Verbindung bricht ab', 'fl'),
    step(4, '10:20:51', T, S, 'Nach 10 Sekunden neu versucht', 'Anfrage r-6, neue Nummer'),
    step(5, '10:20:52', S, null, 'Zweite Buchung gespeichert', 'Buchung 5506, Stichsäge 1 zurück', 'wf'),
  ], assertion: { text: 'Eine Rückgabe ergibt genau eine Buchung', expected: '1 Buchung', actual: '2 Buchungen', passed: false } },
  { id: 'V-118', title: 'Tablet, Abbruch beim Senden, mit Teil-Fix', lanes: [H, T, S], source: src('Testlauf 44, Protokoll V-118', '2027-01-08'), steps: [
    step(1, '15:31:02', T, S, 'Rückgabe gesendet', 'Anfrage r-7 mit Vorgangsnummer k-20, Stichsäge 1'),
    step(2, '15:31:03', S, null, 'Buchung gespeichert', 'Buchung 5561, Vorgang k-20', 'w'),
    step(3, '15:31:03', S, T, 'Antwort geht verloren', 'Verbindung bricht ab', 'fl'),
    step(4, '15:31:09', T, null, 'App neu gestartet', 'Vorgangsnummer k-20 ist nicht mehr im Speicher', 'f'),
    step(5, '15:31:14', T, S, 'Rückgabe neu gesendet', 'Anfrage r-8 mit neuer Vorgangsnummer k-21'),
    step(6, '15:31:15', S, null, 'Zweite Buchung gespeichert', 'Buchung 5562, Vorgang k-21', 'wf'),
  ], assertion: { text: 'Eine Rückgabe ergibt genau eine Buchung', expected: '1 Buchung', actual: '2 Buchungen', passed: false } },
]
const OK = 'Netz stabil', OFF = 'Offline, dann WLAN', CUT = 'Abbruch beim Senden'
export const evidence: Evidence = {
  revision: 2, traces,
  runs: [
    { id: 'L-41', label: 'Vor dem Teil-Fix', build: 'Build 212', source: src('Testlauf 41', '2027-01-07'), cells: [
      { device: H, network: OK, result: 'pass', trace: null }, { device: H, network: OFF, result: 'fail', trace: 'V-101' }, { device: H, network: CUT, result: 'fail', trace: 'V-102' },
      { device: T, network: OK, result: 'pass', trace: null }, { device: T, network: OFF, result: 'pass', trace: null }, { device: T, network: CUT, result: 'fail', trace: 'V-103' } ] },
    { id: 'L-44', label: 'Mit Teil-Fix', build: 'Build 215', source: src('Testlauf 44', '2027-01-08'), cells: [
      { device: H, network: OK, result: 'pass', trace: null }, { device: H, network: OFF, result: 'pass', trace: null }, { device: H, network: CUT, result: 'pass', trace: null },
      { device: T, network: OK, result: 'pass', trace: null }, { device: T, network: OFF, result: 'not-run', trace: null }, { device: T, network: CUT, result: 'fail', trace: 'V-118' } ] },
  ],
  defects: [{ id: 'F-7', title: 'Rückgabe wird zweimal gebucht', status: 'open', task: 'fix', before: 'L-41', after: 'L-44', source: src('Fehlerliste, Eintrag F-7', '2027-01-07'), findings: [
    { id: 'b1', kind: 'observed', text: 'Der Server speichert für eine Rückgabe zwei Buchungen.', traces: ['V-101', 'V-102', 'V-103', 'V-118'], source: src('Testläufe 41 und 44', '2027-01-08') },
    { id: 'b2', kind: 'observed', text: 'Vor dem Teil-Fix hatte jeder neue Versuch eine neue Nummer.', traces: ['V-101', 'V-102', 'V-103'], source: src('Testlauf 41', '2027-01-07') },
    { id: 'b3', kind: 'observed', text: 'Mit Teil-Fix bleibt der Fehler auf dem Tablet, wenn die App nach dem Abbruch neu startet.', traces: ['V-118'], source: src('Testlauf 44', '2027-01-08') },
    { id: 'v1', kind: 'suspected', text: 'Die Vorgangsnummer liegt auf dem Tablet nur im Arbeitsspeicher und geht beim Neustart verloren.', traces: ['V-118'], source: src('Notiz von Lea', '2027-01-08') },
  ] }],
}
export const leihregal: Seed = {
  id: 'leihregal', name: 'Leihregal', today: '2027-01-11', evidence,
  starters: ['Schaffen wir den Pilot am Freitag?', 'Warum bucht die Rückgabe zweimal?'],
  plan: {
    tasks: [
      { id: 'fix', name: 'Offline-Rückgabe reparieren', who: 'Lea', start: '2027-01-11', days: 2, after: [], scope: 'release', loss: 'Ohne Netz kann im Pilot niemand etwas zurückgeben.', source: PLANNING },
      { id: 'tests', name: 'Sync-Tests auf zwei Geräten', who: 'Lea', start: '2027-01-13', days: 1, after: ['fix'], scope: 'release', loss: 'Die Rückgabe ohne Netz bleibt ungeprüft und deshalb ausgeschaltet.', source: PLANNING },
      { id: 'help', name: 'Hilfetexte', who: 'Jonas', start: '2027-01-11', days: 2, after: [], scope: 'release', loss: null, source: PLANNING },
      { id: 'check', name: 'Freigabeprüfung', who: 'Mira', start: '2027-01-14', days: 1, after: ['tests', 'help'], scope: 'release', loss: null, source: PLANNING },
      { id: 'stats', name: 'Statistikseite', who: 'Lea', start: '2027-01-14', days: 2, after: [], scope: 'release', loss: 'Die Gruppe sieht vorerst nicht, was oft ausgeliehen wird.', source: src('Wunschliste', '2027-01-06') },
    ],
    milestone: { name: 'Pilot', date: '2027-01-15', needs: ['check'], source: src('Absprache mit der Nachbarschaftsgruppe', '2027-01-06') },
    availability: [],
  },
}
export const empty = (today: string): Seed => ({ id: 'leer', name: 'Neues Projekt', today, starters: [], evidence: { revision: 0, defects: [], traces: [], runs: [] }, plan: { tasks: [], milestone: null, availability: [] } })

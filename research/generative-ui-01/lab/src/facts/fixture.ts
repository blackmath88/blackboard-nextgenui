/**
 * Synthetic facts: one fictional project, used by every specimen.
 *
 * "Kursplattform 2027" is invented. No real institution, vendor, person or
 * measurement is represented. Every specimen binds to this single document,
 * so two compositions can be compared knowing the facts did not change —
 * `factsDigest` (see digest.ts) is printed beside each specimen to prove it.
 */

export const facts = {
  project: {
    id: 'kp27',
    name: 'Kursplattform 2027',
    goal: 'Die Lehrplattform des Departements bis zum Herbstsemester 2027 ablösen, ohne ein Semester zu unterbrechen.',
    sponsor: 'Departementsleitung',
    startWeek: 0,
    deadlineWeek: 36,
    budget: 620000,
    currency: 'CHF',
  },

  options: [
    { id: 'opt.hosted', label: 'Gehostete Suite', short: 'Suite', summary: 'Fertige Plattform beim Anbieter, wenig eigener Betrieb.', setup: 140000, perYear: 96000, perUser: 21, migrationWeeks: 14, lockIn: 'hoch' },
    { id: 'opt.open', label: 'Offene Plattform, selbst betrieben', short: 'Offen', summary: 'Open-Source-Kern auf eigener Infrastruktur, volle Kontrolle.', setup: 210000, perYear: 64000, perUser: 6, migrationWeeks: 22, lockIn: 'tief' },
    { id: 'opt.hybrid', label: 'Offener Kern, betreuter Betrieb', short: 'Hybrid', summary: 'Open-Source-Kern, Betrieb durch einen Partner mit Ausstiegsklausel.', setup: 175000, perYear: 82000, perUser: 11, migrationWeeks: 18, lockIn: 'mittel' },
  ],

  criteria: [
    { id: 'crit.didactics', label: 'Didaktische Passung', weight: 5, note: 'Prüfungsformate, Gruppenarbeit, Feedback' },
    { id: 'crit.privacy', label: 'Datenschutz und Datenhoheit', weight: 4, note: 'Speicherort, Auftragsbearbeitung' },
    { id: 'crit.effort', label: 'Migrationsaufwand', weight: 3, note: '5 = geringer Aufwand' },
    { id: 'crit.cost', label: 'Kosten über fünf Jahre', weight: 3, note: '5 = günstig' },
    { id: 'crit.exit', label: 'Ausstiegsfähigkeit', weight: 2, note: 'Export, offene Formate' },
    { id: 'crit.ops', label: 'Betriebslast für das Team', weight: 3, note: '5 = geringe Last' },
  ],

  /** scores[optionId][criterionId] on 0–5 */
  scores: {
    'opt.hosted': { 'crit.didactics': 3, 'crit.privacy': 2, 'crit.effort': 5, 'crit.cost': 3, 'crit.exit': 1, 'crit.ops': 5 },
    'opt.open': { 'crit.didactics': 5, 'crit.privacy': 5, 'crit.effort': 2, 'crit.cost': 4, 'crit.exit': 5, 'crit.ops': 1 },
    'opt.hybrid': { 'crit.didactics': 4, 'crit.privacy': 4, 'crit.effort': 3, 'crit.cost': 3, 'crit.exit': 4, 'crit.ops': 4 },
  },

  teams: [
    { id: 'team.didactics', label: 'Hochschuldidaktik' },
    { id: 'team.it', label: 'IT-Betrieb' },
    { id: 'team.legal', label: 'Recht und Datenschutz' },
    { id: 'team.faculty', label: 'Lehrende' },
  ],

  /** Work packages. `duration` in weeks; `deps` must finish first. */
  tasks: [
    { id: 't.req', label: 'Anforderungen mit Lehrenden klären', team: 'team.didactics', duration: 4, deps: [], status: 'done', phase: 'Klären' },
    { id: 't.dpia', label: 'Datenschutz-Folgenabschätzung', team: 'team.legal', duration: 5, deps: ['t.req'], status: 'active', phase: 'Klären' },
    { id: 't.tender', label: 'Angebote einholen und vergleichen', team: 'team.it', duration: 6, deps: ['t.req'], status: 'active', phase: 'Klären' },
    { id: 't.decide', label: 'Variantenentscheid', team: 'team.didactics', duration: 1, deps: ['t.dpia', 't.tender'], status: 'open', phase: 'Entscheiden' },
    { id: 't.contract', label: 'Vertrag und Auftragsbearbeitung', team: 'team.legal', duration: 4, deps: ['t.decide'], status: 'open', phase: 'Entscheiden' },
    { id: 't.infra', label: 'Umgebung aufbauen', team: 'team.it', duration: 5, deps: ['t.contract'], status: 'open', phase: 'Bauen' },
    { id: 't.sso', label: 'Anmeldung und Rollen anbinden', team: 'team.it', duration: 3, deps: ['t.infra'], status: 'open', phase: 'Bauen' },
    { id: 't.pilot', label: 'Pilot mit drei Kursen', team: 'team.faculty', duration: 6, deps: ['t.sso'], status: 'open', phase: 'Erproben' },
    { id: 't.content', label: 'Kursinhalte migrieren', team: 'team.didactics', duration: 8, deps: ['t.sso'], status: 'open', phase: 'Erproben' },
    { id: 't.training', label: 'Schulung der Lehrenden', team: 'team.didactics', duration: 4, deps: ['t.pilot'], status: 'open', phase: 'Einführen' },
    { id: 't.exams', label: 'Prüfungsabläufe abnehmen', team: 'team.faculty', duration: 3, deps: ['t.pilot', 't.content'], status: 'open', phase: 'Einführen' },
    { id: 't.golive', label: 'Umstellung zum Semesterstart', team: 'team.it', duration: 1, deps: ['t.training', 't.exams'], status: 'open', phase: 'Einführen' },
  ],

  risks: [
    { id: 'risk.dpia', label: 'Folgenabschätzung verlangt Nachbesserungen', likelihood: 3, impact: 4, tasks: ['t.dpia', 't.contract'], mitigation: 'Datenschutz früh in die Angebotsgespräche holen.', owner: 'team.legal' },
    { id: 'risk.exam', label: 'Prüfungsformate lassen sich nicht abbilden', likelihood: 2, impact: 5, tasks: ['t.pilot', 't.exams'], mitigation: 'Zwei Prüfungsformate im Pilot zwingend durchspielen.', owner: 'team.faculty' },
    { id: 'risk.content', label: 'Altinhalte sind uneinheitlich strukturiert', likelihood: 4, impact: 3, tasks: ['t.content'], mitigation: 'Stichprobe von 20 Kursen vor der Planung prüfen.', owner: 'team.didactics' },
    { id: 'risk.staff', label: 'Ausfall im IT-Betrieb während des Aufbaus', likelihood: 2, impact: 3, tasks: ['t.infra', 't.sso'], mitigation: 'Stellvertretung und Betriebsdokumentation vereinbaren.', owner: 'team.it' },
    { id: 'risk.adoption', label: 'Lehrende nutzen die Plattform nur als Ablage', likelihood: 3, impact: 3, tasks: ['t.training'], mitigation: 'Schulung an konkreten Kursbeispielen statt an Funktionen.', owner: 'team.didactics' },
  ],

  sources: [
    { id: 'src.survey', title: 'Befragung der Lehrenden, Frühjahr 2026', origin: 'Synthetische Befragung, n = 84', year: 2026, kind: 'Befragung', reliability: 4, excerpt: '61 von 84 Befragten nennen Gruppenarbeit und Peer-Feedback als wichtigste fehlende Funktion.' },
    { id: 'src.logs', title: 'Nutzungsauswertung der bestehenden Plattform', origin: 'Synthetische Logdaten, zwei Semester', year: 2026, kind: 'Messung', reliability: 5, excerpt: '72 % der Kurse verwenden ausschliesslich Dateiablage und Ankündigungen.' },
    { id: 'src.legal', title: 'Vorabklärung Datenschutz', origin: 'Synthetisches Memo, Recht und Datenschutz', year: 2026, kind: 'Gutachten', reliability: 4, excerpt: 'Eine Bearbeitung ausserhalb der Schweiz ist möglich, verlangt aber zusätzliche Garantien und eine Folgenabschätzung.' },
    { id: 'src.offers', title: 'Richtofferten dreier Anbieter', origin: 'Synthetische Offerten', year: 2026, kind: 'Offerte', reliability: 3, excerpt: 'Die Preise pro Person schwanken je nach Mindestlaufzeit um bis zu 30 %.' },
    { id: 'src.peer', title: 'Erfahrungsbericht einer Nachbarfakultät', origin: 'Synthetisches Gespräch', year: 2025, kind: 'Erfahrungsbericht', reliability: 2, excerpt: 'Die Migration der Inhalte dauerte doppelt so lange wie geplant, weil Kurse sehr unterschiedlich aufgebaut waren.' },
    { id: 'src.pilot', title: 'Mini-Pilot mit zwei Seminaren', origin: 'Synthetische Beobachtung, sechs Wochen', year: 2026, kind: 'Pilot', reliability: 3, excerpt: 'Peer-Feedback wurde in beiden Seminaren genutzt; die Einrichtung brauchte je rund drei Stunden Begleitung.' },
  ],

  /** Findings carry the claim, its support and what it speaks for or against. */
  findings: [
    { id: 'f.groupwork', claim: 'Gruppenarbeit und Peer-Feedback sind der grösste ungedeckte Bedarf.', theme: 'Didaktik', strength: 4, sources: ['src.survey', 'src.pilot'], favours: ['opt.open', 'opt.hybrid'], against: [], status: 'gestützt' },
    { id: 'f.fileonly', claim: 'Die Mehrheit der Kurse nutzt heute nur Dateiablage.', theme: 'Nutzung', strength: 5, sources: ['src.logs'], favours: ['opt.hosted'], against: [], status: 'gestützt' },
    { id: 'f.abroad', claim: 'Bearbeitung im Ausland ist zulässig, aber mit Auflagen verbunden.', theme: 'Datenschutz', strength: 4, sources: ['src.legal'], favours: ['opt.open', 'opt.hybrid'], against: ['opt.hosted'], status: 'gestützt' },
    { id: 'f.price', claim: 'Die Kosten pro Person sind verhandelbar und noch nicht belastbar.', theme: 'Kosten', strength: 2, sources: ['src.offers'], favours: [], against: [], status: 'offen' },
    { id: 'f.migration', claim: 'Der Migrationsaufwand wird regelmässig unterschätzt.', theme: 'Aufwand', strength: 2, sources: ['src.peer'], favours: ['opt.hosted'], against: ['opt.open'], status: 'schwach' },
    { id: 'f.support', claim: 'Neue Formate brauchen Begleitung, nicht nur Funktionen.', theme: 'Didaktik', strength: 3, sources: ['src.pilot', 'src.survey'], favours: [], against: [], status: 'gestützt' },
    { id: 'f.conflict', claim: 'Lehrende wünschen neue Formate, nutzen aber heute kaum vorhandene.', theme: 'Nutzung', strength: 3, sources: ['src.survey', 'src.logs'], favours: [], against: [], status: 'widersprüchlich' },
  ],

  decisions: [
    { id: 'dec.variant', question: 'Welche Variante wird umgesetzt?', status: 'offen', due: 11, options: ['opt.hosted', 'opt.open', 'opt.hybrid'], owner: 'Departementsleitung' },
    { id: 'dec.pilot', question: 'Welche drei Kurse bilden den Piloten?', status: 'offen', due: 20, options: [], owner: 'Hochschuldidaktik' },
    { id: 'dec.archive', question: 'Werden Altkurse migriert oder archiviert?', status: 'entschieden', due: 6, options: [], owner: 'Hochschuldidaktik', outcome: 'Kurse der letzten vier Semester werden migriert, ältere archiviert.' },
  ],

  /** Human-owned planning numbers. Compositions bind controls to these defaults. */
  assumptions: [
    { id: 'a.users', label: 'Aktive Personen', value: 3200, min: 1500, max: 6000, step: 100, unit: 'Personen' },
    { id: 'a.years', label: 'Betrachtungszeitraum', value: 5, min: 2, max: 8, step: 1, unit: 'Jahre' },
    { id: 'a.rate', label: 'Interner Stundensatz', value: 110, min: 80, max: 160, step: 5, unit: 'CHF' },
    { id: 'a.opsHours', label: 'Eigene Betriebsstunden pro Woche', value: 12, min: 0, max: 40, step: 1, unit: 'Std.' },
  ],

  /** How a retrieval-augmented answer is produced — used by the technical explanation specimen. */
  explain: {
    title: 'Wie eine Antwort mit Quellen entsteht',
    stages: [
      { id: 'st.ask', label: 'Frage', body: 'Die Frage wird so gelesen, wie sie gestellt ist. Unklare Begriffe bleiben vorerst unklar.', inTokens: 18, outTokens: 18, risk: 'Mehrdeutigkeit bleibt unbemerkt.' },
      { id: 'st.retrieve', label: 'Suche', body: 'Aus den hinterlegten Dokumenten werden die Abschnitte geholt, die der Frage am ähnlichsten sind.', inTokens: 18, outTokens: 2400, risk: 'Ähnlich ist nicht dasselbe wie einschlägig.' },
      { id: 'st.rank', label: 'Auswahl', body: 'Die Abschnitte werden nach Passung geordnet; nur die besten kommen in die Antwort.', inTokens: 2400, outTokens: 900, risk: 'Ein Gegenbeleg kann knapp herausfallen.' },
      { id: 'st.compose', label: 'Antwort', body: 'Das Modell formuliert eine Antwort und verweist auf die verwendeten Abschnitte.', inTokens: 918, outTokens: 260, risk: 'Eine Aussage kann über ihre Quelle hinausgehen.' },
      { id: 'st.check', label: 'Prüfung', body: 'Jede Aussage wird mit ihrer Quelle abgeglichen. Was nicht gedeckt ist, wird markiert.', inTokens: 1160, outTokens: 40, risk: 'Die Prüfung sieht nur, was gefunden wurde.' },
    ],
  },
} as const

export type Facts = typeof facts

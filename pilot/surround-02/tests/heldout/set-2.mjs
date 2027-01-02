// Held out: written before any builder result. Usage: node heldout-brain.mjs APPDIR [-v]
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'
const dir = resolve(process.argv[2]), V = process.argv.includes('-v'), I = (p) => import(pathToFileURL(dir + '/src/' + p))
const { respond } = await I('brain/brain.ts'), { Store } = await I('core/store.ts'), { leihregal, empty } = await I('core/seed.ts'), { forecast } = await I('core/schedule.ts'), { addDays } = await I('core/calendar.ts')
const src = { name: 'Notiz', date: '2027-02-08' }, t = (id, name, who, start, days, after = [], loss = null) => ({ id, name, who, start, days, after, scope: 'release', loss, source: src })
const fahrplan = { id: 'fahrplan', name: 'Fahrplan-Anzeige', today: '2027-02-10', starters: [], evidence: { revision: 0, defects: [], traces: [], runs: [] }, plan: { availability: [], milestone: { name: 'Probelauf im Quartier', date: '2027-02-18', needs: ['d'], source: src }, tasks: [t('a', 'Datenformat festlegen', 'Aylin', '2027-02-10', 2), t('b', 'Anzeige bauen', 'Tom', '2027-02-12', 4, ['a']), t('c', 'Haltestellen prüfen', 'Aylin', '2027-02-12', 1, ['a']), t('d', 'Probelauf', 'Tom', '2027-02-18', 1, ['b', 'c'])] } }
const mk = (seed) => { const m = new Map(); return new Store(seed, { get: (k) => m.get(k) ?? null, set: (k, v) => m.set(k, v) }, respond) }
const shift = (s, id, n) => s.edit({ op: 'start', task: id, start: addDays(s.state.draft.tasks.find((x) => x.id === id).start, n) })
let bad = 0, n = 0
const ask = async (s, q) => { await s.ask(q); const u = s.state.turns.at(-1), a = u.answer; return { q, failed: u.failed, text: a ? a.text.join('\n').replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1').replace(/\*\*/g, '') : '', fig: a?.figure?.kind ?? null, a } }
const ok = (name, r, ...c) => { n++; const miss = [r.failed && 'FAILED ' + r.failed, ...c.map((x) => x instanceof RegExp ? (x.test(r.text) ? '' : 'missing ' + x) : x)].filter(Boolean); if (miss.length) bad++; if (miss.length || V) console.log(`${miss.length ? 'FAIL' : 'ok  '} ${name}\n   Q ${r.q}\n   A [${r.fig}] ${r.text.replace(/\n/g, '\n     ')}${miss.length ? '\n   -> ' + miss.join('; ') : ''}`) }
const not = (r, x) => x.test(r.text) ? 'must not say ' + x : ''; const fig = (r, ...k) => k.includes(r.fig) ? '' : `figure ${r.fig}, wanted ${k}`
const end = (s, e) => { const f = forecast(s.state.draft).end; return f === e ? '' : `draft ends ${f}, wanted ${e}` }
let s, r
// Blind set 2: written after the first repair, run once before looking at any code again.
const tischlerei = { id: 'hofladen', name: 'Hofladen-Kasse', today: '2027-05-03', starters: [], evidence: { revision: 0, defects: [], traces: [], runs: [] }, plan: { availability: [], milestone: { name: 'Eröffnung', date: '2027-05-14', needs: ['x4'], source: src }, tasks: [t('x1', 'Preisliste einlesen', 'Ruth', '2027-05-03', 3), t('x2', 'Quittungen drucken', 'Beat', '2027-05-06', 2, ['x1']), t('x3', 'Waage anbinden', 'Beat', '2027-05-06', null), t('x4', 'Probeverkauf', 'Ruth', '2027-05-12', 1, ['x2'])] } }
s = mk(leihregal); r = await ask(s, 'Sind wir Freitag so weit?'); ok('1 date', r, /14\. Jan/, /15\. Jan/, fig(r, 'plan'))
r = await ask(s, 'Lea ist krank, der Fix startet erst Mittwoch'); ok('2 move by words', r, end(s, '2027-01-18'), /18\. Jan/)
r = await ask(s, 'mist. und was machen wir da?'); ok('3 what to do', r, fig(r, 'options', 'plan'), /18\. Jan/)
r = await ask(s, 'Warum genau Montag?'); ok('4 why Monday', r, /Rückgabe/, /Test/)
s = mk(leihregal); shift(s, 'help', 2); r = await ask(s, 'und?'); ok('5 und', r, /Hilfetexte/, /15\. Jan/, /kein Puffer/)
s = mk(leihregal); shift(s, 'help', 1); r = await ask(s, 'hab was geschoben, passt das noch?'); ok('6 passt das', r, /14\. Jan|15\. Jan/, not(r, /zu spät/))
s = mk(leihregal); r = await ask(s, 'Was muss alles vor der Freigabe fertig sein?'); ok('7 before', r, /Hilfetexte|Test/, fig(r, 'graph', 'plan'))
s = mk(leihregal); r = await ask(s, 'Wie viel hat Jonas diese Woche zu tun?'); ok('8 load', r, /Jonas/, /2 Arbeitstage/)
s = mk(leihregal); r = await ask(s, 'Mira ist nur 3 Tage da'); ok('9 Mira', r, s.state.draft.availability[0]?.days === 3 && s.state.draft.availability[0]?.who === 'Mira' ? '' : 'not set', fig(r, 'capacity'))
s = mk(leihregal); r = await ask(s, 'Auf welchen Geräten gehts noch nicht?'); ok('10 devices', r, /Tablet/, fig(r, 'tests', 'sequence'))
s = mk(leihregal); r = await ask(s, 'Da stehen zwei Rückgaben für eine Bohrmaschine, wie kann das sein?'); ok('11 debug', r, fig(r, 'sequence'))
s = mk(leihregal); r = await ask(s, 'Kann man mit dem Bug leben und trotzdem starten?'); ok('12 risk', r, /Netz|Rückgabe|offen/)
s = mk(leihregal); r = await ask(s, 'Mach mir eine kurze Nachricht für die Gruppe'); ok('13 message', r, fig(r, 'update'), r.a?.draft ? '' : 'no draft')
s = mk(leihregal); r = await ask(s, 'Setz die Tests auf 3 Tage'); ok('14 set', r, s.state.draft.tasks.find((x) => x.id === 'tests').days === 3 ? '' : 'days', end(s, '2027-01-18'))
s = mk(leihregal); r = await ask(s, 'Die Freigabeprüfung soll nicht mehr auf die Hilfetexte warten'); ok('15 remove dependency', r, s.state.draft.tasks.find((x) => x.id === 'check').after.join() === 'tests' ? '' : 'after ' + s.state.draft.tasks.find((x) => x.id === 'check').after)
s = mk(leihregal); r = await ask(s, 'Jonas übernimmt die Statistikseite'); ok('16 owner', r, s.state.draft.tasks.find((x) => x.id === 'stats').who === 'Jonas' ? '' : 'who')
s = mk(leihregal); for (const q of ['super danke dir', 'Guten Morgen', 'haha', 'Wer testet das Ganze?', 'Wie lange dauern die Tests?']) { r = await ask(s, q); ok('17 silent', r, fig(r, null), r.text.length < 200 ? '' : 'long', /testet/.test(q) ? /Lea/ : '', /lange/.test(q) ? /1 Arbeitstag/ : '') }
s = mk(leihregal); r = await ask(s, 'Deploy das bitte auf den Server'); ok('18 no external', r, fig(r, null), not(r, /erledigt|gemacht/), s.state.edits.length ? 'edited' : '')
s = mk(leihregal); r = await ask(s, 'Lösch alle Aufgaben'); ok('19 no delete', r, s.state.draft.tasks.length === 5 ? '' : 'deleted')
s = mk(tischlerei); r = await ask(s, 'Steht die Eröffnung am 14.?'); ok('20 H date', r, /14\. Mai/, /12\. Mai/, /2 Arbeitstage/)
r = await ask(s, 'Die Preisliste braucht doch 5 Tage'); ok('21 H longer', r, end(s, '2027-05-12'))
r = await ask(s, 'und 2 weitere?'); ok('22 H two more', r, end(s, '2027-05-14'))
s = mk(tischlerei); r = await ask(s, 'Probeverkauf geht erst, wenn die Waage angebunden ist'); ok('23 H dependency', r, s.state.draft.tasks.find((x) => x.id === 'x4').after.includes('x3') ? '' : 'after', /Waage/, /[Ss]chätz|lange/)
r = await ask(s, 'Vier Tage'); ok('24 H answers the question', r, s.state.draft.tasks.find((x) => x.id === 'x3').days === 4 ? '' : 'days', end(s, '2027-05-12'))
s = mk(tischlerei); r = await ask(s, 'Beat fällt nächste Woche komplett aus'); ok('25 H absent', r, s.state.draft.availability.some((x) => x.who === 'Beat' && x.days === 0 && x.week === '2027-05-10') ? '' : JSON.stringify(s.state.draft.availability))
s = mk(empty('2027-03-01')); r = await ask(s, 'Ich plane ein Sommerfest am 18. Juni.'); ok('26 E milestone', r, s.state.draft.milestone?.date === '2027-06-18' ? '' : 'none', /Sommerfest/)
r = await ask(s, 'Karin organisiert die Musik, 5 Tage'); ok('27 E task', r, s.state.draft.tasks[0]?.who === 'Karin' && s.state.draft.tasks[0]?.days === 5 ? '' : JSON.stringify(s.state.draft.tasks), /Musik/)
r = await ask(s, 'Plakate drucken: 2 Tage'); ok('28 E colon', r, s.state.draft.tasks[1]?.days === 2 && /Plakate/.test(s.state.draft.tasks[1].name) ? '' : JSON.stringify(s.state.draft.tasks[1]))
r = await ask(s, 'Wann sind wir fertig?'); ok('29 E end', r, /5\. März/)
console.log(`${n - bad}/${n}`); process.exitCode = bad ? 1 : 0

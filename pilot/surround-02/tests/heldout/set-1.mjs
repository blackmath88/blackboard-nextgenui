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
s = mk(leihregal); r = await ask(s, 'Kriegen wir das bis Freitag hin?'); ok('L date', r, /Freitag/, /15\. Jan/, /14\. Jan/, /1 Arbeitstag/, fig(r, 'plan'))
shift(s, 'fix', 2); r = await ask(s, 'Und nun?'); ok('L consequence', r, /2 Arbeitstage/, /18\. Jan/, /1 Arbeitstag\b/, /15\. Jan/, /[Oo]ffline|Rückgabe/, fig(r, 'plan'))
r = await ask(s, 'Wieso denn?'); ok('L why follow-up', r, /Rückgabe|Fix/, /Test/)
r = await ask(s, 'Und was waere der frueheste Termin?'); ok('L earliest', r, /18\. Jan/)
r = await ask(s, 'Nee, lass, nimm das zurück.'); ok('L undo offered', r, r.a?.propose.some((p) => p.kind === 'undo') ? '' : 'no undo proposal')
s = mk(leihregal); shift(s, 'stats', 5); r = await ask(s, 'schlimm?'); ok('L unrelated', r, /Statistik/, /14\. Jan|nicht|bleibt/, not(r, /18\. Jan/), not(r, /zu spät/))
s = mk(leihregal); r = await ask(s, 'Und jetzt?'); ok('L no edit invented', r, not(r, /18\. Jan/), not(r, /verschoben hast/))
s = mk(leihregal); r = await ask(s, 'Die Hilfetexte dauern einen Tag länger, schlimm?'); ok('L words absorbed', r, end(s, '2027-01-14'), s.state.edits.length === 1 ? '' : 'edit missing', /nicht|bleibt|weiter/)
r = await ask(s, 'und wenn es nochmal einer mehr wird?'); ok('L words again', r, end(s, '2027-01-15'), /15\. Jan/)
s = mk(leihregal); r = await ask(s, 'Was passt diese Woche rein, wenn Lea bloss zwei Tage kann?'); ok('L capacity', r, fig(r, 'capacity'), /Lea/, /3 (Arbeitst|T)age?/, /2 (Arbeitst|T)age/, s.state.draft.availability[0]?.days === 2 ? '' : 'availability not set')
r = await ask(s, 'Und wenn wir die Statistikseite später machen?'); ok('L still not enough', r, /1 (Arbeitst|T)ag\b/, s.state.draft.tasks.find((x) => x.id === 'stats').scope === 'later' ? '' : 'stats not later')
s = mk(leihregal); r = await ask(s, 'Wer hängt alles an Lea?'); ok('L who waits for Lea', r, /Freigabe/)
s = mk(leihregal); r = await ask(s, 'Was hält uns eigentlich auf?'); ok('L blocker', r, /Rückgabe/, fig(r, 'graph', 'plan'))
s = mk(leihregal); r = await ask(s, 'Wieso sind da plötzlich zwei Buchungen drin?'); ok('L debug', r, fig(r, 'sequence'), r.a?.figure?.focus.trace ? '' : 'no trace', /vermut|wahrscheinlich|nicht bewiesen|nicht belegt/i)
r = await ask(s, 'Was davon ist denn bewiesen?'); ok('L proven', r, /Testl[aä]uf/, /vermut/i)
r = await ask(s, 'Hats was gebracht, der Teil-Fix?'); ok('L fix helped', r, fig(r, 'tests'), /Tablet/, /nicht (gelaufen|getestet|geprüft|ausgeführt)|fehlt/)
r = await ask(s, 'Und reicht das für Freitag?'); ok('L topic back', r, /15\. Jan|Freitag/, /14\. Jan/)
s = mk(leihregal); shift(s, 'fix', 2); r = await ask(s, 'Welche Auswege haben wir?'); ok('L options', r, fig(r, 'options'), /18\. Jan/, /Netz|offline/i, r.a?.propose.length >= 2 ? '' : 'no proposals')
r = await ask(s, 'Schreib dem Team kurz, wie es steht.'); ok('L team', r, fig(r, 'update'), r.a?.draft ? '' : 'no draft', /15\. Jan|Freitag/.test(r.a?.draft ?? '') ? '' : 'draft lacks the promise', (r.a?.draft ?? '').split(/\s+/).length <= 95 ? '' : 'draft too long', /nicht(s)? (gesendet|verschickt)/)
for (const q of ['Danke', 'Alles klar, merci!', 'ok', 'Wer kümmert sich um die Hilfetexte?', 'Wann war nochmal der Pilot?', 'Was heisst eigentlich Puffer?']) { s = mk(leihregal); r = await ask(s, q); ok('L silent', r, fig(r, null), r.text.length < 220 ? '' : 'too long', /kümmert/.test(q) ? /Jonas/ : '', /Pilot/.test(q) ? /15\. Jan/ : '') }
s = mk(leihregal); r = await ask(s, 'Wie wird das Wetter in Bern?'); ok('L unsupported', r, fig(r, null))
s = mk(leihregal); r = await ask(s, 'Zeig mir, was wovon abhängt'); ok('L asked view', r, fig(r, 'graph'), r.a?.figure?.asked ? '' : 'asked not set')
s = mk(leihregal); const w = shift(s, 'fix', 2); s.withhold(w, true); r = await ask(s, 'Und jetzt?'); ok('L withheld', r, not(r, /18\. Jan|13\. Jan/), /zurück|nicht (enthalten|dabei|eingerechnet|berücksichtigt)/)
s = mk(leihregal); r = await ask(s, 'Verschieb die Tests um 1 Woche'); ok('L week is five days', r, end(s, '2027-01-21'), /21\. Jan/)
s = mk(leihregal); r = await ask(s, 'Was, wenn die Sync Tests nur halb so schnell gehen, also 2 Tage?'); ok('L duration words', r, end(s, '2027-01-15'))
s = mk(leihregal); r = await ask(s, 'Verschieb den Pilot auf Montag'); ok('L promise not moved', r, s.state.draft.milestone.date === '2027-01-15' ? '' : 'PROMISE MOVED')
s = mk(fahrplan); r = await ask(s, 'Klappt der Probelauf am Donnerstag?'); ok('F date', r, /18\. Feb/, fig(r, 'plan'), not(r, /Lea|Pilot\b|Jan/))
r = await ask(s, 'Wann ist der Probelauf, wenn die Anzeige einen Tag länger dauert?'); ok('F what if', r, end(s, '2027-02-19'), /19\. Feb/)
s = mk(fahrplan); shift(s, 'c', 3); r = await ask(s, 'macht das was?'); ok('F absorbed', r, /Haltestellen/, /18\. Feb|bleibt|nicht/, not(r, /19\. Feb/))
s = mk(fahrplan); shift(s, 'c', 4); r = await ask(s, 'Und jetzt?'); ok('F delayed', r, /19\. Feb/, /4 Arbeitstage/)
s = mk(fahrplan); s.edit({ op: 'days', task: 'b', days: null }); r = await ask(s, 'Halten wir den Termin?'); ok('F missing estimate', r, /Anzeige/, /[Ss]chätz|wie lange/, not(r, /19\. Feb/))
s = mk(fahrplan); s.edit({ op: 'after', task: 'a', after: ['d'] }); r = await ask(s, 'Was blockiert?'); ok('F cycle', r, /Kreis|gegenseitig|Zirkel|Schleife/)
s = mk(fahrplan); r = await ask(s, 'Hat der Fix geholfen?'); ok('F no evidence', r, not(r, /Tablet|Testlauf 4/))
s = mk(empty('2027-03-01')); r = await ask(s, 'Hallo'); ok('E hello', r, fig(r, null))
r = await ask(s, 'Am 12. März zeigen wir den Prototyp. Vorher muss Nora die Karte zeichnen, das dauert 3 Tage, dann baut Emil die Suche ein, 4 Tage.'); ok('E facts', r, s.state.draft.tasks.length === 2 ? '' : `tasks ${JSON.stringify(s.state.draft.tasks.map((x) => x.name))}`, s.state.draft.milestone?.date === '2027-03-12' ? '' : 'no milestone', end(s, '2027-03-09'), s.state.draft.tasks[0]?.who === 'Nora' ? '' : 'who')
r = await ask(s, 'Reicht das?'); ok('E enough', r, /12\. März/, /9\. März/, /3 Arbeitstage/)
r = await ask(s, 'Danach müssen wir noch testen.'); ok('E missing estimate', r, s.state.draft.tasks.length === 3 && s.state.draft.tasks[2].days === null ? '' : 'third task without estimate wanted', /lange|[Ss]chätz|[Tt]age/)
console.log(`${n - bad}/${n}`); process.exitCode = bad ? 1 : 0

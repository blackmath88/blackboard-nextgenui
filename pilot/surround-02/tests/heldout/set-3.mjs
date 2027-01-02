// Conversations written by models that never saw this code. node set-3.mjs [APPDIR] [-v] [--set=4]
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const root = resolve(process.argv.slice(2).find((a) => !a.startsWith('-')) ?? '.'), verbose = process.argv.includes('-v')
const load = (p) => import(pathToFileURL(resolve(root, 'src', p)))
const { Store } = await load('core/store.ts'), { leihregal, empty } = await load('core/seed.ts'), { respond } = await load('brain/brain.ts'), { forecast } = await load('core/schedule.ts')
const source = { name: 'Vereinsrunde', date: '2027-04-02' }
const t = (id, name, who, start, days, after) => ({ id, name, who, start, days, after, scope: 'release', loss: null, source })
const umzug = { ...empty('2027-04-05'), id: 'umzug', name: 'Umzug', plan: { milestone: { name: 'Umschalten', date: '2027-04-14', needs: ['u5'], source }, availability: [], tasks: [
  t('u1', 'Inhalte sichten', 'Petra', '2027-04-05', 2, []), t('u2', 'Bilder verkleinern', 'Said', '2027-04-07', 3, ['u1']), t('u3', 'Formular nachbauen', 'Petra', '2027-04-07', 1, ['u1']),
  t('u4', 'Newsletter anmelden', 'Said', '2027-04-05', 1, []), t('u5', 'Probelesen', 'Petra', '2027-04-12', 1, ['u2', 'u3'])] } }
const hoffest = { ...empty('2027-05-03'), id: 'hoffest', name: 'Hoffest', plan: { milestone: { name: 'Einladung', date: '2027-05-13', needs: ['h6'], source: { ...source, date: '2027-04-30' } }, availability: [], tasks: [
  t('h1', 'Platz reservieren', 'Ruth', '2027-05-03', 1, []), t('h2', 'Plakat zeichnen', 'Emil', '2027-05-04', 4, ['h1']), t('h3', 'Anmeldeseite bauen', 'Noor', '2027-05-04', 3, ['h1']),
  t('h4', 'Zahlung einrichten', 'Noor', '2027-05-07', 2, ['h3']), t('h5', 'Musik anfragen', 'Ruth', '2027-05-05', 2, []), t('h6', 'Probelauf mit Nachbarn', 'Emil', '2027-05-11', 1, ['h2', 'h4'])] } }
const projects = { leihregal: [leihregal, 'check'], umzug: [umzug, 'u5'], hoffest: [hoffest, 'h6'] }
// Calendar check, written apart from the app.
const wd = (d, n) => { const x = new Date(d + 'T00:00Z'); while (n) { x.setUTCDate(x.getUTCDate() + Math.sign(n)); if (x.getUTCDay() % 6) n -= Math.sign(n) } return x.toISOString().slice(0, 10) }
const ends = (p) => { const e = {}; const go = (id) => { if (e[id]) return e[id]; const k = p.tasks.find((x) => x.id === id); let s = k.start; for (const a of k.after) { const n = wd(go(a), 1); if (n > s) s = n } return (e[id] = wd(s, k.days - 1)) }; return go }
let good = 0, turns = 0, turnsOk = 0, figs = 0
const cases = JSON.parse(readFileSync(new URL(`./set-${process.argv.find((a) => a.startsWith('--set='))?.slice(6) ?? 3}.json`, import.meta.url)))
for (const c of cases) {
  const mem = new Map(), s = new Store(projects[c.project][0], { get: (k) => mem.get(k) ?? null, set: (k, v) => mem.set(k, v) }, respond)
  for (const op of c.before) s.edit(op, 'hand')
  let all = true
  for (const q of c.turns) {
    await s.ask(q.q); turns++
    const a = s.state.turns.at(-1).answer, raw = (a?.text ?? []).join(' ').replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1'), text = raw.toLowerCase(), why = []
    const end = forecast(s.state.draft).end, last = projects[c.project][1]
    if (q.end && (q.end === 'open' ? end !== null : end !== q.end)) why.push(`end ${end}, wanted ${q.end}`)
    if (q.end !== 'open' && end !== ends(s.state.draft)(last)) why.push('calendar disagrees')
    for (const g of q.says) if (!g.some((x) => text.includes(x) || text.replaceAll('arbeitstag', 'tag').includes(x))) why.push(`missing ${g[0]}`)
    for (const n of q.never) if (n.length < 4 ? new RegExp(`(?<!\\p{L})${n}(?!\\p{L})`, 'u').test(text) : text.includes(n)) why.push(`says ${n}`)
    const kind = a?.figure?.kind ?? 'none'; if (q.figure.includes(kind)) figs++; else if (q.figure.join() === 'none') why.push(`opens ${kind}`)
    if (!why.length) turnsOk++; else all = false
    if (why.length || verbose) console.log(`${why.length ? 'FAIL' : 'ok  '} ${c.id}  ${q.q}\n      ${raw}\n      [${kind}] ${why.join('; ')}`)
  }
  if (all) good++
}
console.log(`${good}/${cases.length} conversations, ${turnsOk}/${turns} turns, view as expected ${figs}/${turns}`)

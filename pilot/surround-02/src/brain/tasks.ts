// Answers about one task, one person or the recorded runs: when, why then, what follows, who has what.
import { long, mondayOf, workdays } from '../core/calendar.ts'
import type { Answer, State } from '../core/journal.ts'
import type { Task } from '../core/model.ts'
import { capacity, downstream, forecast } from '../core/schedule.ts'
import { answer, figure, link, list, safe, task, taskFocus } from './planning.ts'
import { fold } from './read.ts'
import type { Intent } from './understand.ts'

const span = (from: string, to: string) => from === to ? `am ${long(from)}` : `von ${long(from)} bis ${long(to)}`

/** When a task runs, with a plain yes or no when a day or a length was asked about. */
export const taskCard = (s: State, i: Intent, t: Task): Answer => {
  const p = s.draft, f = forecast(p), b = f.bars.get(t.id), name = task(p,t.id), q = fold(i.raw)
  const view = figure(i,'plan',taskFocus(s,t.id))
  if (t.scope === 'later') return answer(`${name} ist für später eingeplant und hat deshalb keinen Termin.`,view)
  if (!b) return answer(t.days === null ? `Für ${name} fehlt eine Schätzung, deshalb gibt es noch kein Datum.` : `Für ${name} lässt sich noch kein Datum berechnen.`,view)
  let yes = ''
  if (i.date.kind === 'date') {
    const d = i.date.value
    const fits = /\bbis\b/.test(q) ? b.end <= d : /\b(?:start\w*|beginn\w*|fangt|anfang\w*|los|gleich|ab)\b/.test(q) ? b.start === d : b.start <= d && d <= b.end
    yes = fits ? 'Ja. ' : 'Nein. '
  } else if (/\bhalb\w*\b/.test(q) || i.quantity && i.quantity.unit !== 'calendar') {
    const n = i.quantity ? i.quantity.n * (i.quantity.unit === 'week' ? 5 : 1) : 0.5
    yes = n === t.days ? 'Ja. ' : 'Nein. '
  }
  const why = b.heldBy ? ` Vorher muss ${task(p,b.heldBy)} fertig sein.` : ''
  return answer(`${yes}${name} läuft nach Plan ${span(b.start,b.end)}, ${workdays(t.days!)}${t.who ? ` bei ${safe(t.who)}` : ''}.${why}`,view)
}
/** Why it starts then, and whether it could start sooner. */
export const startReason = (s: State, i: Intent, t: Task): Answer => {
  const p = s.draft, b = forecast(p).bars.get(t.id), name = task(p,t.id), no = /^(?:wieso|warum|weshalb)\b/.test(fold(i.raw)) ? '' : 'Nein. '
  const view = figure(i,'graph',taskFocus(s,t.id))
  if (!b) return answer(`Für ${name} lässt sich noch kein Beginn berechnen.`,view)
  const held = b.heldBy ? forecast(p).bars.get(b.heldBy) : undefined
  if (b.heldBy && held) return answer(`${no}${name} kann frühestens am ${long(b.start)} beginnen: Vorher muss ${task(p,b.heldBy)} fertig sein, und das ist am ${long(held.end)}.`,view)
  return answer(`${name} ist ab ${long(b.start)} eingeplant.${t.after.length ? '' : ' Darauf muss nichts warten, der Beginn ist nur so angesetzt.'} Du kannst den Balken im Zeitplan verschieben.`,view)
}
export const following = (s: State, i: Intent, t: Task): Answer => {
  const p = s.draft, f = forecast(p), next = p.tasks.filter(x => x.scope === 'release' && x.after.includes(t.id))
  const view = figure(i,'plan',taskFocus(s,next[0]?.id ?? t.id))
  if (!next.length) return answer(`Nach ${task(p,t.id)} wartet keine weitere Aufgabe.`,view)
  return answer(`Nach ${task(p,t.id)} kommt ${list(next.map(x => { const b = f.bars.get(x.id); return `${task(p,x.id)}${x.who ? ` bei ${safe(x.who)}` : ''}${b ? `, ${span(b.start,b.end)}` : ''}` }))}.`,view)
}
export const personCard = (s: State, i: Intent, who: string): Answer => {
  const p = s.draft, f = forecast(p), own = p.tasks.filter(t => t.who === who && t.scope === 'release')
  const view = figure(i,'capacity',{who,week:i.week})
  if (!own.length) return answer(`${safe(who)} hat in dieser Version keine Aufgabe.`,view)
  const sum = own.reduce((n,t) => n + (t.days ?? 0),0)
  return answer(`${safe(who)} hat ${workdays(sum)} Arbeit: ${list(own.map(t => { const b = f.bars.get(t.id); return `${task(p,t.id)}${b ? ` ${span(b.start,b.end)}` : ' (ohne Schätzung)'}` }))}.`,view)
}
/** Whole-plan totals, for "who has most" when no week was named. */
export const totals = (s: State, people: ReadonlyArray<string>): string => {
  const own = s.draft.tasks.filter(t => t.scope === 'release' && t.who && t.days)
  const who = [...new Set(own.map(t => t.who!))].filter(w => !people.length || people.includes(w))
  const sums = who.map(w => ({ w, n: own.filter(t => t.who === w).reduce((n,t) => n + t.days!,0) })).sort((a,b) => b.n - a.n)
  if (sums.length < 2) return ''
  return sums.every(x => x.n === sums[0]!.n) ? `Im ganzen Plan haben ${sums.length === 2 ? 'beide' : 'alle'} gleich viel: ${workdays(sums[0]!.n)}.` : `Im ganzen Plan: ${list(sums.map(x => `${safe(x.w)} ${workdays(x.n)}`))}.`
}
/** What follows for everybody who waits, when a task fails. */
export const fallout = (s: State, i: Intent, t: Task): Answer => {
  const p = s.draft, f = forecast(p), down = [...downstream(p,t.id)], m = p.milestone
  const hit = f.scope.has(t.id)
  return answer([`${down.length ? `An ${task(p,t.id)} ${down.length > 1 ? 'hängen' : 'hängt'} ${list(down.map(x => task(p,x)))}.` : `Auf ${task(p,t.id)} wartet keine weitere Aufgabe.`}${m ? hit ? ` Damit hängt auch «${safe(m.name)}» am ${long(m.date)} daran.` : ` «${safe(m.name)}» am ${long(m.date)} hängt nicht daran.` : ''}`,
    f.slack !== null && hit ? f.slack > 0 ? `Nach Plan sind ${workdays(f.slack)} Puffer da.` : 'Puffer gibt es keinen.' : ''].filter(Boolean),figure(i,'graph',taskFocus(s,t.id)))
}
/** "Does A really wait for B?" */
export const waitsFor = (s: State, i: Intent, a: Task, b: Task): Answer => {
  const p = s.draft, view = figure(i,'graph',taskFocus(s,a.id)), A = task(p,a.id), B = task(p,b.id)
  const others = a.after.filter(x => x !== b.id).map(x => task(p,x)), all = a.after.map(x => task(p,x))
  const needs = all.length ? ` Vor ${A} ${all.length > 1 ? 'müssen' : 'muss'} ${list(all)} fertig sein.` : ` ${A} wartet auf keine Aufgabe.`
  if (a.after.includes(b.id)) return answer(/\b(?:nur|bloss|allein)\b/.test(fold(i.raw)) && others.length ? `Nein, nicht nur.${needs}` : `Ja, ${A} wartet auf ${B}.${others.length ? ` Dazu noch auf ${list(others)}.` : ''}`,view)
  if (downstream(p,b.id).has(a.id)) return answer(`Ja, aber nicht direkt.${needs} ${list(all)} ${all.length > 1 ? 'warten' : 'wartet'} ihrerseits auf ${B}.`,view)
  return answer(`Nein, ${A} wartet nicht auf ${B}.${needs}`,view)
}
export const crew = (s: State): Answer => {
  const own = s.draft.tasks.filter(t => t.scope === 'release'), who = [...new Set(own.flatMap(t => t.who ? [t.who] : []))]
  const free = own.filter(t => !t.who).length
  return answer(`${who.length ? `${who.length === 1 ? 'Eine Person' : `${['','','Zwei','Drei','Vier','Fünf','Sechs'][who.length] ?? who.length} Personen`}: ${list(who.map(safe))}.` : 'Es ist noch niemand eingetragen.'}${free ? ` ${free === 1 ? 'Eine Aufgabe hat' : `${free} Aufgaben haben`} noch niemanden.` : ''}`)
}
/** Who has days left in the week of a task, for "who could take this?". */
export const whoCould = (s: State, i: Intent, t: Task): Answer => {
  const p = s.draft, b = forecast(p).bars.get(t.id), week = b?.start ?? i.week
  const free = capacity(p,week).filter(x => x.who !== t.who && !i.people.includes(x.who)).map(x => ({ who:x.who, left:x.available-x.planned })).filter(x => x.left > 0).sort((a,b) => b.left-a.left)
  const view = figure(i,'capacity',{week:mondayOf(week),...(free[0] ? {who:free[0].who} : {})})
  return answer(`${task(p,t.id)} liegt ${t.who ? `bei ${safe(t.who)}` : 'noch bei niemandem'}. ${free.length ? `In der Woche ab ${long(mondayOf(week))} ${free.length > 1 ? 'haben' : 'hat'} noch Luft: ${list(free.map(x => `${safe(x.who)} (${workdays(x.left)})`))}. Ob die Person das kann, weiss ich nicht.` : 'In dieser Woche hat sonst niemand Tage frei.'}`,view)
}
/** Which recorded sequences belong to which test run. */
export const runTraces = (s: State, i: Intent): Answer => {
  const runs = s.evidence.runs, q = fold(i.raw)
  const prior = s.turns.slice(0,-1).filter(t => t.answer).at(-1)?.answer?.figure?.focus.cell?.run
  const named = runs.filter(r => q.includes(fold(r.id)))
  const defect = s.evidence.defects.find(d => d.before && d.after)
  const pick = /\b(?:vor|erst\w*|ohne)\b.*\b(?:nach|danach|letzt\w*|mit)\b/.test(q) ? runs
    : /\bander\w*\b/.test(q) && prior ? runs.filter(r => r.id !== prior)
    : /\b(?:nach dem|letzt\w*|neust\w*|neuest\w*|mit (?:dem )?teil\w*)\b/.test(q) ? runs.filter(r => r.id === (defect?.after ?? runs.at(-1)?.id))
    : /\b(?:vor dem|erst\w*|alt\w*|ohne)\b/.test(q) ? runs.filter(r => r.id === (defect?.before ?? runs[0]?.id)) : named.length ? named : runs
  const lines = pick.map(r => {
    const ids = [...new Set(r.cells.flatMap(c => c.trace ? [c.trace] : []))]
    return `${link('run',r.id,`Lauf ${r.id}`)} (${safe(r.label)}, ${long(r.source.date)}): ${ids.length === 1 ? '1 Protokoll' : `${ids.length} Protokolle`}${ids.length ? `, ${list(ids.map(x => link('trace',x,x)))}` : ''}.`
  })
  const r = pick[0], c = r?.cells.find(c => c.trace) ?? r?.cells[0]
  return lines.length ? answer(lines.join(' '),figure(i,'tests',r && c ? {cell:{run:r.id,device:c.device,network:c.network}} : {})) : answer('Es ist kein Testlauf eingetragen.')
}
export const nextTest = (s: State, i: Intent): Answer => {
  const r = [...s.evidence.runs].sort((a,b) => b.source.date.localeCompare(a.source.date))[0]
  if (!r) return answer('Es ist kein Testlauf eingetragen.')
  const open = r.cells.filter(c => c.result === 'not-run'), fail = r.cells.filter(c => c.result === 'fail'), say = (c: typeof r.cells[number]) => `${safe(c.device)} bei «${safe(c.network)}»`
  const first = open[0] ?? fail[0]
  return answer([open.length ? `Zuerst ${list(open.map(say))}: Das ist in ${link('run',r.id,`Lauf ${r.id}`)} nicht ausgeführt worden.` : '',
    fail.length ? `${open.length ? 'Danach' : 'Zuerst'} noch einmal ${list(fail.map(say))}, sobald der Fehler behoben ist.` : ''].filter(Boolean).join(' ') || 'Im letzten Lauf ist alles ausgeführt und bestanden.',
    figure(i,'tests',first ? {cell:{run:r.id,device:first.device,network:first.network}} : {}))
}
/** Room a person has after a change, in one sentence with yes or no. */
export const roomAfter = (s: State, plan: State['draft'], who: string, week: string): string => {
  const o = capacity(plan,week).find(x => x.who === who)
  if (!o) return ''
  const left = o.available - o.planned
  return `${left > 0 ? 'Ja' : 'Nein'}, ${safe(who)} hat dann ${workdays(o.planned)} eingeplant${left > 0 ? ` und ${workdays(left)} frei` : left ? ` und ${workdays(left)} zu viel` : ' und nichts frei'}.`
}

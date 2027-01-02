import { long, workdays } from '../core/calendar.ts'
import { applyOp, type Answer, type Proposal, type State } from '../core/journal.ts'
import { taskOf, type Op, type Plan } from '../core/model.ts'
import { capacity, downstream, forecast, options, type Load } from '../core/schedule.ts'
import { answer, bare, consequence, figure, link, list, risks, safe, simulate, source, task } from './planning.ts'
import { asDays, fold } from './read.ts'
import { readQuantity, taskHits } from './read.ts'
import { totals } from './tasks.ts'
import type { Intent } from './understand.ts'

const row = (o: Load) => {
  const left = o.available - o.planned
  const balance = left < 0 ? `${workdays(left)} zu viel` : left ? `${workdays(left)} frei` : 'kein freier Arbeitstag'
  return `${safe(o.who)}: ${workdays(o.planned)} eingeplant, ${workdays(o.available)} verfügbar${o.stated ? '' : ' (angenommen)'}, ${balance}.`
}
export const capacityAnswer = (s: State, i: Intent): Answer => {
  const q = fold(i.raw), qty = i.quantity
  const setting = qty !== null && /\b(?:zeit|frei|verfugbar|da|anwesend|kapazitat|kann|konnen)\b/.test(q)
  const who = i.people[0]
  if (i.date.kind === 'invalid') return answer('Welche Woche meinst du?')
  if (setting && !i.people.length && s.edits.length) return consequence(s,i,s.edits.map(e => ({before:e.planBefore,after:e.planAfter,op:e.op})))
  if (setting && i.people.length !== 1) return answer('Für wen soll ich die verfügbaren Tage eintragen?')
  if (setting && /\b(?:nicht|hochs?tens|mindestens|zwischen|oder)\b/.test(q)) return answer('Wie viele Tage soll ich genau als verfügbar eintragen?')
  const n = qty ? asDays(qty) : 0
  if (setting && (qty.unit === 'calendar' || !Number.isInteger(n) || n < 0 || n > 5)) return answer('Für eine Person und Woche sind 0 bis 5 ganze Arbeitstage möglich.')
  const op: Op[] = setting && who ? [{op:'available',who,week:i.week,days:n}] : []
  // "Jonas ist nur 2 Tage da, die Hilfetexte brauchen 4 Tage": the second clause is a change too.
  if (op.length) for (const part of i.raw.split(/[,;]|\bund\b/).slice(1)) {
    const t = taskHits(s.draft,part), many = readQuantity(part)
    if (t.length === 1 && many && many.unit !== 'calendar' && /\b(?:brauch\w*|dauer\w*)\b/.test(fold(part))) op.push({op:'days',task:t[0]!.id,days:asDays(many)})
  }
  const simulated = simulate(s,op)
  if (simulated.error) return answer(simulated.error)
  if (op.length > 1) return consequence(s,i,simulated.steps,true)
  const p = simulated.plan
  const loads = capacity(p,i.week)
  const selected = loads.filter(x=>i.people.length ? i.people.includes(x.who) : x.planned || x.stated)
  const focus = selected.find(x=>x.who===who) ?? [...selected].sort((a,b)=>b.over-a.over || b.planned-a.planned)[0]
  const view = figure(i,'capacity',{week:i.week,...(focus ? {who:focus.who} : {})})
  const ranking = /\b(?:meisten|wenigsten|starker|mehr|weniger|gleich)\b/.test(q) ? totals(s,i.people) : ''
  if (!selected.length) return answer(['Für diese Woche ist keine bezifferte Arbeit mit zugeteilter Person eingeplant.',ranking].filter(Boolean).join(' '),view)
  const after = simulated.steps.length ? `Zur Probe eingetragen für die Woche ab ${long(i.week)}.` : `Woche ab ${long(i.week)}.`
  const f = forecast(p)
  const unknown = p.tasks.filter(t=>t.scope==='release' && (!i.people.length || t.who && i.people.includes(t.who)) && (!t.who || !f.bars.has(t.id)))
  const clash = focus?.clashes[0]
  const head = selected.slice(0,4).map(row).join(' ')
  const overloaded = selected.filter(x=>x.over)
  const alternatives = overloaded.flatMap(l=>l.tasks.flatMap(a=>{
    const t = taskOf(p,a.id)!
    if (t.loss === null) return []
    const without = applyOp(p,{op:'scope',task:a.id,scope:'later'},{name:'Von dir',date:s.seed.today})
    const hypothetical = forecast(without)
    if (f.scope.has(a.id) && (!f.end || !hypothetical.end || hypothetical.end !== f.end || p.milestone?.needs.includes(a.id))) return []
    if (p.tasks.some(x=>x.scope==='release' && x.after.includes(a.id))) return []
    const next = capacity(without,i.week).find(x=>x.who===l.who)
    return next && next.planned < l.planned ? [{ id:a.id, l, next, frees:l.planned-next.planned }] : []
  })).sort((a,b)=>b.frees-a.frees)
  const best = alternatives[0]
  const relieving = best ? `Wenn ${task(p,best.id)} später kommt, werden ${workdays(best.frees)} frei${best.next.over ? `; ${workdays(best.next.over)} ${best.next.over===1 ? 'bleibt' : 'bleiben'} zu viel` : '; die Woche passt von der Anzahl Tage her'}.`
    : overloaded.length ? 'Ich finde keine einzelne Aufgabe, die hier ohne Eingriff in die nötige Vorarbeit Platz schafft.' : ''
  const details = unknown.length ? `Nicht eingerechnet: ${task(p,unknown[0]!.id)} hat ${unknown[0]!.who ? 'keinen berechenbaren Zeitraum' : 'keine zugeteilte Person'}.`
    : clash && focus ? `Bei ${safe(focus.who)} überschneiden sich Aufgaben am ${long(clash.date)}.` : ''
  const work = !relieving && focus?.tasks.length ? `Eingeplant für ${safe(focus.who)}: ${list(focus.tasks.slice(0,4).map(t=>task(p,t.id)))}.` : ''
  return answer([ranking,`${head} ${after}${qty?.unit==='week' && setting ? ' Eine Woche zählt als 5 Arbeitstage.' : ''}`,relieving || work,details].filter(Boolean),view,{apply:simulated.steps.map(x=>x.op)})
}

export const compare = (s: State, i: Intent): Answer => {
  const p = s.draft, base = forecast(p), m = p.milestone
  if (!base.end || !m) return answer(base.problems.some(x=>x.kind==='estimate') ? 'Zuerst fehlt eine Schätzung, vorher lassen sich keine Auswege rechnen.' : 'Es gibt noch keinen berechenbaren Terminvergleich.',i.view ? figure(i,'options') : null)
  if (base.slack! >= 0 && !/\b(?:verlieren|wegfallen|einbussen|umfang|wenn)\b/.test(fold(i.raw))) {
    if (/\b(?:verschieb\w*|verleg\w*|schieb\w*)\b/.test(fold(i.raw))) return answer(`Zugesagt bleibt ${long(m.date)}. Diesen Termin verschiebe ich nicht für dich, und nach Plan ist es auch nicht nötig: Wir sind am ${long(base.end)} fertig.`)
    return answer(`Es braucht keine Entscheidung über den Termin: ${long(m.date)} ist nach Plan erreichbar.`,i.view ? figure(i,'options') : null)
  }
  const open = options(p)
  if (!open.length) return answer('Für diesen Plan steht keine berechnete Möglichkeit zur Wahl.',i.view ? figure(i,'options') : null)
  const affected = (plan: Plan, ids: string[]) => list([...new Set(ids.map(id=>taskOf(plan,id)?.who).filter((x):x is string=>!!x).map(safe))])
  const lines = open.map(o=>{
    const after = o.ops.reduce((plan,op)=>applyOp(plan,op,{name:'Von dir',date:s.seed.today}),p)
    const f = forecast(after)
    const date = f.end ? long(f.end) : 'derzeit nicht berechenbar'
    if (o.id === 'move-date') {
      const people = affected(p,[...base.scope])
      return `Termin verschieben: fertig am ${date}. Aufgaben und Abhängigkeiten bleiben gleich${people ? ` für ${people}` : ''}. Die bisherige Zusage ändert sich erst mit deiner Bestätigung.`
    }
    const names = list(o.leaves.map(id=>task(p,id)))
    const people = affected(p,[...o.leaves,...o.ops.flatMap(op=>op.op==='after' ? [op.task] : [])])
    const waits = o.ops.flatMap(op=>op.op==='after' ? [task(p,op.task)] : [])
    const first = `Kleinerer Umfang: ${m.date ? long(m.date) : ''} bleibt zugesagt; fertig ${f.end ? 'am ' : ''}${date}. Später: ${names}${people ? ` (betrifft ${people})` : ''}.`
    const depends = waits.length ? ` Weniger Vorarbeit für ${list(waits)}.` : ' Keine Wartebeziehung wird gestrichen.'
    return `${first}${depends} ${o.losses.map(x=>`${bare(x)}.`).join(' ')}`
  })
  const risk = risks(s,p,base,1)[0]
  const propose: Proposal[] = open.flatMap(o=>[{kind:'accept-option',option:o.id},{kind:'reject-option',option:o.id}])
  const wantsCut = /umfang|wegfall|verlust|verlieren|kleiner/.test(fold(i.raw))
  const chosen = (wantsCut ? open.find(o=>o.id==='cut-scope') : undefined) ?? (open.length===1 ? open[0] : undefined)
  if (risk && lines.length) lines[0] += ` ${risk}`
  // Nothing can be left out: name what decides the date, so that it can be shortened or split by hand.
  const longest = base.critical.map(id => taskOf(p,id)!).sort((a,b) => (b.days ?? 0) - (a.days ?? 0))[0]
  if (open.every(o => o.id === 'move-date') && longest?.days) lines.push(`Weglassen lässt sich nichts, was den Termin bestimmt. Am längsten dauert dort ${task(p,longest.id)}, ${workdays(longest.days)}. Was wäre, wenn das kürzer ginge?`)
  return answer(lines,figure(i,'options',chosen ? {option:chosen.id} : {}),{propose})
}

export const decisions = (s: State): Answer => {
  const m = s.accepted.milestone
  const last = s.decisions.slice(-3)
  if (!last.length) return answer(m ? `Noch keine Entscheidung im Journal; zugesagt ist ${safe(m.name)} am ${long(m.date)} (${source(m.source)}).` : 'Im Journal steht noch keine Entscheidung und es ist kein Termin zugesagt.')
  const items = last.map(d=>{
    const status = d.kind === 'accepted' ? 'Angenommen' : d.kind === 'rejected' ? 'Abgelehnt' : 'Vertagt'
    return `${status} am ${long(d.at.slice(0,10))}: ${link('decision',d.id,bare(d.title))}${d.reason ? ` (${bare(d.reason)})` : ''}.`
  })
  return answer([items.join(' '),m ? `Gültig bleibt ${safe(m.name)} am ${long(m.date)}.` : 'Ein Termin ist noch nicht zugesagt.'])
}
export const update = (s: State, i: Intent): Answer => {
  const p = s.accepted, f = forecast(p), m = p.milestone
  const last = s.decisions.filter(d=>d.kind==='accepted').at(-1)
  const open = s.edits.length > 0
  // An open defect in this release belongs in any honest status.
  const bugs = s.evidence.defects.filter(d=>d.status==='open' && d.task && p.tasks.some(t=>t.id===d.task && t.scope==='release'))
  const sentences = [
    m ? `Zugesagt: ${safe(m.name)} am ${long(m.date)}.` : 'Ein Termin ist noch nicht zugesagt.',
    f.end ? `Nach dem vereinbarten Plan sind wir frühestens am ${long(f.end)} fertig${f.slack! < 0 ? `, ${workdays(f.slack!)} zu spät` : ''}.` : 'Ein frühestes Ende lässt sich noch nicht berechnen.',
    last ? `Zuletzt angenommen: ${bare(last.title)}.` : '',
    bugs.length ? `Noch offen: ${bugs.map(d=>bare(d.title)).join(', ')}.` : '',
    open ? 'Die Änderungen im Entwurf sind noch nicht entschieden.' : '',
  ]
  const draft: string[] = []
  for (const sentence of sentences) if (sentence && [...draft,sentence].join(' ').split(/\s+/).length <= 90) draft.push(sentence)
  return answer('Der Entwurf beruht auf dem vereinbarten Stand; ich habe nichts verschickt.',figure(i,'update'),{draft:draft.join(' ')})
}

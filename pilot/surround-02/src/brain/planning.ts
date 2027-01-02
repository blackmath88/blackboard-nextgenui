import { addDays, daysBetween, long, mondayOf, workdays } from '../core/calendar.ts'
import { applyOp, refuse, type Answer, type FigureKind, type Focus, type State } from '../core/journal.ts'
import { taskOf, type Op, type Plan } from '../core/model.ts'
import { capacity, changes, cycles, downstream, forecast, tooEarly, type Forecast, type Problem } from '../core/schedule.ts'
import { asDays, fold } from './read.ts'
import { roomAfter } from './tasks.ts'
import type { Intent } from './understand.ts'

// Model strings are prose, not assistant markup.
export const safe = (s: string) => s.replace(/[\[\]*|<>!`]/g,'').replace(/ß/g,'ss').replace(/\s*[—–]\s*|\s+-\s+/g, ', ').replace(/[\r\n]+/g,' ')
export const bare = (s: string) => safe(s).trim().replace(/[.?!]+$/,'')
export const list = (a: ReadonlyArray<string>) => a.length > 1 ? `${a.slice(0,-1).join(', ')} und ${a.at(-1)}` : (a[0] ?? '')
export const link = (kind: 'task' | 'trace' | 'run' | 'defect' | 'decision', id: string, label: string) =>
  /^[\p{L}\p{N}_.:-]+$/u.test(id) ? `[[${kind}:${id}|${safe(label)}]]` : safe(label)
export const task = (p: Plan, id: string) => `«${link('task',id,taskOf(p,id)?.name ?? id)}»`
const paragraph = (s: string): string => {
  if (s.length <= 3850) return s
  let visible = ''
  for (const token of s.match(/\[\[[^\]]+\]\]|\*\*[^*]+\*\*|[^\s[*]+|\s+|./gu) ?? []) {
    if (visible.length + token.length > 3840) break
    visible += token
  }
  return visible.trimEnd() + ' …'
}
export const answer = (text: string | string[], figure: Answer['figure'] = null, rest: Partial<Pick<Answer,'apply'|'propose'|'next'|'draft'>> = {}): Answer =>
  ({ text: (typeof text === 'string' ? [text] : text).map(paragraph), figure, apply: [], propose: [], next: [], draft: null, ...rest })
export const figure = (i: Intent, kind: FigureKind, focus: Focus = {}): NonNullable<Answer['figure']> => ({ kind, focus, asked: i.view === kind })
export const taskFocus = (s: State, id: string | undefined): Focus => id && taskOf(s.draft,id) ? {task:id} : {}
export const source = (x: {readonly name: string; readonly date: string}) => `${safe(x.name)}, ${long(x.date)}`
export const ambiguity = (s: State, tasks: Intent['tasks']): Answer => answer(`Welche Aufgabe meinst du: ${tasks.map(t => task(s.draft,t.id)).join(' oder ')}?`)
export const planAnswer = (s: State, a: Answer): Answer => {
  if (!s.withheld) return a
  const text = [...a.text]
  text[text.length-1] += ' Eine Änderung wurde zurückgehalten und ist nicht eingerechnet.'
  return {...a,text}
}
const slackText = (n: number | null) => n === null ? 'nicht berechenbar' : n === 0 ? 'kein Puffer' : `${workdays(n)} ${n < 0 ? 'zu spät' : 'Puffer'}`
const when = (d: string) => `**${long(d)}**`
const promise = (p: Plan) => p.milestone
  ? `Zugesagt ist «${safe(p.milestone.name)}» für ${long(p.milestone.date)} (${source(p.milestone.source)}).`
  : 'Es gibt noch keinen zugesagten Termin.'
const chain = (p: Plan, f: Forecast) => f.critical.length
  ? `Das Ende hängt an ${f.critical.length > 1 ? 'dieser Kette' : 'dieser Aufgabe'}: ${f.critical.map(id => task(p,id)).join(', dann ')}.` : ''
const problem = (p: Plan, x: Problem) => {
  switch (x.kind) {
    case 'estimate': return `Für ${task(p,x.task)} fehlt eine Schätzung.`
    case 'cycle': return `Die Abhängigkeiten bilden einen Kreis: ${list(x.tasks.map(id => task(p,id)))}.`
    case 'out-of-scope': return `${task(p,x.task)} wartet auf ${task(p,x.waitsFor)}, doch diese Aufgabe ist erst für später eingeplant.`
    case 'no-tasks': return 'Dem Termin sind keine Aufgaben für diese Version zugeordnet.'
    case 'no-milestone': return 'Es gibt noch keinen zugesagten Termin.'
  }
}
const problems = (p: Plan, f: Forecast) => f.problems.slice(0,2).map(x => problem(p,x)).join(' ')
export const risks = (s: State, p: Plan, f: Forecast, max = 2) => {
  const weeks = new Set<string>()
  for (const id of f.scope) {
    const b = f.bars.get(id)
    if (b) for (let week = mondayOf(b.start); week <= b.end; week = addDays(week,5)) weeks.add(week)
  }
  const load = [...weeks].flatMap(w => capacity(p,w)).filter(x => x.tasks.some(t => f.scope.has(t.id)))
  const over = load.filter(x => x.over).sort((a,b) => b.over-a.over)[0]
  const clash = load.find(x => x.clashes.some(c => c.tasks.some(id => f.scope.has(id))))
  const collision = clash?.clashes.find(c => c.tasks.some(id => f.scope.has(id)))
  const bugs = s.evidence.defects.filter(d => d.status === 'open' && d.task && f.scope.has(d.task))
  const unrun = bugs.flatMap(d => s.evidence.runs.filter(r => r.id === (d.after ?? d.before)).flatMap(r => r.cells.filter(c => c.result === 'not-run')))[0]
  const assumed = [...new Set(load.filter(x => !x.stated).map(x => safe(x.who)))]
  const findings = [
    over ? `${safe(over.who)} hat ab ${long(over.week)} ${workdays(over.over)} zu viel eingeplant.` : '',
    clash && collision ? `Bei ${safe(clash.who)} überschneiden sich Aufgaben am ${long(collision.date)}.` : '',
    bugs[0] ? `Offen ist noch der Fehler «${link('defect',bugs[0].id,bugs[0].title)}».` : '',
    unrun ? `Nicht getestet: ${safe(unrun.device)}, ${safe(unrun.network)}.` : '',
    assumed.length ? `Für ${list(assumed)} sind 5 Arbeitstage pro Woche angenommen.` : '',
    f.end ? 'Feiertage sind nicht eingerechnet.' : '',
  ]
  return findings.filter(Boolean).slice(0,max)
}

/** Yes or no to "does it hold?" and to "does this break it?", which are opposite questions. */
const BREAKS = /\b(?:platzt|gefahrdet|kaputt|futsch|hin|im eimer|knapp|das war es|war es das|reisst|sprengt|kippt|zu spat|verpassen|verpasst|uberzieh\w*)\b/
const verdict = (raw: string, f: Forecast): string => {
  if (f.slack === null) return ''
  const q = fold(raw), holds = f.slack >= 0
  if (BREAKS.test(q)) return holds ? 'Nein, der Termin hält.' : 'Ja, der Termin ist so nicht zu halten.'
  if (/\b(?:halt|haltet|geht|klappt|reicht|schaffen|schaffbar|steht|bleibt es)\b/.test(q) && !/^(?:wann|wie|was|wo|warum|wieso|weshalb)\b/.test(q) && /[?]|\b(?:oder|gell)\b/.test(q)) return holds ? 'Ja, der Termin hält.' : 'Nein, der Termin hält so nicht.'
  return ''
}

export const dateAnswer = (s: State, i: Intent): Answer => {
  const p = s.draft, f = forecast(p), m = p.milestone
  const view = figure(i,'plan',taskFocus(s,i.tasks[0]?.id ?? f.critical.at(-1)))
  if (i.date.kind === 'invalid') return answer('Welches gültige Datum meinst du?')
  if (!m && f.bars.size && f.bars.size === p.tasks.filter(t => t.scope === 'release').length) {
    const end = [...f.bars.values()].reduce((a,b) => b.end > a.end ? b : a).end
    return answer(`Die eingetragene Arbeit ist frühestens am ${when(end)} fertig. Ein Termin ist noch nicht zugesagt. Für wann ist er geplant?`,view)
  }
  if (!f.end) return answer(['Ein frühestes Datum lässt sich noch nicht berechnen.',[promise(p),f.problems.filter(x => x.kind !== 'no-milestone').slice(0,2).map(x=>problem(p,x)).join(' ')].filter(Boolean).join(' ')],view)
  const requested = i.date.kind === 'date' ? i.date.value : m?.date
  const slack = requested === m?.date ? f.slack : requested ? daysBetween(f.end,requested) : null
  const breaks = BREAKS.test(fold(i.raw)) && /[?]|\b(?:oder|gell)\b/.test(fold(i.raw)) && !/^(?:wann|wie|was|wo|warum|wieso|weshalb)\b/.test(fold(i.raw))
  const judged = requested === m?.date && breaks ? `${verdict(i.raw,f)} ` : ''
  const compared = requested && requested !== m?.date
    ? `${(slack! < 0) === breaks ? 'Ja' : 'Nein'}, bis ${long(requested)} ${slack! < 0 ? 'reicht es nicht' : 'reicht es nach Plan'}: fertig am ${when(f.end)}, ${slackText(slack)}.`
    : judged ? `${judged}Wir sind frühestens am ${when(f.end)} fertig, ${slackText(slack)}.`
    : `${m ? slack! < 0 ? 'Nach jetzigem Plan nicht. Wir' : 'Nach Plan ja. Wir' : 'Wir'} sind frühestens am ${when(f.end)} fertig, ${slackText(slack)}.`
  return answer([compared, `${promise(p)} ${chain(p,f)}`,risks(s,p,f).join(' ')].filter(x=>x.trim()),view)
}

const duration = (d: number | null | undefined) => d == null ? 'offener Dauer' : d === 1 ? '1 Arbeitstag' : `${d} Arbeitstagen`
const scope = (x: 'later' | 'release') => x === 'later' ? 'für später' : 'für diese Version'
const names = (p: Plan, ids: ReadonlyArray<string>) => list(ids.map(id => task(p,id))) || 'keine Vorarbeit'
export const describe = (before: Plan, after: Plan, op: Op) => {
  const t = 'task' in op && typeof op.task === 'string' ? taskOf(before,op.task) : undefined
  const l = t ? task(before,t.id) : ''
  switch(op.op) {
    case 'start': {
      // What counts is where the work really starts, not the entered earliest day.
      const was = forecast(before).bars.get(t!.id)?.start ?? t!.start, bar = forecast(after).bars.get(t!.id), now = bar?.start ?? op.start
      if (was === now) return `${l} bleibt am ${long(now)}${bar?.heldBy ? `, weil zuerst ${task(after,bar.heldBy)} fertig sein muss` : ''}.`
      const by = daysBetween(was,now)
      return `${l} beginnt jetzt am ${long(now)} statt am ${long(was)}${by ? `, also ${workdays(by)} ${by > 0 ? 'später' : 'früher'}` : ''}.`
    }
    case 'days': return `${l} ist jetzt mit ${duration(op.days)} eingeplant statt mit ${duration(t!.days)}.`
    case 'after': return `Vor ${l} ist neu diese Arbeit nötig: ${names(after,op.after)}. Zuvor: ${names(before,t!.after)}.`
    case 'scope': return `${l} war ${scope(t!.scope)} eingeplant, jetzt ${scope(op.scope)}.`
    case 'who': return `Für ${l} ist neu ${safe(op.who ?? 'niemand')} zuständig, vorher ${safe(t!.who ?? 'niemand')}.`
    case 'available': {
      const old = before.availability.find(x=>x.week === op.week && x.who === op.who)
      return `Für ${safe(op.who)} ab ${long(op.week)}: neu ${workdays(op.days)}, vorher ${old ? workdays(old.days) : '5 Arbeitstage angenommen'}.`
    }
    case 'add': return `Neu im Plan: ${task(after,op.task.id)} (${op.task.days === null ? 'noch ohne Schätzung' : workdays(op.task.days)}).`
    case 'milestone': return `Neu zugesagt: ${safe(op.name)} am ${long(op.date)}.`
  }
}
export type Transition = { readonly before: Plan; readonly after: Plan; readonly op: Op }
export const simulate = (s: State, ops: ReadonlyArray<Op>) => {
  let plan = s.draft
  const steps: Transition[] = []
  for (const op of ops) {
    const error = op.op === 'milestone' && plan.milestone ? 'Der zugesagte Termin bleibt unverändert.' : refuse(plan,op)
    if (error) return { error, plan:s.draft, steps:[] }
    const after = applyOp(plan,op,{name:'Von dir',date:s.seed.today})
    // The host ignores no-op writes, including an unchanged estimate with other provenance.
    const same = op.op === 'days' ? taskOf(plan,op.task)?.days === op.days
      : op.op === 'available' ? plan.availability.some(a=>a.who===op.who&&a.week===op.week&&a.days===op.days)
      : JSON.stringify(after) === JSON.stringify(plan)
    if (!same) { steps.push({before:plan,after,op}); plan=after }
  }
  return { error:null, plan, steps }
}
export const consequence = (s: State, i: Intent, steps: ReadonlyArray<Transition>, applied = false, prefix = ''): Answer => {
  const p = steps.at(-1)?.after ?? s.draft
  const before = steps[0]?.before ?? p, f = forecast(p), old = forecast(before)
  const edited = steps.flatMap(x=> 'task' in x.op ? [typeof x.op.task === 'string' ? x.op.task : x.op.task.id] : [])
  const focus = taskFocus(s,edited.at(-1) ?? i.tasks[0]?.id ?? f.critical.at(-1))
  const changesMade = changes(before,p)
  const sameDate = f.end !== null && f.end === old.end
  const outside = edited.length > 0 && edited.every(id => !f.scope.has(id) && !old.scope.has(id))
  const why = outside ? 'Die geänderte Arbeit hängt nicht am zugesagten Termin.' : 'Die Arbeit, die den Termin bestimmt, endet am selben Tag.'
  const opening = !steps.length ? applied ? 'Das steht schon so im Plan.' : 'Am vereinbarten Plan ist nichts geändert.'
    : sameDate ? `Der Termin ändert sich nicht. ${why}` : f.end ? `Frühestens am ${when(f.end)} fertig, ${slackText(f.slack)}.` : 'Ein frühestes Datum lässt sich jetzt nicht berechnen.'
  const said = steps.length ? verdict(i.raw,f) : ''
  // Work off the critical path has its own end, which is what was asked about.
  const ownEnd = sameDate && edited.length === 1 && f.bars.has(edited[0]!) && f.bars.get(edited[0]!)!.end !== old.bars.get(edited[0]!)?.end ? ` ${task(p,edited[0]!)} endet neu am ${long(f.bars.get(edited[0]!)!.end)}.` : ''
  const details = steps.map(({before,after,op})=>describe(before,after,op)).join(' ') + ownEnd
  const by = new Map<number | null,string[]>()
  for (const c of changesMade.filter(c=>!edited.includes(c.task) || steps.some(x=>x.op.op !== 'start' && 'task' in x.op && x.op.task === c.task))) {
    const name = task(p,c.task)
    const key = c.by ?? (c.from ? null : Number.NaN)
    by.set(key,[...(by.get(key) ?? []),name])
  }
  const movements = [...by.entries()].map(([n,labels]) => n === null ? `Kein berechenbares Ende mehr für ${list(labels)}.`
    : Number.isNaN(n) ? `Neu berechenbar: ${list(labels)}.`
    : n === 0 ? `Gleicher Endtag, anderer Beginn: ${list(labels)}.`
    : `${list(labels)} ${labels.length > 1 ? 'werden' : 'wird'} ${workdays(n)} ${n < 0 ? 'früher' : 'später'} fertig.`).join(' ')
  const pDate = p.milestone ? `Zugesagt bleibt ${long(p.milestone.date)}.` : 'Es gibt noch keinen zugesagten Termin.'
  const summary = steps.length
    ? [sameDate ? `Frühestens am ${long(f.end!)} fertig.` : '',pDate,
       f.slack === old.slack ? f.slack === null ? '' : `Weiterhin ${slackText(f.slack)}.` : `Vorher ${slackText(old.slack)}, jetzt ${slackText(f.slack)}.`,
       f.end ? risks(s,p,f,1).join(' ') : f.problems.filter(x=>x.kind!=='no-milestone').slice(0,2).map(x=>problem(p,x)).join(' ')].filter(Boolean).join(' ')
    : f.end ? `Wir sind frühestens am ${long(f.end)} fertig, ${slackText(f.slack)}. ${pDate}` : problems(p,f)
  // Left out, but others still wait for it: say where we would be without that wait.
  const orphans = f.problems.flatMap(x => x.kind === 'out-of-scope' ? [x] : [])
  const freed = orphans.length ? forecast({...p,tasks:p.tasks.map(t => ({...t,after:t.after.filter(a => !orphans.some(o => o.task === t.id && o.waitsFor === a))}))}) : null
  const without = freed?.end ? `Ohne dieses Warten wären wir am ${long(freed.end)} fertig, ${slackText(freed.slack)}. Ob es ohne geht, musst du entscheiden.` : ''
  const next = freed?.end ? orphans.slice(0,2).map(o => `${bare(taskOf(p,o.task)!.name)} soll nicht mehr auf ${bare(taskOf(p,o.waitsFor)!.name)} warten`) : []
  return answer([[said,opening,prefix].filter(Boolean).join(' '),[details,movements].filter(Boolean).join(' '),[summary,without].filter(Boolean).join(' ')].filter(Boolean),figure(i,'plan',focus),
    {...(applied ? {apply:steps.map(x=>x.op)} : {}),...(next.length ? {next} : {})})
}

export const blockers = (s: State, i: Intent): Answer => {
  const p = s.draft, f = forecast(p)
  const who = i.people[0]
  if (who && !i.tasks.length) {
    const own = p.tasks.filter(t => t.who === who && t.scope === 'release').map(t => t.id)
    const waits = [...new Set(own.flatMap(id => [...downstream(p,id)]))].filter(id => !own.includes(id))
    const key = f.critical.find(id => own.includes(id))
    return answer([`${safe(who)} hat in dieser Version ${own.length ? names(p,own) : 'keine Aufgabe'}.`,
      `${waits.length ? `Darauf ${waits.length > 1 ? 'warten' : 'wartet'} ${names(p,waits)}.` : 'Darauf wartet sonst niemand.'} ${key ? `Am Termin hängt davon ${names(p,f.critical.filter(id => own.includes(id)))}.` : ''}`.trim()],
      figure(i,'graph',taskFocus(s,key ?? own[0])))
  }
  const id = i.tasks[0]?.id ?? f.critical[0] ?? f.problems.flatMap(x=> x.kind === 'cycle' ? x.tasks : 'task' in x ? [x.task] : [])[0]
  const waiters = id ? [...downstream(p,id)] : []
  const t = id ? taskOf(p,id) : undefined
  const bar = id ? f.bars.get(id) : undefined
  const loop = id && !bar ? cycles(p).find(c=>c.includes(id)) : undefined
  const whoWaits = id ? waiters.length ? `Auf ${task(p,id)} wartet direkt oder über andere Aufgaben: ${names(p,waiters)}.` : `Auf ${task(p,id)} wartet keine weitere Aufgabe.` : ''
  const locally = t && i.tasks.length ? loop ? problem(p,{kind:'cycle',tasks:loop}) : t.days === null ? `Für ${task(p,t.id)} fehlt eine Schätzung.`
    : bar?.heldBy ? `Vor ${task(p,t.id)} ${t.after.length > 1 ? 'müssen' : 'muss'} ${names(p,t.after)} fertig sein.${t.after.length > 1 ? ` Am längsten dauert ${task(p,bar.heldBy)}.` : ''}`
    : t.after.length ? `Vor ${task(p,t.id)} steht ${names(p,t.after)} auf dem Plan. ${bar ? 'Massgeblich ist hier der angesetzte Beginn.' : 'Ein Beginn lässt sich noch nicht berechnen.'}`
    : `${/^(?:und )?muss\b/.test(fold(i.raw)) ? 'Nein, das muss nicht warten: ' : ''}${task(p,t.id)} hat keine Vorarbeit.` : ''
  const head = f.end ? chain(p,f) : `Der Termin ist noch nicht berechenbar. ${problems(p,f)}`
  return answer(i.tasks.length ? [f.end ? locally : head,whoWaits,f.end ? head : locally].filter(Boolean) : [head,whoWaits].filter(Boolean),
    figure(i,'graph',taskFocus(s,id)))
}

export const instruct = (s: State, i: Extract<Intent,{kind:'edit'}>): Answer => {
  if (i.tasks.length > 1) return ambiguity(s,i.tasks)
  if (i.target.length > 1) return ambiguity(s,i.target)
  const t = i.tasks[0], target = i.target[0], q = i.quantity
  if (!t) return answer('Welche Aufgabe soll ich ändern?')
  if (q && (q.unit === 'calendar' || !Number.isInteger(q.n) || q.n < 0 || asDays(q) > 250)) return answer('Nenn mir bitte eine Anzahl ganzer Arbeitstage zwischen 0 und 250.')
  const n = q ? asDays(q) : 0
  let op: Op
  switch (i.edit) {
    case 'move':
      if (i.date.kind === 'invalid') return answer('Welches gültige Datum meinst du?')
      if (i.date.kind !== 'date' && !q) return answer(`Auf welchen Tag oder um wie viele Arbeitstage soll ich ${task(s.draft,t.id)} verschieben?`)
      op = {op:'start',task:t.id,start:i.date.kind === 'date' ? i.date.value : addDays(forecast(s.draft).bars.get(t.id)?.start ?? t.start,n*i.direction)}
      {
        const held = tooEarly(s.draft,t.id,op.start)
        if (held && !refuse(s.draft,op)) return answer(`${task(s.draft,t.id)} kann nicht vor ${long(held.start)} beginnen: Vorher muss ${task(s.draft,held.by)} fertig sein. Ich habe nichts geändert.`,figure(i,'plan',taskFocus(s,t.id)))
      }
      break
    case 'duration':
      if (!q) return answer(`Wie viele Arbeitstage soll ich für ${task(s.draft,t.id)} eintragen?`)
      if (i.direction && t.days === null) return answer(`Für ${task(s.draft,t.id)} fehlt die bisherige Schätzung; wie viele Arbeitstage soll ich insgesamt eintragen?`)
      op = {op:'days',task:t.id,days:i.direction ? t.days! + i.direction*n : n}
      break
    case 'dependency':
      if (!target) return answer(`Auf welche Aufgabe soll ${task(s.draft,t.id)} warten?`)
      op = {op:'after',task:t.id,after:i.direction < 0 ? t.after.filter(a => a !== target.id) : [...new Set([...t.after,target.id])]}
      break
    case 'scope': op = {op:'scope',task:t.id,scope:i.include ? 'release' : 'later'}; break
    case 'owner':
      if (i.people.length !== 1) return answer(`Wer soll ${task(s.draft,t.id)} übernehmen?`)
      op = {op:'who',task:t.id,who:i.people[0]!}; break
  }
  const simulated = simulate(s,[op])
  // Already in the plan, because the person just did it by hand: answer about that change.
  const recent = s.edits.filter(e => e.sinceQuestion), standing = recent.length ? recent : s.edits
  if (!simulated.error && !simulated.steps.length && standing.length) return consequence(s,i,standing.map(e=>({before:e.planBefore,after:e.planAfter,op:e.op})))
  if (!simulated.error && i.people.length === 1 && i.edit === 'duration' && /\b(?:luft|frei|entlast\w*|platz|zeit)\b/.test(fold(i.raw))) {
    const a = consequence(s,i,simulated.steps,true)
    return {...a,text:[roomAfter(s,simulated.plan,i.people[0]!,i.week),...a.text]}
  }
  return simulated.error ? answer(simulated.error) : consequence(s,i,simulated.steps,true,q?.unit === 'week' ? 'Eine Woche zählt als 5 Arbeitstage.' : '')
}

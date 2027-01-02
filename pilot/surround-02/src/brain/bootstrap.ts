import { isWorkday, long, onWorkday, workdays } from '../core/calendar.ts'
import type { Answer, State } from '../core/journal.ts'
import type { Op, Task } from '../core/model.ts'
import { forecast } from '../core/schedule.ts'
import { answer, figure, list, safe, simulate, task, taskFocus } from './planning.ts'
import { asDays, fold, readDate, readQuantity } from './read.ts'
import type { Intent } from './understand.ts'

const order = /(?:,\s*(?=(?:und\s+)?(?:das|dies|dafür)\s+(?:dauert|braucht)))|\b(vorher|davor|zuerst|danach|anschliessend|anschließend|zuletzt|dann|als Erste[sn]|als Nächstes|parallel)\b[,:]?\s*/giu
const split = (raw: string) => raw
  .split(/(?:[.!?](?<!\d\.)[\t ]+|;|\n+)/u)
  .flatMap(sentence => sentence.replace(order, (_, w: string | undefined) => `\n${w ?? ''} `).split('\n'))
  .map(x=>x.trim().replace(/[.!?,\s]+$/,'')).filter(Boolean)
const trimName = (s: string) => s.trim().replace(/^[\s,:]+|[\s,:.]+$/g,'')
  .replace(/^(?:(?:wir\s+(?:wollen|planen|brauchen)|als\s+|der|die|das|ein|eine|einen|einem)\s+)+/i,'').trim()
const cap = (s: string) => s.charAt(0).toUpperCase()+s.slice(1)
const calendarWords = '(?:\\d{4}-\\d{2}-\\d{2}|\\d{1,2}\\.\\s*(?:[\\p{L}]+|\\d{1,2})(?:[.\\s]+\\d{4})?|Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag|heute|morgen|übermorgen)'
const dated = new RegExp(`(?:am|bis|für|per|zum|ab)\\s+(${calendarWords})(?=\\s|$|[,.:])`,'iu')
const startPhrase = new RegExp(`\\b(?:start(?:en)?|beginn(?:en)?|los)\\s*(?:ist|ab|am)?\\s*(${calendarWords})(?=\\s|$|[,.:])`,'iu')
const taskStart = new RegExp(`(?:,\\s*|\\b)ab\\s+(${calendarWords})(?=\\s|$|[,.:])`,'iu')
const ownerTail = /(?:,\s*|\s+)(?:das\s+)?(?:macht|übernimmt|uebernimmt|zuständig\s*:?|bei|durch)\s+([\p{Lu}][\p{L}'’-]*(?:\s+[\p{Lu}][\p{L}'’-]*)*)\s*$/u
const ownerHead = /^([\p{Lu}][\p{L}'’-]*(?:\s+[\p{Lu}][\p{L}'’-]*)*)\s+(?:macht|übernimmt|uebernimmt)\s+/u
const durationTail = /(?:,\s*|\s+\(|\s+(?:dauert|braucht|in)\s+|\s+)(?:-?\d+(?:[,.]\d+)?|null|ein(?:e[snm]?)?|zwei|zwo|drei|vier|fünf|fuenf|funf|sechs|sieben|acht|neun|zehn|elf|zwölf|zwoelf)\s*(?:(?:arbeits|werk|kalender)?tag(?:e|en)?|woch(?:e|en))\)?\s*$/iu
const ordered = /^(vorher|davor|zuerst|danach|anschliessend|anschließend|zuletzt|dann|als Erste[sn]|als Nächstes|parallel)\s+/iu
const milestoneCue = /\b(?:probelauf|pilot\w*|meilenstein|termin|abgabe|demo|freigabe|vorfuhrung|pramiere|premiere|lieferung|startschuss)\b/

const infinitive = (v: string) => /(?:en|ern|eln)$/.test(v) ? v : v.replace(/et$/,'').replace(/t$/,'') + 'en'
const noun = (x: string) => x.replace(/^(?:noch\s+|dann\s+)*(?:(?:der|die|das|den|dem|ein|eine|einen|unsere?n?)\s+)?/i,'').trim()
/** "muss Nora die Karte zeichnen", "baut Emil die Suche ein", "müssen wir noch testen". Name as noun and verb. */
const clauseTask = (raw: string): { name: string; who: string | null } | null => {
  const text = raw.replace(durationTail,'').replace(/[,\s]+$/,'').trim()
  const modal = text.match(/^(?:muss|müssen|soll|sollen|will|wollen|kann|können)\s+(wir|man|ich|\p{Lu}[\p{L}-]+)\s+(.+)$/u)
  if (modal) return { who:/^(?:wir|man|ich)$/i.test(modal[1]!) ? null : modal[1]!, name:cap(noun(modal[2]!)) }
  const after = text.match(/^(\p{Lu}[\p{L}-]+)\s+(?:muss|soll|will|kann)\s+(.+)$/u)
  const svo = text.match(/^(\p{Lu}[\p{L}-]+)\s+(\p{Ll}+t)\s+((?:der|die|das|den|ein|eine|einen)\s+.+?)(?:\s+(ein|an|auf|aus|um|ab|vor|zu|fertig))?$/u)
  if (svo && !/^(?:macht|übernimmt|dauert|braucht)$/.test(svo[2]!)) return { who:svo[1]!, name:cap(`${noun(svo[3]!)} ${(svo[4] ?? '') + infinitive(svo[2]!)}`) }
  if (after) return { who:after[1]!, name:cap(noun(after[2]!)) }
  const finite = text.match(/^(\p{Ll}+t)\s+(wir|man|\p{Lu}[\p{L}-]+)\s+((?:der|die|das|den|ein|eine|einen)\s+.+?)(?:\s+(ein|an|auf|aus|um|ab|vor|zu|fertig))?$/u)
  if (finite) return { who:/^(?:wir|man)$/i.test(finite[2]!) ? null : finite[2]!, name:cap(`${noun(finite[3]!)} ${/^mach/.test(finite[1]!) && !finite[4] ? 'machen' : (finite[4] ?? '') + infinitive(finite[1]!)}`) }
  return null
}

export const bootstrap = (s: State, i: Intent): Answer => {
  const p = s.draft, today = s.seed.today
  const sentences = split(i.raw)
  let start = onWorkday(today), assumed = true, milestone: {name:string;date:string}|null = null
  let missingDate = false, weeks = false, missingOwner: Task | undefined, missingEstimate: Task | undefined
  const source = {name:'Von dir',date:today}
  const ops: Op[] = [], tasks: Task[] = []
  const ids = new Set(p.tasks.map(t=>t.id))
  const readStart = (raw: string) => {
    const d = readDate(raw,today)
    return d.kind==='date' && isWorkday(d.value) ? d.value : undefined
  }
  for (const sentence of sentences) {
    const q = fold(sentence)
    const pStart = sentence.match(startPhrase)
    if (pStart && /^(?:wir\s+)?(?:start|beginn|los)/.test(q)) {
      const d = readStart(pStart[1]!)
      if (!d) return answer('An welchem Arbeitstag soll das Projekt anfangen?')
      start=d; assumed=false; continue
    }
    const when = sentence.match(dated)
    const seq = sentence.match(ordered)
    if (!seq && !(p.milestone && p.tasks.length) && (milestoneCue.test(q) || !!when && !p.tasks.length && !tasks.length && !readQuantity(sentence) && /\b(?:wir|ich)\b/.test(q) || !!when && /^(?:wir wollen|wir planen|als termin)/.test(q))) {
      if (p.milestone) return answer('Der zugesagte Termin bleibt unverändert.')
      if (!when) { missingDate=true; continue }
      const d = readStart(when[1]!)
      if (!d) return answer('Auf welchen Arbeitstag soll ich den Termin setzen?')
      const right = trimName(sentence.slice(when.index!+when[0].length)).replace(/^(?:stattfinden|sein)$/i,'')
      const left = trimName(sentence.slice(0,when.index)).replace(/^(?:als Termin|Meilenstein|Termin)\s*:?\s*/i,'')
      const name = cap((right || left).replace(/^(?:(?:ich|wir)\s+\p{L}+|\p{L}+\s+(?:wir|ich))\s+(?:(?:der|die|das|den|dem|ein|eine|einen|unsere?n?)\s+)?/iu,'').replace(/\s+(?:machen|ansetzen|festlegen|planen|haben|stattfinden|sein)$/i,''))
      if (!name) return answer(`Wie soll der Termin am ${long(d)} heissen?`)
      milestone={name,date:d}; missingDate=false; continue
    }
    // Said on its own after the task it belongs to: "das dauert 3 Tage".
    const lengthOnly = sentence.match(/^(?:,\s*)?(?:(?:und\s+)?(?:das|dies|dafür)\s+(?:dauert|braucht)\s+(?:\p{L}+\s+)??)?(?=(?:\d|ein|zwei|zwo|drei|vier|fünf|sechs|sieben|acht|neun|zehn))(.+)$/iu)
    const lengthSaid = lengthOnly ? readQuantity(lengthOnly[1]!) : null
    if (lengthSaid && /^[^,]*(?:tage?n?|wochen?)$/i.test(lengthOnly![1]!.trim()) && tasks.length && tasks.at(-1)!.days === null && lengthSaid.unit !== 'calendar' && Number.isInteger(asDays(lengthSaid)) && asDays(lengthSaid) >= 1) {
      const t = {...tasks.pop()!,days:asDays(lengthSaid)}; if (lengthSaid.unit==='week') weeks=true
      tasks.push(t); ops[ops.length-1]={op:'add',task:t}; if (missingEstimate?.id===t.id) missingEstimate=undefined; if (missingOwner?.id===t.id) missingOwner=t; continue
    }
    // On a plan with tasks only a sentence that clearly names further work adds one.
    if (p.tasks.length && !sentence.match(ordered) && !/neue aufgabe/.test(q)) continue
    let fields = sentence.replace(ordered,'')
    let taskDay: string | undefined
    const localStart = fields.match(taskStart)
    if (localStart) {
      taskDay=readStart(localStart[1]!)
      if (!taskDay) return answer('An welchem Arbeitstag soll die Aufgabe anfangen?')
      fields=fields.replace(taskStart,'')
    }
    const told = clauseTask(fields)
    const by = told ? null : fields.match(ownerTail) ?? fields.match(ownerHead)
    const who = told ? told.who : by?.[1] ?? null
    if (by) fields=fields.replace(by[0],'')
    const elapsed = fields.match(durationTail)
    const quantity = elapsed ? readQuantity(elapsed[0]) : null
    if (quantity && (quantity.unit==='calendar' || !Number.isInteger(asDays(quantity)) || asDays(quantity)<1 || asDays(quantity)>250)) return answer('Wie viele ganze Arbeitstage zwischen 1 und 250 soll die Aufgabe dauern?')
    if (quantity?.unit==='week') weeks=true
    if (elapsed) fields=fields.slice(0,elapsed.index)
    const name=told ? told.name : cap(trimName(fields.replace(/^wir\s+(?:wollen|brauchen)\s+/i,'').replace(/^neue Aufgabe\s*:?\s*/i,'')))
    if (!name || (!seq && !quantity && who===null)) continue
    const base=(name.toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/\p{M}/gu,'').match(/[a-z0-9]+/g) ?? [])
      .join('-').slice(0,24).replace(/-+$/,'') || 'aufgabe'
    let id=base
    for (let n=2;ids.has(id);n++) id=`${base}-${n}`
    ids.add(id)
    const previous=tasks.at(-1) ?? p.tasks.at(-1)
    const after=previous && seq && /danach|anschliessend|zuletzt|dann|als nachstes/.test(fold(seq[1]!)) ? [previous.id] : []
    const t: Task = {id,name,who,start:taskDay ?? start,days:quantity ? asDays(quantity) : null,after,scope:'release',loss:null,source}
    if (!t.who) missingOwner ??= t
    if (t.days===null) missingEstimate ??=t
    tasks.push(t); ops.push({op:'add',task:t})
  }
  if (milestone) ops.push({op:'milestone',...milestone,needs:[]})
  if (!ops.length) return answer(missingDate ? 'Für welchen Tag möchtest du den Termin eintragen?' : 'Welche Aufgabe oder welchen Termin soll ich eintragen?')
  if (ops.length>20) return answer('Ich kann hier höchstens 20 Einträge auf einmal vormerken; welche kommen zuerst?')
  const simulated=simulate(s,ops)
  if (simulated.error) return answer(simulated.error)
  const f=forecast(simulated.plan)
  const missing = missingEstimate ? `Wie viele Arbeitstage braucht ${task(simulated.plan,missingEstimate.id)}?`
    : missingDate ? 'Für welchen Tag möchtest du den Termin eintragen?'
    : missingOwner ? `Wer übernimmt ${task(simulated.plan,missingOwner.id)}?` : ''
  const taskNames = list(tasks.map(t=>task(simulated.plan,t.id)))
  const parts = [
    tasks.length ? `Im Entwurf steht jetzt: ${taskNames}.` : '',
    milestone ? `Eingetragen: ${safe(milestone.name)} am ${long(milestone.date)} (Von dir, ${long(today)}).` : '',
    tasks.some(t=>t.start===onWorkday(today)) && assumed ? `Als frühesten Start habe ich ${long(onWorkday(today))} angenommen.` : '',
    weeks ? 'Eine Woche zählt als 5 Arbeitstage.' : '',
  ]
  const dates = f.end && f.slack!==null ? `Frühestes Ende: ${long(f.end)}${f.slack ? `, ${workdays(f.slack)} ${f.slack<0 ? 'zu spät' : 'Puffer'}` : ', kein Puffer'}.` : ''
  return answer([parts.filter(Boolean).join(' '),dates || (missingEstimate && milestone ? 'Ohne diese Schätzung ist das Ende noch nicht berechenbar.' : ''),missing].filter(Boolean),
    figure(i,'plan',taskFocus(s,f.critical.at(-1))),{apply:ops})
}

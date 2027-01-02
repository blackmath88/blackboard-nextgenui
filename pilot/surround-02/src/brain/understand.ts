import { route } from './route.ts'
import { addDays, mondayOf } from '../core/calendar.ts'
import type { FigureKind, State } from '../core/journal.ts'
import type { Task } from '../core/model.ts'
import { forecast } from '../core/schedule.ts'
import { fold, writeOut, hasName, peopleHits, readDate, words, readQuantity, readWeek, taskHits, type DateSlot, type Quantity } from './read.ts'

type Topic = 'date' | 'consequence' | 'blockers' | 'capacity' | 'options' | 'debug' | 'evidence' | 'certainty' | 'update' | 'decisions'
export type Edit = 'move' | 'duration' | 'dependency' | 'scope' | 'owner'
export type Fact = 'owner' | 'promise' | 'duration' | 'definition' | 'task' | 'start' | 'after' | 'fallout' | 'person' | 'traces' | 'next-test' | 'outside' | 'relation' | 'crew' | 'who-could'
interface Slots {
  readonly raw: string
  readonly tasks: ReadonlyArray<Task>
  readonly people: ReadonlyArray<string>
  readonly date: DateSlot
  readonly quantity: Quantity | null
  readonly week: string
  readonly view: FigureKind | null
}
export type Intent = Slots & (
  | { kind: Topic }
  | { kind: 'edit'; edit: Edit; target: ReadonlyArray<Task>; direction: -1 | 0 | 1; include: boolean }
  | { kind: 'fact'; fact: Fact; other?: Task }
  | { kind: 'small' | 'unknown' | 'undo' | 'negated' | 'bootstrap' }
)

const viewOf = (q: string): FigureKind | null => {
  if (!/\b(?:zeig\w*|offne|blend\w*|sehen|ansicht|visualisier\w*)\b/.test(q)) return null
  if (/ablauf|protokoll|schritt|sequenz|trace/.test(q)) return 'sequence'
  if (/abhang|wartet|block|graph|kette/.test(q)) return 'graph'
  if (/kapazitat|auslastung|belegung|wochen|ressourcen/.test(q)) return 'capacity'
  if (/test|matrix|nachweis/.test(q)) return 'tests'
  if (/option|variante|moglichkeit|alternativ/.test(q)) return 'options'
  if (/nachricht|update|entwurf/.test(q)) return 'update'
  return /plan|termin|kalender|zeitachse|balken/.test(q) ? 'plan' : null
}
const wait0 = (raw: string) => /\bwart\w*\b.*\bauf\b/i.test(raw)
const milestone0 = (p: State['draft'], raw: string) => !!p.milestone && hasName(raw,p.milestone.name)
const previous = (s: State) => s.turns.slice(0,-1).filter(t => t.answer).at(-1)
export const understand = (s: State): Intent => {
  const i = route(s,read(s)), q = fold(i.raw)
  // A question never changes the plan for want of a number: it is answered about the task instead.
  if (i.kind === 'edit' && i.tasks.length === 1 && !i.quantity && i.date.kind !== 'date' && (i.edit === 'move' || i.edit === 'duration')
    && /(?:\?|\b(?:oder|gell|gall|ne))\s*$/.test(q) && !/\b(?:du|bitte)\b/.test(q)) return {...i,kind:'fact',fact:'task'}
  return i
}
const read = (s: State): Intent => {
  let raw = s.turns.at(-1)?.text.trim() ?? ''
  const prefix = /^(?:nein|nee|nei|ne|sorry)[,.: ]+\s*(?:ich\s+)?(?:meinte|meine)\s+/i
  const correction = prefix.test(raw)
  raw = writeOut(raw.replace(prefix,''))
  // A greeting before a question is not the question.
  const polite = raw.replace(/^(?:gr[uü]e?zi|hallo|hoi|hey|salut|guten (?:morgen|tag|abend)|moin|ey|nochmal)\s*[!,.:]+\s*(?=\p{L}.{8,})/iu,'')
  if (polite) raw = polite
  const q = fold(raw)
  const p = s.draft, prev = previous(s)
  const view = viewOf(q), date = readDate(raw,s.seed.today), quantity = readQuantity(raw)
  const week = mondayOf(readWeek(raw,s.seed.today, /\b(?:nachst|kommend)\w* woche\b/.test(q) ? addDays(s.seed.today,5) : s.seed.today))
  const explicit = taskHits(p,raw)
  const last = s.edits.at(-1)?.op
  const pronoun = /\b(?:davon|daran|dazu|damit|ihn|sie|es)\b|\b(?:diese|diesen|das|die|den)\s*(?:bitte|um|auf den|noch|[?.!,]|$)/.test(q)
  const id = prev?.answer?.figure?.focus.task ?? prev?.answer?.text.join(' ').match(/\[\[task:([^|]+)\|/)?.[1]
  const carried = id ? p.tasks.find(t => t.id === id) : undefined
  const tasks = explicit.length ? explicit : pronoun && carried ? [carried] : []
  const namedPeople = peopleHits(p,raw)
  const carriedWho = prev?.answer?.figure?.focus.who
  const people = namedPeople.length ? namedPeople : pronoun && carriedWho ? [carriedWho] : []
  const slots: Slots = { raw, tasks, people, date, quantity, week, view }
  const of = <K extends Topic | 'small' | 'unknown' | 'undo' | 'negated' | 'bootstrap'>(kind: K) => ({...slots,kind})
  const fact = (f: Fact): Intent => ({...slots,kind:'fact',fact:f})
  const edit = (e: Edit, direction: -1 | 0 | 1 = 0, target: ReadonlyArray<Task> = [], include = false): Intent =>
    ({...slots,kind:'edit',edit:e,direction,target,include})
  // "am Donnerstag" means the promised Thursday when there is one, not simply the next Thursday.
  const due = p.milestone?.date
  const weekdayOnly = date.kind === 'date' && !/\d/.test(raw) && !/\b(?:heute|morgen|ubermorgen|nachst\w*|dies\w*)\b/.test(q)
  const askedDate: DateSlot = weekdayOnly && due && date.value < due && new Date(due).getUTCDay() === new Date(date.value).getUTCDay() ? {kind:'date',value:due} : date
  const dateQuestion = (): Intent => ({...slots,date:askedDate,kind:'date'})

  if (/^(?:guten (?:morgen|tag|abend)|hey|hi|haha\w*|lol)[\s,.!?]*$/.test(q)) return of('small')
  if (/^(?:(?:ok(?:ay)?|tipptopp|merci(?: dir)?|danke(?: dir| schon)?|bestens|super|passt|alles klar|gut|cool|jo|ja|perfekt|prima|top|verstanden|dankeschon|vielen dank|hallo|hoi|salut|gruezi|gruzi)[\s,.!?;]*)+$/.test(q)) return of('small')
  if (/\b(?:danke|merci|dankeschon)\b/.test(q) && !raw.includes('?') && words(raw).length <= 8 && !quantity && (date.kind === 'none' || /\bfur heute\b/.test(q))) return of('small')
  if (/\b(?:wetter\w*|regnet|regen|schneit|sonnig|fussball|rezept|witz)\b/.test(q)) return fact('outside')
  if (/\b(?:ruckgangig|zurucknehmen|undo)\b|\b(?:nimm|mach|setz|nehme)\b.*\bzuruck\b|\bdoch nicht\b/.test(q)) return of('undo')
  if (/^(?:(?:hallo|hoi|hey|hi)[\s,!]*)?bist du (?:noch )?(?:da|wach|hier)\b/.test(q)) return of('small')
  if (/^(?:kannst|konntest|wurdest|magst)\s+du\b.*\b(?:buchen|uberweis\w*|bestell\w*|bezahl\w*|reservier\w*|einkauf\w*|verschick\w*|abschick\w*)\b/.test(q)) return fact('outside')
  const ready = !raw.endsWith('?')
  // A short reply to the one question the last answer asked.
  const before0 = prev?.answer?.text.join(' ') ?? ''
  const askedTask = p.tasks.find(t => t.id === before0.match(/(?:Wie viele Arbeitstage|Wer übernimmt|fehlt eine Schätzung)[^?]*?\[\[task:([^|]+)\|/)?.[1])
    ?? p.tasks.find(t => t.days === null && before0.includes(`[[task:${t.id}|`) && /fehlt eine Schätzung|Wie viele Arbeitstage/.test(before0))
  if (ready && askedTask && !explicit.length) {
    if (quantity && words(raw).length <= 5) return {...slots,tasks:[askedTask],kind:'edit',edit:'duration',direction:0,target:[],include:false}
    if (/Wer übernimmt/.test(before0) && /^\p{Lu}[\p{L}-]+(?: \p{Lu}[\p{L}-]+)?[.!]?$/u.test(raw)) return {...slots,tasks:[askedTask],people:[raw.replace(/[.!]$/,'')],kind:'edit',edit:'owner',direction:0,target:[],include:false}
  }
  // What waits for what, said as a fact: "X geht erst, wenn Y fertig ist", "X soll nicht mehr auf Y warten".
  const wh = /^(?:und )?(?:wann|warum|wieso|wo|weshalb|wie|wer|wem|welch\w*|kann|konnen|muss|mussen|ist|sind|geht)\b/.test(q)
  const gate = !wh ? raw.match(/^(.+?)\berst\b[^.?!]*?(?:wenn|sobald|nachdem)\s+([^.?!]+)/i) : null
  const wait = ready && /\bwart\w*\b/.test(q) ? raw.match(/^(.+?)\bauf\s+(.+)$/i) : null
  const link = gate ?? wait
  if (link) {
    const left = taskHits(p,link[1]!), right = taskHits(p,link[2]!)
    if (left.length && right.length) return {...slots,kind:'edit',edit:'dependency',tasks:left,target:right,direction:!gate && wait && /\b(?:nicht|nimmer)\b/.test(q) ? -1 : 0,include:false}
  }
  const asks = raw.endsWith('?') || wh || /\b(?:oder|gell|gall)\s*[.!]*$/.test(q)
  const one = explicit.length === 1 ? explicit[0] : !explicit.length ? carried : undefined
  const about = (f: Fact, t: Task | undefined): Intent => ({...slots,tasks:t ? [t] : [],kind:'fact',fact:f})
  const edits = (e: Edit, t: Task, how: Partial<Slots> = {}): Intent => ({...slots,tasks:[t],...how,kind:'edit',edit:e,direction:0,target:[],include:false})
  const maybe = /\b(?:wenn|falls|angenommen)\b/.test(q)
  const lasts = /\b(?:brauch\w*|dauer\w*|friss\w*|fress\w*|zieh\w* sich|gezogen|gestreckt|gebraucht|verteil\w*|streck\w*|sitzt|angesetzt|lang|arbeit|reingemacht|drin|statt)\b/.test(q)
  const present = /\b(?:tage?|woche)\s+(?:(?:die|diese|nachste) woche\s+)?(?:da|frei|zeit|verfugbar|anwesend)\b|\b(?:verfugbar|anwesend)\b/.test(q)
  const runs = s.evidence.runs.length > 0
  const inRuns = prev?.answer?.figure?.kind === 'tests' || prev?.answer?.figure?.kind === 'sequence'

  // "Emil braucht fürs Plakat 5 Tage, verschiebt sich der Probelauf?": the change stands in its own part of the sentence.
  if (explicit.length !== 1 && quantity && lasts && !maybe && !/\b(?:langer|mehr|kurzer|weniger|zusatzlich)\b/.test(q) && !namedPeople.some(w => present && !!w)) {
    const part = raw.split(/[,.;!?]\s+|\s[–—-]\s/).find(x => readQuantity(x))
    const t = part ? taskHits(p,part) : []
    if (t.length === 1 && t.length !== explicit.length) return edits('duration',t[0]!)
  }
  // Take back what was changed on one task, also when it was not the last change.
  if (explicit.length === 1 && /\b(?:wieder (?:raus|weg|zuruck|wie vorher)|ruckgangig|zurucknehm\w*|zuruck)\b/.test(q) && !wh) {
    const t = explicit[0]!, old = s.edits.find(e => 'task' in e.op && e.op.task === t.id)
    const was = old?.planBefore.tasks.find(x => x.id === t.id)
    if (was && old!.op.op === 'days' && was.days !== null) return edits('duration',t,{quantity:{n:was.days,unit:'day'}})
    if (was && s.edits.at(-1) !== old && old!.op.op === 'start') return edits('move',t,{date:{kind:'date',value:was.start}})
  }
  if (one && !quantity && date.kind === 'none' && /\bauf (?:spater|irgendwann|die nachste version)\b/.test(q) && !/^(?:warum|wieso|weshalb|wann|wer)\b/.test(q)) return edits('scope',one)
  if (!explicit.length && namedPeople.length === 1 && !quantity && (/\bwann\b.*\b(?:fertig|durch)\b/.test(q) || words(raw).length < 4 && / Arbeit: /.test(before0))) return fact('person')
  if (one && explicit.length && asks && !quantity && /\b(?:an|auf) (?:welche[mn]) (?:datum|tag)\b/.test(q)) return about('task',one)
  if (explicit.length === 1 && asks && /\b(?:blockiert|gefahrdet|stort)\s+(?:die|der|das|sie|es)\b/.test(q)) return about('fallout',one)
  // "Does A really wait for B?"
  const pair = asks && !maybe && !wait0(raw) ? null : raw.match(/^(.+?)\bwart\w*\b(.*?)\bauf\b\s+(.+)$/i)
  if (asks && pair) {
    const a = taskHits(p,pair[1]!), b = taskHits(p,pair[3]!)
    if (a.length === 1 && b.length === 1 && a[0]!.id !== b[0]!.id) return {...slots,tasks:a,other:b[0]!,kind:'fact',fact:'relation'}
  }
  const behind = maybe || !asks ? raw.match(/^(.*?)\b(?:erst|dann)\s+nach\s+(.+)$/i) : null
  if (behind) {
    const a = taskHits(p,behind[1]!), b = taskHits(p,behind[2]!)
    if (a.length === 1 && b.length === 1 && a[0]!.id !== b[0]!.id) return {...slots,tasks:a,kind:'edit',edit:'dependency',target:b,direction:0,include:false}
  }
  if (one && explicit.length && /^(?:.*\b)?wer\b.*\b(?:konnte|kame|einspringen|ubernehmen|in frage|abnehmen|helfen)\b/.test(q)) return about('who-could',one)
  if (/\b(?:wie viele|wer)\b.*\b(?:leute|personen|alles (?:dabei|mit)|macht (?:alles )?mit|arbeiten)\b/.test(q) && !explicit.length && !namedPeople.length) return fact('crew')

  if (namedPeople.length && /\b(?:whatsapp|e?-?mail|sms|anrufen|telefonier\w*|erinner\w*)\b/.test(q)) return fact('outside')
  if (/\b(?:zu spat|verspatet|im verzug|im ruckstand)\b/.test(q) && /\b(?:wir|ganze|projekt)\b/.test(q) && /\b(?:wie viel\w*|um wie|sind wir)\b/.test(q) && !maybe) return dateQuestion()
  if (one && explicit.length && /\b(?:was|wer|welch\w*)\b/.test(q) && /\b(?:verzug|verzoger\w*|verspat\w*|mitgezogen)\b/.test(q) && !quantity) return about('fallout',one)
  if (!explicit.length && carried && !maybe && /\b(?:ginge|geht|ging|klappt|kann)\b.*\b(?:das|er|sie|es)\b.*\b(?:schon|fruher|eher)\b/.test(q) && s.edits.every(e => !e.sinceQuestion)) return about('start',carried)
  if (!explicit.length && !namedPeople.length && carried && asks && /^(?:und )?(?:muss|wartet)\b.*\b(?:er|sie|es|das|die)\b.*\b(?:wart\w*|etwas|irgendwas)\b/.test(q)) return {...slots,tasks:[carried],kind:'blockers'}
  if (runs && /\b(?:vermut\w*|verdacht|these|hypothese)\b/.test(q)) return of('certainty')
  if (runs && /\b(?:mangel\w*|bugs?|\w*fehler\w*|defekte?)\b/.test(q) && /\b(?:wie viel\w*|offene?\w*)\b/.test(q)) return of('evidence')

  // The recorded runs.
  if (runs && /\b(?:trace\w*|protokoll\w*|lauf|laufe|testlauf\w*)\b/.test(q) && /\b(?:welch\w*|wie viel\w*|gehor\w*)\b/.test(q) && !/\b(?:zeig\w*|schritt\w*|fehlgeschl\w*|bestand\w*|scheiter\w*|beleg\w*|beweis\w*)\b/.test(q) && !s.evidence.traces.some(t => hasName(raw,t.id))) return fact('traces')
  if (runs && /\bals nachst\w*\b/.test(q) && /\b(?:test\w*|laufen|pruf\w*|ausfuhr\w*|nachtest\w*)\b/.test(q)) return fact('next-test')
  if (runs && /\b(?:bug\w*|\w*fehler\w*|problem|doppelt\w*|zweimal)\b/.test(q) && /\b(?:weg|behoben|gefixt|erledigt|gelost|los|vom tisch|verschwunden)\b/.test(q)) return of('evidence')
  if (runs && /^wo\b.*\b(?:hangt|hakt|klemmt|harzt|scheitert)\b/.test(q) && (inRuns || /\b(?:sync|test\w*|ruckgabe)\b/.test(q))) return of('evidence')

  // One task: when, why then, what follows, what hangs on it.
  const explainsGap = one && !quantity && !maybe
  if (explainsGap && explicit.length && /^(?:und )?(?:wieso|warum|weshalb)\b/.test(q) && /\b(?:wart\w*|erst|spat\w*|beginn\w*|anfang\w*|start\w*|nicht (?:fruher|schon|eher|sofort))\b/.test(q)) return about('start',one)
  if (explainsGap && explicit.length && /^(?:und )?(?:kann|konnte|konnten|konnen|geht|ginge)\b/.test(q) && /\b(?:schon|fruher|eher|vorziehen|sofort)\b/.test(q) && !/\b(?:schaffen|fertig)\b/.test(q)) return about('start',one)
  if (one && explicit.length && /\b(?:schief\w*|scheitert|platzt|im eimer|ausfallt|flachfallt|mitgerissen|betroffen)\b/.test(q) && /\bwas\b/.test(q) && !/\bnoch\b/.test(q)) return about('fallout',one)
  if (one && /\bwas (?:kommt|folgt|ist|passiert) (?:dann|danach|als nachst\w*|nach)\b|\bwas kommt dann\b/.test(q) && (explicit.length || !s.edits.some(e => e.sinceQuestion)) && !/\bpassiert\b/.test(q)) return about('after',one)
  const prior = raw.match(/\bwas muss\b.*?\b(?:bevor|vor)\s+(.+)/i)?.[1]
  if (prior && taskHits(p,prior).length === 1) return {...slots,tasks:taskHits(p,prior),kind:'blockers'}
  if (one && explicit.length && /\b(?:wer|was)\b.*\bwart\w*\b/.test(q)) return {...slots,tasks:[one],kind:'blockers'}
  if (one && explicit.length && !maybe && /\bwann\b/.test(q) && !milestone0(p,raw) && !s.edits.some(e => e.sinceQuestion) && !/\bwir\b/.test(q)) return about('task',one)
  if (one && !explicit.length && /\bwann\b/.test(q) && /\b(?:er|sie|damit|das)\b/.test(q) && !/\bwir\b/.test(q) && !milestone0(p,raw) && !/\b(?:termin|abgabe)\b/.test(q)) return about('task',one)
  // "X geht erst am Dienstag": a new start, also when a question about it follows.
  if (explicit.length === 1 && !wh && date.kind === 'date' && /\berst\b/.test(q) && !/\bfertig\b/.test(q)) {
    // "Dienstag" alone: the one just set by hand, otherwise the first one not before the present start.
    const t = explicit[0]!, day = new Date(date.value).getUTCDay()
    let on = date.value
    if (!/\d/.test(raw.replace(/\d+ (?:arbeits)?tag\w*/gi,'')) && !/\b(?:heute|morgen|ubermorgen)\b/.test(q)) while (on < t.start && new Date(on).getUTCDay() === day) on = addDays(on,5)
    return edits('move',t,{date:{kind:'date',value:on}})
  }
  if (explicit.length === 1 && !p.milestone?.needs.includes(explicit[0]!.id) && asks && !maybe && !quantity && date.kind === 'date' && !/\b(?:verschieb\w*|schieb\w*|verleg\w*|setz\w*|zieh\w*|wir|uns|wart\w*)\b/.test(q)) return about('task',explicit[0])
  if (explicit.length === 1 && /^und\b/.test(q) && words(raw).length <= 4 && raw.endsWith('?') && prev?.answer) return prev.answer.figure?.kind === 'graph' ? {...slots,kind:'blockers'} : about('task',explicit[0])
  if (!explicit.length && carried && asks && /\b(?:gell|gall|oder|doch nur)\b/.test(q) && lasts && (/\bhalb\w*\b/.test(q) || quantity) && !namedPeople.length) return about('task',carried)
  // A length for a named task, with or without the person who does it.
  const spread = explicit.length === 1 && quantity && /\buber\s+(?:\d+|eine?n?|zwei|drei|vier|funf|sechs|sieben|acht|neun|zehn)\s+tag/.test(q)
  const pressed = explicit.length === 1 && quantity && /\bauf\s+(?:\d+|eine?n?|zwei|drei|vier|funf)\s+(?:arbeits)?tag/.test(q) && /\b(?:stell\w*|druck\w*|runter\w*|kurz\w*|kriegen|bring\w*|angesetzt|gesetzt)\b/.test(q)
  if (spread || pressed) return edits('duration',explicit[0]!)
  if (explicit.length === 1 && quantity && !present && lasts && !/^(?:und )?(?:wann|warum|wieso|wie)\b/.test(q) && !/\b(?:langer|mehr als|kurzer|weniger|zusatzlich|nicht|verschieb\w*|spater)\b/.test(q.split(/[.?]/)[0]!) && (maybe || asks || namedPeople.length)) return edits('duration',explicit[0]!)
  if (!explicit.length && namedPeople.length === 1 && /\bwas\b/.test(q) && /\b(?:hat|macht|erledigt|steht)\b/.test(q) && /\b(?:alles|tisch|zu tun|aufgaben|vor sich)\b/.test(q)) return fact('person')
  if (/\b(?:am meisten|am wenigsten|(?:starker|mehr|weniger) (?:ausgelastet|belastet|zu tun)|starker (?:\w+ )?ausgelastet)\b/.test(q) && (namedPeople.length || /\bwer\b/.test(q))) return of('capacity')
  if (!explicit.length && !namedPeople.length && /\bwann\b/.test(q) && p.milestone && /\b(?:wir|uns\w*|live|online|durch|soweit|so weit|ganze?|alles|projekt)\b/.test(q) && !/\b(?:zugesagt|versprochen|abgabe|angesetzt|abgemacht|vereinbart)\b/.test(q)) return dateQuestion()
  if (/\bwie (?:heisst|hiess|nennt sich)\b/.test(q) && /\b(?:moment|termin|meilenstein|tag|ziel|schritt)\b/.test(q)) return fact('promise')
  // Someone is away: no days that week.
  if (namedPeople.length && !explicit.length && !quantity && /\b(?:fallt|ausfallt|ausfiele|fehlt|krank|ferien|urlaub|abwesend|weg|nicht da)\b/.test(q) && (ready || maybe)) return {...slots,raw:`${raw.replace(/\bnicht\b/gi,'')} (da)`,quantity:{n:0,unit:'day'},kind:'capacity'}
  // A supposition is tried out in the draft like an instruction. Only its own clause names the task.
  const clause = raw.match(/\b(?:wenn|falls|angenommen)\b[,:]?\s*(.+)/i)?.[1]?.split(/\s[—–-]\s/)[0]
  const loses = /\b(?:verlier\w*|einbuss\w*|wegf\w*)\b/.test(q)
  if (clause && !loses && !namedPeople.length) {
    const c = fold(clause), t = taskHits(p,clause), many = readQuantity(clause), on = readDate(clause,s.seed.today)
    const shifts = /\b(?:verschieb\w*|schieb\w*|spater|fruher|anfang\w*|beginn\w*|start\w*|rutsch\w*)\b/.test(c)
    const way = /\b(?:kurzer|weniger|fruher|schneller)\b/.test(c) ? -1 : 1
    const withTask = (e: Edit, direction: -1 | 0 | 1): Intent => ({...slots,tasks:t,quantity:many,date:on,kind:'edit',edit:e,direction,target:[],include:false})
    // "erst am Dienstag fertig": the start moves so that the end falls on that day.
    if (t.length === 1 && !many && on.kind === 'date' && /\berst\b.*\bfertig\b/.test(c) && t[0]!.days) {
      const end = forecast(p).bars.get(t[0]!.id)?.end ?? ''
      let d = on.value
      if (!/\d/.test(clause)) while (d < end) d = addDays(d,5)
      return {...withTask('move',1),date:{kind:'date',value:addDays(d,1 - t[0]!.days)}}
    }
    if (t.length && many) return withTask(shifts ? 'move' : 'duration', shifts || /\b(?:langer|mehr|zusatzlich|kurzer|weniger)\b/.test(c) ? way : 0)
    if (t.length && shifts && on.kind === 'date') return withTask('move',1)
    if (t.length && /\b(?:spater|raus|weglass\w*|streich\w*|rausnehm\w*|verzicht\w*|ohne)\b/.test(c)) return withTask('scope',0)
  }
  if (!explicit.length && last && (last.op === 'days' || last.op === 'start') && /\bnoch(?:mals?| einmal)?\b.*\b(?:mehr|langer|spater|einen?|einer|zwei|drei|\d+)\b|^(?:und )?(?:noch )?(?:\d+|einen?|zwei|drei|vier) (?:weitere\w*|dazu|obendrauf|mehr)\b/.test(q)) {
    const t = p.tasks.find(x => x.id === last.task)
    if (t) return {...slots,tasks:[t],quantity:quantity ?? readQuantity(raw.replace(/(\d+|eine?n?|zwei|drei|vier)\s+(?:weitere\w*|dazu|mehr|obendrauf)/i,'$1 Tage')) ?? {n:1,unit:'day'},kind:'edit',edit:last.op === 'days' ? 'duration' : 'move',direction:/\b(?:weniger|kurzer|fruher)\b/.test(q) ? -1 : 1,target:[],include:false}
  }
  if (!raw.endsWith('?') && (p.tasks.length === 0 && (date.kind !== 'none' || quantity !== null || /^(?:ich|wir) (?:plan|will|woll|organisier|mach|mocht)\w*/.test(q)) || /\bneue aufgabe\b/.test(q)
    || !explicit.length && /^(?:danach|dann|zuletzt|vorher|davor|ausserdem|zusatzlich)\b.*\b(?:muss|mussen|soll|sollen|wollen|brauch\w*|kommt)\b/.test(q))) return of('bootstrap')
  if (!raw.endsWith('?') && (p.tasks.length === 0 && (/\b(?:zuerst|danach|anschliessend|wir wollen|wir brauchen|wir planen|als erstes)\b/.test(q)
    || quantity && /^[^,;]+[,;].*\b(?:macht|ubernimmt)\b/.test(q))
    || !p.milestone && /^(?:wir wollen\b|wir planen\b|termin[,:]|meilenstein[,:])/.test(q) && date.kind!=='none')) return of('bootstrap')
  if (/\b(?:was (?:genau )?(?:heisst|bedeutet|ist|verstehst du unter)|definier\w*)\b.*\b(?:puffer|arbeitstag\w*|abhangigkeit|freigabe|prognose)\b/.test(q)) return fact('definition')
  if (/\b(?:team|gruppe|runde|alle)\b/.test(q) && /\b(?:schreib\w*|meld\w*|nachricht|update|entwurf|text|info|sag\w*|status|stand)\b/.test(q) || view === 'update') return of('update')
  if (/\b(?:beschlossen|entschied\w*|entscheiden|entscheid\w*|vereinbart|abgemacht)\b|\bauf welchem stand\b/.test(q) && !/\b(?:sicher|belegt|beweis)\b/.test(q)) return of('decisions')
  if (/\b(?:sicher|bewiesen|nachgewiesen|bestatigt|erwiesen|belegt|beleg\w*|gewiss|seit wann)\b/.test(q) && !/\b(?:schaffen|fertig|bis|rechtzeitig|kapazitat|belegung|auslastung)\b/.test(q)) return of('certainty')
  if (/\bwelche davon\b/.test(q)) {
    switch (prev?.answer?.figure?.kind) {
      case 'capacity': return of('capacity')
      case 'sequence': return of('debug')
      case 'tests': return of('evidence')
      case 'plan': return of(s.edits.length ? 'consequence' : 'blockers')
      case 'graph': return of('blockers')
      default: return of('options')
    }
  }
  if (/\b(?:verlieren|wegfallen|einbussen|alternativ\w*|option\w*|variante\w*|moglichkeit\w*|auswege?)\b/.test(q) || view === 'options') return of('options')
  if (/\b(?:doppelt|zweimal|doppel\w*|buch\w*|schreibvorgang\w*)\b/.test(q) && /\b(?:warum|wieso|weshalb|wie|wo|welch\w*|zeig\w*|passiert|ausgelost|entsteh\w*)\b/.test(q)
    || view === 'sequence' || s.evidence.traces.some(t => hasName(raw,t.id))) return of('debug')
  if (s.evidence.runs.length && /\b(?:gebracht|genutzt|gewirkt|hilft|besser)\b/.test(q) && !/\b(?:plan|termin)\b/.test(q)) return of('evidence')
  if (/\b(?:geholfen|behoben|nachtest\w*|testergebnis\w*|testlauf\w*|nachgetestet|getestet|ungepruft)\b|\b(?:wirkt)\b(?!.*\baus\b)|\bvorher\b.*\bnachher\b|\b(?:noch|weiterhin)\b.*\b(?:fehlsch\w*|fehl\w*|scheitert|offen|kaputt)\b/.test(q) || view === 'tests') return of('evidence')
  if (!(explicit.length && quantity && lasts && !present) && /\b(?:kapazitat|auslastung|uberlast\w*|\w*belegung|uberschneid\w*)\b|\b(?:zeit|frei|verfugbar|da|platz|passt|drin|stemmen)\b.*\b(?:woche|tage?|arbeitstage?)\b|\b(?:woche|tage?|arbeitstage?)\b.*\b(?:zeit|frei|verfugbar|da|platz|passt|drin|stemmen)\b/.test(q)
    || quantity && people.length && !explicit.length && /\b(?:kann|konnen)\b.*\b(?:\w*woche|nur|bloss)\b/.test(q) || view === 'capacity') return of('capacity')
  if (/\b(?:wer|wem|zustandig)\b/.test(q) && explicit.length) return fact('owner')
  if (/\b(?:wie lang\w*|wie viel\w* tage)\b/.test(q) && !/\b(?:langer|kurzer)\b/.test(q) && explicit.length) return fact('duration')
  if (/\b(?:halt|halten)\b.*\bauf\b|\b(?:aufhalt\w*|klemmt|hakt|stockt|harzt|hindert|behindert|engpass|im weg|hang(?:t|en)? \w*\s*(?:alles )?(?:an|von))\b/.test(q)) return of('blockers')
  if (/\b(?:block\w*|abhang\w*|vorganger|nachfolger|flaschenhals|bremst|worauf|woran)\b|\bwart\w*\b.*\bauf\b/.test(q) || view === 'graph') return of('blockers')
  // "auf 3 Tage" is a length, "um 3 Tage" a shift.
  const toLength = quantity !== null && /\bauf\s+(?:insgesamt\s+|genau\s+|nur\s+)?(?:\d+|eine?n?|zwei|drei|vier|funf|sechs|sieben|acht|neun|zehn)\s+(?:arbeits|werk)?(?:tag|woch)/.test(q)
  const move = !toLength && /\b(?:verschieb\w*|schieb\w*|zieh\w*|ruck(?:e|en|t|st)?|verleg\w*|setz\w*|leg\w*|start\w*)\b/.test(q)
  const duration = toLength || /\b(?:langer|kurzer|dauer\w*|brauch\w*|schatz\w*|reduzier\w*|verlang\w*|verkurz\w*|ansetz\w*|bemess\w*|einrechn\w*)\b/.test(q)
  const drop = /\b(?:raus|streichen|streich|entfern\w*|weglassen|weglass\w*|ausklammer\w*|park\w*|spater\w* version|wieder rein|wieder dazu)\b/.test(q)
  const after = raw.match(/\b(?:erst\s+)?nach\s+(?!\S+\s+(?:arbeits)?(?:tag|woche))(.+)/i)
  const before = raw.match(/\b(?:noch\s+)?vor\s+(.+)/i)
  const dependency = after ?? before
  const readOnly = /^(?:wann|warum|wieso|wo|weshalb|wie|was|wer|welch\w*|wurde|ist|sind|war|kann|konnen|komme|kommen|schaffen|reicht|halt|hinten|wenn)\b/.test(q)
  const scheduleAsk = /\b(?:fertig|freigabe|frist|termin|rechtzeitig|schaff\w*|reicht|klappt|steht|landen|bang|knapp|puffer|zu spat|kippt|hauen|geht sich|hinhaut)\b/.test(q)
  const milestoneNamed = !!p.milestone && hasName(raw,p.milestone.name)
  const imperative = !readOnly || /^(?:kannst|konntest|magst|wurdest)\s+du\b/.test(q)
  if ((move || duration || drop || dependency || quantity && people.length) && /\b(?:nicht(?! mehr)|keinesfalls|bloss nicht)\b/.test(q) && !/\bnicht langer als\b/.test(q)) return of('negated')
  const reverseOrder = raw.match(/^nach\s+(.+?)\s+erst\s+(.+)/i)
  if (reverseOrder && !readOnly) return {...slots,kind:'edit',edit:'dependency',tasks:taskHits(p,reverseOrder[2]!),target:taskHits(p,reverseOrder[1]!),direction:0,include:false}
  if (dependency && !readOnly && date.kind === 'none' && !/\bnach (?:vorn\w*|hinten|oben|unten|links|rechts)\b/.test(q)) {
    const left = taskHits(p,raw.slice(0,dependency.index)), right = taskHits(p,dependency[1]!)
    if (left.length || right.length) return { ...slots, kind:'edit', edit:'dependency', tasks:after ? left : right, target:after ? right : left, direction:0, include:false }
  }
  if (drop && imperative) return edit('scope',0,[],/wieder/.test(q))
  if (duration && imperative && (!move || /\b(?:langer|kurzer)\b/.test(q))) return edit('duration',
    /\bauf\s+(?:insgesamt\s+)?(?:\d|eine?\b|einen\b|zwei\b|drei\b|vier\b|funf\b)/.test(q) ? 0
      : /\b(?:kurzer|verkurz\w*|weniger)\b/.test(q) ? -1 : /\b(?:langer|verlang\w*|mehr|zusatzlich)\b/.test(q) ? 1 : 0)
  if (move && imperative && !milestoneNamed) return edit('move', /\b(?:vorverleg\w*|fruher|nach vorn\w*|vorzieh\w*|vor|zuruck)\b/.test(q) ? -1 : 1)
  if (move && imperative && milestoneNamed) return of('options')
  if (/\b(?:ubernimmt|zuweisen|zuordnen)\b/.test(q) && imperative) return edit('owner')
  if (/\bwann\b/.test(q) && !/\b(?:fertig|fruhest\w*|neu|wirklich|land\w*)\b/.test(q) && (milestoneNamed || /\b(?:termin|abgabe)\b/.test(q))) return fact('promise')
  if (/^(?:und )?(?:ist das|macht das|stort das|andert das|spielt das)\b.*\b(?:was|etwas|schlimm|problem|tragisch|rolle|egal)\b/.test(q)) return of('consequence')
  if (view === 'plan' || date.kind !== 'none' || scheduleAsk || milestoneNamed) return dateQuestion()
  if (correction && tasks.length) {
    const priorKind = prev?.answer?.figure?.kind
    if (priorKind === 'plan' || priorKind === 'graph') return of('blockers')
    if (prev && /\bwer\b/.test(fold(prev.text))) return fact('owner')
    if (priorKind === 'tests' || priorKind === 'sequence') return of('evidence')
    return of('blockers')
  }
  if (!s.edits.length && /^(?:und )?(?:danach|dann)[?! .]*$/.test(q)) {
    if (prev?.answer?.figure?.kind === 'sequence') return of('debug')
    if (prev?.answer?.figure?.kind === 'tests') return of('evidence')
  }
  if (/\b(?:jetzt|nun|danach|dann|schlimm|folgen|auswirk\w*|geandert|kann das so|was macht das|was bedeutet das|was heisst das|und damit|und so|stehts damit|weiter)\b|\bwirk\w* sich\b.*\baus\b/.test(q)) return of('consequence')
  if (/^(?:aber )?(?:wieso|warum|weshalb|wie kommt.s|wie kommt das)(?: (?:denn|eigentlich|genau|das|so|bloss|nur))*\s*[?!.]*$/.test(q)) {
    if (prev?.answer?.figure?.kind === 'sequence' || prev?.answer?.figure?.kind === 'tests') return of('debug')
    if (prev?.answer?.figure?.kind === 'options') return of('options')
    return of(s.edits.length ? 'consequence' : 'blockers')
  }
  if (/\b(?:schlimm|problem|tragisch|dramatisch|kritisch|stort|verkraft\w*|ausmach\w*|folge|wirkt)\b/.test(q)) return of('consequence')
  if (/^(?:und|na|also|hm+|ja und|na und)[\s?!.]*$/.test(q)) return s.edits.length ? of('consequence') : p.milestone ? dateQuestion() : of('unknown')
  if (/\bwas (?:machen|tun|konnen|sollen)\b|\bwie weiter\b|\b(?:empfiehl\w*|schlagst|ratst|rat)\b/.test(q)) return of('options')
  if (/\b(?:viel|genug|ausgelastet|beschaftigt|uberladen|uberfordert)\b/.test(q) && (people.length || /\b(?:zu tun|arbeit|woche)\b/.test(q))) return of('capacity')
  // Words from the recorded evidence itself: devices, networks, the defect, what the traces describe.
  const e = s.evidence, heard = words(raw).filter(w => w.length > 4)
  const meets = (text: string) => { const own = words(text); return heard.some(w => own.some(o => o.length > 4 && (o.startsWith(w.slice(0,Math.max(4,w.length-2))) || w.startsWith(o.slice(0,Math.max(4,o.length-2)))))) }
  if (e.runs.length && (/\b(?:gerat\w*|bug\w*|fehler\w*|defekt\w*|kaputt|testet|tests?)\b/.test(q) || e.runs.some(r => r.cells.some(c => meets(`${c.device} ${c.network}`))))) return of('evidence')
  if (e.defects.length && /\b(?:warum|wieso|weshalb|wie|woher|seit|stehen|steht|sehe|sieht)\b/.test(q) && (e.defects.some(d => meets(d.title)) || e.traces.some(t => t.steps.some(x => meets(x.detail))))) return of('debug')
  if (s.edits.length && /\b(?:passt|geht|geschoben|verschoben|geandert|angepasst|gedreht|ok|okay|gut)\b/.test(q)) return of('consequence')
  return of('unknown')
}

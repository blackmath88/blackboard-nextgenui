// The rules in understand.ts read dates, lengths and names exactly. The classifier knows more ways to ask.
// Here both are compared: the classifier decides where the rules found nothing, or where it is clearly surer.
import type { State } from '../core/journal.ts'
import { classify, type Label } from './classify.ts'
import { fold, taskHits, words } from './read.ts'
import type { Intent } from './understand.ts'

/** Readings of the rules that a label agrees with. */
const same: Record<Label, ReadonlyArray<string>> = {
  date:['date','consequence'], consequence:['consequence','date'], blockers:['blockers','evidence','fact:relation','fact:fallout'], fallout:['fact:fallout','blockers'],
  capacity:['capacity','fact:who-could'], absence:['capacity'], person:['fact:person','capacity'], people:['fact:crew'], options:['options'],
  move:['edit:move'], length:['edit:duration'], depend:['edit:dependency'], drop:['edit:scope'], restore:['edit:scope'], assign:['edit:owner'], add:['bootstrap'],
  keep:['negated'], undo:['undo'], task:['fact:task','fact:duration'], 'why-then':['fact:start','blockers'], next:['fact:after'], owner:['fact:owner'], promise:['fact:promise'],
  decisions:['decisions'], update:['update'], debug:['debug'], evidence:['evidence'], certainty:['certainty'], traces:['fact:traces'], 'next-test':['fact:next-test'],
  meaning:['fact:definition'], small:['small'], outside:['fact:outside','unknown'],
}
const key = (i: Intent) => i.kind === 'fact' ? `fact:${i.fact}` : i.kind === 'edit' ? `edit:${i.edit}` : i.kind

const reading = (s: State, i: Intent, label: Label): Intent | null => {
  const { raw, people, date, quantity, week, view } = i, q = fold(raw), p = s.draft
  const before = s.turns.slice(0,-1).filter(t => t.answer).at(-1)?.answer?.figure?.focus.task
  const named = taskHits(p,raw), tasks = named.length ? named : i.tasks.length ? i.tasks : p.tasks.filter(t => t.id === before)
  const own = { raw, tasks:named.length ? named : i.tasks, people, date, quantity, week, view }, about = { ...own, tasks }
  const asked = raw.trim().endsWith('?'), maybe = /\b(?:wenn|falls|angenommen|ware|waren|wurde|wurden|konnen wir|kannst du)\b/.test(q), may = !asked || maybe
  const edit = (e: 'move' | 'duration' | 'scope' | 'owner', direction: -1 | 0 | 1 = 0, include = false): Intent => ({...about,kind:'edit',edit:e,direction,target:[],include})
  const one = tasks.length === 1
  const runs = s.evidence.runs.length > 0 || s.evidence.defects.length > 0
  if (!runs && ['debug','evidence','certainty','traces','next-test'].includes(label)) return null
  switch (label) {
    case 'date': case 'consequence': case 'blockers': case 'capacity': case 'options': case 'undo': case 'decisions': case 'update': case 'debug': case 'evidence': case 'certainty': case 'small': return {...own,kind:label}
    case 'keep': return asked ? null : {...own,kind:'negated'}
    case 'add': return asked ? null : {...own,kind:'bootstrap'}
    case 'fallout': return one ? {...about,kind:'fact',fact:'fallout'} : {...own,kind:'blockers'}
    case 'task': return one ? {...about,kind:'fact',fact:'task'} : tasks.length ? null : {...own,kind:'date'}
    case 'why-then': return one ? {...about,kind:'fact',fact:'start'} : null
    case 'next': return one ? {...about,kind:'fact',fact:'after'} : null
    case 'owner': return tasks.length ? {...about,kind:'fact',fact:'owner'} : null
    case 'person': return people.length === 1 ? {...own,kind:'fact',fact:'person'} : null
    case 'people': return {...own,kind:'fact',fact:'crew'}
    case 'promise': return {...own,kind:'fact',fact:'promise'}
    case 'traces': return {...own,kind:'fact',fact:'traces'}
    case 'next-test': return {...own,kind:'fact',fact:'next-test'}
    case 'meaning': return /puffer|arbeitstag|abhangigkeit|freigabe|prognose|kette/.test(q) ? {...own,kind:'fact',fact:'definition'} : null
    case 'outside': return i.kind === 'unknown' ? i : {...own,kind:'unknown'}
    case 'absence': return people.length !== 1 ? null : {...own,raw:`${raw.replace(/\b(?:nicht|hochstens|nur)\b/gi,'')} (da)`,quantity:quantity && /\b(?:da|nur|noch)\b/.test(q) ? quantity : {n:0,unit:'day'},kind:'capacity'}
    case 'move': return may && one && (date.kind === 'date' || quantity) ? edit('move',/\b(?:fruher|vor|vorzieh\w*|vorverleg\w*|eher)\b/.test(q) ? -1 : 1) : null
    case 'length': return may && one && quantity ? edit('duration',/\b(?:langer|mehr|zusatzlich|obendrauf|dazu)\b/.test(q) && !/\bstatt\b/.test(q) ? 1 : /\b(?:kurzer|weniger|schneller)\b/.test(q) && !/\bstatt\b/.test(q) ? -1 : 0) : null
    case 'drop': return may && one ? edit('scope') : null
    case 'restore': return may && one ? edit('scope',0,true) : null
    case 'assign': return may && one && people.length === 1 && tasks[0]!.who !== people[0] ? edit('owner') : null
    case 'depend': return null
  }
}
/** Readings so specific that no guess may replace them. */
const exact = ['fact:relation','fact:who-could','fact:crew','fact:start','fact:traces','fact:next-test','fact:outside','fact:definition','undo']
export const LIMITS = { unknown:0.3, over:0.7, edit:0.8, doubt:0.06 }
/** A message of two sentences is judged by all of it and by its last one, where the question stands. */
const guess = (s: State, raw: string) => {
  const last = raw.split(/(?<=[.!?;:])\s+|\s+[—–-]\s+/).filter(x => words(x).length > 3).at(-1), whole = classify(s.draft,raw)
  if (!last || last.length > raw.length - 4) return whole
  const part = new Map(classify(s.draft,last).map(x => [x.label,x.p]))
  return whole.map(x => ({ label:x.label, p:(x.p + part.get(x.label)!) / 2 })).sort((a,b) => b.p - a.p)
}
export const route = (s: State, i: Intent): Intent => {
  const all = guess(s,i.raw), top = all[0]!, mine = key(i)
  if (exact.includes(mine) || same[top.label].includes(mine)) return i
  const rule = all.filter(x => same[x.label].includes(mine)).reduce((n,x) => n + x.p,0)
  const lost = i.kind === 'unknown' || i.kind === 'edit' && !i.tasks.length || mine === 'edit:dependency' && i.kind === 'edit' && !i.target.length
  // Two words say too little on their own: "Und jetzt?" lives from what came before. A friendly word is no reason to skip a question.
  if (!lost && (words(i.raw).length < 4 || top.label === 'small')) return i
  // A change that was read with its task and its number stays one.
  if (i.kind === 'edit' && !lost && i.edit !== 'owner' && !(i.edit === 'dependency' && i.target.length !== 1)) return i
  for (const { label, p } of all.slice(0,2)) {
    if (!lost && (p < LIMITS.over || rule > LIMITS.doubt) || p < LIMITS.unknown) break
    const other = reading(s,i,label)
    if (other && (other.kind !== 'edit' && other.kind !== 'bootstrap' || p >= LIMITS.edit || lost && p >= 0.5)) return other
    if (!lost) break
  }
  return i
}

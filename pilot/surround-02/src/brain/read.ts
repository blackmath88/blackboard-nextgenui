import { addDays, isDate } from '../core/calendar.ts'
import type { Plan, Task } from '../core/model.ts'

export const fold = (s: string) => s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/(?<![aeq])ue(?!rst|ll)/g, 'u') // not in "dauert", "neue", "zuerst", "aktuell"
/** Spoken short forms, written out. Only forms that mean one thing. */
const spoken: Record<string,string> = { is:'ist', sin:'sind', isses:'ist es', dag:'Tage', däg:'Tage', eim:'einem', oan:'einen', zwoa:'zwei', ned:'nicht', jetz:'jetzt', hintn:'hinten', vilmal:'vielmal', ging:'ginge', öppis:'etwas', wieviel:'wie viel', wieviele:'wie viele', ham:'haben', hab:'habe', habs:'habe es', nen:'einen', nem:'einem', ner:'einer', n:'einen', aufn:'auf den', aufm:'auf dem', aufs:'auf das', mitm:'mit dem', mitn:'mit den', vom:'von dem', fuers:'für das', fürs:'für das', eigtl:'eigentlich', grad:'gerade', grade:'gerade', nich:'nicht', net:'nicht', nochma:'nochmal', ausm:'aus dem', inner:'in der', wirds:'wird es', gehts:'geht es', haengts:'hängt es', hängts:'hängt es', hakts:'hakt es', wars:'war es', habn:'haben' }
export const writeOut = (s: string): string => s.replace(/(?<![\p{L}\d.-])\p{L}+(?![\p{L}\d.-]*\d)(?!-)/gu, w => { const x = Object.hasOwn(spoken,w.toLowerCase()) ? spoken[w.toLowerCase()]! : w; return x })
export const words = (s: string): string[] => fold(s).match(/[a-z0-9]+/g) ?? []
const stop = new Set(words('der die das den dem des ein eine einer einen einem und oder auf von mit fur nach vor am an im in um es er sie wir du mir ist sind war noch nur nicht bitte geraten gerat erst jetzt wer was wie wann tun dann mehr heute arbeitstage arbeitstag tage tag woche wochen start starten machen schieben ruckt dauert soll aus raus weg lang langer kurzer nachher vorher fruher spater null eins zwei zwo drei vier funf sechs sieben acht neun zehn elf zwolf'))
const stem = (s: string) => s.replace(/(?:eren|ern|en|er|es|e|s)$/, x => s.length - x.length >= 4 ? '' : x)
const distance = (a: string, b: string): number => {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i])
  rows[0] = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    rows[i]![j] = Math.min(rows[i-1]![j]! + 1, rows[i]![j-1]! + 1, rows[i-1]![j-1]! + Number(a[i-1] !== b[j-1]))
    if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) rows[i]![j] = Math.min(rows[i]![j]!, rows[i-2]![j-2]! + 1)
  }
  return rows[a.length]![b.length]!
}
const wordScore = (q: string, a: string) => {
  if (q === a) return 8
  const x = stem(q), y = stem(a)
  if (x === y) return 7
  if (x.length >= 4 && (y.includes(x) || (y.length >= 4 && x.includes(y)))) return 6
  if (Math.min(x.length, y.length) >= 4 && Math.abs(x.length - y.length) <= 1 && distance(x, y) <= 1) return 4
  if (x.length >= 5 && y.includes(x.slice(0, -1)) && x.length < y.length) return 3
  return 0
}
export const taskHits = (p: Plan, raw: string): Task[] => {
  const q = words(raw).filter(w => !stop.has(w))
  const scores = p.tasks.map(t => {
    const name = words(t.name).filter(w => !stop.has(w))
    const ids = words(t.id)
    const full = name.length > 1 && ` ${q.join(' ')} `.includes(` ${name.join(' ')} `)
    const score = q.reduce((sum,w) => sum + Math.max(0, ...name.map(a => wordScore(w,a)),
      ...ids.map(a => w === a ? 8 : a.length >= 5 ? wordScore(w,a) : 0)), full ? 12 : 0)
    return { t, score }
  })
  const max = Math.max(0, ...scores.map(x => x.score))
  return max === 0 ? [] : scores.filter(x => x.score === max).map(x => x.t)
}
const plain = (s: string) => words(s).join(' ')
export const hasName = (raw: string, name: string) => !!plain(name) && ` ${plain(raw)} `.includes(` ${plain(name)} `)
export const peopleHits = (p: Plan, raw: string) => [...new Set([...p.tasks.map(t => t.who), ...p.availability.map(a => a.who)])]
  .filter((w): w is string => !!w && hasName(raw,w))

const months = words('Januar Februar März April Mai Juni Juli August September Oktober November Dezember')
const weekdays = words('Sonntag Montag Dienstag Mittwoch Donnerstag Freitag Samstag')
const datePattern = new RegExp(`\\b(\\d{1,2})\\.\\s*(${months.join('|')}|\\d{1,2})(?:[.\\s]+(\\d{4}))?\\b`)
const stamp = (y: number, m: number, d: number) => `${String(y).padStart(4,'0')}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`
const offset = (iso: string, n: number) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86400000).toISOString().slice(0,10)
export type DateSlot = { readonly kind: 'none' | 'invalid' } | { readonly kind: 'date'; readonly value: string }
export const readDate = (raw: string, today: string): DateSlot => {
  const q = fold(raw)
  const iso = q.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0]
  if (iso) return isDate(iso) ? { kind:'date', value:iso } : { kind:'invalid' }
  const m = q.match(datePattern)
  if (m) {
    const month = /^\d/.test(m[2]!) ? Number(m[2]) : months.indexOf(m[2]!) + 1
    const year = Number(today.slice(0,4))
    const first = stamp(m[3] ? Number(m[3]) : year, month, Number(m[1]))
    const d = !m[3] && Number(today.slice(5,7)) >= 11 && month <= 2 ? stamp(year+1,month,Number(m[1])) : first
    return isDate(d) ? { kind:'date', value:d } : { kind:'invalid' }
  }
  // "am Mittwoch 14." or "der 15.": a day of this month, or of the next one when it has passed.
  const bare = q.match(/\b(?:am|der|den|dem|bis|ab|zum|vor|montag|dienstag|mittwoch|donnerstag|freitag)\s+(?:dem |den )?(\d{1,2})\.(?!\s*\d)/)
  if (bare) {
    const y = Number(today.slice(0,4)), mo = Number(today.slice(5,7)), n = Number(bare[1])
    const d = n < Number(today.slice(8)) ? stamp(mo === 12 ? y+1 : y,mo === 12 ? 1 : mo+1,n) : stamp(y,mo,n)
    return isDate(d) ? { kind:'date', value:d } : { kind:'invalid' }
  }
  if (/\bubermorgen\b/.test(q)) return { kind:'date', value:offset(today,2) }
  if (/\bmorgen\b/.test(q)) return { kind:'date', value:offset(today,1) }
  if (/\bheute\b/.test(q)) return { kind:'date', value:today }
  // "ab der zweiten Aprilwoche": the Monday of that week, counted from the first full week of the month.
  const nth = q.match(new RegExp(`\\b(erste|zweite|dritte|vierte)\\w* (${months.join('|')})\\s?woche\\b`))
  if (nth) {
    const y = Number(today.slice(0,4)), mo = months.indexOf(nth[2]!) + 1, first = stamp(mo < Number(today.slice(5,7)) ? y+1 : y,mo,1)
    const wait = (8 - new Date(first + 'T00:00:00Z').getUTCDay()) % 7
    return { kind:'date', value:offset(first,wait + 7 * ['erste','zweite','dritte','vierte'].indexOf(nth[1]!)) }
  }
  // The day a word points at ("auf Freitag") goes before one that is only mentioned.
  const named = weekdays.join('|')
  const wd = weekdays.indexOf(q.match(new RegExp(`\\b(?:auf|bis|ab)\\s+(?:den |zum |nachsten |kommenden )?(${named})`))?.[1] ?? q.match(new RegExp(`\\b(${named})\\b`))?.[1] ?? '')
  if (wd < 0) {
    const day = new Date(today + 'T00:00:00Z').getUTCDay()
    return /\b(?:auf|in|ab|erst) (?:die |der )?(?:nachste|kommende)\w* woche\b/.test(q) ? { kind:'date', value:offset(today,(8 - day) % 7 || 7) } : { kind:'none' }
  }
  const day = new Date(today + 'T00:00:00Z').getUTCDay()
  let delta = (wd - day + 7) % 7
  if (/\bnachst\w*\b/.test(q)) delta = ((wd + 6) % 7) - ((day + 6) % 7) + 7
  return { kind:'date', value:offset(today,delta) }
}

const numberWords: Record<string,number> = { null:0, kein:0, keine:0, keinen:0, ein:1, eine:1, einen:1, einem:1, eins:1, zwei:2, zwo:2, drei:3, vier:4, funf:5, sechs:6, sieben:7, acht:8, neun:9, zehn:10, elf:11, zwolf:12 }
const unitPattern = new RegExp(`\\b(-?\\d+(?:[,.]\\d+)?|${Object.keys(numberWords).join('|')})\\s*(arbeits|werk|kalender)?(tag(?:e|en)?|woch(?:e|en))\\b`)
export type Quantity = { readonly n: number; readonly unit: 'day' | 'week' | 'calendar' }
export const readQuantity = (raw: string): Quantity | null => {
  const m = fold(raw).match(unitPattern)
  if (!m) return null
  return { n: numberWords[m[1]!] ?? Number(m[1]!.replace(',','.')), unit: m[2] === 'kalender' ? 'calendar' : m[3]!.startsWith('woch') ? 'week' : 'day' }
}
export const asDays = (q: Quantity) => q.n * (q.unit === 'week' ? 5 : 1)
export const readWeek = (raw: string, today: string, fallback: string): string => {
  const q = fold(raw), d = readDate(raw,today)
  if (/\bnachst\w* woche\b/.test(q)) return addDays(today,5)
  if (/\bdies\w* woche\b/.test(q)) return today
  return d.kind === 'date' ? d.value : /\bda\b/.test(q) ? today : fallback
}
/** One word that clearly belongs to a task's name. */
export const isTaskWord = (p: Plan, w: string) => words(w).some(q => !stop.has(q) && q.length > 2 && p.tasks.some(t => words(t.name).some(a => !stop.has(a) && wordScore(q,a) >= 4) || words(t.id).includes(q)))
export const isPersonWord = (p: Plan, w: string) => p.tasks.some(t => !!t.who && words(t.who)[0] === words(w)[0]) || p.availability.some(a => words(a.who)[0] === words(w)[0])

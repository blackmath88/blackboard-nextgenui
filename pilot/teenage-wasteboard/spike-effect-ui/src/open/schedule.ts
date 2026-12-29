// An open plan in days: tasks one after another, each as long as the person said, with an optional gap before it.
// Pure. No date is ever invented: without a start the plan counts "Day 1, Day 2 …", and a deadline is optional.
// Also the reader for lengths and dates in the person's own words, English and German: a number counts only together
// with its unit, so "3 days" can never pass as 3 weeks.

export type Unit = 'day' | 'week'

/** `days` is what the calculation uses; `unit` is the word the person used, kept for showing it back to them. */
export interface PlanTask { readonly key: string; readonly label: string; readonly days: number; readonly gapBefore: number; readonly unit: Unit }
/** `days`: due by the end of that day of the plan ("in 6 weeks" = 42). `date`: a calendar day the person named. */
export type Deadline = { readonly days: number } | { readonly date: string }
export interface PlanSpec { readonly tasks: ReadonlyArray<PlanTask>; readonly start: string | null; readonly deadline: Deadline | null }

/** Days count from 1 and include both ends: 3 days from the start are `startDay` 1 to `endDay` 3. */
export interface Bar {
  readonly key: string; readonly label: string; readonly days: number; readonly gapBefore: number; readonly unit: Unit
  readonly startDay: number; readonly endDay: number
  /** ISO calendar days, null when the person gave no start date. */
  readonly startDate: string | null; readonly endDate: string | null
}
export interface Schedule {
  readonly bars: ReadonlyArray<Bar>
  readonly finishDay: number; readonly finishDate: string | null
  /** Null without a deadline, or when the deadline is a date and the plan has no start date to measure it from. */
  readonly deadlineDay: number | null
  /** `deadlineDay - finishDay`: positive is time to spare, negative is late. Null when `deadlineDay` is. */
  readonly marginDays: number | null
  readonly late: boolean
}

export interface SaidLength { readonly length: number; readonly unit: Unit; readonly index: number; readonly end: number }
/** `year` is null when the person named none. `month` is 1–12. `index` and `end` delimit the words in the text. */
export interface SaidDate { readonly day: number; readonly month: number; readonly year: number | null; readonly index: number; readonly end: number }

const DAY_MS = 86_400_000
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const whole = (n: number, min: number) => Number.isSafeInteger(n) && n >= min
const realDay = (day: number, month: number, year: number) => {
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  return year >= 1 && year <= 9999 && day >= 1 && day <= ([31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0)
}
const isoParts = (iso: string) => {
  if (iso.length !== 10 || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null
  const year = +iso.slice(0, 4), month = +iso.slice(5, 7), day = +iso.slice(8)
  return realDay(day, month, year) ? { year, month, day } : null
}
const epochDay = (iso: string) => Date.parse(iso) / DAY_MS
const dateAt = (start: number, day: number) => {
  const date = new Date((start + (day - 1)) * DAY_MS)
  const year = date.getUTCFullYear()
  return year >= 1 && year <= 9999 ? date.toISOString().slice(0, 10) : null
}

/** Null when there are no tasks, a length is not a whole number from 1, a gap not one from 0, or a date not a real day. */
export const schedule = (plan: PlanSpec): Schedule | null => {
  if (plan.tasks.length === 0 || (plan.start !== null && !isoParts(plan.start))) return null
  const start = plan.start === null ? null : epochDay(plan.start)
  let deadlineDay: number | null = null
  if (plan.deadline !== null) {
    if ('days' in plan.deadline) {
      if (!whole(plan.deadline.days, 1)) return null
      deadlineDay = plan.deadline.days
    } else {
      if (!isoParts(plan.deadline.date)) return null
      if (start !== null) deadlineDay = epochDay(plan.deadline.date) - start + 1
    }
  }
  const bars: Bar[] = []
  let finishDay = 0, finishDate: string | null = null
  for (const { key, label, days, gapBefore, unit } of plan.tasks) {
    if (!whole(days, 1) || !whole(gapBefore, 0)) return null
    const startDay = finishDay + gapBefore + 1, endDay = startDay + (days - 1)
    if (!whole(endDay, 1)) return null
    const startDate = start === null ? null : dateAt(start, startDay)
    const endDate = start === null ? null : dateAt(start, endDay)
    if (start !== null && (startDate === null || endDate === null)) return null
    bars.push({ key, label, days, gapBefore, unit, startDay, endDay, startDate, endDate })
    finishDay = endDay
    finishDate = endDate
  }
  const marginDays = deadlineDay === null ? null : deadlineDay - finishDay
  return { bars, finishDay, finishDate, deadlineDay, marginDays, late: marginDays !== null && marginDays < 0 }
}

// Keep original offsets while reading each word and its immediate neighbours once.
const scan = (text: string) => {
  const tokens = Array.from(text.matchAll(/[\p{L}\p{M}\p{N}_]+|[^\s]/gu), ({ 0: raw, index }) =>
    ({ word: raw.normalize('NFC').toLowerCase(), index, end: index + raw.length }))
  const word = (i: number) => tokens[i]?.word ?? ''
  const tight = (i: number) => i >= 0 && i + 1 < tokens.length && tokens[i]!.end === tokens[i + 1]!.index
  const span = (first: number, next: number) => ({ index: tokens[first]!.index, end: tokens[next - 1]!.end })
  return { tokens, word, tight, span }
}
type Scan = ReturnType<typeof scan>

const lookup = <T>(table: Readonly<Record<string, T>>, word: string) => Object.hasOwn(table, word) ? table[word] : undefined
const EN: Readonly<Record<string, number>> = {
  a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
}
const DE: Readonly<Record<string, number>> = {
  ein: 1, eins: 1, eine: 1, einen: 1, einem: 1, einer: 1, zwei: 2, zwo: 2, drei: 3, vier: 4,
  fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwoelf: 12, dreizehn: 13, vierzehn: 14,
  fuenfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, zwanzig: 20, dreissig: 30, vierzig: 40,
  fuenfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90,
}
const german = (word: string) => word.replace(/[äöüß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c]!)
const deNumber = (word: string): number | undefined => {
  const places = /^(?:(.*)tausend(.*)|(.*)hundert(.*))$/.exec(word)
  if (places) {
    const large = places[1] !== undefined
    const head = places[large ? 1 : 3]!, tail = places[large ? 2 : 4]!
    const scale = large ? 1000 : 100
    if (head.includes('tausend') || tail.includes('tausend') || (!large && (head.includes('hundert') || tail.includes('hundert')))) return
    const count = head ? deNumber(head) : 1, rest = tail ? deNumber(tail) : 0
    if (count !== undefined && count < (large ? 1000 : 10) && rest !== undefined && rest < scale) return count * scale + rest
    return
  }
  const pair = /^(ein|zwei|drei|vier|fuenf|sechs|sieben|acht|neun)und(.+)$/.exec(word)
  if (!pair) return lookup(DE, word)
  const tens = lookup(DE, pair[2]!)
  return tens !== undefined && tens >= 20 ? lookup(DE, pair[1]!)! + tens : undefined
}
const amount = (word: string) => {
  if (word.length > 80) return undefined
  if (/^\d{1,16}$/.test(word)) return +word
  return lookup(EN, word) ?? deNumber(german(word))
}
const unitWord = (word: string): Unit | undefined =>
  /^(?:days?|tag(?:en?)?)$/.test(word) ? 'day' : /^(?:weeks?|wks?|wochen?)$/.test(word) ? 'week' : undefined
const adjective = (word: string) => word.length <= 80
  ? /^(.*?)(tägig|taegig|wöchig|woechig)(?:e[nrsm]?)?$/.exec(word)
  : null
const dash = (word: string) => /^[-‐‑‒–—−]$/.test(word)
const hyphen = (word: string) => /^[-‐‑]$/.test(word)
const choice = (word: string) => /^(?:to|through|thru|bis|or|oder|bzw|beziehungsweise|\/)$/.test(word) || dash(word)
const fraction = (word: string) => /^(?:half|quarter|halbe?[nrs]?|viertel|[¼½¾⅓⅔⅛])$/.test(word)
const qualifier = (word: string) => /^(?:not|no|minus|plus|negative|about|around|roughly|approximately|approx|under|over|least|most|knapp|etwa|circa|ca|ungefähr|rund|fast|mindestens|höchstens|nicht|[+±~<>≤≥])$/.test(word)

const unclearLength = ({ word, tight }: Scan, first: number, next: number) => {
  const prev = word(first - 1), prev2 = word(first - 2), after = word(next)
  if (qualifier(prev) || prev === '−' || (prev === '.' && qualifier(prev2)) || fraction(prev) || (prev === 'of' && fraction(prev2))) return true
  if ((dash(prev) || /^[.,/]$/.test(prev)) && tight(first - 1)) return true
  if (/^[:’']$/.test(prev) && tight(first - 2) && amount(prev2) !== undefined) return true
  if (choice(prev) && (amount(prev2) !== undefined || unitWord(prev2) !== undefined || choice(prev2))) return true
  if (/^(?:and|und)$/.test(prev) && (amount(prev2) !== undefined ||
    (unitWord(prev2) !== undefined && /^(?:between|zwischen)$/.test(word(first - 4))))) return true
  // Don't read only the last word of a spelled-out amount or the first part of a fraction.
  if (amount(prev) !== undefined && !/^(?:a|ein|eine|einen|einem|einer)$/.test(prev)) return true
  if (/^(?:hundred|thousand|million|hundert|tausend)$/.test(prev)) return true
  if (/^(?:between|zwischen)$/.test(prev) && /^(?:and|und)$/.test(after) && amount(word(next + 1)) !== undefined) return true
  if (choice(after) && (amount(word(next + 1)) !== undefined || fraction(word(next + 1)))) return true
  if (/^(?:and|und|plus|\+)$/.test(after) &&
    (fraction(word(next + 1)) || (amount(word(next + 1)) !== undefined && fraction(word(next + 2))))) return true
  return tight(next - 1) && (dash(after) || after === '/' || fraction(after))
}

/** Every length stated in the text, in order. "3 days", "three weeks", "a week", "drei Tage", "eine Woche". */
export const findLengths = (text: string): ReadonlyArray<SaidLength> => {
  const input = scan(text), { tokens, word, tight, span } = input
  const out: SaidLength[] = []
  for (let i = 0; i < tokens.length; i++) {
    let length = amount(word(i)), next = i + 1, unit: Unit | undefined
    if (length === undefined) {
      const adj = adjective(word(i))
      if (!adj || !adj[1]) continue
      length = amount(adj[1])
      unit = adj[2]!.startsWith('t') ? 'day' : 'week'
    } else if (hyphen(word(next))) {
      const adj = adjective(word(next + 1))
      unit = adj && !adj[1] ? (adj[2]!.startsWith('t') ? 'day' : 'week') : unitWord(word(next + 1))
      next += 2
    } else if (!tight(i)) {
      unit = unitWord(word(next++))
    }
    if (length === undefined || !whole(length, 1) || unit === undefined || unclearLength(input, i, next)) continue
    out.push({ length, unit, ...span(i, next) })
    i = next - 1
  }
  return out
}

const MONTHS: Readonly<Record<string, number>> = {
  jan: 1, january: 1, januar: 1, jaenner: 1, jän: 1, jänner: 1, feb: 2, february: 2, februar: 2,
  mar: 3, march: 3, mär: 3, märz: 3, maerz: 3, mrz: 3, apr: 4, april: 4, may: 5, mai: 5,
  jun: 6, june: 6, juni: 6, jul: 7, july: 7, juli: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, okt: 10, october: 10, oktober: 10,
  nov: 11, november: 11, dec: 12, dez: 12, december: 12, dezember: 12,
}
const monthAbbr = /^(?:jan|jän|feb|mar|mär|mrz|apr|jun|jul|aug|sept?|oct|okt|nov|dec|dez)$/
const shortNumber = /^\d{1,2}$/
const yearWord = /^\d{4}$/
const dateJoin = (word: string) => word === '/' || word === '+' || dash(word)
type DateRead = { day: number; month: number; year: number | null; next: number }

const numericDate = ({ word, tight }: Scan, i: number): DateRead | undefined => {
  const a = word(i), b = word(i + 2), c = word(i + 4)
  const joined = tight(i) && tight(i + 1) && tight(i + 2)
  if (joined && word(i + 1) === '-' && word(i + 3) === '-' && tight(i + 3) &&
    yearWord.test(a) && /^\d{2}$/.test(b) && /^\d{2}$/.test(c)) {
    return { day: +c, month: +b, year: +a, next: i + 5 }
  }
  if (!joined || word(i + 1) !== '.' || word(i + 3) !== '.' || !shortNumber.test(a) || !shortNumber.test(b)) return
  if (yearWord.test(c) && (tight(i + 3) || !dateJoin(word(i + 5)))) return { day: +a, month: +b, year: +c, next: i + 5 }
  if ((!tight(i + 3) && !/^\d/.test(c)) || /^[,;!?)"'”’\]]$/.test(c)) return { day: +a, month: +b, year: null, next: i + 4 }
  return undefined
}

const dayWord = (word: string) => {
  const match = /^(\d{1,2})(st|nd|rd|th)?$/.exec(word)
  if (!match) return
  const day = +match[1]!
  const suffix = day >= 11 && day <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][day % 10] ?? 'th'
  return !match[2] || match[2] === suffix ? day : undefined
}
const dateCue = /^(?:on|from|by|until|till|since|before|after|between|to|am|ab|bis|vom|zum|den|dem|vor|nach|seit|für)$/
const namedDate = ({ word, tight }: Scan, i: number): DateRead | undefined => {
  let day: number | undefined, month: number | undefined, monthWord: string, explicit = false, next = i + 1
  const first = word(i)
  if (lookup(MONTHS, first) !== undefined) {
    // A failed day-first reading must not become a month-first reading of its year.
    if (/^(?:\d{1,2}(?:st|nd|rd|th)?|\d{4})$/.test(word(i - 1)) ||
      (word(i - 1) === '.' && tight(i - 2) && shortNumber.test(word(i - 2)))) return
    monthWord = first
    month = lookup(MONTHS, monthWord)
    if (monthAbbr.test(monthWord) && word(next) === '.' && tight(i)) next++
    if (tight(next - 1) && word(next - 1) !== '.') return
    day = dayWord(word(next))
    explicit = !shortNumber.test(word(next++))
  } else {
    day = dayWord(first)
    if (day === undefined) return
    explicit = !shortNumber.test(first)
    if (word(next) === '.' && tight(i)) { explicit = true; next++ }
    else if (tight(i)) return
    if (word(next) === 'of' && !tight(next - 1) && !tight(next)) { explicit = true; next++ }
    monthWord = word(next++)
    month = lookup(MONTHS, monthWord)
    if (monthAbbr.test(monthWord) && word(next) === '.' && tight(next - 1)) next++
  }
  if (day === undefined || month === undefined) return
  const yearAt = word(next) === ',' ? next + 1 : next
  if (/^\d/.test(word(yearAt)) && (yearAt > next || !tight(next - 1) || word(next - 1) === '.')) {
    if (!yearWord.test(word(yearAt))) return
    return { day, month, year: +word(yearAt), next: yearAt + 1 }
  }
  // Bare May and March can be verbs, even in capitals at the start of a sentence.
  if (!explicit && /^(?:may|march)$/.test(monthWord) && !dateCue.test(word(i - 1))) {
    if (/^(?:i|we|you|they|will|can|must|might|should|may)$/.test(word(i - 1))) return
    if (/^[\p{L}\p{N}]/u.test(word(next)) && !/^(?:and|or|to|through|until|is|was|works)$/.test(word(next))) return
  }
  return { day, month, year: null, next }
}

/** Every calendar day stated in the text, in order. "12 March", "March 12, 2027", "12. März", "12.3.2027". */
export const findDates = (text: string): ReadonlyArray<SaidDate> => {
  const input = scan(text), { tokens, word, tight, span } = input
  const out: SaidDate[] = []
  for (let i = 0; i < tokens.length; i++) {
    const prev = word(i - 1)
    if (tight(i - 1) && (dateJoin(prev) || (prev === '.' && tight(i - 2)))) continue
    if (/^(?:version|ver|v|build|release)$/.test(prev) || (prev === '.' && /^(?:version|ver|v)$/.test(word(i - 2)))) continue
    const read = numericDate(input, i) ?? namedDate(input, i)
    if (!read) continue
    const { day, month, year, next } = read
    if (tight(next - 1) && (dateJoin(word(next)) || /^[\p{L}\p{M}\p{N}_]/u.test(word(next)) ||
      ((word(next) === '.' || word(next) === ':') && tight(next) && /^\d/.test(word(next + 1))))) continue
    if (realDay(day, month, year ?? 2000)) out.push({ day, month, year, ...span(i, next) })
    i = next - 1
  }
  return out
}

/** Did the person state this length, with this unit, in any of the texts? */
export const saidLength = (length: number, unit: Unit, texts: ReadonlyArray<string>): boolean =>
  texts.some((text) => findLengths(text).some((said) => said.length === length && said.unit === unit))

/** Did the person state this calendar day? A year they named must match; a year they left out is not held against it. */
export const saidDate = (iso: string, texts: ReadonlyArray<string>): boolean => {
  const date = isoParts(iso)
  return date !== null && texts.some((text) => findDates(text).some(({ day, month, year }) =>
    day === date.day && month === date.month && (year === null || year === date.year)))
}

/** "Day 3", or "14 Mar" when the plan has a start date. */
export const dayLabel = (day: number, start: string | null): string => {
  const date = start !== null && isoParts(start) && whole(day, 1) ? dateAt(epochDay(start), day) : null
  return date === null ? `Day ${day}` : `${+date.slice(8)} ${MONTH_LABELS[+date.slice(5, 7) - 1]}`
}

/** "2 days to spare", "1 day late", "on the deadline"; empty without a margin. */
export const marginText = (marginDays: number | null): string => {
  if (marginDays === null) return ''
  if (marginDays === 0) return 'on the deadline'
  const days = Math.abs(marginDays)
  return `${days} ${days === 1 ? 'day' : 'days'} ${marginDays < 0 ? 'late' : 'to spare'}`
}

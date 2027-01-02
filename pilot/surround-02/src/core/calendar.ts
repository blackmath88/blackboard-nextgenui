// Working days, Monday to Friday. No holidays: the app says so wherever it names a date. Dates are ISO strings, UTC inside.
const DAY = 86_400_000
const ms = (iso: string) => Date.parse(iso + 'T00:00:00Z')
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
const weekend = (t: number) => new Date(t).getUTCDay() % 6 === 0

export const isDate = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(ms(s)) && iso(ms(s)) === s
export const isWorkday = (d: string) => !weekend(ms(d))
/** The day itself if it is a working day, otherwise the next one. */
export const onWorkday = (d: string) => { let t = ms(d); while (weekend(t)) t += DAY; return iso(t) }
/** `n` working days later (earlier when negative). */
export const addDays = (d: string, n: number) => {
  let t = ms(d)
  for (let left = Math.abs(n); left > 0;) { t += Math.sign(n) * DAY; if (!weekend(t)) left-- }
  return iso(t)
}
/** Working days from a to b: 0 on the same day, negative when b is earlier. Both must be working days. */
export const daysBetween = (a: string, b: string): number => {
  if (a > b) return -daysBetween(b, a) || 0
  let n = 0
  for (let t = ms(a); t < ms(b);) { t += DAY; if (!weekend(t)) n++ }
  return n
}
export const mondayOf = (d: string) => { const t = ms(d); return iso(t - ((new Date(t).getUTCDay() + 6) % 7) * DAY) }
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
const WDL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']
const MO = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']
/** "Fr 15. Jan" */
export const short = (d: string) => `${WD[new Date(ms(d)).getUTCDay()]} ${+d.slice(8)}. ${MO[+d.slice(5, 7) - 1]!.slice(0, 3)}`
/** "Freitag, 15. Januar" */
export const long = (d: string) => `${WDL[new Date(ms(d)).getUTCDay()]}, ${+d.slice(8)}. ${MO[+d.slice(5, 7) - 1]}`
export const workdays = (n: number) => `${Math.abs(n)} ${Math.abs(n) === 1 ? 'Arbeitstag' : 'Arbeitstage'}`

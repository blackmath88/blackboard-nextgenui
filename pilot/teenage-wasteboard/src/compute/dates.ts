// Date helpers on ISO calendar days (YYYY-MM-DD), computed in UTC so results never depend on the host zone.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const
const DAY_MS = 86_400_000

const toUtc = (iso: string): number => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}

export const addDays = (iso: string, days: number): string =>
  new Date(toUtc(iso) + days * DAY_MS).toISOString().slice(0, 10)

export const addWeeks = (iso: string, weeks: number): string => addDays(iso, Math.round(weeks * 7))

/** b − a in whole days. */
export const diffDays = (a: string, b: string): number => Math.round((toUtc(b) - toUtc(a)) / DAY_MS)

/** en-GB short day: "30 Aug". */
export const formatDay = (iso: string): string => {
  const d = new Date(toUtc(iso))
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`
}

/** "15 days early" / "13 days late" / "on the deadline" from a margin (deadline − launch). */
export const formatMargin = (marginDays: number): string =>
  marginDays === 0 ? 'on the deadline'
    : `${Math.abs(marginDays)} day${Math.abs(marginDays) === 1 ? '' : 's'} ${marginDays > 0 ? 'early' : 'late'}`

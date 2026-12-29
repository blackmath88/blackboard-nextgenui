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

const todo = (): never => { throw new Error('not built yet') }

/** Null when there are no tasks, a length is not a whole number from 1, a gap not one from 0, or a date not a real day. */
export const schedule = (_plan: PlanSpec): Schedule | null => todo()

/** Every length stated in the text, in order. "3 days", "three weeks", "a week", "drei Tage", "eine Woche". */
export const findLengths = (_text: string): ReadonlyArray<SaidLength> => todo()

/** Every calendar day stated in the text, in order. "12 March", "March 12, 2027", "12. März", "12.3.2027". */
export const findDates = (_text: string): ReadonlyArray<SaidDate> => todo()

/** Did the person state this length, with this unit, in any of the texts? */
export const saidLength = (_length: number, _unit: Unit, _texts: ReadonlyArray<string>): boolean => todo()

/** Did the person state this calendar day? A year they named must match; a year they left out is not held against it. */
export const saidDate = (_iso: string, _texts: ReadonlyArray<string>): boolean => todo()

/** "Day 3", or "14 Mar" when the plan has a start date. */
export const dayLabel = (_day: number, _start: string | null): string => todo()

/** "2 days to spare", "1 day late", "on the deadline"; empty without a margin. */
export const marginText = (_marginDays: number | null): string => todo()

// STAND-IN. Keyword answers so the page can be built. The real one replaces this file and keeps `respond`.
import { long, workdays } from '../core/calendar.ts'
import type { Answer, FigureKind, State } from '../core/journal.ts'
import { forecast, options } from '../core/schedule.ts'

export const respond = (s: State): Answer => {
  const q = s.turns.at(-1)?.text.toLowerCase() ?? '', f = forecast(s.draft)
  const kinds: ReadonlyArray<readonly [RegExp, FigureKind]> = [[/freitag|plan|jetzt/, 'plan'], [/blockier/, 'graph'], [/woche|lea/, 'capacity'], [/zweimal/, 'sequence'], [/geholfen|test/, 'tests'], [/verlieren|möglich/, 'options'], [/team/, 'update']]
  const kind = kinds.find(([r]) => r.test(q))?.[1]
  return {
    text: [f.end ? `Nach dem jetzigen Plan sind wir am **${long(f.end)}** fertig, ${workdays(f.slack ?? 0)} ${(f.slack ?? 0) < 0 ? 'zu spät' : 'Luft'}. Es hängt an [[task:fix|Offline-Rückgabe reparieren]].` : 'Ein Datum lässt sich so nicht nennen.'],
    figure: kind ? { kind, focus: {}, asked: false } : null, apply: [],
    propose: kind === 'options' ? options(s.draft).map((o) => ({ kind: 'accept-option' as const, option: o.id })) : [], next: [],
    draft: kind === 'update' ? 'Kurzer Stand: Der Pilot ist für Freitag geplant.' : null,
  }
}

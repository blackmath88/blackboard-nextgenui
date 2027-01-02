import { long, workdays } from '../core/calendar.ts'
import type { Answer, State } from '../core/journal.ts'
import { forecast } from '../core/schedule.ts'
import { ambiguity, answer, blockers, consequence, dateAnswer, describe, instruct, planAnswer, safe, task } from './planning.ts'
import { fold } from './read.ts'
import { understand, type Intent } from './understand.ts'
import { bootstrap } from './bootstrap.ts'
import { certainty, debug, testResults } from './evidence.ts'
import { crew, waitsFor, whoCould, fallout, following, nextTest, personCard, runTraces, startReason, taskCard } from './tasks.ts'
import { capacityAnswer, compare, decisions, update } from './views.ts'

const fact = (s: State, i: Extract<Intent,{kind:'fact'}>): Answer => {
  const m = s.draft.milestone
  if (i.fact === 'outside') return answer(/^(?:kannst|konntest|wurdest|magst|schick|ruf|buch|bestell|erinner)/.test(fold(i.raw)) || i.people.length ? 'Das kann ich nicht. Ich kenne nur den Plan und die Belege dieses Projekts und schicke oder bestelle nichts.' : 'Das weiss ich nicht, ich kenne nur dieses Projekt.')
  if (i.fact === 'traces') return runTraces(s,i)
  if (i.fact === 'next-test') return nextTest(s,i)
  if (i.fact === 'person') return personCard(s,i,i.people[0]!)
  if (i.fact === 'crew') return crew(s)
  const end = forecast(s.draft).end
  if (i.fact === 'promise') return answer(m ? `Für «${safe(m.name)}» ist ${long(m.date)} zugesagt.${end ? ` Fertig sind wir nach Plan am ${long(end)}.` : ''}` : 'Es ist noch kein Termin zugesagt.')
  if (i.fact === 'definition') {
    const q = fold(i.raw)
    if (/puffer/.test(q)) return answer('Puffer sind die Arbeitstage zwischen dem berechneten Ende und dem zugesagten Termin.')
    if (/arbeitstag/.test(q)) return answer('In diesem Plan zählen Montag bis Freitag als Arbeitstage, ohne Abzug von Feiertagen.')
    if (/abhangigkeit/.test(q)) return answer('Eine Abhängigkeit bedeutet, dass eine Aufgabe erst nach einer anderen anfangen kann.')
    if (/freigabe/.test(q)) return answer('Eine Freigabe ist die Entscheidung, dass eine Version bereit für ihren Einsatz ist.')
    return answer('Eine Prognose ist das berechnete Ende nach dem aktuellen Plan, keine Zusage.')
  }
  if (i.tasks.length > 1) return ambiguity(s,i.tasks)
  const t = i.tasks[0]
  if (!t) return answer('Welche Aufgabe meinst du?')
  if (i.fact === 'relation') return i.other ? waitsFor(s,i,t,i.other) : blockers(s,i)
  if (i.fact === 'who-could') return whoCould(s,i,t)
  if (i.fact === 'task') return taskCard(s,i,t)
  if (i.fact === 'start') return startReason(s,i,t)
  if (i.fact === 'after') return following(s,i,t)
  if (i.fact === 'fallout') return fallout(s,i,t)
  const name = task(s.draft,t.id)
  return i.fact === 'owner' ? answer(t.who ? `${safe(t.who)} ist für ${name} zuständig.` : `Für ${name} ist noch niemand eingetragen.`)
    : answer(t.days === null ? `Für ${name} fehlt eine Schätzung.` : `Für ${name} sind ${workdays(t.days)} eingeplant.`)
}

export const respond = (s: State): Answer => {
  const i = understand(s)
  const plan = (a: Answer) => planAnswer(s,a)
  switch (i.kind) {
    case 'small': return answer(/^(hoi|hallo|salut|gru|guten|hey|hi\b)/.test(fold(i.raw)) ? 'Hoi, du kannst mich zum Projektplan fragen.' : /dank|merci/.test(fold(i.raw)) ? 'Gern.' : 'Gut.')
    case 'fact': return ['definition','outside','traces','next-test'].includes(i.fact) ? fact(s,i) : plan(fact(s,i))
    case 'date': return plan(i.tasks.length > 1 ? ambiguity(s,i.tasks) : dateAnswer(s,i))
    case 'blockers': return plan(i.tasks.length > 1 ? ambiguity(s,i.tasks) : blockers(s,i))
    case 'edit': return plan(instruct(s,i))
    case 'consequence': {
      const recent = s.edits.filter(e=>e.sinceQuestion)
      const standing = recent.length ? recent : s.edits
      return plan(consequence(s,i,standing.map(e=>({before:e.planBefore,after:e.planAfter,op:e.op}))))
    }
    case 'undo': {
      if (!s.edits.length) return plan(answer('Es gibt keine offene Änderung zum Rückgängigmachen.'))
      if (i.tasks.length > 1) return plan(ambiguity(s,i.tasks))
      const last = s.edits.at(-1)!.op
      if (i.tasks.length && (!('task' in last) || (typeof last.task==='string' ? last.task : last.task.id)!==i.tasks[0]!.id)) {
        return plan(answer('Im Gespräch kann ich nur die letzte Änderung zum Rückgängigmachen anbieten; die gemeinte Änderung kannst du im Plan auswählen.'))
      }
      const step = s.edits.at(-1)!
      return plan(answer(`Die letzte Änderung war: ${describe(step.planBefore,step.planAfter,step.op)} Soll ich sie zurücknehmen?`,null,{propose:[{kind:'undo'}]}))
    }
    case 'negated': return plan(answer('Ich ändere nichts am Plan.'))
    case 'bootstrap': return plan(bootstrap(s,i))
    case 'capacity': return plan(capacityAnswer(s,i))
    case 'options': return plan(compare(s,i))
    case 'debug': return debug(s,i)
    case 'evidence': {
      const a = testResults(s,i)
      return a.text.some(x=>x.includes('diese Version')) ? plan(a) : a
    }
    case 'certainty': return certainty(s,i)
    case 'update': return plan(update(s,i))
    case 'decisions': return plan(decisions(s))
    default: return answer('Das habe ich nicht verstanden oder ich weiss es nicht. Ich kenne hier den Plan, wer woran arbeitet, die Testläufe und eure Entscheidungen.',null,{next:s.draft.tasks.length ? [s.draft.milestone ? `Schaffen wir «${safe(s.draft.milestone.name)}» rechtzeitig?` : 'Wann sind wir fertig?','Was blockiert uns?'] : ['Wir wollen am … fertig sein.']})
  }
}

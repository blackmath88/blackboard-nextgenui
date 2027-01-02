// What the classifier sees of a sentence. Used by the trainer and by the app, so both always agree.
import { fold } from './read.ts'

const DAY = '(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|montags|freitags)'
const MONTH = '(?:januar|janner|februar|marz|april|mai|juni|juli|august|september|oktober|november|dezember)'
const NUMBER = '(?:\\d+(?:[.,]\\d+)?|ein|eine|einen|einem|einer|zwei|zwo|drei|vier|funf|sechs|sieben|acht|neun|zehn|halben|halber|halbe)'
/** Names are already replaced by qtask, qperson and qgoal. Dates and lengths follow here. */
export const neutral = (masked: string): string => fold(masked)
  .replace(new RegExp(`\\b\\d{1,2}\\.\\s*(?:\\d{1,2}\\.?(?:\\d{2,4})?|${MONTH})`,'g'),' qdate ')
  .replace(new RegExp(`\\b${NUMBER}\\s+(?:arbeits|werk)?(?:tage?n?|wochen?)\\b`,'g'),' qlen ')
  .replace(new RegExp(`\\b${DAY}\\b`,'g'),' qday ').replace(/\b\d{1,2}\.(?=\s|$)/g,' qdate ').replace(new RegExp(`\\b${MONTH}\\b`,'g'),' qmonth ')
  .replace(/\d+/g,' qnum ').replace(/\?/g,' qask ').replace(/[^a-z ]+/g,' ').replace(/(?:qtask )+(?=qtask)/g,'').replace(/\s+/g,' ').trim()

export const features = (text: string): Set<string> => {
  const w = text.split(' ').filter(Boolean), out = new Set<string>()
  w.forEach((x,i) => {
    out.add(`w:${x}`)
    if (i < w.length-1) out.add(`b:${x} ${w[i+1]}`)
    if (i < w.length-2) out.add(`t:${x} ${w[i+1]} ${w[i+2]}`)
    if (i < w.length-2) out.add(`s:${x} ${w[i+2]}`)
    if (!x.startsWith('q')) { const y = `<${x}>`; for (const n of [3,4,5]) for (let k = 0; k + n <= y.length; k++) out.add(`c:${y.slice(k,k+n)}`) }
  })
  if (w[0]) out.add(`f:${w[0]}`); if (w[1]) out.add(`f2:${w[0]} ${w[1]}`)
  out.add(`n:${w.length < 4 ? 'short' : w.length < 9 ? 'mid' : 'long'}`)
  return out
}

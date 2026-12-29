// Is an answer to "why did that move?" right about the change? English and German, words only, no model.
//   fail    something in it is provably wrong: criterion, direction, a value, the leader, a tie called a win
//   review  a person must read it: a possible motive, the other language, or something required was not found
//   pass    the control, its direction, both values and the outcome were all found, and nothing contradicts the board
// It reads clause by clause, so it can miss unusual wording (then: review). It does not judge tone or usefulness.
export interface Facts {
  readonly lang: 'en' | 'de'
  readonly criteria: ReadonlyArray<string>
  readonly edit: { readonly criterion: string; readonly from: number; readonly to: number }
  readonly weights: Readonly<Record<string, number>>
  readonly ratings: ReadonlyArray<number>
  /** Criteria whose weight the person had also changed before: talking about those is not wrong, only beside the point. */
  readonly earlier?: ReadonlyArray<string>
  readonly before: { readonly leader: string | null; readonly scores: Readonly<Record<string, number>> }
  readonly after: { readonly leader: string | null; readonly scores: Readonly<Record<string, number>> }
}
export interface Verdict { readonly verdict: 'pass' | 'fail' | 'review'; readonly reasons: ReadonlyArray<string> }

const W = (words: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${words})(?![\\p{L}\\p{N}])`, 'iu')
const UP = W('rais(?:e|ed|ing)|increas(?:e|ed|ing)|higher|up|more|bigger|erhöh(?:t|en|st|test)|angehoben|anheb(?:en|st)|hoch(?:gesetzt|gestellt|gezogen)?|höher|stärker|mehr|rauf')
const DOWN = W('lower(?:ed|ing)?|reduc(?:e|ed|ing)|decreas(?:e|ed|ing)|less|down|smaller|gesenkt|senk(?:en|st|test)|reduziert|verringert|herabgesetzt|runter(?:gesetzt|gestellt)?|niedriger|schwächer|weniger')
const LEAD = W('leads?|leading|led|ahead|wins?|winning|won|in front|on top|first(?: place)?|1st|takes? the lead|took the lead|overt(?:akes?|ook)|führt|führte|führend|vorne?|gewinnt|gewann|an der spitze|(?:auf )?platz (?:1|eins)|überholt|oben')
const TIE = W('ties?|tied|level|draw|neck and neck|same (?:score|total)|equal (?:score|footing)|gleichauf|gleichstand|punktgleich|gleich ?viele|unentschieden|patt|both(?: \\p{L}+){0,3} (?:at|on|have|scores?)|beide(?: \\p{L}+){0,3} (?:haben|liegen|stehen|kommen|bei|auf|mit)|(?:haben|liegen|stehen|kommen)(?: \\p{L}+){0,2} beide')
const NOBODY = W('nobody|no one|neither|niemand|keiner|keine[rs]? von beiden')
const NOT = W('not|no longer|isn[\'’]t|doesn[\'’]t|didn[\'’]t|never|nicht|kein(?:e|en|er)?')
const PAST = W('was|were|had|led|before|previously|earlier|used to|until|war|waren|lag|lagen|hatte|hatten|führte|vorher|zuvor|davor|bisher|bis dahin|früher')
const MOTIVE = W('(?:because|since|as) you(?:[\'’]d| would)? (?:care|value|want|prefer|like|need|feel|think|find)\\w*|matters? (?:more|most|less|a lot) to you|(?:more |less )?important (?:to|for) you|you(?:[\'’]re| are)? (?:clearly|obviously|apparently|probably|wanted|care about|decided that)|weil (?:dir|ihnen|du (?:mehr |weniger )?wert)|(?:dir|ihnen)(?: \\p{L}+){0,4} wichtig(?:er)?|du (?:wolltest|möchtest|findest|legst)|offenbar|anscheinend|vermutlich')
const YOU = W('you|your|du|dein|deine|deinem|sie haben|weight|gewicht(?:ung)?')
const INTERNAL = /\(?(?:\b(?:event|ereignis)\s+)?\bev-\d+\)?/giu
/** The answer retells several changes, so "before" may mean any of them. */
const RETELLS = W('history|finally|two (?:weight )?changes|(?:two|three|\\d) (?:things|times)|zuerst|zuletzt|(?:zwei|drei|\\d) (?:dinge|änderungen)')
const NO_ANSWER = W('(?:i )?(?:don[\'’]t|do not|can[\'’]t|cannot) (?:know|tell|see)|weiß ich nicht|ich weiß (?:es )?nicht|kann ich nicht (?:sagen|sehen)')

const WORD_NUMBERS: Readonly<Record<string, number>> = { zero: 0, two: 2, three: 3, four: 4, five: 5, null: 0, eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5 }
const plain = (s: string) => s.normalize('NFC').replace(/[*_`„“”"]/g, '').replace(/(\d),(\d)/g, '$1.$2').replace(/(\p{L}+)/gu, (w) => (Object.hasOwn(WORD_NUMBERS, w.toLowerCase()) ? String(WORD_NUMBERS[w.toLowerCase()]) : w))
  .replace(/\bfrom one\b/gi, 'from 1').replace(/\bto one\b/gi, 'to 1').replace(/(\d)\s*×\s*(?=\d)/g, '$1 · ').replace(/[×x](?=\d)/gi, '')
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** A name as typed, or with a German ending ("Alte Mühle" also as "Alten Mühle"). */
const named = (label: string) => new RegExp(`(?<![\\p{L}\\p{N}])${plain(label).split(/\s+/).map((w) => `${escape(w.replace(/(?<=\p{L}{3})(?:e[nrms]?)$/iu, ''))}(?:e[nrms]?|n|s)?`).join('\\s+')}(?![\\p{L}\\p{N}])`, 'iu')
const at = (re: RegExp, s: string) => { const m = re.exec(s); return m ? m.index : -1 }

export const check = (f: Facts, answer: string): Verdict => {
  const wrong: string[] = [], unsure: string[] = []
  const text = plain(answer.replace(INTERNAL, ''))
  const retells = RETELLS.test(text)
  const options = Object.keys(f.before.scores)
  const optRe = new Map(options.map((o) => [o, named(o)]))
  const critRe = new Map(f.criteria.map((c) => [c, named(c)]))
  const { criterion, from, to } = f.edit
  // A decimal point is not a sentence end. Clauses: also at commas and at the words that join two statements.
  const clauses = text.split(/[;:!?\n]+|\s[–-]\s|—|\.(?!\d)|,|(?<![\p{L}])(?:so|and|but|while|which|because|since|und|aber|während|wodurch|sodass|weil|denn)(?![\p{L}])/iu).map((c) => c.trim()).filter(Boolean)

  // Values. Every number must be on the board; every "from A to B" must be a change that happened.
  const scores = [...Object.values(f.before.scores), ...Object.values(f.after.scores)]
  const gaps = [f.before.scores, f.after.scores].flatMap((s) => options.flatMap((a) => options.map((b) => Math.abs(s[a]! - s[b]!)))).concat(options.map((o) => Math.abs(f.after.scores[o]! - f.before.scores[o]!)))
  const known = new Set([...scores, ...gaps, ...Object.values(f.weights), from, to, Math.abs(to - from), ...f.ratings, ...options.map((_, i) => i + 1), f.criteria.length, ...(/(?:\/|out of |von )5\b/.test(text) ? [5] : []), ...(/(?:out of|scaled to|von) 100\b/.test(text) ? [100] : [])])
  for (const n of text.match(/\d+(?:\.\d+)?/g) ?? []) if (!known.has(Number(n))) wrong.push(`${n} is nowhere on the board`)
  const rank = (s: Readonly<Record<string, number>>, o: string) => 1 + options.filter((x) => s[x]! > s[o]!).length
  let values = false
  const scoreLines: number[] = []
  for (const m of text.matchAll(/(\d+(?:\.\d+)?)\s*(?:to|auf|→|->|–>|zu|nach)\s*(\d+(?:\.\d+)?)/giu)) {
    const [a, b] = [Number(m[1]), Number(m[2])]
    if (a === from && b === to) { values = true; continue }
    // "leads 80 to 53" is a score line, not a change.
    if ([f.before.scores, f.after.scores].some((s) => options.some((o) => s[o] === a && options.some((p) => p !== o && s[p] === b)))) { scoreLines.push(b); continue }
    if (options.some((o) => (f.before.scores[o] === a && f.after.scores[o] === b) || (rank(f.before.scores, o) === a && rank(f.after.scores, o) === b))) continue
    wrong.push(a === to && b === from ? `old and new value are swapped (${a} to ${b})` : `nothing went from ${a} to ${b}`)
  }
  for (const m of text.matchAll(/(\d+)\s*(?:–|-|:)\s*(\d+)/gu)) {
    const [a, b] = [Number(m[1]), Number(m[2])]
    if ([f.before.scores, f.after.scores].some((s) => options.some((o) => s[o] === a && options.some((p) => p !== o && s[p] === b)))) scoreLines.push(b)
  }
  if (!values) {
    const m = /(\d)\s*(?:instead of|statt|rather than)\s*(\d)/iu.exec(text)
    if (m) { if (Number(m[1]) === to && Number(m[2]) === from) values = true; else wrong.push(`${m[1]} instead of ${m[2]} is not the change`) }
  }
  if (!values) unsure.push('the old and new value were not both found')
  for (const c of clauses) {
    const inIt = options.filter((o) => optRe.get(o)!.test(c))
    for (const n of (c.match(/\d+(?:\.\d+)?/g) ?? []).map(Number)) {
      if (n <= 5 || inIt.length === 0 || !scores.includes(n) || scoreLines.includes(n)) continue
      const of = (o: string) => f.before.scores[o] === n || f.after.scores[o] === n
      if (!inIt.some(of) && !gaps.includes(n)) wrong.push(`${n} is not the score of ${inIt.join(' or ')}`)
    }
  }

  // The control and which way it went.
  const crit = critRe.get(criterion)!
  if (!crit.test(text)) {
    const other = f.criteria.find((c) => c !== criterion && critRe.get(c)!.test(text))
    if (other) wrong.push(`names ${other}, but ${criterion} is what changed`)
    else unsure.push(`${criterion} is not named`)
  }
  const [right, opposite] = to > from ? [UP, DOWN] : [DOWN, UP]
  let direction = values
  for (const c of clauses) {
    const about = f.criteria.filter((k) => critRe.get(k)!.test(c))
    if (!YOU.test(c) || !about.length || options.some((o) => optRe.get(o)!.test(c) && !YOU.test(c.slice(0, at(optRe.get(o)!, c))))) continue
    const r = right.test(c), o = opposite.test(c)
    if (NOT.test(c)) { if (r || o) unsure.push(`a negated change: "${c}"`); continue }
    if (!about.includes(criterion)) { if (r || o) (about.some((k) => f.earlier?.includes(k)) ? unsure : wrong).push(`says ${about.join(' and ')} was changed`); continue }
    if (o && !r) wrong.push(`the direction is reversed: "${c}"`)
    if (r && !o) direction = true
  }
  if (!direction) unsure.push('the direction of the change was not found')

  // The outcome, now and before.
  let outcome = false
  let subject: string | null = null
  for (const clause of clauses) {
    // "2nd → 1st" is a move, not a claim about who is 1st.
    const c = clause.replace(/\([^)]*\)/g, '').replace(/\d(?:st|nd|rd|th)\s*(?:→|->|to)\s*\d(?:st|nd|rd|th)/gi, '')
    const carried: string | null = subject
    subject = options.map((o) => ({ o, i: at(optRe.get(o)!, c) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i)[0]?.o ?? subject
    const lead = LEAD.exec(c), tie = TIE.exec(c)
    if (!lead && !tie) continue
    const negated = NOT.test(c) || W('no longer').test(c)
    const past = PAST.test(c) && !W('now|jetzt|nun').test(c)
    if (past && retells) { unsure.push(`about an earlier moment: "${c}"`); continue }
    const then = past ? f.before : f.after
    const when = past ? 'before' : 'now'
    if (lead && NOBODY.test(c)) { if (then.leader !== null) wrong.push(`says nobody leads ${when}; it is ${then.leader}`); else if (!past) outcome = true; continue }
    // Two others may well be level behind the leader.
    if (tie && !lead && then.leader !== null && new Set(Object.values(then.scores)).size < options.length) continue
    if (tie && !lead) {
      if (negated) { if (then.leader === null) wrong.push(`denies the tie ${when}: "${c}"`); continue }
      if (then.leader !== null) { if (past || f.before.leader !== null) wrong.push(`calls it a tie ${when}: "${c}"`); else unsure.push(`a tie, but when? "${c}"`) }
      else if (!past) outcome = true
      continue
    }
    const whoAll = options.map((o) => ({ o, i: at(optRe.get(o)!, c) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i)
    // "… Neubau springt auf 68 und rückt auf Platz 1": the second half has no name of its own.
    if (whoAll.length === 0) { if (carried === null || negated || past) continue; if (then.leader === carried) outcome = true; else unsure.push(`who is meant? "${c}"`); continue }
    // The one nearest before the verb; German may put it after ("jetzt führt die Hafenhalle").
    const who = (whoAll.filter((x) => x.i < lead!.index).at(-1) ?? whoAll[0]!).o
    if (negated) { if (then.leader === who) wrong.push(`says ${who} does not lead ${when}`); continue }
    if (then.leader === who) { if (!past) outcome = true }
    else if (whoAll.length > 1 && whoAll.some((x) => x.o === then.leader)) unsure.push(`who leads is unclear: "${c}"`)
    else if (!past && f.before.leader === who && !W('now|jetzt|nun|still|stays?|remains?|is|leads|weiter(?:hin)?|bleibt|immer noch|ist|führt|liegt').test(c)) unsure.push(`${who} led before, not now: "${c}"`)
    else wrong.push(then.leader === null ? `calls a tie a win for ${who}` : `says ${who} leads ${when}; it is ${then.leader}`)
  }
  if (!outcome) unsure.push('the outcome was not found')

  // Never known, so never claimed.
  const motive = MOTIVE.exec(text)
  if (motive) unsure.push(`possible motive: "${motive[0]}"`)
  if (answer.search(INTERNAL) >= 0) unsure.push('shows an internal event id')
  if (NO_ANSWER.test(text)) unsure.push('says it does not know')
  if (languageOf(answer) !== f.lang) unsure.push(`not clearly in ${f.lang === 'de' ? 'German' : 'English'}`)
  return wrong.length ? { verdict: 'fail', reasons: wrong } : unsure.length ? { verdict: 'review', reasons: unsure } : { verdict: 'pass', reasons: [] }
}

const EN = new Set('the you your is now and to from it was that because so of not with for i a are both'.split(' '))
const DE = new Set('der die das du dein ist jetzt und auf von es war dass weil nicht mit für ich ein eine hast den dem sind beide'.split(' '))
export const languageOf = (s: string): 'en' | 'de' | null => {
  const words = s.toLowerCase().match(/\p{L}+/gu) ?? []
  const [en, de] = [words.filter((w) => EN.has(w)).length, words.filter((w) => DE.has(w)).length]
  return en === de ? null : en > de ? 'en' : 'de'
}

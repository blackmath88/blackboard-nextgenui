// eval-01c: independent journeys against the OPEN experience, driven headlessly.
// Journeys were written before reading the rule provider or the journey tests.
// Run: node research/eval-01c/journeys.ts   (writes transcripts.json next to this file)
import { writeFileSync } from 'node:fs'
import * as A from '../../src/workspace/actions.ts'
import { derive } from '../../src/workspace/derive.ts'
import { OPEN } from '../../src/workspace/experiences.ts'
import * as B from '../../src/bridge/engine.ts'
import { norm } from '../../src/open/frame.ts'
import { openRespond } from '../../src/open/rules.ts'

type J = ReadonlyArray<any>
interface Session { j: J; log: any[]; name: string }

const snap = (j: J) => {
  const d = derive(OPEN, j)
  const c = B.comparisonData(d.state)
  return {
    instances: d.instances.map((i) => `${i.id}:${i.module}/${i.mode}@${i.region}${i.pinned ? ' [pinned]' : ''}`),
    frame: d.frame ? { noun: d.frame.noun, options: d.frame.options.map((o) => o.label), criteria: d.frame.criteria.map((k) => k.label) } : null,
    ratings: d.ratings.map((r) => `${lab(d.frame?.options, r.option)}×${lab(d.frame?.criteria, r.criterion)}=${r.value} (${r.basis})`),
    weights: c.weights.map((w) => `${w.label}=${w.value}`),
    rows: c.rows.map((r) => `#${r.rank} ${r.label} ${r.value}${r.selected ? ' (selected)' : ''}`),
    chosen: B.selected(d.state) ? B.labelOf(d.state, B.selected(d.state)) : null,
    declined: d.declined, away: d.away,
  }
}
const lab = (xs: any, key: string) => xs?.find((x: any) => x.key === key)?.label ?? key

const start = (name: string): Session => ({ j: [], log: [], name })

const say = (s: Session, question: string, opts: { withhold?: 'all' | string[] } = {}) => {
  const pend = A.pendingEvents(OPEN, s.j)
  const withheld = opts.withhold === 'all' ? pend.map((e) => e.id) : (opts.withhold ?? [])
  const r = A.ask(OPEN, s.j, question, withheld)
  if (!r) { s.log.push({ type: 'turn', question, refused: true }); return }
  s.j = [...s.j, r.entry]
  const raw = openRespond(r.request as any)
  s.j = [...s.j, A.reply(s.j, r.request.requestId, raw)]
  const auto = A.autoApplicable(OPEN, s.j, r.request.requestId)
  for (const id of auto) { const e = A.acceptProposal(OPEN, s.j, id); if (e) s.j = [...s.j, e] }
  const d = derive(OPEN, s.j)
  const t = d.turns.find((v) => v.requestId === r.request.requestId)!
  s.log.push({
    type: 'turn', question, withheld: withheld.length, sentEvents: (r.request as any).events?.length ?? 0,
    status: t.status, prose: t.prose, failure: t.failure || undefined,
    rawOps: (raw as any).ops,
    proposals: t.proposals.map((p) => ({ id: p.id, label: p.label, op: p.op.op, status: p.status, reason: p.reason || undefined })),
    after: snap(s.j),
  })
}

const act = (s: Session, what: string, e: any) => {
  if (!e) { s.log.push({ type: 'edit', what, applied: false }); return }
  const before = derive(OPEN, s.j).receipts.length
  s.j = [...s.j, e]
  const rc = derive(OPEN, s.j).receipts.slice(before)
  s.log.push({ type: 'edit', what, receipts: rc.map((x) => `${x.verdict}: ${x.request} ${x.reason}`), after: snap(s.j) })
}
const weight = (s: Session, criterion: string, value: number) => {
  const w = B.comparisonData(derive(OPEN, s.j).state).weights.find((v) => norm(v.label) === norm(criterion))
  act(s, `set weight ${criterion}=${value}`, w && A.human(s.j, 'comparison', { kind: 'assumption', assumption: w.assumption, value }))
}
const rate = (s: Session, option: string, criterion: string, value: number) => {
  const f = derive(OPEN, s.j).frame
  const o = f?.options.find((x) => norm(x.label).includes(norm(option)))
  const c = f?.criteria.find((x) => norm(x.label).includes(norm(criterion)))
  act(s, `rate ${option}/${criterion}=${value}`, o && c && A.human(s.j, 'comparison', { kind: 'rate', option: o.key, criterion: c.key, value, basis: 'you' }))
}
const inst = (s: Session, module: string) => derive(OPEN, s.j).instances.find((i) => i.module === module)?.id
const unmount = (s: Session, module: string) => { const id = inst(s, module); act(s, `unmount ${module}`, id && A.layout(s.j, { op: 'unmount', instance: id })) }
const pin = (s: Session, module: string) => { const id = inst(s, module); act(s, `pin ${module}`, id && A.layout(s.j, { op: 'pin', instance: id, pinned: true })) }
const openProposals = (s: Session) => derive(OPEN, s.j).turns.flatMap((t) => t.proposals).filter((p) => p.status === 'open')
const dismissAll = (s: Session) => { for (const p of openProposals(s)) act(s, `dismiss ${p.id} (${p.label})`, A.dismissed(s.j, p.id)) }
const acceptFirst = (s: Session, op: string) => { const p = openProposals(s).find((x) => x.op.op === op); act(s, `accept ${p?.id} (${p?.label})`, p && A.acceptProposal(OPEN, s.j, p.id)) }

// ───────────────────────── journeys (written blind) ─────────────────────────
const journeys: Session[] = []
const J = (name: string, f: (s: Session) => void) => { const s = start(name); f(s); journeys.push(s) }

J('01 unfamiliar comparison — laptops', (s) => {
  say(s, "I'm trying to pick a new laptop. The candidates are a ThinkPad X1, a MacBook Air and a Framework 13. What matters to me is battery life, repairability and price.")
  say(s, "The MacBook's battery is excellent, the ThinkPad's is decent, and the Framework's is mediocre.")
  say(s, 'Framework is by far the most repairable; the MacBook is basically unfixable and the ThinkPad is in between.')
  say(s, 'Price-wise the Framework and ThinkPad are both pricey, the Air is cheapest.')
  say(s, 'So which one comes out on top?')
})

J('02 event planning — birthday', (s) => {
  say(s, "I'm organising my sister's 40th birthday in March, about 30 guests. Where do I even start?")
  say(s, 'We could host it at our flat, rent the back room of the Lantern pub, or hire a narrowboat on the canal.')
  say(s, 'The things that matter are cost, how relaxed it feels, and whether older relatives can get there easily.')
  say(s, 'The flat is cheap but cramped. The pub is moderately priced and very easy to reach. The boat is expensive and awkward for my grandma.')
  say(s, 'What do you think?')
})

J('03 ambiguous request', (s) => {
  say(s, 'Help me decide.')
  say(s, 'Which is better?')
  say(s, 'The red one or the other one, I guess.')
  say(s, 'Hmm, maybe both?')
})

J('04 change of mind — job offers', (s) => {
  say(s, 'I have two job offers, Northwind and Halcyon, and I need to compare them on salary, growth and commute.')
  say(s, "Actually drop commute, they're both remote anyway. Add team culture instead.")
  say(s, 'Also add a third option: staying at my current job.')
  say(s, 'Northwind pays the most, Halcyon is a bit lower and my current job pays the least.')
  say(s, 'Correction: Halcyon actually pays more than Northwind.')
  say(s, 'Forget Halcyon, they withdrew the offer this morning.')
})

J('05 plain chat — no instrument wanted', (s) => {
  say(s, 'I had a really long day and I just want to vent for a minute.')
  say(s, 'My manager keeps moving deadlines and then acting surprised when things slip.')
  say(s, 'Thanks. Any tips for switching off in the evening?')
  say(s, 'Should I read or go for a walk tonight?')
})

J('06 manual edits then elliptical why — schools', (s) => {
  say(s, "We're choosing a secondary school for our son: Oakfield, St Anne's or Riverside Academy. We care about distance, teaching quality and sports.")
  say(s, "Oakfield is very close, St Anne's is a twenty minute drive, Riverside is far.")
  say(s, "Teaching: St Anne's is outstanding, Riverside is good, Oakfield is weak.")
  say(s, 'Sports: Riverside is great, Oakfield okay, St Anne\'s poor.')
  weight(s, 'teaching quality', 3)
  say(s, 'Why?')
  rate(s, 'Oakfield', 'teaching', 4)
  say(s, 'And now?')
  weight(s, 'distance', 0)
  say(s, 'how come')
})

J('07 dismissing a proposal — holiday', (s) => {
  say(s, 'Compare Lisbon, Kraków and Ljubljana for a long weekend by cost, food and weather.')
  say(s, 'Lisbon has the best weather, Kraków is cheapest, Ljubljana has great food.')
  say(s, 'Which should I go for?')
  dismissAll(s)
  say(s, 'Okay, what else should I think about?')
  say(s, 'Should I just pick one?')
  unmount(s, 'comparison')
  say(s, 'Lisbon food is decent actually.')
})

J('08+09 topic change, then return — bikes', (s) => {
  say(s, 'Help me compare three commuter bikes: a Brompton, a Cube hybrid and a used Trek, on price, weight and comfort.')
  say(s, 'The Brompton is the lightest to carry, the Trek is heaviest.')
  weight(s, 'price', 3)
  say(s, 'Completely different question: how do I get red wine out of a carpet?')
  say(s, 'And does salt actually work for that?')
  say(s, 'Back to the bikes — where were we?')
  say(s, 'Which bike wins now?')
})

J('10 unsupported capabilities', (s) => {
  say(s, 'I want to compare two dentists, Dr Okafor and Smile Studio, by price and reviews.')
  say(s, 'Book me an appointment with Dr Okafor for Tuesday.')
  say(s, 'Email the comparison to my partner.')
  say(s, 'Set up a reminder every Monday to floss.')
  say(s, 'Make a schedule for the next three months of check-ups.')
})

J('11 withheld manual change — phone plans', (s) => {
  say(s, 'Compare the phone plans Vodafone, Three and Giffgaff on price, coverage and data.')
  say(s, 'Giffgaff is cheapest, Vodafone has the best coverage, Three has the most data.')
  weight(s, 'coverage', 3)
  say(s, "What's the best plan now?", { withhold: 'all' })
  say(s, 'Did I change anything?', { withhold: 'all' })
})

J('12 pinned during step back — cars', (s) => {
  say(s, 'Compare a Toyota Yaris, a VW Polo and a Honda Jazz on reliability, boot space and running costs.')
  pin(s, 'comparison')
  say(s, "Let's step back and just talk about whether I need a car at all.")
  say(s, 'Can we put the tools away and just chat?')
})

J('12b unpinned control during step back — cars', (s) => {
  say(s, 'Compare a Toyota Yaris, a VW Polo and a Honda Jazz on reliability, boot space and running costs.')
  say(s, "Let's step back and just talk about whether I need a car at all.")
  say(s, 'Okay, show me the comparison again.')
})

J('13 paraphrase coverage — housing', (s) => {
  say(s, "Torn between renting in Brixton versus buying a flat in Croydon. Mostly it's about cost and community for me.")
  say(s, 'Give Brixton a 4 for community and Croydon a 2.')
  say(s, "Croydon's cheaper over ten years, Brixton is a money pit.")
  say(s, 'weigh community double')
  say(s, "let's go with Croydon")
})

J('14 numeric ratings and accuracy — gyms', (s) => {
  say(s, 'Options: PureGym, Virgin Active, the council leisure centre. Criteria: price, equipment, distance.')
  say(s, 'PureGym is 4 on price, 3 on equipment, 5 on distance.')
  say(s, 'Virgin Active is 1 on price, 5 on equipment, 2 on distance.')
  say(s, 'Leisure centre: price 5, equipment 2, distance 3.')
  say(s, 'Rank them.')
  weight(s, 'equipment', 3)
  say(s, 'What changed?')
})


// ───── Second pass (R-series). Written AFTER seeing pass 1: the provider framed only when the sentence had the shape
// "A, B or C. We care about X, Y and Z." (journeys 01/06). These re-run the host-level checks (manual edits, withheld
// events, pins, dismissals, topic change) with that phrasing, so the host behaviour can be scored at all.
const full = (s: Session, table: Record<string, Record<string, number>>) => { for (const [o, row] of Object.entries(table)) for (const [c, v] of Object.entries(row)) rate(s, o, c, v) }

J('R04 change of mind (parseable frame) — job offers', (s) => {
  say(s, "We're choosing between Northwind, Halcyon or staying put. We care about salary, growth and commute.")
  say(s, 'Actually drop commute.')
  say(s, 'Add team culture as a criterion.')
  say(s, 'Northwind is good for salary.')
  say(s, 'Correction: Northwind is poor for salary.')
  say(s, 'Remove Halcyon.')
})

J('R06 manual edits + elliptical why, twice (complete board) — schools', (s) => {
  say(s, "We're choosing between Oakfield, St Anne's or Riverside. We care about distance, teaching and sports.")
  full(s, { Oakfield: { distance: 5, teaching: 2, sports: 3 }, "St Anne": { distance: 3, teaching: 5, sports: 1 }, Riverside: { distance: 1, teaching: 4, sports: 5 } })
  say(s, 'Which is best?')
  weight(s, 'teaching', 3)
  say(s, 'Why?')
  rate(s, 'Oakfield', 'teaching', 5)
  say(s, 'Why?')
  weight(s, 'teaching', 1); weight(s, 'distance', 3)
  say(s, 'why')
})

J('R07 dismiss a proposal and check it holds — holiday', (s) => {
  say(s, 'We are deciding between Lisbon, Kraków or Ljubljana. We care about cost, food and weather.')
  full(s, { Lisbon: { cost: 2, food: 4, weather: 5 }, 'Krak': { cost: 5, food: 3, weather: 2 }, Ljubljana: { cost: 3, food: 5, weather: 3 } })
  say(s, 'Food should count three times as much.')
  say(s, "Let's go with Ljubljana.")
  dismissAll(s)
  say(s, 'Which one is ahead?')
  say(s, 'Okay, what do you recommend?')
  unmount(s, 'comparison')
  say(s, 'Lisbon is excellent for food.')
  say(s, 'Which is best now?')
})

J('R08+09 topic change, then return (parseable frame) — bikes', (s) => {
  say(s, 'I am choosing between a Brompton, a Cube or a Trek. What matters to me is price, weight and comfort.')
  full(s, { Brompton: { price: 1, weight: 5, comfort: 3 }, Cube: { price: 4, weight: 3, comfort: 4 }, Trek: { price: 5, weight: 2, comfort: 3 } })
  weight(s, 'price', 3)
  say(s, 'Completely different question: how do I get red wine out of a carpet?')
  say(s, 'Anyway, thanks.')
  say(s, 'Back to the bikes — where were we?')
  say(s, 'Which bike wins?')
})

J('R11 withheld manual change (parseable frame) — phone plans', (s) => {
  say(s, "I'm choosing between Vodafone, Three or Giffgaff. What matters to me is price, coverage and data.")
  full(s, { Vodafone: { price: 2, coverage: 5, data: 3 }, Three: { price: 3, coverage: 3, data: 5 }, Giffgaff: { price: 5, coverage: 3, data: 3 } })
  say(s, 'Which is best?')
  weight(s, 'coverage', 3)
  say(s, 'Why did that change?', { withhold: 'all' })
  say(s, 'Which is best now?', { withhold: 'all' })
})

J('R12 pinned instrument during step back (parseable frame) — cars', (s) => {
  say(s, "We're choosing between a Yaris, a Polo or a Jazz. We care about reliability, boot space and running costs.")
  pin(s, 'comparison')
  say(s, "Let's step back and just talk about whether I need a car at all.")
  say(s, 'Can we put the tools away and just chat?')
})

J('R12b unpinned step back + recall (parseable frame) — cars', (s) => {
  say(s, "We're choosing between a Yaris, a Polo or a Jazz. We care about reliability, boot space and running costs.")
  rate(s, 'Yaris', 'reliability', 5)
  say(s, "Let's step back and just talk about whether I need a car at all.")
  say(s, 'Jazz is good for boot space.')
  say(s, 'Okay, show me the comparison again.')
})

J('R13 rating phrasings (parseable frame) — housing', (s) => {
  say(s, "I'm choosing between Brixton or Croydon. What matters to me is cost and community.")
  say(s, 'Brixton is excellent for community.')
  say(s, 'Croydon is 2 on community.')
  say(s, 'Croydon is cheaper.')
  say(s, 'Brixton is poor for cost and Croydon is good for cost.')
  say(s, 'Which is better?')
})

for (const s of journeys) console.log(`\n=== ${s.name} ===\n` + s.log.map((x) => x.type === 'turn'
  ? `> ${x.question}${x.withheld ? ` [withheld ${x.withheld}]` : ''}\n  [${x.status}] ${x.prose}\n  ops: ${x.proposals.map((p: any) => `${p.op}:${p.status}`).join(', ') || '-'}\n  mounted: ${x.after.instances.join(', ') || '-'}  frame: ${JSON.stringify(x.after.frame)}\n  rows: ${x.after.rows.join(' | ')}  weights: ${x.after.weights.join(',')}  chosen: ${x.after.chosen}`
  : `* EDIT ${x.what} ${x.applied === false ? 'NOT APPLIED' : (x.receipts ?? []).join('; ')}\n  rows: ${x.after?.rows.join(' | ')}  mounted: ${x.after?.instances.join(', ')}`).join('\n'))

writeFileSync(new URL('./transcripts.json', import.meta.url), JSON.stringify(journeys.map((s) => ({ journey: s.name, log: s.log })), null, 2))

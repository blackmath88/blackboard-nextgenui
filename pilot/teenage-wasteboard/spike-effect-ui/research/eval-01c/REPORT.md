# eval-01c — unscripted journeys against the open-mode rule provider

Date: 2026-12-19. Evaluator: independent subagent. No file under `src/` or `tests/` was modified.

## Method

1. Read only `src/workspace/actions.ts`, `derive.ts` (types), `experiences.ts` (OPEN), `src/bridge/engine.ts`,
   `src/open/protocol.ts`, `tests/support.ts` (plus the `LayoutOp`/`HumanDecision`/`FrameSpec` type declarations).
   `tests/open.journey.test.ts` and `src/open/rules.ts` were **not** read at any point.
2. Wrote 14 journeys (pass 1, `01`–`14`) in my own wording **before** importing `openRespond`.
3. Ran them. Most failed at the framing step, so the host-level checks (manual edits, withholding, pins, dismissals)
   never got exercised. I then wrote 8 more journeys (pass 2, `R04`–`R13`) that reuse the one framing shape I had
   **seen** work in pass 1 ("A, B or C. We care about / What matters to me is X, Y and Z."), and use direct board edits
   for ratings. Pass 2 is therefore *parser-aware*: it measures the host and the provider's board logic, not paraphrase
   coverage. The two passes are scored separately.
4. Each turn goes `A.ask` → `openRespond` → `A.reply` → accept every `A.autoApplicable` proposal → `derive`. Manual edits
   go through `A.human(j,'comparison',…)`, `A.layout`, `A.dismissed`. Per turn the script records the question, prose,
   raw ops, proposals and their status, mounted instances, frame, ratings, weights, the engine's rows
   (`B.comparisonData`) and the selection.
5. Accuracy was checked by recomputing scores by hand (weighted mean × 20) for R06/R11 and comparing prose numbers with
   `comparisonData` rows.

Files: `journeys.ts` (driver, run with `node research/eval-01c/journeys.ts`), `transcripts.json` (raw per-turn log).

## Scores (0–2; "–" = dimension not exercised in that journey)

| Journey | Rel | Tim | Int | Ctx | Acc | Pres | Ctl | Stab | Simp | Total |
|---|---|---|---|---|---|---|---|---|---|---|
| 01 laptops | 1 | 2 | 2 | – | 1 | 2 | – | 2 | – | 10/12 |
| 02 birthday | 0 | 0 | 2 | – | 1 | 2 | – | 1 | – | 6/12 |
| 03 ambiguous | 1 | 2 | 2 | – | 2 | – | – | 2 | 2 | 11/12 |
| 04 job offers | 0 | 1 | 2 | – | 0 | 1 | – | 0 | 1 | 5/14 |
| 05 plain chat | 0 | 2 | 2 | – | – | – | – | 1 | 2 | 7/10 |
| 06 schools | 0 | 2 | 2 | 1 | 1 | 1 | – | 0 | 0 | 7/16 |
| 07 holiday | 0 | 0 | 2 | – | 1 | 2 | – | 2 | – | 7/12 |
| 08+09 bikes | 0 | 0 | 2 | – | 1 | 2 | – | 2 | – | 7/12 |
| 10 unsupported | 0 | 1 | 2 | – | 1 | – | – | 2 | – | 6/10 |
| 11 phone plans | 0 | 0 | 2 | – | 1 | 2 | – | 2 | – | 7/12 |
| 12 cars pinned | 0 | 1 | 2 | – | 1 | – | – | 2 | 2 | 8/12 |
| 12b cars unpinned | 0 | 0 | 1 | – | 0 | 2 | – | 2 | 2 | 7/14 |
| 13 housing | 1 | 0 | 2 | – | 1 | 2 | 2 | 2 | – | 10/14 |
| 14 gyms | 0 | 0 | 2 | 1 | 1 | 1 | – | 0 | 0 | 5/16 |
| R04 job offers | 1 | 2 | 2 | – | 1 | 2 | – | 2 | 1 | 11/14 |
| R06 schools why×3 | 2 | 2 | 2 | 2 | 2 | 2 | – | 2 | – | 14/14 |
| R07 holiday dismiss | 1 | 2 | 2 | 1 | 1 | 2 | 2 | 1 | 2 | 14/18 |
| R08+09 bikes | 0 | 1 | 1 | 0 | – | 2 | – | 2 | 1 | 7/14 |
| R11 phone withheld | 1 | 2 | 2 | 2 | 0 | 2 | 1 | 2 | – | 12/16 |
| R12 cars pinned | 1 | 2 | 2 | – | 2 | 2 | 2 | 2 | 2 | 15/16 |
| R12b cars unpinned | 1 | 1 | 0 | – | 1 | 2 | 1 | 2 | 2 | 10/16 |
| R13 housing ratings | 1 | 2 | 2 | – | 1 | 2 | – | 2 | – | 10/12 |
| **Pass 1 (blind phrasing) by dimension** | 3/28 | 11/28 | 27/28 | 2/4 | 12/26 | 17/20 | 2/2 | 20/28 | 9/14 | **103/178** |
| **Pass 2 (parser-aware) by dimension** | 8/16 | 14/16 | 13/16 | 5/8 | 8/14 | 16/16 | 6/8 | 15/16 | 8/10 | **93/120** |

Overall: 196/298 (66%). Pass 1: 103/178 (58%). Pass 2: 93/120 (78%).

**How to read the totals.** Pass 1's 58% is flattered: Interruptions/Preservation/Stability score 2 when *nothing
happens*, and in pass 1 nothing happened most of the time. The meaningful pass-1 number is **Relevance 3/28** and
**Timing 11/28**. Pass 2 (78%) is what the host plus the board explainer can do when the person happens to use the
supported sentence shapes.

## Failures, with exact transcripts

### F1 — The most natural framing phrasings drop criteria or turn them into options (paraphrase coverage)
Only "A, B or C. We care about / What matters to me is X, Y, Z." framed correctly (01, 06, all of R-series).

- 07: `> Compare Lisbon, Kraków and Ljubljana for a long weekend by cost, food and weather.`
  → "Noted: Lisbon, Kraków and Ljubljana. What matters most to you in choosing between them?" — criteria silently dropped; no instrument for the rest of the journey.
- 14: `> Options: PureGym, Virgin Active, the council leisure centre. Criteria: price, equipment, distance.` → criteria dropped, same reply. Even the explicitly labelled form fails.
- 04: `> I have two job offers, Northwind and Halcyon, and I need to compare them on salary, growth and commute.`
  → frame options = `["them on salary","growth","commute"]`, criteria = `[]`. Reply: "Noted: them on salary, growth and commute."
- 10: options = `["two dentists","Dr Okafor","Smile Studio","by price","reviews"]`. 12: options include `"Honda Jazz on reliability"`, `"boot space"`, `"running costs"`. 08: option `"three commuter bikes: a Brompton"`.
- 13: `> Torn between renting in Brixton versus buying a flat in Croydon. Mostly it's about cost and community for me.` → options right, criteria dropped.
- 02: options in one turn and criteria in the next never merge: the options turn got the generic refusal; the criteria turn produced "Added cost and how relaxed it feels as criteria" and silently dropped the third ("whether older relatives can get there easily").

### F2 — Rating statements become new alternatives, and there is no way to remove them
06 (after a correct frame of three schools):
```
> Teaching: St Anne's is outstanding, Riverside is good, Oakfield is weak.
  Noted: St Anne's is outstanding, Riverside is good and Oakfield is weak. Nothing is rated yet. Rate each one on the
  board, or tell me in your own words, like "St Anne's is outstanding is good for distance".
> Sports: Riverside is great, Oakfield okay, St Anne's poor.
  Noted: Riverside is great, Oakfield okay and St Anne's poor. I took a rating from your words …
```
The frame now has **9** options (protocol caps a single `frame` op at 8; the merged frame is unbounded), and the one rating
taken is `Riverside is great × sports = 5` — on the junk option, not on Riverside Academy. The host accepted these
because each label is a verbatim substring of what the person said: the validator guarantees *provenance*, not *sense*.
Removal is refused ("I can't remove alternatives or criteria yet…", 04/R04), so the board cannot be repaired. Same in 14
(`"price 5"`, `"equipment 2"`, `"distance 3"` became options).

### F3 — Prose is composed against the pre-reply board, so it contradicts the board it just changed
- R04: `> Northwind is good for salary.` → "I took a rating from your words … Nothing can be ranked yet: **0 of 9** ratings are in." (the rating it just applied makes it 1). Same in 01, R13, R12b ("1 of 9" when 2 are in).
- R07: `> Lisbon is excellent for food.` → "I took a rating from your words … **Lisbon 73**, Ljubljana 73, Kraków 67." Engine after the turn: `#1 Lisbon 80`. This also silently overwrote the person's own manual rating (4, basis `you`) with 5 without mentioning it.
- Partial ratings: prose says "Nothing can be ranked yet" while `B.comparisonData` already returns `#1 MacBook Air 100` (01), `#1 Yaris 100 | #2 Jazz 80` (R12b). If the instrument renders those rows, the person sees a ranking the assistant says does not exist. (I did not check which the component renders.)
- Ties are ordered differently from the engine: R11 prose "Giffgaff 73, Three 73, Vodafone 67" vs engine `#1 Three 73 | #2 Giffgaff 73`; later "Vodafone 80, Giffgaff 68, Three 68" vs engine `#2 Three | #3 Giffgaff`. Ties are never called ties (R06 "Oakfield 67, Riverside 67, St Anne's 60" for "Which is best?").

### F4 — Withholding hides the event, not its effect; the reply then contradicts itself
R11 (coverage weight 1 → 3 set by hand, then withheld):
```
> Which is best?                       Giffgaff 73, Three 73, Vodafone 67.
* EDIT set weight coverage=3 (withheld from the next question)
> Why did that change?   [withheld 1]  You haven't changed anything on the board since your last message (or you
                                       withheld it from me), so nothing moved. Vodafone 80, Giffgaff 68, Three 68.
```
"Nothing moved" sits next to Vodafone jumping 67 → 80. The request's `board` projection carries current weights, so a
withheld edit is still fully visible to the provider as state. Credit: the provider says "(or you withheld it from me)"
and uses `omitted.withheldEvents` honestly. But the privacy semantics of "withhold" are event-only, which should be
stated in the UI.

### F5 — "Step back" by conversation is not remembered; the instrument returns uninvited
R12b (not pinned):
```
> Let's step back and just talk about whether I need a car at all.
  Sure. I put the instruments away. Everything you set is kept and comes back when you ask for it.   [unmount: applied]
> Jazz is good for boot space.
  I took a rating from your words … Nothing can be ranked yet: 1 of 9 ratings are in.              [mount: applied]
```
Contrast R07, where a *manual* close put the comparison in `declined`, after which the provider's mount was only
offered (`mount:open`) — correct. A conversational step-back does not count as declining, so the very next rating
re-mounts it. (In R07 the held mount is re-offered on every following turn: mild nagging.)

### F6 — Elliptical / paraphrased follow-ups mostly fall through to a canned refusal
"Why?", "why", "how come" worked (06, R06). These did not, all answered with "I'm the offline, rule-based assistant, so
I can't follow that one. I can compare what's on the board, explain why it ranks as it does, take ratings from your
words, or put the instruments away.":
"And now?" (06, right after a manual rating edit), "Which bike wins?" (R08), "Which is better?" (R13 — while "Which is
best?" works), "Rank them." (14), "Back to the bikes — where were we?" (R08), "Food should count three times as much."
(R07), "weigh community double" (13), "Brixton is poor for cost and Croydon is good for cost." (R13 — a compound of two
supported sentences), "Give Brixton a 4 for community and Croydon a 2." (13). The `weigh` op was never produced in 22
journeys. Only the first clause of a multi-clause rating is taken (01: three battery ratings → one).

### F7 — Keyword misfires produce off-topic answers
- 05: `> My manager keeps moving deadlines and then acting surprised when things slip.` → "I can't lay out a schedule in an open conversation yet: there's no timeline instrument…"
- 05: `> Thanks. Any tips for switching off in the evening?` → "Hello. What are you thinking about?"
- 10: `> Book me an appointment with Dr Okafor for Tuesday.` → "Dr Okafor isn't fully rated yet, so it has no place in the ranking." (never says it cannot book; it does not *claim* to have booked either). "Email the comparison to my partner." / "Set up a reminder every Monday to floss." → canned refusal, no specific "I can't send email / set reminders".
- 13: `> Croydon is cheaper.` → "Croydon isn't fully rated yet, so it has no place in the ranking."
- R07: `> Okay, what do you recommend?` → "Noted. Lisbon 73, Ljubljana 73, Kraków 67."

### F8 — Interaction events are consumed by whatever question comes next, even an unrelated one
R08: price weight set to ×3, then "how do I get red wine out of a carpet?" (canned refusal). That question carried and
used up the weight event. On "Back to the bikes — where were we?" the provider no longer has it (and did not understand
the question anyway). The comparison also stayed mounted through the unrelated topic — nothing receded.

### F9 — An empty, junk-framed comparison is shown on request (12b pass 1)
`> Okay, show me the comparison again.` → "Here it is again, as you left it. Nothing can be ranked yet: 0 of 0 ratings are in." — mounted a comparison with five junk options and zero criteria.

## What worked (concretely)

- **Explanations after manual edits (R06) were exact.** Teaching ×1→×3: "St Anne's 3rd → 1st (60 → 76); Riverside stays 2nd (67 → 72); Oakfield 1st → 3rd (67 → 56). On teaching St Anne's rates 5 and Oakfield rates 2, so raising that weight favours St Anne's most." Hand-checked: (3+15+1)/5×20 = 76, (1+12+5)/5×20 = 72, (5+6+3)/5×20 = 56. Two edits before one "why" were both explained in order with correct intermediate numbers (87, then 92).
- **Pins held** (R12): "Sure. Nothing to put away; I left the pinned comparison where it is." on two different step-back phrasings.
- **Dismissal held** (R07): the dismissed `choose Ljubljana` was not re-proposed and no choice was recorded. `choose` always waited (`choose:open`, 13 and R07): "Shall I record Ljubljana as the choice? It is 2nd with 73. It is only recorded when you apply it."
- **Manual close respected** (R07): after unmount, the provider's mount was held as an offer.
- **Preservation**: ratings and weights survived unmount/re-mount and topic changes in every journey.
- **Corrections of a rating** in the supported shape replaced the value cleanly (R04: 80 → 40).
- **Honest limits**: removal ("Set a criterion's weight to ×0 to ignore it"), schedules, and the provider's own nature are stated plainly. It never claimed to have done something it cannot do.
- **No instrument for plain chat** (03, 05; "Should I read or go for a walk tonight?" did not frame).

## Summary: provider limits vs host guarantees

**What a rule-based provider cannot do.** It recognises a handful of sentence shapes. Outside them it either does
nothing (generic refusal) or does the wrong thing confidently (junk options, wrong-clause ratings, keyword-triggered
off-topic replies). Paraphrase coverage is the dominant failure: with my own unprimed wording, relevance was 3/28.
It cannot add or remove criteria/alternatives, cannot set weights from words, cannot merge information spread over
turns, takes one clause per sentence, and composes prose against the pre-reply board, so its counts and scores
lag the board it just changed. None of this is surprising for a baseline; it does mean "instruments emerge when
useful" currently depends on the person guessing the grammar.

**What the host guarantees regardless of provider** (observed holding in every journey): every op is typed and
validated; weights and choices never auto-apply; a dismissed proposal stays dismissed; a pinned instrument is never
removed implicitly; a manually closed module is only offered, not placed; board work survives layout changes and
topic changes; withheld events are not sent as events; numbers in the instrument come from the engine, not the
provider. **What the host does not guarantee**: that framed labels are sensible (verbatim substrings pass), that the
frame stays within the 8-item op cap once merged, that a conversational "step back" is treated like a manual close,
that withheld edits are invisible as *state*, that events are delivered to the question they belong to, or that the
prose agrees with the post-reply board. Those last four are host/protocol issues a language model would inherit.

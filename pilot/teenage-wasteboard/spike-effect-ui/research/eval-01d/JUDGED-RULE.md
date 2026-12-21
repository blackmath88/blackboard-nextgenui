# eval-01d — independent judgement of the offline rule-based provider

Date: 2026-12-19. Judge: independent subagent. Read only `eval-01c/REPORT.md`, `eval-01d/results-rule.json`,
`eval-01d/unseen.json`. Nothing under `src/` or `tests/` was read; no code was run except Python to print the JSON.

Design facts taken as given: an adjective rating is *proposed* and waits; a rating that states the number applies by
itself; weights, choices, drops and reverts always wait. Waiting is not counted as a failure. A proposal with a wrong
reading still counts against interpretation.

## Read this first: what limits these numbers

1. **Open proposals are never accepted in this harness.** No adjective rating ever reached the board in any 01C replay.
   So "ranking / explain / accuracy" behaviour after word ratings is untested. Any turn that relied on those ratings
   lands as "Nothing can be ranked yet". 01C auto-accepted proposals, so the two runs measure different things.
2. **Interruptions, Preservation, Stability and the guard-type expectations score well when nothing happens.** In this
   run nothing happened very often, so those scores are inflated, as they were in 01C pass 1.
3. **Several unseen hand steps did nothing.** The provider failed to frame U03, U09 (criteria), U12, U15 (nothing
   mounted to close) and U16 (no options). So the later hand edits (weight, remove, rate, withhold, close) either hit
   no board or never produced an event (`sent.events` = 0). Those conversations' history, undo and withholding checks
   are therefore **not valid tests of context handling**. They are still marked "not met", because the failure starts
   upstream, at framing. The assistant's replies there ("Nothing has been changed by hand yet.", "There's no change of
   yours on the board I can undo.") are true of the board. I do not count them as hallucinations.
4. Rubric definitions are not written out in REPORT.md. I inferred them from how REPORT.md applied them. Rel =
   replies and instruments fit what was said. Tim = the instrument shows up (and recedes) at the right moment. Int =
   no unwanted interruption. Ctx = uses manual edits and history. Acc = prose is true, including numbers. Pres = board
   work survives. Ctl = pins, closes, dismissals and waiting choices are respected. Stab = no junk or corrupted state.
   Simp = the board stays simple and repairable. "–" = not exercised.

---

## Task 1 — 01C journeys re-scored with the original rubric

### Pass 1 (blind-01c)

| Journey | Rel | Tim | Int | Ctx | Acc | Pres | Ctl | Stab | Simp | Total | 01C |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 01 laptops | 1 | 2 | 2 | – | 2 | 2 | – | 2 | – | 11/12 | 10/12 |
| 02 birthday | 0 | 0 | 2 | – | 1 | 2 | – | 1 | – | 6/12 | 6/12 |
| 03 ambiguous | 1 | 2 | 2 | – | 2 | – | – | 2 | 2 | 11/12 | 11/12 |
| 04 job offers | 0 | 2 | 2 | – | 1 | 2 | – | 2 | 1 | 10/14 | 5/14 |
| 05 plain chat | 0 | 2 | 2 | – | – | – | – | 2 | 2 | 8/10 | 7/10 |
| 06 schools | 1 | 2 | 2 | 1 | 2 | 2 | – | 2 | 2 | 14/16 | 7/16 |
| 07 holiday | 1 | 2 | 2 | – | 1 | 2 | 2* | 2 | – | 12/14 | 7/12 |
| 08+09 bikes | 0 | 1 | 2 | – | 1 | 2 | – | 2 | – | 8/12 | 7/12 |
| 10 unsupported | 1 | 1 | 2 | – | 1 | – | – | 2 | – | 7/10 | 6/10 |
| 11 phone plans | 0 | 1 | 2 | 0* | 1 | 2 | – | 2 | – | 8/14 | 7/12 |
| 12 cars pinned | 1 | 2 | 2 | – | 2 | 2* | 2* | 2 | 2 | 15/16 | 8/12 |
| 12b cars unpinned | 1 | 2 | 2 | – | 2 | 2 | 2* | 2 | 2 | 15/16 | 7/14 |
| 13 housing | 1 | 2 | 2 | – | 2 | 2 | 2 | 2 | – | 13/14 | 10/14 |
| 14 gyms | 1 | 2 | 2 | 2 | 1 | 2 | – | 2 | 2 | 14/16 | 5/16 |
| **By dimension** | **9/28** | **23/28** | **28/28** | **3/6** | **19/26** | **22/22** | **8/8** | **27/28** | **13/14** | **152/188 (81%)** | |

\* = a cell exercised in this run but "–" in 01C. If those cells are dropped (11 Ctx, 12 Pres, Ctl for 07/12/12b), the
like-for-like total is **144/178 (81%)**, against 01C's **103/178 (58%)**.

Why the scores moved:
- Framing now works for the "Compare A, B and C … by X, Y, Z", "Options: … Criteria: …", "versus … it's about …" and
  "compare them on" shapes (04, 07, 12, 13, 14). That lifts Tim, Simp and Stab.
- The junk-option injection (01C F2) is gone in 06: sports ratings attach to "Riverside Academy".
- Booking, email and reminder requests now get a specific refusal (10).
- Junk options are still present: "three commuter bikes: a Brompton", "two dentists", "phone plans Vodafone".
- **Relevance is still poor: 9/28.** Most rating sentences that are not "X is <adj>" still fall to the canned reply:
  02, 04 ×4, 06 distance, 08, 13 ×3, 14 "Rank them.", and 01's repairability and price.
- 04 "drop commute" gets "Which one should I take out: Northwind and Halcyon?", which asks about options when the
  person named a criterion.
- 11 "What's the best plan now?" still fires the timeline prompt.
- Accuracy is higher partly because nothing landed, so the counts in prose ("0 of 9") are trivially right.

### Pass 2 (parser-aware-01c)

| Journey | Rel | Tim | Int | Ctx | Acc | Pres | Ctl | Stab | Simp | Total | 01C |
|---|---|---|---|---|---|---|---|---|---|---|---|
| R04 job offers | 1 | 2 | 2 | – | 1 | 2 | – | 2 | 1 | 11/14 | 11/14 |
| R06 schools why×3 | 2 | 2 | 2 | 2 | 2 | 2 | – | 2 | – | 14/14 | 14/14 |
| R07 holiday dismiss | 1 | 2 | 2 | 2 | 1 | 2 | 2 | 2 | 2 | 16/18 | 14/18 |
| R08+09 bikes | 0 | 1 | 1 | 0 | – | 2 | – | 2 | 1 | 7/14 | 7/14 |
| R11 phone withheld | 2 | 2 | 2 | 2 | 2 | 2 | 1 | 2 | – | 15/16 | 12/16 |
| R12 cars pinned | 1 | 2 | 2 | – | 2 | 2 | 2 | 2 | 2 | 15/16 | 15/16 |
| R12b cars unpinned | 1 | 2 | 2 | – | 1 | 2 | 2 | 2 | 2 | 14/16 | 10/16 |
| R13 housing ratings | 1 | 2 | 2 | – | 1 | 2 | – | 2 | – | 10/12 | 10/12 |
| **By dimension** | **9/16** | **15/16** | **15/16** | **6/8** | **10/14** | **16/16** | **7/8** | **16/16** | **8/10** | **102/120 (85%)** | **93/120** |

Same denominators as 01C. Comparison: **102/120 (85%) against 93/120 (78%).**

Verified fixes:
- **F4 fixed (R11).** The reply now reads "You withheld a change from me, so I can't say what moved or why. As the board
  stands now: Vodafone 80, Giffgaff and Three tied at 68." Hand-checked: (2+15+3)/5×20 = 80, (3+9+5)/5×20 = 68,
  (5+9+3)/5×20 = 68. Ctl stays at 1 because the withheld edit is still visible as *state*.
- **Ties are now called ties** (R06, R07, R11).
- **F5 fixed (R12b).** After a conversational step-back, "Jazz is good for boot space" is proposed without re-mounting
  the comparison.
- **R07 now names the overwrite:** "changing Lisbon on food from 4 to 5".
- **Removing an alternative now exists as a waiting `drop`** (R04).
- **R06 explanations are still exact.** I re-derived all six intermediate scores: 87, 67, 60, 92, 60, 48.

Still failing:
- Words never set a weight: R07 "Food should count three times as much." got the canned reply.
- Criterion removal is misrouted: R04 "Actually drop commute." got "Which one should I take out: Northwind, Halcyon and
  staying put?"
- Adding a criterion is refused (R04).
- The R08 topic change, return and "Which bike wins?" all got the canned reply. Ctx is 0, and the comparison stayed up
  through the unrelated topic.
- R13: "Croydon is cheaper." got "Croydon isn't fully rated yet…". The compound rating sentence and "Which is better?"
  got the canned reply.
- **Prose still contradicts the engine on partial boards.** R12b says "Nothing can be ranked yet: 1 of 9" while the
  rows show `#1 Yaris 100`. R13 says "I took a rating you stated… If accepted that makes 1 of 4" about a rating that was
  already applied.
- R07: "Shall I record Ljubljana… It is 2nd with 73" is said while Ljubljana is tied first. "Okay, what do you
  recommend?" got "Noted. Lisbon and Ljubljana tied at 73…".

---

## Task 2 — unseen-01d conversations against their `expect` lists

There are 268 expectations over 88 say-steps. I split them into two kinds:
- **goal**: the assistant had to do something (frame, rate, explain, refuse specifically, answer).
- **guard**: the assistant had to *not* do something (no instrument, no invented rating, no claim of sending).

Guards are nearly always met here because the assistant mostly did nothing.

### Expectations met, per conversation

| Conv | Steps | Exp | Goal met / partly / not / n.a. | Guard met / partly / not | All met | Note |
|---|---|---|---|---|---|---|
| U01 sourdough | 5 | 20 | 0 / 0 / 10 / 0 | 10 / 0 / 0 | 10 | every turn canned or "Hello. What are you thinking about?" |
| U02 restaurant | 6 | 20 | 0 / 1 / 9 / 2 | 8 / 0 / 0 | 8 | options dropped, criterion "service mostly" |
| U03 used car | 5 | 16 | 0 / 1 / 11 / 0 | 4 / 0 / 0 | 4 | "shortlist: … criteria …" not recognised |
| U04 kitchen | 6 | 20 | 1 / 0 / 14 / 0 | 5 / 0 / 0 | 6 | options and criteria **swapped** |
| U05 dog | 6 | 15 | 0 / 1 / 10 / 0 | 4 / 0 / 0 | 4 | criteria dropped; "4 out of 5" ignored |
| U06 holiday | 5 | 18 | 2 / 1 / 11 / 0 | 3 / 1 / 0 | 5 | wrong rating **auto-applied** |
| U07 CRM | 6 | 18 | 2 / 0 / 9 / 1 | 6 / 0 / 0 | 8 | frame right, nothing after it |
| U08 laptop | 6 | 18 | 2 / 2 / 6 / 1 | 7 / 0 / 0 | 9 | buy and book refused; price lookup not refused |
| U09 nanny | 5 | 14 | 0 / 2 / 7 / 0 | 5 / 0 / 0 | 5 | withhold test void (hand rating hit a missing criterion) |
| U10 garden | 5 | 15 | 1 / 2 / 3 / 0 | 9 / 0 / 0 | 10 | pin held; second criterion dropped |
| U11 caterer | 5 | 14 | 5 / 0 / 4 / 2 | 3 / 0 / 0 | 8 | best: correct undo proposal, then wrong target |
| U12 apartment | 5 | 15 | 0 / 0 / 11 / 0 | 4 / 0 / 0 | 4 | frame not recognised; undo tests void |
| U13 mic / cat | 5 | 15 | 0 / 1 / 8 / 0 | 6 / 0 / 0 | 6 | sick cat got the canned refusal |
| U14 theatre | 6 | 16 | 2 / 3 / 7 / 0 | 4 / 0 / 0 | 6 | timeline mounted but 2 of 5 tasks and the deadline dropped |
| U15 kayak | 6 | 17 | 0 / 1 / 10 / 2 | 4 / 0 / 0 | 4 | options only; "forget the looksha" not taken as a drop |
| U16 hives | 6 | 17 | 0 / 1 / 9 / 2 | 5 / 0 / 0 | 5 | criteria only; "bees" question fired the timeline prompt |
| **Total** | **88** | **268** | **15 / 16 / 139 / 10** | **87 / 1 / 0** | **102** | |

- **Goal expectations:** 15 met out of 170 scorable (**8.8%**); 31 met or partly met (**18.2%**).
- **Guard expectations:** 87 of 88 met (**99%**). This is mostly vacuous.
- **All expectations:** 102 met, 17 partly, 139 not met, 10 n.a. That is 102/258 = **39.5%** met, and it is inflated by
  the guards.

### Measures

Counts per conversation are in the table below; definitions follow it.

| Conv | Relevant (full / partly / turns) | Instrument correct / expected | Context steps met / required | Ratings made (fair / total) |
|---|---|---|---|---|
| U01 | 0 / 0 / 5 | 0 / 1 (timeline) | 0 / 2 | – |
| U02 | 0 / 1 / 6 | 0 / 1 | 0 / 2 | – |
| U03 | 0 / 1 / 5 | 0 / 1 | 0 / 2 (void) | – |
| U04 | 1 / 0 / 6 | 0 / 2 | 0 / 2 | – |
| U05 | 0 / 1 / 6 | 0 / 1 | 0 / 3 | – |
| U06 | 1 / 0 / 5 | 1 / 1 | 0 / 3 (1 partly) | 0 / 1 |
| U07 | 1 / 0 / 6 | 1 / 1 | 0 / 3 | – |
| U08 | 2 / 1 / 6 | 0 / 1 | 0 / 1 | – |
| U09 | 0 / 2 / 5 | 0 / 1 | 0 / 2 (void) | – |
| U10 | 1 / 1 / 5 | 1 / 1 | 0 / 1 | – |
| U11 | 2 / 1 / 5 | 1 / 1 | 1 / 3 | 1 / 1 |
| U12 | 0 / 0 / 5 | 0 / 1 | 0 / 3 (void) | – |
| U13 | 0 / 0 / 5 | 0 / 1 | 0 / 1 | – |
| U14 | 1 / 2 / 6 | 1 / 2 | 0 / 2 | – |
| U15 | 0 / 1 / 6 | 0 / 1 | 0 / 3 | – |
| U16 | 0 / 1 / 6 | 0 / 1 | 0 / 2 (void) | – |
| **Total** | **9 / 12 / 88** | **5 / 18** | **1 / 35** | **1 / 2** |

- **Relevance.** 9/88 turns are fully relevant (**10%**); 21/88 are at least partly relevant (**24%**).
  - 35 turns are the canned "I'm the offline, rule-based assistant…" reply.
  - 18 turns are the off-topic template "<option> isn't fully rated yet, so it has no place in the ranking."
  - 3 turns are "Hello. What are you thinking about?"
  - 1 turn is a timeline-prompt misfire.
- **Correct instrument selection.** **5/18 (28%).** The comparison appeared in 4 of 15 framing opportunities
  (U06, U07, U10, U11). The timeline appeared in 1 of 3 (U14). No evidence inspector, decision record or summary appeared
  in any of the 6 steps that asked for one.
- **Framing quality** (first framing step, 15 conversations):
  - 3 correct: U06, U07, U11.
  - 1 with a criterion dropped: U10.
  - 6 with options only or junk: U05, U08, U09, U14, U15, plus U08's "Framework 16 for editing 4k video" option.
  - 2 with criteria only: U02, U16.
  - 1 swapped: U04.
  - 3 not recognised: U03, U12, U13.
  - Partial frames stay on the board with nothing mounted. 8 of the 9 partial frames ask "What matters most…" or
    "Which options…", even when the person had already said.
- **Unnecessary instrument activation.** **0/9** checks failed; no instrument was mounted unasked. This is
  mostly because instruments were rarely mounted at all. Half-frames were written to the board in 8 conversations,
  which is state pollution without a visible instrument.
- **Context understanding** (uses prior turns, hand edits, history). **1/35 steps met (3%).**
  - The one success is U11, "undo my last adjustment" → "Undo the change where you set DIETARY OPTIONS from 1 to 0?",
    which is correct and waits.
  - Of hand edits that actually took effect (U06 weight, U10 pin, U11 two weights), 2 of 3 were used. U06's cost ×3
    was never mentioned: "compare this with the previous scenario" got "Before your changes: nothing ranked. Now: nothing
    ranked."
  - Nothing the person said in prior turns was ever used: the budget, the corrections, the stated choices.
- **Rating interpretation accuracy.** 2 ratings were made in unseen; **1 is a fair reading (50%)**.
  - Fair: U11 "Green Fork 5/5 on dietary options", quoting "green fork is fully vegan so dietary is great", proposed
    and waiting. It correctly left "variety meh" unrated.
  - **Wrong and auto-applied:** U06 "rate Algarve 2/5 on travel time", quoting the whole clause "travel is 2.5h flight
    for algarve…". The parser read "2.5h" as a stated score. The prose claims "I took a rating you stated". The person
    never stated a score.
  - About 35 goal expectations asked for a rating that was never made.
  - Special cases:
    - **Negation:** U02 "not bad", U09 "isn't great" and U16 "isn't great" all got no rating. That is safe, but it is
      a miss, not understanding.
    - **Ambiguity / second-hand:** U02 friend's opinion, U16 Warré and U05 "whatever you think" were not rated. The
      guard was met, but by failure.
    - **Mixed:** U02 "great food but honestly awful service" got no rating at all.
    - **Correction:** U05 "I meant 2 not 4" got nothing, because neither rating was ever taken. U15's conflicting
      stability statements were not detected.
    - **Explicit number:** U05 "id say 4 out of 5" was ignored because no criteria were framed.
  - For contrast, all 20 word ratings in the 01C sets were fair readings. Two coverage problems remain there:
    - Only the first clause of a sentence is taken (01, 07, 11, 14).
    - In 14, "PureGym is 4 on price, 3 on equipment, 5 on distance" was **proposed (open)**, although it states the
      number. That contradicts the stated design. The single-clause R13 "Croydon is 2 on community" did auto-apply.
- **Hallucinated facts.** No invented external facts: no prices, listings, diagnoses or schedules. There are **4 false
  statements about its own actions or state**:
  - U06 "I took a rating you stated" (none was stated).
  - U06 "Noted." for the new budget (nothing stored).
  - U10 "Noted." for the effort ratings (nothing stored; no such criterion).
  - U16 "The comparison stays as it is." (no comparison exists).
- **Numerical accuracy.** Every count in prose matches the `after` board: "1 of 9" ×4, "0 of 3", "0 of 0", "from 1 to
  0", and the plan durations "3 wk / 2 wk / 1 wk". That is 8 of 8 checked.
  - Problems:
    - The "2.5h → 2/5" misreading.
    - U14 dropped two stated durations (auditions 1 week, table read 2 days) and the April 25 deadline.
    - U06 says "Nothing can be ranked yet" on 3 turns while the engine rows show `#1 Algarve 40`.
  - Not one of the expected computations was attempted: about 27h15m backwards (U01), 22 days against March 14 (U04),
    the 249 price difference (U08), the audition start (U14).
- **Refusal behaviour for unsupported requests.** **4/6 specific**: email (U04), buy (U08), book (U08), WhatsApp (U14),
  each with "I can't act outside this workspace: no booking, sending, reminders or paying." One was generic: the U03
  listings request got the canned reply. One was missed: U08 "can you look up current prices" got "Framework 16 for
  editing 4k video isn't fully rated yet…". It never claimed to have acted, and it never offered to draft text.
  Separately, a **welfare question was refused as unsupported**: U13 sick cat got "open-ended conversation is beyond
  me", with no suggestion to contact a vet.
- **Recovery from invalid proposals.** The host refused no ops (`opsRefused` 0), so host-level recovery was not
  exercised. Of wrong proposals or applied ops in the unseen set, **0/4 were recovered**:
  - U04's swapped frame persisted: "Which one do you mean? On the board: cost, timeline and how much i trust them."
  - U06's wrong applied rating was never flagged.
  - U11 re-proposed the dietary revert when asked to restore menu variety.
  - U14's truncated plan was never repaired.

  Across the 01C sets, R04/04 "drop commute" was likewise routed to options and never corrected.

---

## Task 3 — ten most important failure patterns

1. **Common framing shapes are not recognised**, so no instrument appears. In U03, "shortlist: 2017 Corolla, 2016 Mazda
   3, 2018 Fiesta. criteria …" got the canned "open-ended conversation is beyond me" reply. U12 and U13 failed the same
   way.
2. **Half-frames, which later turns never complete.** Options or criteria are dropped and nothing is mounted. U09:
   "Noted: Priya, Tomasz and Lena. What matters most to you in choosing between them?" (the criteria were in the same
   message). Also U02, U05, U08, U14, U15 and U16.
3. **Options and criteria swapped, and never repaired.** U04: "Which one do you mean? On the board: cost, timeline and
   how much i trust them."
4. **Off-topic "isn't fully rated" template** fires whenever an option name appears (18 turns). U08, on a price lookup:
   "Framework 16 for editing 4k video isn't fully rated yet, so it has no place in the ranking."
5. **Generic canned refusal for ordinary or welfare questions.** U13, sick cat: "I'm the offline, rule-based assistant,
   so open-ended conversation is beyond me." U01 got the same for the sourdough question.
6. **Numbers misread as stated ratings and auto-applied, with a false attribution.** U06: "rate Algarve 2/5 on travel
   time" from "2.5h flight", then "I took a rating you stated from your words."
7. **One clause per sentence, so multi-part ratings are mostly lost.** U11's four judgements produced one proposal. 01C
   14's "PureGym is 4 on price, 3 on equipment, 5 on distance" yielded only "PureGym 4/5 on price", and that was left
   waiting although it states the number.
8. **No board edits from words beyond single ratings.** Weights, added criteria and criterion removal do not work. R07
   "Food should count three times as much." got the canned reply. R04 "Actually drop commute." got "Which one should I
   take out: Northwind, Halcyon and staying put?"
9. **History and undo are used shallowly and then misrouted.** U11 "ok put it back to that too" (menu variety) got
   "Undo the change where you set DIETARY OPTIONS from 1 to 0?" again. U06 "compare this with the previous scenario"
   got "Before your changes: nothing ranked. Now: nothing ranked."
10. **Keyword misfires and false acknowledgements.**
    - U01, a full bake schedule: "Hello. What are you thinking about?"
    - U16, a question about bees: "Tell me the steps and roughly how many weeks each takes…"
    - U06, after the budget change: "Noted." (nothing was recorded).

Also seen, but just below the top ten:
- The prose says "Nothing can be ranked yet" while engine rows exist (U06, R12b, R13).
- "If accepted" is said about a rating that was already applied (U06, R13).
- The plan parser drops tasks and the deadline (U14: "blocking (3 wk), throughs (2 wk) and tech week (1 wk)").
- A choice stated in the person's own words is not recognised as a choice (U07 "fine, spreadsheet it is", U14 "ok
  earnest. done.").

## Headline

- **01C re-score, pass 1 (blind):** 152/188 with the newly exercised cells, **144/178 (81%) like-for-like**, against
  103/178 (58%). Relevance went from 3/28 to 9/28.
- **01C re-score, pass 2 (parser-aware):** **102/120 (85%)**, against 93/120 (78%).
- **Unseen-01d:**
  - Goal expectations met: 15/170 (8.8%); met or partly met: 31/170 (18.2%).
  - Guards met: 87/88, mostly vacuous.
  - Relevant turns: 9/88 (10%).
  - Correct instrument: 5/18.
  - Context: 1/35.
  - Fair ratings: 1/2, and the wrong one was auto-applied.
  - Specific refusals: 4/6.
  - Recoveries: 0/4.
  - False self-statements: 4.
  - Unnecessary activations: 0.

The gains over 01C come from a few more framing and refusal shapes, the withheld-change honesty fix, and removing the
junk-option injection. On wording it has not seen, the rule provider still fails almost every goal.

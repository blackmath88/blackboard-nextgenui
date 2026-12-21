# NIGHT-01 · S4 second-domain smoke: UNJUDGED (self-review; Codex at its usage limit)

`fixtures/typeface-family.json` runs through the same store, turn loop, mock provider, compute, projections and view as the learning platform.
`tests/engine/second-domain.test.ts` (9 tests) and the `?fixture=typeface` browser smoke (screenshot judge/S4/typeface-turn2.png) check:
- host scores Ledger 80 / Quarry 75 / Fieldstone 70; the licence conflict shows as evidence;
- go-live 2027-04-19 (43 days early) → specimens +8 wks → 2027-06-14 (13 days late); drafts never move the accepted date;
- host-minted ids; a vendor "now says" report becomes a new proposed quantity with accepted state untouched;
- no learning-platform word (Harbor, Lumen, Kiln, Moodle, semester, migration, sandbox) in any reply, projection or rendered text.

## Couplings found (the real result of this slice), all fixed generically
1. Starter suggestion hardcoded "…for a new learning platform?" → "What are our options?" (src/ui/view.ts). A fixture-driven starter needs a contract field; follow-up.
2. Plan template "Request {subject} sandbox" → "Request {subject} trial access" (mock-replies.json).
3. Evidence face: empty AGAINST/FOR headers sat over the conflict card when every claim is disputed; empty headers are now hidden (src/ui/view.ts).
4. Fixture label "LICENSE" → "TERMS" (data).
5. **"What speaks against X" ignored X** and answered about the selection, and the packet trimmed X's claims as not hot. Now an option named in the question is hot in the packet (src/turn/packet.ts `namedInQuestion`) and wins in the mock (src/provider/mock.ts). Regression test: "an option named in the question wins over the selection". The learning-platform journey hid this because Lumen was always selected first.

## Still coupled (logged)
- The schedule intent keywords still include "semester"/"introduce" (question matching only, never in output).
- Accepting one compensation draft in the typeface plan recovers only 1 of 3 weeks (ship is 1 week; launch = latest end). Correct host maths; the mock's template prose doesn't explain it.

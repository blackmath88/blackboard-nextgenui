# What changed after the evaluation (author's note, not the evaluator's)

`REPORT.md`, `journeys.ts` and `transcripts.json` are the evaluator's, unchanged. Its original transcript was
overwritten once by accident while re-running the script, and then regenerated from the committed pre-fix code. The run
is deterministic, and the regenerated file reproduces the reported failures, for example "0 of 9 ratings".
`transcripts-after-fixes.json` is the same script on the fixed code. **No re-scoring was done**: the scores in
REPORT.md stay as the evaluator gave them.

| Finding | Change | Status after |
|---|---|---|
| F1 framing wording | Criteria after "compare … by/on X, Y, Z"; "Criteria:" labels; "it's about X and Y"; "two job offers, A and B". | 07, 13, 14 and 04 now frame correctly. Other paraphrases still fail |
| F2 ratings become options | List items that read as statements are never alternatives. A leading "Criterion:" applies to each clause. The merged frame is capped at 8 alternatives and 8 criteria (validator). | 06 rates instead of adding junk. Removing an alternative is still unsupported |
| F3 prose vs board | Rating prose counts the board *after* the rating and names any value it replaces. Ties are named as ties. | Fixed for ratings. Other prose still describes the board as received |
| F4 withheld effect | No "nothing moved" when something was withheld. The answer says it can't explain a withheld change. The chip tooltip states that the board's current values are still visible. | Fixed. Withholding remains event-level by design, now stated |
| F5 step back forgotten | An applied assistant `unmount` counts as declining that module. The rules do not re-mount a declined comparison unless asked. | Fixed |
| F6 elliptical/paraphrase | — | **Open.** Canned fallbacks went from 41 to 38 of 109 turns. This is the rule-based ceiling |
| F7 misfires | Instructions to act outside are caught first ("Book me…", "Email…", "Remind me…"). Schedule talk counts only as a question. | Fixed for these cases |
| F8 events consumed by unrelated turns | — | Open |
| F9 empty comparison shown | "Show the comparison" with fewer than 2 alternatives or 0 criteria says there isn't enough to compare. | Fixed |
| (found while fixing) "not great" read as 5 | Negations are checked before the word they negate. | Fixed |

Regression tests: `tests/open.journey.test.ts`, the last five tests. They use different phrasings from the evaluator's.

# Round 2: three change requests nobody saw in advance

Author: the independent evaluator. I did not read any variant's implementation (Page.ts, Embedded.ts, primitives.ts,
logic.ts, WeightedScoring.ts, schema.ts, ScoringModule.ts), RESULTS.md, or baseline/. I read only `spec/spec.ts`,
`data.ts`, the five `*.test.ts` files (to see how each Place is mounted), `tsconfig.json` and `node-shim.d.ts`.
The frozen code is pinned in [FROZEN.md](FROZEN.md).

The acceptance tests are in [acceptance.ts](acceptance.ts). The DOM contract extension is the comment block at the top
of that file. New fixtures are in [data-r2.ts](data-r2.ts). **None of the CRs adds a mount input**: every Place mounts
exactly as in round 1. Every round-1 test (`baselineSpec`, `changeSpec`) must stay green after each CR, on both places.

The CRs are independent of each other. Each acceptance suite passes whichever of the other CRs are or are not
implemented (I checked the fixtures for cross-CR interference, e.g. no CR3 rule fires in a CR1/CR2 scenario).

---

## CR1: A tie should read as a tie, and nothing should be scored out of nothing (behavioural)

**Stakeholder:** Head of the steering committee that uses the scoring screen in vendor reviews.

**Motivation:** "Last review, Beta and Gamma both showed 60, but Beta sat higher in the list. Half the room took it as
the winner. The order came from an internal id nobody can see. Separately, when someone zeroed every weight to
'start again', every vendor showed 0, as if they were all equally terrible. They weren't. Nothing was being measured."

**Requirement:** Options with the same displayed score share a rank, are visibly marked as tied, and are listed in a
predictable order people can see (alphabetical by name). An option with nothing to be scored on is shown as not scored
rather than as 0.

**Acceptance criteria** (both places, the standalone page and the embedded panel):

1. Every scored row shows its rank (`data-rank`) as a standard competition rank on the *displayed, rounded* score:
   distinct scores rank 1, 2, 3. Two options tied for second rank 1, 2, 2. Two options tied for first rank 1, 1, 3.
2. Rows with the same displayed score are listed alphabetically by option name, not by internal id.
3. A row whose rank is shared shows the visible word "Tied". A row whose rank is not shared does not.
4. When a weight change breaks a tie, the "Tied" marker goes away and the ranks separate.
5. An option is *unscored* when none of its applicable criteria has a weight above 0. Examples: every weight set to 0,
   or the only weighted criteria are n/a for that option. An unscored row has `data-score="none"`, no `data-rank`,
   shows "Not scored", and is listed after every scored row (alphabetically among the unscored rows).
6. Giving weight back to an applicable criterion brings the option back into the ranking.
7. The round-1 "locks + n/a" case (Beta 60 = Gamma 60) now reads as a tie: ranks 1, 2, 2.

**Prediction (made before any implementation):** this favours the variants with **one shared ranking**:
**C** (shared pure `rank`), and **D/E** (one capability/module renders both places' rows). It costs **A** roughly
twice as much, because ranking and row rendering presumably live in each place. **B** shares visual primitives, not
ranking, so I expect it to look like A for the ordering/unscored rule. It may save a little on the row's "Tied" marker
if a shared row primitive exists.
*Falsifiable form:* A's and B's diffs will each be ≥ 1.6× the changed lines of the C, D and E diffs, and will touch
both Page.ts and Embedded.ts. C's diff will be concentrated in logic.ts.

---

## CR2: Screen-reader users must be able to follow weights and leader changes (presentation / accessibility)

**Stakeholder:** Accessibility lead, after an audit with a screen-reader user.

**Motivation:** "Moving a weight slider just says 'two'. Two what? Worse, the whole point of moving a weight is to see
whether the winner changes, and nothing tells a non-sighted user that it did. They have to re-read the entire list
after every keystroke."

**Requirement:** Each weight slider announces what its value means. A polite live region announces when the leading
option changes, and stays quiet otherwise.

**Acceptance criteria** (both places):

1. Every weight slider exposes `aria-valuetext` "×0 ignored", "×1 normal", "×2 double" or "×3 triple", matching its
   current (clamped) value. It updates on every change, including out-of-range input and Reset.
2. There is exactly one announcer: an element with `data-announcer` and `aria-live="polite"`. It is not
   `role=status`, because the selection status stays the only status region. It is empty when the screen loads.
3. When a weight change or Reset changes which option is listed first, the announcer's entire text becomes
   "<Name> now leads with <score>", e.g. "Gamma now leads with 72".
4. A weight change that leaves the same option first does not change the announcer's text.
5. Selecting an option is not a leader change and announces nothing.
6. Leader changes are announced the same way when some weights are locked.

(Not specified and not tested: what to announce when no option is scored at all. That case only exists if CR1 is
implemented.)

**Prediction:** the slider text favours whoever shares the slider markup (**B**'s primitives, **D/E**'s single view).
The announcer needs *memory of the previous leader*, which is state, not presentation. That favours **D/E**, where
state and view live in one module. In **C** the pure helpers can compute the leader, but each place must hold
the previous-leader state and render the region, so C's cost is closer to A's. **A** pays twice for both halves.
*Falsifiable form:* changed lines will order roughly D ≈ E < B ≈ C < A. B's advantage will be visible only in the
valuetext half.

---

## CR3: Procurement audit rules for the embedded vendor panel only (domain-specific policy)

**Stakeholder:** Procurement compliance officer. The embedded "Pick a vendor" panel sits inside the purchasing
workflow. The standalone page is a general-purpose thinking tool used by design and product teams.

**Motivation:** "When a buyer picks a vendor that is not top-ranked, that is an override and audit needs it to be
explicit. Once a vendor is picked, the weighting that justified it must not be quietly changed underneath it. If the
buyer wants to re-weight, they must first clear the choice. None of this applies to the standalone tool. Teams there
explore freely, and forcing procurement rules on them would be wrong."

**Requirement:** In the embedded panel, selecting a lower-ranked option is marked as an override, and weights are
frozen while an option is selected, until the selection is cleared. The standalone page behaves exactly as today.

**Acceptance criteria, embedded panel:**

1. While the selected option's score is below the top score, the selection status also says
   "Override: <Name of the first-listed top option> ranks higher". If the selected option is (or is tied for) the
   top score, there is no override text.
2. The override text uses the ranking in force, including locked weights and n/a criteria.
3. While an option is selected, every weight slider and "Reset weights" are disabled (`disabled` or
   `aria-disabled="true"`), and attempts to change weights have no effect on the ranking.
4. Choosing a different option is still possible while weights are frozen.
5. A "Clear selection" button, present while something is selected, returns the status to "Selected: none",
   removes any override text, and re-enables the weights.

**Acceptance criteria, standalone page:**

6. Selecting a lower-ranked option never shows override text.
7. Selecting an option never disables sliders or Reset. Weights and Reset keep working with a selection in place.
   (The page may or may not have a "Clear selection" button. That is not tested.)

**Prediction:** this is the CR where sharing should *hurt*. **A** is cheapest: the change goes in a-independent/Embedded.ts
only, and the page cannot be affected by construction. **B** and **C** should be close to A: what they share
(primitives, pure functions) is policy-free, so the rule lives in the embedded place, with at most a `disabled` flag
added to a shared slider/button primitive. **D** and **E** should be the most expensive and riskiest. One shared module
renders the sliders, Reset and the status for both places, so the embedded place cannot disable sliders or extend the
status text unless that module grows a policy input (prop, config feature or slot) that the page must then be shown
to ignore. I expect **E** to be somewhat cheaper than **D** if its configuration mechanism already carries
feature flags.
*Falsifiable form:* A's diff touches only `a-independent/Embedded.ts`. D's diff touches `WeightedScoring.ts` and/or
`schema.ts`, and E's touches `ScoringModule.ts`. Ordering by changed lines: A ≤ B ≈ C < E < D.

---

## Baseline check (frozen code, commit 766a24a)

Command, run from `pilot/teenage-wasteboard/spike-effect-ui/`:
`node --test research/eval-r2/red.test.ts` (Node v25.8.2, effect 4.2.1).
Typecheck: `../node_modules/.bin/tsc -p research/eval-r2/tsconfig.json --noEmit` exits 0.

Totals: **265 tests, 100 pass, 165 fail.**

| Suite | per place | places | green | red | expected |
|---|---|---|---|---|---|
| round-1 `baselineSpec` + `changeSpec` | 9 | 10 (5 variants × page/embedded) | **90** | 0 | green ✔ |
| CR1 | 7 | 10 | 0 | **70** | red ✔ |
| CR2 | 7 | 10 | 0 | **70** | red ✔ |
| CR3 embedded | 5 | 5 | 0 | **25** | red ✔ |
| CR3 page (divergence guards) | 2 | 5 | **10** | 0 | green ✔ (the page must *not* change) |

Every CR test that is red is red for the intended reason (checked in the failure messages), not because of a mount or
harness error:

- **CR1:** no variant emits `data-rank`. Ties are ordered by id (`v1` Zephyr before `v2` Acme). With all weights at 0,
  every variant shows score `0` rather than "none".
- **CR2:** no variant has a `data-announcer` region. For valuetext, **B and D already expose `aria-valuetext="×1"`**
  (without the word), while A, C and E expose none. All five are still red, but B and D have a small honest head start
  on CR2.1.
- **CR3 embedded:** the status reads just "Selected: Gamma" (no override), sliders are not disabled, and there is no
  "Clear selection" button.
- **CR3 page:** green on all five. These are regression guards that the embedded-only policy does not leak into
  the page, so they are *meant* to stay green.

## Tests that could not be made purely DOM-only

None needed internals. Two judgement calls on what "DOM" means:

- "Disabled" accepts any of three equivalent DOM signals: the `disabled` attribute, `aria-disabled="true"`, or a
  `disabled` property on the node, as the TestHost tree exposes it. A real control could legitimately use any of them.
- The frozen-weights test *attempts* to type into a disabled slider and click a disabled Reset, and ignores whether
  the harness refuses the action (HtmlPlay throws on disabled controls). The pass condition is the ranking, which is
  observable in the DOM.

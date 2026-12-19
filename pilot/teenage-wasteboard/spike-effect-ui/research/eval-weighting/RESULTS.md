# Eval · weighted criteria scoring under five levels of sharing

A controlled comparison: how much does an unforeseen requirement cost when the same feature is built with
**A** no sharing, **B** shared visual primitives, **C** shared interaction logic, **D** one controlled capability
(a typed Effect UI component), or **E** one highly configurable generic module?

## Method

- **Feature (baseline).** Three criteria with weight faders (0–3), three options scored 1–5 per criterion. The
  score is `round(20·Σ s·w / Σ w)`. Options are ranked, and a user can select one and reset the weights. The data is
  synthetic (`data.ts`: Alpha/Beta/Gamma × Cost/Speed/Craft).
- **Two places per variant.** Each variant is used *independently* (a standalone page) and *embedded* (a decision
  panel whose header shows the selected option). That makes 10 places in all.
- **One behavioural spec for all 10 places** (`spec/spec.ts`). It drives the real tree on `TestHost` with
  `HtmlPlay`, so child components render too. It only knows a DOM contract: sliders by role and name, rows by
  `data-option`/`data-score` in rank order, option buttons, a `role=status` line, and a "Reset weights" button.
  Baseline tests, run in each place:
  1. Equal weights rank Alpha 67 · Beta 60 · Gamma 53.
  2. Craft ×3 makes Gamma win (72 · 60 · 48).
  3. Select records the choice, and a second select replaces it.
  4. Out-of-range weights are clamped (7→3, −4→0, NaN refused or clamped).
  5. Reset weights.

  Variant-specific extras cover what the spec cannot reach:
  - C: pure-logic unit tests.
  - D: `Story` contract tests of the capability with no host.
  - E: config branches.
- **Order.** I built all five baselines and got them green: **57 tests**, recorded in `baseline/TESTS.txt`. Then I
  copied everything into `baseline/` and only after that implemented the requirement in all five variants, in both
  places, and updated the tests.
- **Measurement.**
  - `measure.sh`: `diff -u` per file against `baseline/`, giving lines added and removed.
  - `classify.py`: each changed line gets a mechanical kind: logic / view / config / contract / wiring / doc / test.
    The rules are in its docstring. They are approximate (±2–3 lines per variant); for example, a mixed line such as
    `...criteria.map((c) => {` counts as logic.
  - Edit sites: the number of `diff -U0` hunks.

## The unforeseen requirement

> A host can lock individual weights (e.g. set by a brand team). Locked weights render as read-only values (not
> sliders) with the name of who locked them, and they are excluded from the "reset weights" action. Additionally,
> criteria may be marked "not applicable" for a given option, which must exclude that criterion from that option's
> score denominator.

**Shared cost**, paid identically by every variant and not counted in the rows below:

- `data.ts` +19/−3. This adds the `Lock` schema, `Option.notApplicable`, `brandLocks` and `datasetWithNA`.
- `spec/spec.ts` +42/−2. The `Place.mount` signature now takes `{dataset, locks}`, and there are 4 new tests:
  1. A locked weight is read-only, shows "Locked by Brand team", and counts in the score.
  2. Reset skips locked weights.
  3. An n/a criterion leaves that option's denominator.
  4. Locks and n/a together.

## Results

### Baseline sizes (source lines, tests excluded)

| | A independent | B primitives | C logic | D capability | E configurable |
|---|---|---|---|---|---|
| baseline src lines | 157 | 158 | 150 | 176 | 256 |
| copies of scoring/weight logic | 2 | 2 | 1 | 1 | 1 |
| copies of the view | 2 | 2 (on shared primitives) | 2 | 1 | 1 (+ a host header) |
| standalone page file | 77 | 57 | 55 | 39 (thin host) | **9** (just config) |

### Change step

| | A | B | C | D | E |
|---|---|---|---|---|---|
| src files changed | 2 | 3 | 3 | 4 | 2 |
| src lines +/− | +50/−21 | +58/−23 | +50/−27 | **+32/−12** | +51/−16 |
| src lines touched (added+removed) | 71 | 81 | 77 | **44** | 67 |
| └ logic | 35 | 36 | 30 | 16 | 19 |
| └ view | 28 | 32 | 28 | 11 | 24 |
| └ config | 0 | 0 | 0 | 0 | 12 |
| └ contract (Schema) | 4 | 4 | 4 | 5 | 3 |
| └ wiring (imports, pass-through) | 4 | 8 | 10 | 8 | 5 |
| └ doc comments | 0 | 1 | 5 | 4 | 4 |
| edit sites (src hunks) | 19 | 17 | 24 | 16 | 20 |
| places where the lock/n-a *rules* were written | 2 | 2 | 1 | 1 | 1 (× 2 state modes) |
| places where the lock *view* was written | 2 | 1 primitive + 2 call sites | 2 | 1 | 1 (+1 extra layout branch) |
| test-file lines touched | 11 | 11 | 19 | 21 | 29 |
| shared spec tests reused unchanged (5 × 2 places) | 10 | 10 | 10 | 10 | 10 |
| variant-specific tests reused unchanged / edited | – | – | 2 / 0 | 0 / 3 (fixture needs `locks: []`) | 0 / 2 (props literal needs `locks`) |
| new tests (4 spec × 2 places + extras) | 8 | 8 | 8 + 1 | 8 + 1 | 8 + 2 |
| red → green iterations after the change | 0 | 0 | 0 | 0 | **1** (a bug, see below) |
| new dependencies | none | none | none | none | none |
| still works for independent use | yes | yes | yes | yes (still needs a host to store requests) | yes (internal-state mode) |

**Final:** typecheck clean, **101 tests, 101 pass, 0 fail**. That is 9 spec tests × 10 places = 90, plus C 3, D 4
and E 4.

### Observations

1. **Duplication is the dominant cost.** A and B touched 71–81 lines and wrote every rule twice. B's primitives
   absorbed only the new *markup* (+11 lines: `LockedWeight`, `NotApplicableCell`). Each call site still needed the
   same lock-or-fader branch, so B was no cheaper than A on this change.

2. **Independent copies drift silently, and the spec did not catch it.** `probes/divergence.probe.ts` feeds
   inputs the spec doesn't pin down. The two A copies disagree:
   - `"Infinity"`: A page refuses it (`isFinite`), while A embedded clamps it to 3 (`isNaN`).
   - `""`: A page sets 0 (`Number("")`), while A embedded refuses it (`parseFloat("") = NaN`).

   B also duplicates the logic, but its two copies agree. That is because one author wrote them back to back, not
   because of the structure. All shared-logic variants (C/D/E) are consistent by construction. (Every `Number()`
   variant turns an empty input into weight 0. That is consistent, but arguably a bug nobody tested.)

3. **C (shared pure logic)** made the *rules* a single edit (+17/−7 in `logic.ts`), but both views still had to
   learn to render locks and n/a, so view churn equalled A's (28). I kept old callers compiling by adding
   `locks = []` default parameters. That creates a **silent-omission trap**: a place that forgets to pass `locks`
   still typechecks and simply ignores locks. Only the behavioural spec would notice.

4. **D (controlled capability)** had the smallest change: 44 lines.
   - The hosts changed **3 lines each**: an import, a prop declaration and a pass-through.
   - All rules and view changes sat in one component.
   - The new rule "a locked criterion is never requested; reset keeps its current value" became an explicit,
     documented contract (`schema.ts`), testable with a `Story` and no host.

   Costs:
   - Adding a *required* prop is a breaking change for every host and every contract-test fixture (3 edited
     tests). An optional prop under `exactOptionalPropertyTypes` would have been clumsier.
   - A controlled component makes every host own state and map three events, so the D page is 39 lines where the
     E page is 9.
   - **Confound:** the baseline reset event already carried the full weight map (`RequestedWeights`). That is what
     kept lock-exclusion inside the capability. With a bare `RequestedReset`, both hosts would have had to change
     their reducers. The requirement text was in the brief before I designed the baselines, so I cannot rule out
     that I anticipated it.

5. **E (configurable module)** touched 67 lines. In detail:
   - **Config growth:** 4 new knobs (`features.locks`, `features.notApplicable`, `labels.lockedBy`,
     `format.notApplicableCell`). That adds new combinations to reason about (2 × 2 on top of 2 state modes × 2
     layouts × 3 selection modes), and two extra tests just for the knobs.
   - **Optional vs. forced cost:** the knobs are *optional* genericity; nobody asked for `locks: 'ignore'`. That is
     about 15 of the 67 lines, so a minimal E change would be about 50 lines, still above D's 44. The rest was
     forced:
     - Both state modes (internal and controlled) needed lock-aware reset.
     - **The list layout dropped n/a entirely.** Columns are only consulted by the table layout. This was the one
       red test in the whole change step (E page only), and the shared spec caught it.
   - **Leaky abstraction:** the pluggable `score` function receives every criterion, so any custom scorer must
     honour `notApplicable` itself. Nothing enforces that; it is now only a doc comment.
   - **Type gymnastics:** the baseline column `switch` already needed a `View.Content<…>` annotation to stop
     inference collapsing to `unknown`, and `configure()`'s per-section deep-partial type is conditional-type
     plumbing.
   - **In E's favour:** the page needed *zero* changes because the defaults absorbed the requirement, and its
     independent use is the cheapest of all variants.

6. **Tests:**
   - The 50 baseline spec instances were reused unchanged, and the spec gained 4 tests for all 10 places at once.
     Writing the requirement *once* as a DOM-level contract and running it against every implementation was the
     single most valuable artefact. It verified equivalence across 10 places and caught E's layout bug. It did not
     catch A's edge-case drift (observation 2): a spec is only as good as its cases.
   - D's per-component contract tests were cheap: one new 6-line `Story` test, no host needed. E's config tests
     multiply with every knob.

## Verdict: did contracts + tests (D) give more value than generic configurability (E)?

**Yes, on this change, but modestly, and with caveats.**

- **Cost.** D needed about 34% fewer changed source lines (44 vs 67; about 12% fewer than a disciplined minimal E).
  It added no configuration surface and had no red iteration. Its new rule ended up as a typed, host-free, testable
  contract rather than a flag.
- **Not D-specific.** D and E are both single implementations. Most of the gap between them and A/B comes from not
  duplicating, not from D's style. The gap *between* D and E is the price of genericity: knobs, two state-mode
  paths, layout branches and the leaky score plug. That gap is real but small here.
- **Where E wins.** E made independent use nearly free (a 9-line page with zero change). D pushes state ownership
  onto every host.
- **Confounds.**
  - One author wrote all variants.
  - The requirement was known in advance.
  - D's reset event happened to carry the whole map.
- **What carried the most value** was neither D nor E. It was the **shared behavioural contract + test suite**,
  which applied equally to every variant. If "contracts and tests" means that spec, the evidence for it is
  stronger than the evidence for D's component style specifically.

## Reproduce

From `pilot/teenage-wasteboard/spike-effect-ui/`:

```sh
../node_modules/.bin/tsc -p research/eval-weighting/tsconfig.json --noEmit        # typecheck (final; baseline/ excluded)
node --test 'research/eval-weighting/[a-e]-*/*.test.ts'                            # final suite: 101 tests
node --test 'research/eval-weighting/baseline/[a-e]-*/*.test.ts'                   # frozen baseline: 57 tests (= baseline/TESTS.txt)
research/eval-weighting/measure.sh                                                 # per-file +/− and sizes vs baseline/
python3 research/eval-weighting/classify.py                                        # changed lines by kind
node --test research/eval-weighting/probes/divergence.probe.ts                     # edge inputs the spec does not pin down
```

Don't use `'research/eval-weighting/**/*.test.ts'`: it also picks up the `baseline/` copies (114 tests).

## Notes and limitations

- `@types/node` is not installed and installing was out of scope, so `node-shim.d.ts` declares the slice of
  `node:test` and `node:assert/strict` the tests use. The repo's own `tsconfig` does not typecheck its tests at all.
- `measure.sh` uses `diff -u`; `classify.py` uses Python's `difflib`. Totals agree for this change set.
- The effort proxies are edit sites and red iterations, not wall-clock time: all variants were written by one agent
  in one sitting.
- The tests ran on Node v25.8.2, with effect 4.2.1 from the spike's `node_modules`.

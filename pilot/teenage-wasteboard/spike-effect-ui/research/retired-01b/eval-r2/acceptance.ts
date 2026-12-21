// Round-2 acceptance tests for CHANGES.md (CR1–CR3). Written by the evaluator WITHOUT reading any variant's
// implementation. Like eval-weighting/spec/spec.ts they drive the real tree on TestHost and know only the DOM.
//
// No CR adds a mount input: every Place is mounted exactly as in round 1 ({ dataset, locks }), so the
// round-1 `Place` type is reused. New fixtures live in ./data-r2.ts (same Dataset schema).
//
// DOM contract, round 2 — EXTENDS the round-1 contract in spec.ts; every round-1 element keeps working
// (slider, rows with data-option/data-score in rank order, option buttons, the ONE role=status,
// "Reset weights", "Locked by <who>" + "×<n>", "n/a").
//
//   CR1 rank       every scored row also carries data-rank="<n>": standard competition rank on the displayed
//                  (rounded) score — 1,2,2 / 1,1,3. Rows that share a score are listed by option LABEL (A→Z).
//   CR1 tied       a row whose rank is shared shows the visible text "Tied"; an unshared row does not.
//   CR1 unscored   an option with no applicable criterion of weight > 0 has data-score="none", NO data-rank,
//                  shows the text "Not scored", and is listed after every scored option (by label).
//   CR2 valuetext  every slider has aria-valuetext "×<w> <word>": 0 ignored · 1 normal · 2 double · 3 triple.
//   CR2 announcer  exactly one element with data-announcer and aria-live="polite"; it is NOT role=status
//                  (the selection status stays the only one). Empty at load. When a weight change or reset
//                  changes which option is listed first, its whole text becomes "<Label> now leads with <score>".
//                  A change that keeps the same first option leaves it as it was.
//   CR3 (embedded only — the procurement "Pick a vendor" panel; the standalone Page must NOT do any of this)
//     override     while the selected option's score is below the top score, the role=status text also
//                  contains "Override: <Label of the first-listed top option> ranks higher". An option tied
//                  for the top score is not an override.
//     frozen       while an option is selected, every weight slider and "Reset weights" are disabled
//                  (disabled attribute, or aria-disabled="true") and weights cannot change. Selecting a
//                  different option stays possible.
//     clear        role=button named "Clear selection" (present while something is selected) returns the
//                  status to "Selected: none" and unfreezes the weights.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Effect, type Scope } from 'effect'
import { HtmlLocator } from 'effect/ui/html/testing'
import { Locator, type TestHost } from 'effect/ui/testing'
import { brandLocks, dataset, datasetWithNA, type Dataset, type Lock } from '../eval-weighting/data.ts'
import { type Driver, option, type Place, ranking, reset, run, slider, status } from '../eval-weighting/spec/spec.ts'
import { datasetTies } from './data-r2.ts'

type Body = (d: Driver) => Effect.Effect<unknown, unknown, Scope.Scope | TestHost.TestHost>
type Input = { readonly dataset: Dataset; readonly locks: ReadonlyArray<Lock> }

const registrar = (place: Place, cr: string) => (name: string, input: Input, body: Body) =>
  test(`${place.name} · ${cr} · ${name}`, () => run(Effect.flatMap(place.mount(input), body)))

const plain: Input = { dataset, locks: [] }
const rows = (d: Driver) => d.root.all(Locator.attr('data-option'))
const ranks = (d: Driver) => rows(d).map((n) => n.attrs?.['data-rank'])
const tied = (d: Driver) => rows(d).map((n) => /\bTied\b/.test(Locator.textOf(n)))
const rowText = (d: Driver, id: string) => Locator.textOf(rows(d).find((n) => n.attrs?.['data-option'] === id) ?? {})
const one = (d: Driver, l: Locator.Locator): Locator.Node => {
  const found = d.root.all(l)
  assert.equal(found.length, 1, `expected exactly one ${l.description}, found ${found.length}`)
  return found[0]!
}
const statusText = (d: Driver) => Locator.textOf(one(d, status))
const isDisabled = (n: Locator.Node) =>
  n.attrs?.['disabled'] !== undefined || n.attrs?.['aria-disabled'] === 'true' || n.props?.['disabled'] === true
/** Try a user action that the place may legitimately refuse (e.g. on a disabled control); ignore the outcome. */
const attempt = (e: Effect.Effect<void, unknown>) => Effect.asVoid(Effect.exit(e))
const clear = HtmlLocator.role('button', { name: 'Clear selection' })
const announcer = Locator.attr('data-announcer')
const announced = (d: Driver) => Locator.textOf(one(d, announcer)).trim()
const valuetext = (d: Driver, label: string) => one(d, slider(label)).attrs?.['aria-valuetext']

// ───────────────────────────── CR1 · ties are ties, and nothing is scored out of nothing ─────────────────────────────
export const cr1 = (place: Place) => {
  const t = registrar(place, 'CR1')

  t('distinct scores get ranks 1, 2, 3 and no "Tied" marker', plain, (d) => Effect.sync(() => {
    assert.deepEqual(ranking(d), ['alpha:67', 'beta:60', 'gamma:53'])
    assert.deepEqual(ranks(d), ['1', '2', '3'])
    assert.deepEqual(tied(d), [false, false, false])
  }))

  t('equal scores share a rank and are listed by label, not id', { dataset: datasetTies, locks: [] }, (d) => Effect.sync(() => {
    assert.deepEqual(ranking(d), ['v3:80', 'v2:60', 'v1:60'])
    assert.deepEqual(ranks(d), ['1', '2', '2'])
    assert.deepEqual(tied(d), [false, true, true])
  }))

  t('a broken tie stops being marked', { dataset: datasetTies, locks: [] }, (d) => Effect.gen(function* () {
    yield* d.type(slider('Cost'), '3')
    assert.deepEqual(ranking(d), ['v3:80', 'v2:76', 'v1:60'])
    assert.deepEqual(ranks(d), ['1', '2', '3'])
    assert.deepEqual(tied(d), [false, false, false])
  }))

  t('a tie for first shares rank 1 and the next rank is 3', { dataset: datasetTies, locks: [] }, (d) => Effect.gen(function* () {
    yield* d.type(slider('Speed'), '0')
    assert.deepEqual(ranking(d), ['v2:80', 'v3:80', 'v1:60'])
    assert.deepEqual(ranks(d), ['1', '1', '3'])
    assert.deepEqual(tied(d), [true, true, false])
  }))

  t('the round-1 locks + n/a tie (Beta 60 = Gamma 60) now reads as a tie', { dataset: datasetWithNA, locks: brandLocks }, (d) => Effect.sync(() => {
    assert.deepEqual(ranking(d), ['alpha:70', 'beta:60', 'gamma:60'])
    assert.deepEqual(ranks(d), ['1', '2', '2'])
    assert.deepEqual(tied(d), [false, true, true])
  }))

  t('with every weight at 0 nothing is scored', { dataset: datasetTies, locks: [] }, (d) => Effect.gen(function* () {
    for (const c of ['Cost', 'Speed', 'Craft']) yield* d.type(slider(c), '0')
    assert.deepEqual(ranking(d), ['v2:none', 'v3:none', 'v1:none'])
    assert.deepEqual(ranks(d), [undefined, undefined, undefined])
    for (const id of ['v1', 'v2', 'v3']) assert.match(rowText(d, id), /Not scored/)
  }))

  t('an option whose only weighted criteria are n/a is unscored and listed last', { dataset: datasetWithNA, locks: [] }, (d) => Effect.gen(function* () {
    yield* d.type(slider('Speed'), '0')
    yield* d.type(slider('Craft'), '0')
    assert.deepEqual(ranking(d), ['alpha:100', 'beta:60', 'gamma:none'])
    assert.deepEqual(ranks(d), ['1', '2', undefined])
    assert.match(rowText(d, 'gamma'), /Not scored/)
    assert.doesNotMatch(rowText(d, 'alpha'), /Not scored/)
    // Weighting a criterion that applies brings it back.
    yield* d.type(slider('Craft'), '1')
    assert.deepEqual(ranking(d), ['gamma:100', 'alpha:60', 'beta:60'])
    assert.deepEqual(ranks(d), ['1', '2', '2'])
  }))
}

// ───────────────────────────── CR2 · weights and leader changes that a screen reader can follow ─────────────────────────────
export const cr2 = (place: Place) => {
  const t = registrar(place, 'CR2')

  t('every slider says what its weight means', plain, (d) => Effect.gen(function* () {
    for (const c of ['Cost', 'Speed', 'Craft']) assert.equal(valuetext(d, c), '×1 normal', c)
    yield* d.type(slider('Craft'), '3')
    assert.equal(valuetext(d, 'Craft'), '×3 triple')
    yield* d.type(slider('Craft'), '2')
    assert.equal(valuetext(d, 'Craft'), '×2 double')
    yield* d.type(slider('Craft'), '0')
    assert.equal(valuetext(d, 'Craft'), '×0 ignored')
    yield* d.type(slider('Craft'), '9')
    assert.equal(valuetext(d, 'Craft'), '×3 triple')
    yield* d.click(reset)
    assert.equal(valuetext(d, 'Craft'), '×1 normal')
  }))

  t('one polite announcer, separate from the selection status, silent at load', plain, (d) => Effect.sync(() => {
    const a = one(d, announcer)
    assert.equal(a.attrs?.['aria-live'], 'polite')
    assert.notEqual(a.attrs?.['role'], 'status')
    assert.equal(announced(d), '')
    assert.equal(d.root.all(status).length, 1, 'the selection status must stay the only role=status')
  }))

  t('a weight change that changes the leader is announced', plain, (d) => Effect.gen(function* () {
    yield* d.type(slider('Craft'), '3')
    assert.equal(announced(d), 'Gamma now leads with 72')
    yield* d.type(slider('Cost'), '3')
    assert.equal(announced(d), 'Alpha now leads with 63')
  }))

  t('a change that keeps the leader announces nothing new', plain, (d) => Effect.gen(function* () {
    yield* d.type(slider('Cost'), '3')
    assert.deepEqual(ranking(d), ['alpha:80', 'beta:60', 'gamma:40'])
    assert.equal(announced(d), '')
    yield* d.type(slider('Craft'), '3')
    assert.deepEqual(ranking(d), ['alpha:63', 'beta:60', 'gamma:57'])
    assert.equal(announced(d), '')
  }))

  t('reset that changes the leader is announced', plain, (d) => Effect.gen(function* () {
    yield* d.type(slider('Craft'), '3')
    yield* d.click(reset)
    assert.equal(announced(d), 'Alpha now leads with 67')
  }))

  t('selecting an option is not a leader change', plain, (d) => Effect.gen(function* () {
    yield* d.click(option('Gamma'))
    assert.equal(announced(d), '')
  }))

  t('leader changes are announced under a lock too', { dataset, locks: brandLocks }, (d) => Effect.gen(function* () {
    yield* d.type(slider('Craft'), '3')
    assert.equal(announced(d), 'Gamma now leads with 67')
  }))
}

// ───────────────────────────── CR3 · procurement audit rules: embedded panel only ─────────────────────────────
export const cr3 = (place: Place, which: 'page' | 'embedded') => {
  const t = registrar(place, `CR3 ${which}`)

  if (which === 'embedded') {
    t('selecting a lower-ranked vendor is marked as an override', plain, (d) => Effect.gen(function* () {
      yield* d.click(option('Gamma'))
      assert.match(statusText(d), /Selected: Gamma/)
      assert.match(statusText(d), /Override: Alpha ranks higher/)
      yield* d.click(option('Alpha'))
      assert.match(statusText(d), /Selected: Alpha/)
      assert.doesNotMatch(statusText(d), /Override/)
    }))

    t('the override names the leader under locks and n/a', { dataset: datasetWithNA, locks: brandLocks }, (d) => Effect.gen(function* () {
      // alpha 70 · beta 60 · gamma 60
      yield* d.click(option('Gamma'))
      assert.match(statusText(d), /Override: Alpha ranks higher/)
    }))

    t('a vendor tied for first is not an override', { dataset: datasetTies, locks: [] }, (d) => Effect.gen(function* () {
      yield* d.type(slider('Speed'), '0') // Acme 80 = Mango 80 · Zephyr 60
      yield* d.click(option('Mango'))
      assert.match(statusText(d), /Selected: Mango/)
      assert.doesNotMatch(statusText(d), /Override/)
      yield* d.click(option('Acme'))
      assert.doesNotMatch(statusText(d), /Override/)
      yield* d.click(option('Zephyr'))
      assert.match(statusText(d), /Override: (Acme|Mango) ranks higher/)
    }))

    t('while a vendor is selected the weights are frozen', plain, (d) => Effect.gen(function* () {
      yield* d.click(option('Beta'))
      for (const c of ['Cost', 'Speed', 'Craft']) assert.ok(isDisabled(one(d, slider(c))), `${c} slider should be disabled`)
      assert.ok(isDisabled(one(d, reset)), 'Reset weights should be disabled')
      yield* attempt(d.type(slider('Craft'), '3'))
      yield* attempt(d.click(reset))
      assert.deepEqual(ranking(d), ['alpha:67', 'beta:60', 'gamma:53'])
      // A different vendor can still be chosen under the frozen weights.
      yield* d.click(option('Alpha'))
      assert.match(statusText(d), /Selected: Alpha/)
    }))

    t('"Clear selection" clears and unfreezes', plain, (d) => Effect.gen(function* () {
      yield* d.click(option('Beta'))
      yield* d.click(clear)
      assert.match(statusText(d), /Selected: none/)
      assert.doesNotMatch(statusText(d), /Override/)
      assert.ok(!isDisabled(one(d, slider('Craft'))), 'Craft slider should be enabled again')
      yield* d.type(slider('Craft'), '3')
      yield* d.expect(slider('Craft')).toHaveValue('3')
      assert.deepEqual(ranking(d), ['gamma:72', 'beta:60', 'alpha:48'])
    }))
  } else {
    t('the standalone page never marks an override', plain, (d) => Effect.gen(function* () {
      yield* d.click(option('Gamma'))
      assert.match(statusText(d), /Selected: Gamma/)
      assert.doesNotMatch(statusText(d), /Override/)
    }))

    t('the standalone page never freezes weights after a selection', plain, (d) => Effect.gen(function* () {
      yield* d.click(option('Beta'))
      assert.ok(!isDisabled(one(d, slider('Craft'))), 'Craft slider must stay enabled on the page')
      assert.ok(!isDisabled(one(d, reset)), 'Reset must stay enabled on the page')
      yield* d.type(slider('Craft'), '3')
      assert.deepEqual(ranking(d), ['gamma:72', 'beta:60', 'alpha:48'])
      yield* d.click(reset)
      assert.deepEqual(ranking(d), ['alpha:67', 'beta:60', 'gamma:53'])
      assert.match(statusText(d), /Selected: Beta/)
    }))
  }
}

// The ONE behavioural spec every variant and every place must pass. It drives the real tree on TestHost
// (HtmlPlay), so children render too, and it only knows the DOM contract below — never a variant's internals.
//
// DOM contract (what a user / screen reader meets):
//   slider   role=slider, name "Weight for <Criterion>"
//   rows     elements with data-option="<id>" and data-score="<n>", in rank order
//   select   role=button, name "<Option label>"
//   status   role=status containing "Selected: <label>" or "Selected: none"
//   reset    role=button, name "Reset weights"
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Effect, type Scope } from 'effect'
import { HtmlLocator } from 'effect/ui/html/testing'
import { Locator, TestHost } from 'effect/ui/testing'

/** The slice of an HtmlPlay the spec uses. */
export interface Driver {
  readonly root: { readonly all: (l: Locator.Locator) => ReadonlyArray<Locator.Node> }
  type(l: Locator.Locator, value: string): Effect.Effect<void, unknown>
  click(target: string | Locator.Locator): Effect.Effect<void, unknown>
  expect(l: Locator.Locator): {
    toHaveText(t: string | RegExp): Effect.Effect<void, unknown>
    toHaveValue(v: string): Effect.Effect<void, unknown>
    toExist(): Effect.Effect<void, unknown>
    toBeAbsent(): Effect.Effect<void, unknown>
  }
}
export interface Place {
  readonly name: string
  readonly mount: () => Effect.Effect<Driver, unknown, Scope.Scope | TestHost.TestHost>
}

export const run = (body: Effect.Effect<unknown, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(body.pipe(Effect.scoped, Effect.provide(TestHost.layer())) as Effect.Effect<unknown>)

export const slider = (label: string) => HtmlLocator.role('slider', { name: `Weight for ${label}` })
export const status = HtmlLocator.role('status')
export const reset = HtmlLocator.role('button', { name: 'Reset weights' })
export const option = (label: string) => HtmlLocator.role('button', { name: label })

/** Option ids and scores in the order the place shows them. */
export const ranking = (d: Driver) =>
  d.root.all(Locator.attr('data-option')).map((n) => `${n.attrs?.['data-option']}:${n.attrs?.['data-score']}`)

export const baselineSpec = (place: Place) => {
  const t = (name: string, body: (d: Driver) => Effect.Effect<unknown, unknown, Scope.Scope | TestHost.TestHost>) =>
    test(`${place.name} · ${name}`, () => run(Effect.flatMap(place.mount(), body)))

  t('equal weights rank alpha, beta, gamma', (d) => Effect.sync(() =>
    assert.deepEqual(ranking(d), ['alpha:67', 'beta:60', 'gamma:53'])))

  t('craft ×3 makes gamma win', (d) => Effect.gen(function* () {
    yield* d.type(slider('Craft'), '3')
    yield* d.expect(slider('Craft')).toHaveValue('3')
    assert.deepEqual(ranking(d), ['gamma:72', 'beta:60', 'alpha:48'])
  }))

  t('selecting an option records it; selecting another replaces it', (d) => Effect.gen(function* () {
    yield* d.expect(status).toHaveText(/Selected: none/)
    yield* d.click(option('Gamma'))
    yield* d.expect(status).toHaveText(/Selected: Gamma/)
    yield* d.click(option('Beta'))
    yield* d.expect(status).toHaveText(/Selected: Beta/)
  }))

  t('out-of-range weights are clamped to 0..3', (d) => Effect.gen(function* () {
    yield* d.type(slider('Cost'), '7')
    yield* d.expect(slider('Cost')).toHaveValue('3')
    assert.deepEqual(ranking(d), ['alpha:80', 'beta:60', 'gamma:40'])
    yield* d.type(slider('Cost'), '-4')
    yield* d.expect(slider('Cost')).toHaveValue('0')
    yield* d.type(slider('Cost'), 'NaN')
    yield* d.expect(slider('Cost')).toHaveValue('0')
  }))

  t('reset weights returns every weight to 1', (d) => Effect.gen(function* () {
    yield* d.type(slider('Craft'), '3')
    yield* d.click(reset)
    yield* d.expect(slider('Craft')).toHaveValue('1')
    assert.deepEqual(ranking(d), ['alpha:67', 'beta:60', 'gamma:53'])
  }))
}

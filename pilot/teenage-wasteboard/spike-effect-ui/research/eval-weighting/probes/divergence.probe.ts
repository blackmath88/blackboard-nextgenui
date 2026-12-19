// Not part of the suite: prints how each place handles inputs the shared spec does not pin down.
// Run: node --test research/eval-weighting/probes/divergence.probe.ts   (from the spike dir)
import { test } from 'node:test'
import { Effect } from 'effect'
import { HtmlPlay } from 'effect/ui/html/testing'
import type { Locator } from 'effect/ui/testing'
import { dataset } from '../data.ts'
import { type Place, ranking, run, slider } from '../spec/spec.ts'
import { APage } from '../a-independent/Page.ts'
import { AEmbedded } from '../a-independent/Embedded.ts'
import { BPage } from '../b-visual-primitives/Page.ts'
import { BEmbedded } from '../b-visual-primitives/Embedded.ts'
import { CPage } from '../c-interaction-logic/Page.ts'
import { CEmbedded } from '../c-interaction-logic/Embedded.ts'
import { DPage } from '../d-capability/Page.ts'
import { DEmbedded } from '../d-capability/Embedded.ts'
import { EPage } from '../e-configurable/Page.ts'
import { EEmbedded } from '../e-configurable/Embedded.ts'

const t = 'Pick a vendor'
const places: ReadonlyArray<Place> = [
  { name: 'A page', mount: (i) => HtmlPlay.make(APage, i) },
  { name: 'A embedded', mount: (i) => HtmlPlay.make(AEmbedded, { ...i, title: t }) },
  { name: 'B page', mount: (i) => HtmlPlay.make(BPage, i) },
  { name: 'B embedded', mount: (i) => HtmlPlay.make(BEmbedded, { ...i, title: t }) },
  { name: 'C page', mount: (i) => HtmlPlay.make(CPage, i) },
  { name: 'C embedded', mount: (i) => HtmlPlay.make(CEmbedded, { ...i, title: t }) },
  { name: 'D page', mount: (i) => HtmlPlay.make(DPage, i) },
  { name: 'D embedded', mount: (i) => HtmlPlay.make(DEmbedded, { ...i, title: t }) },
  { name: 'E page', mount: (i) => HtmlPlay.make(EPage, { ...i, weights: null, selected: null }) },
  { name: 'E embedded', mount: (i) => HtmlPlay.make(EEmbedded, { ...i, title: t }) },
]
for (const input of ['Infinity', '', '2.5']) {
  test(`input ${JSON.stringify(input)}`, () => run(Effect.gen(function* () {
    for (const p of places) {
      const d = yield* p.mount({ dataset, locks: [] })
      yield* Effect.exit(d.type(slider('Cost'), input))
      const node = d.root.all(slider('Cost'))[0] as Locator.Node | undefined
      console.log(`${p.name.padEnd(11)} cost input=${JSON.stringify(input).padEnd(10)} → weight ${String(node?.props?.['value'])}  ${ranking(d).join(' ')}`)
    }
  })))
}

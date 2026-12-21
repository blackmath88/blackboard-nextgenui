// Wires the round-2 acceptance tests against the FROZEN round-1 variants (see FROZEN.md), mounted exactly as
// each variant's own *.test.ts mounts them. The round-1 baselineSpec/changeSpec run alongside as the
// regression guard. Expected on frozen code: round-1 green; CR tests red except the CR3 page guards.
import { HtmlPlay } from 'effect/ui/html/testing'
import { baselineSpec, changeSpec, type Place } from '../eval-weighting/spec/spec.ts'
import { AEmbedded } from '../eval-weighting/a-independent/Embedded.ts'
import { APage } from '../eval-weighting/a-independent/Page.ts'
import { BEmbedded } from '../eval-weighting/b-visual-primitives/Embedded.ts'
import { BPage } from '../eval-weighting/b-visual-primitives/Page.ts'
import { CEmbedded } from '../eval-weighting/c-interaction-logic/Embedded.ts'
import { CPage } from '../eval-weighting/c-interaction-logic/Page.ts'
import { DEmbedded } from '../eval-weighting/d-capability/Embedded.ts'
import { DPage } from '../eval-weighting/d-capability/Page.ts'
import { EEmbedded } from '../eval-weighting/e-configurable/Embedded.ts'
import { EPage } from '../eval-weighting/e-configurable/Page.ts'
import { cr1, cr2, cr3 } from './acceptance.ts'

const title = 'Pick a vendor'
const variants: ReadonlyArray<{ readonly page: Place; readonly embedded: Place }> = [
  { page: { name: 'A page', mount: (i) => HtmlPlay.make(APage, i) }, embedded: { name: 'A embedded', mount: (i) => HtmlPlay.make(AEmbedded, { ...i, title }) } },
  { page: { name: 'B page', mount: (i) => HtmlPlay.make(BPage, i) }, embedded: { name: 'B embedded', mount: (i) => HtmlPlay.make(BEmbedded, { ...i, title }) } },
  { page: { name: 'C page', mount: (i) => HtmlPlay.make(CPage, i) }, embedded: { name: 'C embedded', mount: (i) => HtmlPlay.make(CEmbedded, { ...i, title }) } },
  { page: { name: 'D page', mount: (i) => HtmlPlay.make(DPage, i) }, embedded: { name: 'D embedded', mount: (i) => HtmlPlay.make(DEmbedded, { ...i, title }) } },
  { page: { name: 'E page', mount: (i) => HtmlPlay.make(EPage, { ...i, weights: null, selected: null }) }, embedded: { name: 'E embedded', mount: (i) => HtmlPlay.make(EEmbedded, { ...i, title }) } },
]

for (const { page, embedded } of variants) {
  for (const place of [page, embedded]) {
    baselineSpec(place)
    changeSpec(place)
    cr1(place)
    cr2(place)
  }
  cr3(page, 'page')
  cr3(embedded, 'embedded')
}

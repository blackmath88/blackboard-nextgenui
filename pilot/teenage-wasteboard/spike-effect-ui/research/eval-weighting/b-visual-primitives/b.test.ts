import { HtmlPlay } from 'effect/ui/html/testing'
import { baselineSpec, changeSpec, type Place } from '../spec/spec.ts'
import { BEmbedded } from './Embedded.ts'
import { BPage } from './Page.ts'

const page: Place = { name: 'B page', mount: (input) => HtmlPlay.make(BPage, input) }
const embedded: Place = { name: 'B embedded', mount: (input) => HtmlPlay.make(BEmbedded, { ...input, title: 'Pick a vendor' }) }
for (const place of [page, embedded]) {
  baselineSpec(place)
  changeSpec(place)
}

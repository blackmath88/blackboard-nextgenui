import { HtmlPlay } from 'effect/ui/html/testing'
import { baselineSpec, changeSpec, type Place } from '../spec/spec.ts'
import { AEmbedded } from './Embedded.ts'
import { APage } from './Page.ts'

const page: Place = { name: 'A page', mount: (input) => HtmlPlay.make(APage, input) }
const embedded: Place = { name: 'A embedded', mount: (input) => HtmlPlay.make(AEmbedded, { ...input, title: 'Pick a vendor' }) }
for (const place of [page, embedded]) {
  baselineSpec(place)
  changeSpec(place)
}

import { HtmlPlay } from 'effect/ui/html/testing'
import { dataset } from '../data.ts'
import { baselineSpec } from '../spec/spec.ts'
import { BEmbedded } from './Embedded.ts'
import { BPage } from './Page.ts'

baselineSpec({ name: 'B page', mount: () => HtmlPlay.make(BPage, { dataset }) })
baselineSpec({ name: 'B embedded', mount: () => HtmlPlay.make(BEmbedded, { dataset, title: 'Pick a vendor' }) })

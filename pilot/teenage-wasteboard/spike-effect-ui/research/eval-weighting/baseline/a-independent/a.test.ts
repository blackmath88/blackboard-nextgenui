import { HtmlPlay } from 'effect/ui/html/testing'
import { dataset } from '../data.ts'
import { baselineSpec } from '../spec/spec.ts'
import { AEmbedded } from './Embedded.ts'
import { APage } from './Page.ts'

baselineSpec({ name: 'A page', mount: () => HtmlPlay.make(APage, { dataset }) })
baselineSpec({ name: 'A embedded', mount: () => HtmlPlay.make(AEmbedded, { dataset, title: 'Pick a vendor' }) })

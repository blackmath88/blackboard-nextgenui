// The page: the same comparison module installed into two experiences with different mandates.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { experiences } from './experience/definition.ts'
import { Experience } from './experience/Experience.ts'

export const App = Html.component({
  name: 'App',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({ FailedExperience: {} }),
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.main.class('app').children(
      h.header.class('app-head').children(
        h.h1.children('Teenage Wasteboard · Effect UI spike'),
        h.p.children('One comparison module, two experiences. The module asks; each host decides and leaves a receipt.'),
      ),
      h.div.class('app-grid').children(
        ...experiences.map((x) =>
          Experience(h, { key: x.id, props: { id: x.id, purpose: x.purpose, fixture: x.fixture, modules: x.modules } }),
        ),
      ),
    ),
})

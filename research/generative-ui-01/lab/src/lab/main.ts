import { Runtime } from 'foldkit'

import { Model, initialModel } from './model.js'
import { subscriptions } from './subscriptions.js'
import { update } from './update.js'
import { view } from './view.js'

Runtime.run(Runtime.makeApplication({
  Model,
  init: () => ({ model: initialModel(), commands: [] }),
  update,
  view,
  subscriptions,
  container: document.getElementById('app'),
}))

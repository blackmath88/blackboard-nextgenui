import { Runtime } from 'foldkit'
import { Model, start, update } from './model.ts'
import { key, restore, empty } from './domain.ts'
import { view } from './ui/view.ts'
const init = () => {
  try {
    return { model: start(restore(localStorage.getItem(key))), commands: [] }
  } catch {
    return { model: start(empty), commands: [] }
  }
}
Runtime.run(Runtime.makeApplication({ Model, init, update, view, container: document.getElementById('app') }))

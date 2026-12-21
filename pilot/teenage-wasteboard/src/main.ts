// Browser entry: reads the edge values (storage, reduced-motion, wall clock) once and boots the app.
// The pure definitions live in model.ts (init/update/commands/subscriptions) and ui/view.ts (view).
import { Runtime } from 'foldkit'
import { Model, STORAGE_KEY, init, subscriptions, update } from './model.ts'
import { view } from './ui/view.ts'

const stored = (): string | null => {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}
const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const bootedAt = new Date().toISOString()

Runtime.run(Runtime.makeApplication({
  Model, update, view, subscriptions, container: document.getElementById('app'),
  init: () => init(stored(), reducedMotion, bootedAt),
}))

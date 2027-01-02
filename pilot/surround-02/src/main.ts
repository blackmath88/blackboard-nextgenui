import { respond } from './brain/brain.ts'
import { leihregal } from './core/seed.ts'
import { Store } from './core/store.ts'
const store = new Store(leihregal, { get: (k) => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v) }, respond)
document.querySelector('#app')!.textContent = `${store.seed.name}: ${store.state.turns.length}`

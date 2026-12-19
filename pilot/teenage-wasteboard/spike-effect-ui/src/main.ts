import { Effect, Layer } from 'effect'
import { BrowserHost } from 'effect/ui/html'
import { App } from './App.ts'
import './style.css'

BrowserHost.mount(App, {}, document.getElementById('app')!).pipe(Layer.launch, Effect.runFork)

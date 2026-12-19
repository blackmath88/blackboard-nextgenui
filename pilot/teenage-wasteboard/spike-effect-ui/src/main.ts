// Entry: route by URL, choose the platform Layers (assistant, storage), mount. Nothing domain-specific here.
//   ?experience=<id>             workspace (default: technology-selection)
//   &assistant=replay|fault:<k>|live&provider=&model=   who answers (default replay; see src/assistant/select.ts)
//   &scale=1..6                  open a Section 8 scale on an in-memory copy (your saved record is untouched)
//   ?app=comparison              the standalone comparison app over the same record
//   ?view=matrix | ?view=scales  research views
import { Effect, Layer } from 'effect'
import { Component } from 'effect/ui'
import { BrowserHost } from 'effect/ui/html'
import { ComparisonApp } from './apps/ComparisonApp.ts'
import { choose } from './assistant/select.ts'
import { Matrix } from './research/Matrix.ts'
import { Scales } from './research/Scales.ts'
import { Ask } from './workspace/Ask.ts'
import { experienceById } from './workspace/experiences.ts'
import { scaleJournal } from './workspace/scales.ts'
import { memoryLayer, recover, Save, storageLayer, Store } from './workspace/store.ts'
import { Workspace } from './workspace/Workspace.ts'
import './style.css'

const q = new URLSearchParams(location.search)
const el = document.getElementById('app')!
const x = experienceById(q.get('experience'))
const scale = q.get('scale')
const store = scale ? memoryLayer() : storageLayer(localStorage)
// The scale seed is a technology-selection record: its atom ids mean nothing (or something else) on another board.
const loaded = scale
  ? x.id === 'technology-selection'
    ? { journal: scaleJournal(Number(scale)), notice: `Scale ${scale.padStart(2, '0')} · in-memory copy, not saved.` }
    : { journal: [], notice: 'In-memory session, not saved.' }
  : Effect.runSync(Effect.map(Effect.service(Store), (s) => s.load(x.id)).pipe(Effect.provide(store)))
const save = Save.layer.pipe(Layer.provide(store))

const launch = (layer: Layer.Layer<never, unknown, never>) => layer.pipe(Layer.launch, Effect.runFork)

if (q.get('view') === 'matrix') launch(BrowserHost.mount(Matrix, {}, el))
else if (q.get('view') === 'scales') launch(BrowserHost.mount(Scales, {}, el))
else if (q.get('app') === 'comparison')
  launch(BrowserHost.mount(ComparisonApp.pipe(Component.provide(save)), { experience: x.id, initial: loaded.journal, persist: !scale }, el))
else {
  const assistant = choose(location.search)
  const services = Layer.mergeAll(Ask.layer.pipe(Layer.provide(assistant.layer)), save)
  launch(BrowserHost.mount(Workspace.pipe(Component.provide(services)), {
    experience: x.id, initial: recover(x, loaded.journal), notice: loaded.notice, assistantLabel: assistant.label,
  }, el))
}

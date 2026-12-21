// Persistence of the journal. Browser-local only (localStorage, per experience); nothing syncs anywhere.
// Restoring = strict decode + replay; a record that does not decode is not partially trusted: the workspace starts
// fresh and says so. A request that was in flight when the page went away is closed as failed on restore.
import { Context, Effect, Layer, Schema } from 'effect'
import { Command } from 'effect/ui'
import { derive } from './derive.ts'
import type { ExperienceDefinition } from './experiences.ts'
import { clock, type Entry, Snapshot } from './journal.ts'

export interface StoreShape {
  readonly load: (experience: string) => { readonly journal: ReadonlyArray<Entry>; readonly notice: string }
  readonly save: (experience: string, journal: ReadonlyArray<Entry>) => void
  readonly clear: (experience: string) => void
}
export class Store extends Context.Service<Store, StoreShape>()('wasteboard/Store') {}

const KEY = (x: string) => `wasteboard.workspace.v1.${x}`
const decode = Schema.decodeUnknownResult(Snapshot)

export const parse = (experience: string, text: string | null): { journal: ReadonlyArray<Entry>; notice: string } => {
  if (text === null) return { journal: [], notice: '' }
  let json: unknown
  try { json = JSON.parse(text) } catch { return { journal: [], notice: 'The saved workspace could not be read. Started fresh.' } }
  const r = decode(json, { onExcessProperty: 'error' })
  if (r._tag === 'Failure') return { journal: [], notice: 'The saved workspace did not match the record format. Started fresh.' }
  if (r.success.experience !== experience) return { journal: [], notice: 'The saved workspace belongs to another experience. Started fresh.' }
  return { journal: r.success.journal, notice: '' }
}

export const serialize = (experience: string, journal: ReadonlyArray<Entry>): string =>
  JSON.stringify({ version: 1, experience, journal } satisfies Snapshot)

export const storageLayer = (storage: Storage) => Layer.succeed(Store)({
  load: (x) => parse(x, storage.getItem(KEY(x))),
  save: (x, j) => { try { storage.setItem(KEY(x), serialize(x, j)) } catch { /* quota or privacy mode: the session still works */ } },
  clear: (x) => storage.removeItem(KEY(x)),
})

export const memoryLayer = (initial: Record<string, string> = {}) => {
  const m = new Map(Object.entries(initial))
  return Layer.succeed(Store)({
    load: (x) => parse(x, m.get(KEY(x)) ?? null),
    save: (x, j) => { m.set(KEY(x), serialize(x, j)) },
    clear: (x) => { m.delete(KEY(x)) },
  })
}

/** Close a request left pending by a reload: its Command died with the page. */
export const recover = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>): ReadonlyArray<Entry> => {
  const p = derive(x, journal).pending
  if (!p) return journal
  return [...journal, { id: `e${journal.length + 1}`, at: clock(journal.length + 1), kind: 'failed', requestId: p.requestId, failure: 'unavailable', message: 'the page was reloaded while waiting.' }]
}

export class Save extends Command.Service<Save>()('wasteboard/Save', {
  args: { experience: Schema.String, journal: Schema.Unknown },
  success: Schema.Void,
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(Effect.gen(function* () {
    const store = yield* Store
    return ({ experience, journal }) => Effect.sync(() => store.save(experience, journal as ReadonlyArray<Entry>))
  }))
}

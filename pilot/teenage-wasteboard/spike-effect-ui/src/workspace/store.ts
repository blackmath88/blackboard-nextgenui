// Persistence of the journal and the decisions made. Browser-local only (localStorage, per experience); nothing syncs.
// Restoring = strict decode + replay; a record that does not decode is not partially trusted: the workspace starts
// fresh, says so, and sets the unreadable text aside before anything is written in its place. A save never replaces a
// record this page has not seen (another tab wrote it), and every save reports what happened.
// A request that was in flight when the page went away is closed as failed on restore.
import { Clock, Context, Effect, Layer, Schema } from 'effect'
import { Command } from 'effect/ui'
import { derive } from './derive.ts'
import { type ExperienceDefinition, experienceById } from './experiences.ts'
import { clock, type Entry, KeptDecision, SnapshotV3 } from './journal.ts'
import { SnapshotV1, SnapshotV2, upgrade, upgradeKept } from './journal-v2.ts'

export interface Loaded {
  readonly journal: ReadonlyArray<Entry>
  readonly decisions: ReadonlyArray<KeptDecision>
  readonly conversation: number
  readonly notice: string
}

/** What a save may delete besides replacing the record: the old conversation, or that and everything set aside. */
export const Erase = Schema.Literals(['nothing', 'conversation', 'everything'])
export interface SaveRequest {
  readonly journal: ReadonlyArray<Entry>
  readonly decisions: ReadonlyArray<KeptDecision>
  readonly conversation: number
  readonly erase: typeof Erase.Type
}
export const SaveStatus = Schema.Literals(['saved', 'failed', 'other-tab'])
export type SaveStatus = typeof SaveStatus.Type
export const SaveResult = Schema.Struct({ status: SaveStatus, decisions: Schema.Array(KeptDecision) })
export type SaveResult = typeof SaveResult.Type

export interface StoreShape {
  readonly load: (experience: string) => Loaded
  readonly save: (experience: string, request: SaveRequest, now: string) => SaveResult
}
export class Store extends Context.Service<Store, StoreShape>()('wasteboard/Store') {}

const KEY = (x: string) => `wasteboard.workspace.v3.${x}`
/** Read, newest first, when there is no version 3 record; never written: an earlier build still finds its own record. */
const EARLIER = [(x: string) => `wasteboard.workspace.v2.${x}`, (x: string) => `wasteboard.workspace.v1.${x}`]
const ASIDE = (x: string, n: number) => `wasteboard.workspace.unreadable.${x}.${n}`
const decode = Schema.decodeUnknownResult(Schema.Union([SnapshotV1, SnapshotV2, SnapshotV3]))

/** Add the choices the journal holds and the list does not. What is already kept is never touched. */
export const keep = (experience: string, r: Pick<Loaded, 'journal' | 'decisions' | 'conversation'>, at: string | null): ReadonlyArray<KeptDecision> => {
  const id = (entry: string) => `${r.conversation}:${entry}`
  const fresh = derive(experienceById(experience), r.journal).choices.filter((c) => !r.decisions.some((k) => k.id === id(c.entry)))
  return [...r.decisions, ...fresh.map(({ entry, ...c }) => ({ ...c, id: id(entry), conversation: r.conversation, at }))]
}

const EMPTY = { journal: [], decisions: [], conversation: 1 }
const unreadable = (why: string) => ({ ...EMPTY, notice: `${why} Started fresh. The unreadable copy stays in this browser.`, damaged: true })

export const parse = (experience: string, text: string | null): Loaded & { readonly damaged: boolean } => {
  if (text === null) return { ...EMPTY, notice: '', damaged: false }
  let json: unknown
  try { json = JSON.parse(text) } catch { return unreadable('The saved workspace could not be read.') }
  const r = decode(json, { onExcessProperty: 'error' })
  if (r._tag === 'Failure') return unreadable('The saved workspace did not match the record format.')
  const s = r.success
  if (s.experience !== experience) return unreadable('The saved workspace belongs to another experience.')
  if (s.version === 3) return { journal: s.journal, decisions: s.decisions, conversation: s.conversation, notice: '', damaged: false }
  const journal = upgrade(experience, s.journal)
  if (s.version === 2) return { journal, decisions: upgradeKept(s.decisions), conversation: s.conversation, notice: '', damaged: false }
  const old = { ...EMPTY, journal }
  return { ...old, decisions: keep(experience, old, null), notice: '', damaged: false }
}

export const serialize = (experience: string, r: Pick<Loaded, 'journal' | 'decisions' | 'conversation'>): string =>
  JSON.stringify({ version: 3, experience, conversation: r.conversation, journal: r.journal, decisions: r.decisions } satisfies SnapshotV3)

export type Disk = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** `disk` is a function because merely reading `window.localStorage` throws where site data is blocked. */
export const makeStore = (disk: () => Disk): StoreShape => {
  /** The text this page last read or wrote, per experience. Anything else on disk was written by another tab. */
  const seen = new Map<string, string | null>()
  const damaged = new Set<string>()
  return {
    load: (x) => {
      try {
        const text = disk().getItem(KEY(x))
        const { damaged: bad, ...r } = parse(x, text ?? EARLIER.map((key) => disk().getItem(key(x))).find((t) => t !== null) ?? null)
        seen.set(x, text)
        if (bad && text !== null) damaged.add(x)
        return r
      } catch { return { ...EMPTY, notice: 'This browser does not let the page read saved work.' } }
    },
    save: (x, r, now) => {
      const decisions = keep(x, r, now)
      try {
        const d = disk()
        const current = d.getItem(KEY(x))
        if (current !== (seen.get(x) ?? null)) return { status: 'other-tab', decisions }
        if (current !== null && damaged.has(x)) {
          let n = 1
          while (d.getItem(ASIDE(x, n)) !== null) n++
          d.setItem(ASIDE(x, n), current)
          damaged.delete(x)
        }
        const text = serialize(x, { ...r, decisions })
        d.setItem(KEY(x), text)
        seen.set(x, text)
        for (const key of EARLIER) if (r.erase === 'everything' || (r.erase === 'conversation' && !parse(x, d.getItem(key(x))).damaged)) d.removeItem(key(x))
        if (r.erase === 'everything') for (let n = 1; d.getItem(ASIDE(x, n)) !== null; n++) d.removeItem(ASIDE(x, n))
        return { status: 'saved', decisions }
      } catch { return { status: 'failed', decisions } /* quota or privacy mode: the session still works, and says so */ }
    },
  }
}

export const storageLayer = (disk: () => Disk) => Layer.succeed(Store)(makeStore(disk))

export const memoryDisk = (initial: Record<string, string> = {}): Disk & { readonly entries: Map<string, string> } => {
  const entries = new Map(Object.entries(initial))
  return { entries, getItem: (k) => entries.get(k) ?? null, setItem: (k, v) => { entries.set(k, v) }, removeItem: (k) => { entries.delete(k) } }
}
export const memoryLayer = (initial: Record<string, string> = {}) => {
  const disk = memoryDisk(initial)
  return storageLayer(() => disk)
}

export const saveNotice = (s: SaveStatus): string =>
  s === 'failed' ? 'Not saved. This browser refused to store your work (its storage may be full or blocked). Your changes exist only on this page.'
    : s === 'other-tab' ? 'Not saved. This conversation was changed in another tab or window, and that version is kept. Reload to continue from it; changes made here since will be lost.'
      : ''

/** Close a request left pending by a reload: its Command died with the page. */
export const recover = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>): ReadonlyArray<Entry> => {
  const p = derive(x, journal).pending
  if (!p) return journal
  return [...journal, { id: `e${journal.length + 1}`, at: clock(journal.length + 1), kind: 'failed', requestId: p.requestId, failure: 'unavailable', message: 'the page was reloaded while waiting.' }]
}

export class Save extends Command.Service<Save>()('wasteboard/Save', {
  args: { experience: Schema.String, journal: Schema.Unknown, decisions: Schema.Array(KeptDecision), conversation: Schema.Number, erase: Erase },
  success: SaveResult,
  // In order, and none skipped: a save may carry a deletion.
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(Effect.gen(function* () {
    const store = yield* Store
    return ({ experience, journal, ...r }) => Effect.map(Clock.currentTimeMillis, (ms) =>
      store.save(experience, { ...r, journal: journal as ReadonlyArray<Entry> }, new Date(ms).toISOString()))
  }))
}

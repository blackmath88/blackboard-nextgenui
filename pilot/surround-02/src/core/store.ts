// The host: the only place that appends to the journal, saves it, and talks to an assistant.
import { long, short, workdays } from './calendar.ts'
import { check } from './check.ts'
import { decisionFor, refuse, replay, type Answer, type Body, type Entry, type Figure, type FigureKind, type Focus, type Place, type Proposal, type State } from './journal.ts'
import { taskOf, type Op, type Plan, type Seed } from './model.ts'
import { options, type Option } from './schedule.ts'

/** An assistant sees only this state: withheld edits are already gone from it. The open question is the last turn. */
export type Assistant = (view: State, signal: AbortSignal) => unknown | Promise<unknown>
export interface Disk { get(key: string): string | null; set(key: string, value: string): void }
export type SaveState = 'saved' | 'failed' | 'elsewhere' | 'unreadable'

const KEY = 'surround02.v1.'
/** Plan figures share one set of tasks, evidence figures one set of traces. */
export const familyOf = (k: FigureKind) => (k === 'sequence' || k === 'tests' ? 'evidence' : k === 'update' ? 'message' : 'planning')

/** What an op changes, in plain words. */
export const describe = (p: Plan, op: Op): { label: string; before: string; after: string } => {
  const t = 'task' in op && op.op !== 'add' ? taskOf(p, op.task) : undefined
  const names = (ids: ReadonlyArray<string>) => ids.map((i) => taskOf(p, i)?.name ?? i).join(', ') || 'nichts'
  const est = (d: number | null) => (d === null ? 'keine Schätzung' : workdays(d))
  switch (op.op) {
    case 'start': return { label: `${t!.name}, Beginn`, before: short(t!.start), after: short(op.start) }
    case 'days': return { label: `${t!.name}, Dauer`, before: est(t!.days), after: est(op.days) }
    case 'after': return { label: `${t!.name}, wartet auf`, before: names(t!.after), after: names(op.after) }
    case 'scope': { const w = (s: string) => (s === 'later' ? 'spätere Version' : 'diese Version'); return { label: `${t!.name}, Umfang`, before: w(t!.scope), after: w(op.scope) } }
    case 'who': return { label: `${t!.name}, zuständig`, before: t!.who ?? 'niemand', after: op.who ?? 'niemand' }
    case 'available': { const a = p.availability.find((x) => x.who === op.who && x.week === op.week); return { label: `${op.who} in der Woche ab ${short(op.week)}`, before: a ? workdays(a.days) : '5 Arbeitstage (angenommen)', after: workdays(op.days) } }
    case 'add': return { label: op.task.name, before: 'nicht im Plan', after: `ab ${short(op.task.start)}, ${est(op.task.days)}` }
    case 'milestone': return { label: op.name, before: p.milestone ? long(p.milestone.date) : 'kein Termin', after: long(op.date) }
  }
}

export class Store {
  entries: ReadonlyArray<Entry> = []
  save: SaveState = 'saved'
  /** Why the last action was refused, for the page to say once. */
  notice: string | null = null
  state: State
  readonly seed: Seed
  readonly #disk: Disk
  readonly #assistant: Assistant
  readonly #now: () => string
  #last: string | null = null
  #stop: AbortController | null = null
  #listeners = new Set<() => void>()

  constructor(seed: Seed, disk: Disk, assistant: Assistant, now: () => string = () => new Date().toISOString()) {
    this.seed = seed; this.#disk = disk; this.#assistant = assistant; this.#now = now
    this.#load()
    this.state = replay(seed, this.entries)
    // A question that was open when the page went away stays readable and can be asked again.
    if (this.state.pending) this.#add({ kind: 'failed', request: this.state.pending, why: 'Die Seite wurde während der Antwort geschlossen.' })
  }
  #load() {
    try { this.#last = this.#disk.get(KEY + this.seed.id) } catch { this.save = 'failed'; return }
    if (this.#last === null) return
    try {
      const x = JSON.parse(this.#last) as { version: number; entries: Entry[] }
      if (x.version !== 1 || !Array.isArray(x.entries) || new Set(x.entries.map((e) => e.id)).size !== x.entries.length || !x.entries.every((e) => typeof e.id === 'string' && typeof e.kind === 'string')) throw 0
      replay(this.seed, x.entries)
      this.entries = x.entries
    } catch {
      // Never overwrite what we cannot read.
      try { this.#disk.set(`${KEY}unreadable.${this.seed.id}.${this.#now()}`, this.#last) } catch { this.save = 'failed'; return }
      this.save = 'unreadable'
    }
  }
  #write() {
    if (this.save === 'elsewhere') return
    const text = JSON.stringify({ version: 1, entries: this.entries })
    try {
      if (this.#disk.get(KEY + this.seed.id) !== this.#last) { this.save = 'elsewhere'; return }
      this.#disk.set(KEY + this.seed.id, text); this.#last = text
      if (this.save === 'failed') this.save = 'saved'
    } catch { this.save = 'failed' }
  }
  #add(...bodies: Body[]): string {
    let id = ''
    for (const b of bodies) { id = `e${this.entries.length + 1}`; this.entries = [...this.entries, { ...b, id, at: this.#now() } as Entry] }
    this.state = replay(this.seed, this.entries); this.#write(); this.#listeners.forEach((f) => f())
    return id
  }
  subscribe(f: () => void) { this.#listeners.add(f); return () => { this.#listeners.delete(f) } }
  #refuse(why: string) { this.notice = why; this.#listeners.forEach((f) => f()); return null }
  dismissNotice() { this.notice = null; this.#listeners.forEach((f) => f()) }

  /** One finished change by hand. Call it when a drag ends, never per step. Returns the edit id, null when refused. */
  edit(op: Op, origin: 'hand' | 'words' = 'hand'): string | null {
    const p = this.state.draft
    if (op.op === 'milestone' && p.milestone) return this.#refuse('Den zugesagten Termin änderst du nur, indem du eine Möglichkeit annimmst.')
    const why = refuse(p, op); if (why) return this.#refuse(why)
    const d = describe(p, op); if (d.before === d.after) return null
    this.notice = null
    return this.#add({ kind: 'edit', op, origin, ...d })
  }
  undo(edit = this.state.edits.at(-1)?.id) { if (edit && this.state.edits.some((e) => e.id === edit)) this.#add({ kind: 'undo', edit }) }
  withhold(edit: string, on: boolean) { if (this.state.edits.some((e) => e.id === edit)) this.#add({ kind: 'withhold', edit, on }) }
  discard() { if (this.state.edits.length) this.#add({ kind: 'discard' }) }
  /** Only ever called from a press by the person. */
  confirm(p: Proposal, reason = '') {
    if (p.kind === 'undo') return this.undo()
    if (p.kind === 'discard-draft') return this.discard()
    const d = decisionFor(this.state, p, reason)
    if (!d) { this.#refuse('Das steht nicht mehr zur Wahl, der Plan hat sich geändert.'); return }
    this.notice = null; this.#add({ kind: 'decide', decision: d })
  }
  object(text: string, about: Option['id'] | null = null) { if (text.trim()) this.#add({ kind: 'object', text: text.trim(), about }) }
  options() { return options(this.state.draft) }
  message(text: string) { if (text !== this.state.message) this.#add({ kind: 'message', text }) }

  place(figure: FigureKind, place: Place) { this.#add({ kind: 'figure', figure, place, by: 'person' }) }
  pin(figure: FigureKind, on: boolean) { this.#add({ kind: 'pin', figure, on }) }
  focus(figure: FigureKind, focus: Focus) { this.#add({ kind: 'focus', figure, focus }) }

  async ask(text: string): Promise<void> {
    const question = text.trim(); if (!question) return
    if (this.state.pending) this.stop()
    const request = `q${this.entries.length + 1}`, stop = new AbortController()
    this.#stop = stop; this.notice = null
    this.#add({ kind: 'asked', request, text: question })
    const revision = this.state.revision
    try {
      const raw = await this.#assistant(replay(this.seed, this.entries, 'assistant'), stop.signal)
      if (stop.signal.aborted) return
      const r = check(this.state, { request, revision, answer: raw })
      if (!r.ok) { if (this.state.pending === request) this.#add({ kind: 'failed', request, why: r.why }); return }
      this.#answer(request, revision, r.answer)
    } catch { if (!stop.signal.aborted) this.#add({ kind: 'failed', request, why: 'Es kam keine Antwort. Die Frage bleibt stehen.' }) }
  }
  stop() { const r = this.state.pending; if (!r) return; this.#stop?.abort(); this.#add({ kind: 'failed', request: r, why: 'Abgebrochen.' }) }

  /** The answer, what it was asked to change, and at most one automatic layout change. */
  #answer(request: string, revision: number, a: Answer) {
    const out: Body[] = []
    for (const op of a.apply) { const d = describe(this.state.draft, op); if (d.before !== d.after) out.push({ kind: 'edit', op, origin: 'words', ...d }) }
    if (a.figure) {
      const { kind, focus, asked } = a.figure, now: Figure | undefined = this.state.figures.find((f) => f.kind === kind)
      if (Object.keys(focus).length) out.push({ kind: 'focus', figure: kind, focus })
      const visible = now && (now.place === 'beside' || now.place === 'wide')
      if (!visible && !now?.pinned && (now?.place !== 'closed' || asked)) {
        out.push({ kind: 'figure', figure: kind, place: 'inline', by: 'app' })
        // A new subject: one unpinned view of the old subject steps back to a line.
        const old = this.state.figures.find((f) => f.kind !== kind && !f.pinned && (f.place === 'beside' || f.place === 'wide') && familyOf(f.kind) !== familyOf(kind))
        if (old) out.push({ kind: 'figure', figure: old.kind, place: 'compact', by: 'app' })
      }
    }
    out.push({ kind: 'answered', request, revision, answer: a })
    this.#add(...out)
  }
}

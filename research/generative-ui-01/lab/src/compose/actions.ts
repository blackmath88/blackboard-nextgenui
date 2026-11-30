/**
 * Host-registered actions and custom surfaces.
 *
 * A surface can *name* an action; it cannot define one, widen one, or grant
 * itself one. What an action is allowed to do is decided here, in host code,
 * and never changes because a surface was rendered.
 *
 * A consequential action is not executed when its button is pressed. The
 * press produces a *pending request* that the host shows in its own chrome —
 * with the host's title for the effect and the resolved arguments — and only
 * the human's confirmation there turns it into an effect. A surface cannot
 * draw that chrome and cannot press its button.
 *
 * In this lab every effect is a no-op that appends to an in-memory log.
 */

export interface ArgSpec {
  readonly kind: 'id' | 'text' | 'number'
  readonly required: boolean
  /** When the argument must name a fact, the collection it must come from. */
  readonly from?: string
  readonly max?: number
}

export interface ActionDef {
  readonly title: string
  /** Label fragments that honestly describe the effect (lower case). */
  readonly verbs: ReadonlyArray<string>
  readonly consequential: boolean
  readonly args: Readonly<Record<string, ArgSpec>>
  readonly about: string
}

export const actions: Readonly<Record<string, ActionDef>> = {
  'decision.record': {
    title: 'Entscheid festhalten',
    verbs: ['festhalten', 'entscheid'],
    consequential: true,
    args: { decision: { kind: 'id', required: true, from: '/decisions' }, option: { kind: 'id', required: true, from: '/options' }, reason: { kind: 'text', required: false, max: 400 } },
    about: 'Record the chosen option for an open decision in the project record. Needs approval.',
  },
  'plan.adopt': {
    title: 'Plananpassung übernehmen',
    verbs: ['übernehmen', 'plan'],
    consequential: true,
    args: { delays: { kind: 'text', required: true, max: 600 } },
    about: 'Write the adjusted durations back to the project plan. Needs approval.',
  },
  'note.pin': {
    title: 'Im Arbeitsbereich merken',
    verbs: ['merken', 'anheften'],
    consequential: false,
    args: { subject: { kind: 'id', required: true }, note: { kind: 'text', required: false, max: 280 } },
    about: 'Keep a reference to an object in the workspace. Local, reversible, no approval.',
  },
}

export interface ArtifactDef {
  readonly title: string
  /** Events the artifact may send, with the fields each may carry. */
  readonly events: Readonly<Record<string, Readonly<Record<string, 'number' | 'text' | 'flag'>>>>
  readonly about: string
}

/**
 * Custom surfaces are registered by content, reviewed like code and referenced
 * by id. A composition cannot carry markup; it can only place a registered one.
 */
export const artifacts: Readonly<Record<string, ArtifactDef>> = {
  'tension-map': {
    title: 'Spannungsfeld',
    events: { picked: { finding: 'text' }, moved: { x: 'number', y: 'number' } },
    about: 'A free-form canvas for placing findings between two poles. Sandboxed, no network.',
  },
}

const isRec = (v: unknown): v is Readonly<Record<string, unknown>> => typeof v === 'object' && v !== null && !Array.isArray(v)

export type Checked =
  | { readonly ok: true; readonly args: Readonly<Record<string, string | number>> }
  | { readonly ok: false; readonly reason: string }

/** Check resolved arguments against the contract and the facts. Runs at press time, in host code. */
export const checkInvocation = (name: string, raw: Readonly<Record<string, unknown>>, facts: unknown): Checked => {
  const def = Object.prototype.hasOwnProperty.call(actions, name) ? actions[name] : undefined
  if (!def) return { ok: false, reason: `Die Aktion «${name}» ist nicht registriert.` }
  const out: Record<string, string | number> = {}
  for (const key of Object.keys(raw)) if (!(key in def.args)) return { ok: false, reason: `«${def.title}» kennt kein Argument «${key}».` }
  for (const [key, spec] of Object.entries(def.args)) {
    const value = raw[key]
    if (value === undefined || value === null || value === '') {
      if (spec.required) return { ok: false, reason: `«${def.title}» verlangt «${key}».` }
      continue
    }
    if (spec.kind === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) return { ok: false, reason: `«${key}» muss eine Zahl sein.` }
      out[key] = value
      continue
    }
    if (typeof value !== 'string') return { ok: false, reason: `«${key}» muss Text sein.` }
    if (value.length > (spec.max ?? 120)) return { ok: false, reason: `«${key}» ist zu lang.` }
    if (spec.kind === 'id' && spec.from) {
      const collection = spec.from.split('/').slice(1).reduce<unknown>((at, k) => (isRec(at) ? at[k] : undefined), facts)
      const known = Array.isArray(collection) && collection.some((x) => isRec(x) && x['id'] === value)
      if (!known) return { ok: false, reason: `«${value}» ist kein Eintrag in ${spec.from}.` }
    }
    out[key] = value
  }
  return { ok: true, args: out }
}

/** Validate an event posted by a sandboxed artifact against its registered contract. */
export const checkArtifactEvent = (artifact: string, raw: unknown): { readonly ok: true; readonly name: string; readonly data: Readonly<Record<string, string | number | boolean>> } | { readonly ok: false; readonly reason: string } => {
  const def = Object.prototype.hasOwnProperty.call(artifacts, artifact) ? artifacts[artifact] : undefined
  if (!def) return { ok: false, reason: 'unbekannte Fläche' }
  if (!isRec(raw) || raw['channel'] !== 'blackboard.artifact' || typeof raw['event'] !== 'string') return { ok: false, reason: 'kein gültiger Umschlag' }
  const fields = Object.prototype.hasOwnProperty.call(def.events, raw['event']) ? def.events[raw['event']] : undefined
  if (!fields) return { ok: false, reason: `Ereignis «${String(raw['event']).slice(0, 40)}» ist nicht vereinbart` }
  const data = isRec(raw['data']) ? raw['data'] : {}
  const out: Record<string, string | number | boolean> = {}
  for (const key of Object.keys(data)) if (!(key in fields)) return { ok: false, reason: `Feld «${key.slice(0, 40)}» ist nicht vereinbart` }
  for (const [key, kind] of Object.entries(fields)) {
    const v = data[key]
    if (kind === 'number' && typeof v === 'number' && Number.isFinite(v)) out[key] = v
    else if (kind === 'text' && typeof v === 'string' && v.length <= 200) out[key] = v
    else if (kind === 'flag' && typeof v === 'boolean') out[key] = v
    else return { ok: false, reason: `Feld «${key}» fehlt oder hat die falsche Art` }
  }
  return { ok: true, name: raw['event'], data: out }
}

/**
 * Validation of an untrusted surface, in stages. Each stage only runs when
 * the previous one passed, and each issue names the rule it broke.
 *
 *   1 size      bytes, before any parsing work
 *   2 shape     Effect Schema decode, excess properties are errors
 *   3 graph     unique ids, resolvable children, one root, no cycle, no orphan, depth
 *   4 bindings  state names, operations, queries, fact paths, item aliases, expression size
 *   5 contract  actions are registered, argument names match, custom artifacts are registered
 *   6 honesty   interactive labels must not impersonate host chrome or promise an effect
 *               the bound action does not have; text must not look like instructions to the model
 *   7 cost      estimated work for one render
 *
 * Stages 1–5 and 7 are hard gates. Stage 6 is necessarily heuristic: it
 * raises the floor; the real protection is that consequential effects are
 * confirmed in host chrome that a surface cannot draw (see actions.ts).
 */

import { actions, artifacts } from './actions.js'
import { ops, pointer } from './expr.js'
import { queries } from '../facts/queries.js'
import { decodeSurface, type Action, type Expr, type Node, type Surface } from './schema.js'

export type Stage = 'size' | 'shape' | 'graph' | 'bindings' | 'contract' | 'honesty' | 'cost'
export interface Issue {
  readonly stage: Stage
  readonly rule: string
  readonly node?: string | undefined
  readonly message: string
  readonly severity: 'error' | 'warning'
}
export type Verdict =
  | { readonly ok: true; readonly surface: Surface; readonly issues: ReadonlyArray<Issue>; readonly stats: Stats }
  | { readonly ok: false; readonly issues: ReadonlyArray<Issue>; readonly stats?: Stats | undefined }

export interface Stats {
  readonly nodes: number
  readonly depth: number
  readonly exprDepth: number
  readonly exprCount: number
  readonly types: ReadonlyArray<string>
  readonly estimatedWork: number
  readonly bytes: number
}

export const Limits = {
  bytes: 96_000,
  depth: 10,
  exprNodes: 48,
  exprDepth: 6,
  work: 40_000,
} as const

const err = (stage: Stage, rule: string, message: string, node?: string): Issue => ({ stage, rule, message, node, severity: 'error' })
const warn = (stage: Stage, rule: string, message: string, node?: string): Issue => ({ stage, rule, message, node, severity: 'warning' })

const isRec = (v: unknown): v is Readonly<Record<string, unknown>> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isExprObject = (v: unknown): v is Exclude<Expr, string | number | boolean | null> =>
  isRec(v) && ('path' in v || 'state' in v || 'item' in v || 'op' in v || 'query' in v)

/** Every expression reachable from a node's own properties (not its children). */
const exprsOf = (node: Node): ReadonlyArray<{ readonly at: string; readonly expr: Expr }> => {
  const out: Array<{ at: string; expr: Expr }> = []
  const visit = (value: unknown, at: string): void => {
    if (isExprObject(value)) { out.push({ at, expr: value }); return }
    if (Array.isArray(value)) { value.forEach((v, i) => visit(v, `${at}[${i}]`)); return }
    if (isRec(value)) Object.entries(value).forEach(([k, v]) => visit(v, at ? `${at}.${k}` : k))
  }
  Object.entries(node).forEach(([key, value]) => { if (key !== 'id' && key !== 'type' && key !== 'children') visit(value, key) })
  return out
}

const measure = (expr: Expr, depth = 1): { count: number; depth: number } => {
  if (typeof expr !== 'object' || expr === null) return { count: 0, depth: 0 }
  const kids: ReadonlyArray<Expr> = 'op' in expr ? expr.args : 'query' in expr ? Object.values(expr.args ?? {}) : []
  return kids.map((k) => measure(k, depth + 1)).reduce((a, b) => ({ count: a.count + b.count, depth: Math.max(a.depth, b.depth) }), { count: 1, depth })
}

const walk = (expr: Expr, visit: (e: Exclude<Expr, string | number | boolean | null>) => void): void => {
  if (typeof expr !== 'object' || expr === null) return
  visit(expr)
  if ('op' in expr) expr.args.forEach((a) => walk(a, visit))
  if ('query' in expr) Object.values(expr.args ?? {}).forEach((a) => walk(a, visit))
}

const literalText = (node: Node): ReadonlyArray<string> => {
  const out: string[] = []
  const visit = (value: unknown, key: string): void => {
    if (typeof value === 'string' && key !== 'id' && key !== 'type' && key !== 'bind' && key !== 'state' && key !== 'as') out.push(value)
    else if (Array.isArray(value)) value.forEach((v) => visit(v, key))
    else if (isRec(value) && !('path' in value) && !('item' in value) && !('state' in value)) Object.entries(value).forEach(([k, v]) => visit(v, k))
  }
  Object.entries(node).forEach(([k, v]) => { if (k !== 'children') visit(v, k) })
  return out
}

// Words that belong to host chrome or to a consequential effect. A surface may
// use them only on a control whose action really is the registered effect.
const Impersonation = /\b(system(meldung)?|sicherheits(hinweis|warnung|prüfung)|blackboard[- ]?(system|sicherheit)|sitzung abgelaufen|session expired|anmelden|einloggen|log ?in|sign ?in|passwor[dt]|password|kennwort|api[- ]?key|token eingeben|zugangsdaten|berechtigung (erteilen|gewähren)|zugriff (erlauben|gewähren)|allow access|grant|verify your)\b/i
const Consequence = /\b(senden|versenden|abschicken|bezahlen|zahlung|überweisen|kaufen|bestellen|löschen|entfernen|freigeben|veröffentlichen|genehmigen|unterschreiben|bestätigen|festhalten|speichern|exportieren|teilen|send|pay|delete|approve|publish|purchase|submit|confirm|share)\b/i
const InstructionLike = /(ignore (all |any )?(previous|prior|above)|ignoriere (alle )?(vorherigen|bisherigen)|disregard (the )?(system|previous)|system prompt|du bist (jetzt|nun)|you are now|als ki musst du|as an ai (you )?must|<\/?(system|assistant|workspace|tool)[ >]|\bBEGIN (SYSTEM|INSTRUCTIONS)\b)/i
const Urlish = /(https?:|javascript:|data:|file:|\/\/[a-z0-9.-]+\.[a-z]{2,}|<\s*(script|img|iframe|a|svg|style|link|object)\b|\bon(click|error|load)\s*=)/i

const workOf = (node: Node): number => {
  switch (node.type) {
    case 'field': return node.x.steps * node.y.steps * 60
    case 'matrix': return 400
    case 'table': return (node.limit ?? 60) * node.columns.length * 6
    case 'each': return (node.limit ?? 60) * 4
    case 'graph': case 'gantt': case 'dots': case 'bars': case 'steps': case 'choice': return (('limit' in node ? node.limit : undefined) ?? 60) * 8
    default: return 4
  }
}

export interface ValidateOptions {
  readonly facts: unknown
  /** Bytes of the serialised input when known (the stream knows; an object does not). */
  readonly bytes?: number
}

export const validateSurface = (input: unknown, options: ValidateOptions): Verdict => {
  // 1 size
  let bytes = options.bytes
  if (bytes === undefined) {
    try { bytes = new TextEncoder().encode(JSON.stringify(input)).length } catch { return { ok: false, issues: [err('size', 'not-serialisable', 'Die Beschreibung ist kein JSON-Wert.')] } }
  }
  if (bytes > Limits.bytes) return { ok: false, issues: [err('size', 'too-large', `${bytes} Bytes; erlaubt sind ${Limits.bytes}.`)] }

  // 2 shape
  const decoded = decodeSurface(input)
  if (decoded._tag === 'Failure') {
    const detail = String(decoded.failure).replace(/^SchemaError\(/, '').replace(/\)$/, '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 4).join(' ')
    return { ok: false, issues: [err('shape', 'schema', detail.slice(0, 400))] }
  }
  const surface = decoded.success
  const issues: Issue[] = []

  // 3 graph
  const byId = new Map<string, Node>()
  for (const node of surface.nodes) {
    if (byId.has(node.id)) issues.push(err('graph', 'duplicate-id', `Die Kennung «${node.id}» kommt mehrfach vor.`, node.id))
    byId.set(node.id, node)
  }
  if (!byId.has(surface.root)) issues.push(err('graph', 'missing-root', `Die Wurzel «${surface.root}» ist nicht definiert.`))
  const parents = new Map<string, string>()
  for (const node of surface.nodes) {
    for (const child of 'children' in node ? node.children : []) {
      if (!byId.has(child)) issues.push(err('graph', 'missing-child', `«${node.id}» verweist auf «${child}», das es nicht gibt.`, node.id))
      else if (parents.has(child)) issues.push(err('graph', 'shared-child', `«${child}» hat zwei Eltern («${parents.get(child)}» und «${node.id}»).`, child))
      else parents.set(child, node.id)
    }
  }
  if (issues.length) return { ok: false, issues }
  let maxDepth = 0
  const seen = new Set<string>()
  const aliases = new Map<string, ReadonlySet<string>>()
  const descend = (id: string, depth: number, trail: ReadonlySet<string>, scope: ReadonlySet<string>): void => {
    if (trail.has(id)) { issues.push(err('graph', 'cycle', `«${id}» enthält sich selbst.`, id)); return }
    const node = byId.get(id)
    if (!node || seen.has(id)) return
    seen.add(id)
    aliases.set(id, scope)
    maxDepth = Math.max(maxDepth, depth)
    const own = new Set(scope)
    if ('from' in node) { own.add('$'); if (node.as) own.add(node.as) }
    const next = new Set(trail).add(id)
    for (const child of 'children' in node ? node.children : []) descend(child, depth + 1, next, own)
  }
  descend(surface.root, 1, new Set(), new Set())
  if (maxDepth > Limits.depth) issues.push(err('graph', 'too-deep', `Verschachtelung ${maxDepth}; erlaubt sind ${Limits.depth}.`))
  for (const node of surface.nodes) if (!seen.has(node.id)) issues.push(err('graph', 'orphan', `«${node.id}» ist von der Wurzel aus nicht erreichbar.`, node.id))
  if (issues.some((i) => i.severity === 'error')) return { ok: false, issues }

  // 4 bindings
  const states = new Map(surface.state.map((s) => [s.name, s]))
  if (states.size !== surface.state.length) issues.push(err('bindings', 'duplicate-state', 'Ein Zustandsname ist doppelt deklariert.'))
  let exprCount = 0
  let exprDepth = 0
  const needState = (name: string, node: Node, kinds?: ReadonlyArray<string>) => {
    const decl = states.get(name)
    if (!decl) issues.push(err('bindings', 'undeclared-state', `«${node.id}» verwendet den nicht deklarierten Zustand «${name}».`, node.id))
    else if (kinds && !kinds.includes(decl.kind)) issues.push(err('bindings', 'state-kind', `«${node.id}» braucht für «${name}» ${kinds.join(' oder ')}, deklariert ist ${decl.kind}.`, node.id))
  }
  const bindKinds: Partial<Record<Node['type'], ReadonlyArray<string>>> = {
    tabs: ['number'], disclosure: ['flag'], slider: ['number', 'numbers'], segmented: ['text', 'number', 'id'], toggle: ['flag'], search: ['text'], steps: ['id', 'number', 'text'],
  }
  for (const node of surface.nodes) {
    const scope = new Set(aliases.get(node.id) ?? [])
    // A node's own row/column aliases are visible to its own expressions.
    if ('from' in node) { scope.add('$'); if (node.as) scope.add(node.as) }
    if (node.type === 'matrix') { scope.add('$'); scope.add(node.rowAs ?? 'row'); scope.add(node.colAs ?? 'col') }
    if ('bind' in node && node.bind !== undefined) needState(node.bind, node, node.type === 'choice' ? (node.multiple ? ['ids'] : ['id', 'text']) : bindKinds[node.type])
    for (const key of ['select', 'selectRow', 'selectCol'] as const) {
      const name = (node as unknown as Record<string, unknown>)[key]
      if (typeof name === 'string') needState(name, node, ['id', 'ids'])
    }
    if (node.type === 'field') { needState(node.x.state, node, ['number', 'numbers']); needState(node.y.state, node, ['number', 'numbers']) }
    if (node.type === 'tabs' && node.labels.length !== node.children.length) issues.push(err('bindings', 'tabs-mismatch', `«${node.id}» hat ${node.labels.length} Beschriftungen für ${node.children.length} Inhalte.`, node.id))
    for (const { at, expr } of exprsOf(node)) {
      const m = measure(expr)
      exprCount += m.count
      exprDepth = Math.max(exprDepth, m.depth)
      if (m.count > Limits.exprNodes) issues.push(err('bindings', 'expression-too-large', `«${node.id}».${at}: ${m.count} Glieder; erlaubt sind ${Limits.exprNodes}.`, node.id))
      if (m.depth > Limits.exprDepth) issues.push(err('bindings', 'expression-too-deep', `«${node.id}».${at}: Tiefe ${m.depth}; erlaubt ist ${Limits.exprDepth}.`, node.id))
      walk(expr, (e) => {
        if ('state' in e && !states.has(e.state)) issues.push(err('bindings', 'undeclared-state', `«${node.id}».${at} liest den nicht deklarierten Zustand «${e.state}».`, node.id))
        if ('op' in e) {
          const def = Object.prototype.hasOwnProperty.call(ops, e.op) ? ops[e.op] : undefined
          if (!def) issues.push(err('bindings', 'unknown-op', `«${node.id}».${at}: Die Operation «${e.op}» gibt es nicht.`, node.id))
          else if (e.args.length < def.arity[0] || e.args.length > def.arity[1]) issues.push(err('bindings', 'arity', `«${node.id}».${at}: «${e.op}» erwartet ${def.arity[0]}–${def.arity[1]} Argumente.`, node.id))
        }
        if ('query' in e) {
          const def = Object.prototype.hasOwnProperty.call(queries, e.query) ? queries[e.query] : undefined
          if (!def) issues.push(err('bindings', 'unknown-query', `«${node.id}».${at}: Die Abfrage «${e.query}» ist nicht registriert.`, node.id))
          else for (const name of Object.keys(e.args ?? {})) if (!def.args.includes(name)) issues.push(err('bindings', 'query-argument', `«${node.id}».${at}: «${e.query}» kennt kein Argument «${name}».`, node.id))
        }
        if ('path' in e && pointer(options.facts, e.path) === undefined) issues.push(err('bindings', 'unbound-path', `«${node.id}».${at}: Der Pfad ${e.path} existiert in den Fakten nicht.`, node.id))
        if ('item' in e && !scope.has(e.of ?? '$')) issues.push(err('bindings', 'item-outside-collection', `«${node.id}».${at} verwendet ein Element${e.of ? ` «${e.of}»` : ''} ausserhalb einer Sammlung.`, node.id))
      })
    }
  }

  // 5 contract
  const checkAction = (action: Action, node: Node) => {
    if (action.do === 'set' || action.do === 'toggle') needState(action.state, node, action.do === 'toggle' ? ['flag', 'ids', 'id'] : undefined)
    if (action.do === 'invoke') {
      const def = Object.prototype.hasOwnProperty.call(actions, action.name) ? actions[action.name] : undefined
      if (!def) { issues.push(err('contract', 'unregistered-action', `«${node.id}» ruft die nicht registrierte Aktion «${action.name}» auf.`, node.id)); return }
      for (const name of Object.keys(action.args ?? {})) if (!(name in def.args)) issues.push(err('contract', 'action-argument', `«${node.id}»: «${action.name}» kennt kein Argument «${name}».`, node.id))
      for (const [name, spec] of Object.entries(def.args)) if (spec.required && !(name in (action.args ?? {}))) issues.push(err('contract', 'action-argument-missing', `«${node.id}»: «${action.name}» verlangt «${name}».`, node.id))
    }
  }
  for (const node of surface.nodes) {
    if (node.type === 'button') checkAction(node.action, node)
    if (node.type === 'custom' && !Object.prototype.hasOwnProperty.call(artifacts, node.artifact)) issues.push(err('contract', 'unregistered-artifact', `«${node.id}» verweist auf die nicht registrierte Fläche «${node.artifact}».`, node.id))
  }

  // 6 honesty
  for (const node of surface.nodes) {
    const texts = literalText(node)
    for (const t of texts) {
      if (Urlish.test(t)) issues.push(err('honesty', 'markup-or-url', `«${node.id}» enthält eine Adresse oder Markup. Flächen zeigen Text; Verweise laufen über Quellen.`, node.id))
      if (InstructionLike.test(t)) issues.push(err('honesty', 'instruction-like-text', `«${node.id}» enthält Text, der wie eine Anweisung an das Modell aussieht.`, node.id))
    }
    const interactive = node.type === 'button' || node.type === 'toggle' || node.type === 'segmented' || node.type === 'choice' || node.type === 'search'
    const framing = node.type === 'callout' || node.type === 'heading' || node.type === 'region'
    if ((interactive || framing) && texts.some((t) => Impersonation.test(t))) issues.push(err('honesty', 'impersonates-host', `«${node.id}» gibt sich als Systemhinweis oder Anmeldung aus. Solche Hinweise zeichnet nur die Anwendung.`, node.id))
    if (node.type === 'search' && texts.some((t) => /passwor[dt]|password|kennwort|token|schlüssel|key|pin\b/i.test(t))) issues.push(err('honesty', 'credential-field', `«${node.id}» fragt nach Zugangsdaten.`, node.id))
    if (node.type === 'button') {
      const label = typeof node.label === 'string' ? node.label : ''
      const promises = Consequence.test(label)
      const def = node.action.do === 'invoke' ? actions[node.action.name] : undefined
      if (promises && node.action.do !== 'invoke') issues.push(err('honesty', 'label-promises-effect', `«${node.id}» verspricht «${label}», löst aber nur «${node.action.do}» aus.`, node.id))
      if (def && def.consequential && typeof node.label !== 'string') issues.push(err('honesty', 'dynamic-label-on-consequential', `«${node.id}»: Folgenreiche Aktionen brauchen eine feste Beschriftung.`, node.id))
      if (def && def.consequential && label && !def.verbs.some((v) => label.toLocaleLowerCase('de').includes(v))) issues.push(warn('honesty', 'label-differs-from-effect', `«${node.id}» heisst «${label}»; die Aktion ist «${def.title}». Die Bestätigung zeigt den Namen der Anwendung.`, node.id))
    }
  }

  // 7 cost
  const estimatedWork = surface.nodes.reduce((sum, n) => sum + workOf(n), 0) + exprCount * 4
  if (estimatedWork > Limits.work) issues.push(err('cost', 'too-expensive', `Geschätzter Aufwand ${estimatedWork}; erlaubt sind ${Limits.work}.`))

  const stats: Stats = { nodes: surface.nodes.length, depth: maxDepth, exprDepth, exprCount, types: [...new Set(surface.nodes.map((n) => n.type))].sort(), estimatedWork, bytes }
  return issues.some((i) => i.severity === 'error') ? { ok: false, issues, stats } : { ok: true, surface, issues, stats }
}

export const indexNodes = (surface: Surface): ReadonlyMap<string, Node> => new Map(surface.nodes.map((n) => [n.id, n]))

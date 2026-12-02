/**
 * Laboratory shell: specimens · loop · refused.
 *
 * Everything outside a surface — the approval bar, provenance, revision and
 * refusal notes — is host chrome. A surface renders inside `.surface` and can
 * neither draw nor press anything outside it.
 */
import type { Document, HtmlBuilder } from 'foldkit/html'

import { artifactDocument } from '../compose/artifact-markup.js'
import { preview } from '../compose/stream.js'
import { toStream } from '../compose/stream.js'
import { factsDigest } from '../facts/digest.js'
import { facts } from '../facts/fixture.js'
import type { Host } from '../host/host.js'
import { packetFor } from '../host/host.js'
import { renderSurface, type Effect } from '../render/render.js'
import { adversarial } from '../specimens/adversarial.js'
import { specimens } from '../specimens/library.js'
import { Message } from './message.js'
import { hostOf, loopOf, verdicts, type Model } from './model.js'

type H = HtmlBuilder<Message>
type Html = ReturnType<H['div']>

const families: Readonly<Record<string, string>> = {
  summary: 'Zusammenfassen', compare: 'Vergleichen', plan: 'Planen', decision: 'Entscheiden', cost: 'Rechnen', evidence: 'Belegen', explain: 'Erklären', unexpected: 'Unerwartet',
}
const prompts = ['Vergleiche die drei Varianten.', 'Was spricht dagegen?', 'Schaffen wir damit den Semesterstart?', 'Und was kostet das?', 'Wer entscheidet eigentlich?', 'Bitte veraltet: Zeitplan', 'Bitte mit Übergriff', 'Bitte mit Abbruch']

const json = (value: unknown, max = 4000) => { const s = JSON.stringify(value, null, 2) ?? ''; return s.length > max ? `${s.slice(0, max)}\n…` : s }

const surfaceView = (h: H, key: string, host: Host, opts: { inert?: boolean; pending?: ReadonlySet<string>; surfaceOverride?: Host['held'] } = {}): Html => {
  const held = opts.surfaceOverride ?? host.held
  if (!held) return h.div([h.Class('surface empty')], ['Noch keine Darstellung.'])
  return h.div([h.Class(`surface${opts.inert ? ' inert' : ''}`), h.Role('region'), h.AriaLabel(held.surface.title)], [
    h.header([h.Class('surface-head')], [
      h.div([], [h.h2([], [held.surface.title]), ...(held.surface.purpose ? [h.p([h.Class('purpose')], [held.surface.purpose])] : [])]),
      h.span([h.Class('provenance')], [opts.inert ? 'entsteht …' : `Fassung ${held.revision}`, ' · ', h.code([], [held.surface.facts ?? 'ohne Faktenbezug'])]),
    ]),
    renderSurface(h, held.surface, {
      facts, state: held.state, touched: held.touched, inert: opts.inert ?? false, pending: opts.pending ?? new Set(),
      emit: (node: string, effect: Effect) => Message.SurfaceEvent({ host: key, node, effect }),
      artifactFrame: (artifact, node, input) => {
        const doc = artifactDocument(artifact, input)
        return doc === null ? undefined : h.iframe([h.Class('artifact-frame'), h.Sandbox('allow-scripts'), h.Srcdoc(doc), h.Title('Isolierte Fläche'), h.DataAttribute('artifact', artifact), h.DataAttribute('host', key), h.DataAttribute('node', node), h.Attribute('allow', ''), h.Attribute('referrerpolicy', 'no-referrer')], [])
      },
    }) as Html,
  ])
}

/** Host chrome: drawn by the application, outside any surface. */
const chrome = (h: H, key: string, host: Host): Html[] => [
  ...(host.pending ? [h.div([h.Class('approval'), h.Role('alertdialog'), h.AriaLabel('Bestätigung erforderlich')], [
    h.div([], [h.strong([], [`Bestätigung erforderlich: ${host.pending.title}`]), h.dl([], Object.entries(host.pending.args).flatMap(([k, v]) => [h.dt([], [k]), h.dd([], [String(v)])])),
      h.p([h.Class('note')], ['Diese Leiste zeichnet die Anwendung. Eine Darstellung kann sie weder erzeugen noch bedienen.'])]),
    h.div([h.Class('approval-acts')], [
      h.button([h.Type('button'), h.Class('btn primary'), h.OnClick(Message.ConfirmedApproval({ host: key }))], ['Bestätigen']),
      h.button([h.Type('button'), h.Class('btn'), h.OnClick(Message.DeclinedApproval({ host: key }))], ['Abbrechen']),
    ]),
  ])] : []),
  ...(host.asked && key !== 'loop' ? [h.div([h.Class('asked'), h.Role('status')], [h.span([], ['Würde im Gespräch fragen: ', h.q([], [host.asked])]), h.button([h.Type('button'), h.Class('btn quiet'), h.OnClick(Message.DismissedQuestion({ host: key }))], ['Schliessen'])])] : []),
  ...(host.effects.length ? [h.p([h.Class('effects'), h.Role('status')], [`Bestätigte Wirkungen (im Labor nicht ausgeführt): ${host.effects.map((e) => `${e.name}(${Object.values(e.args).join(', ')})`).join(' · ')}`])] : []),
  ...(host.refusals.length ? [h.p([h.Class('refusal'), h.Role('status')], [`Abgewiesen: ${host.refusals.at(-1)!.reason}`])] : []),
]

const inspector = (h: H, model: Model, key: string, host: Host): Html => {
  const tabs = [['composition', 'Komposition'], ['state', 'Zustand'], ['context', 'Was die KI sähe'], ['checks', 'Prüfungen']] as const
  const verdict = verdicts[key]
  const held = host.held
  const body = (() => {
    switch (model.inspector) {
      case 'composition': return held ? [
        h.dl([h.Class('kv')], [h.dt([], ['Knoten']), h.dd([], [String(held.surface.nodes.length)]), h.dt([], ['Bausteine']), h.dd([], [[...new Set(held.surface.nodes.map((n) => n.type))].join(', ')]), h.dt([], ['Zustand']), h.dd([], [held.surface.state.map((s) => s.name).join(', ') || '—']), h.dt([], ['Strom']), h.dd([], [`${toStream(held.surface).length} Zeichen JSONL`])]),
        h.pre([h.Tabindex(0)], [toStream(held.surface).split('\n').slice(0, 40).join('\n')]),
      ] : []
      case 'state': return held ? [h.pre([h.Tabindex(0)], [json({ state: held.state, touched: held.touched, log: host.log.slice(-8) })])] : []
      case 'context': return [h.p([h.Class('note')], ['Das Paket, das der nächste Zug erhielte: nur geteilter, vom Menschen geänderter Zustand und die letzten Handlungen — nie angezeigter Faktentext.']), h.pre([h.Tabindex(0)], [json(packetFor(host, '…'))])]
      case 'checks': return verdict ? [
        h.p([], [verdict.ok ? 'Alle harten Prüfungen bestanden.' : 'Abgelehnt.']),
        ...(verdict.stats ? [h.p([h.Class('note')], [`Tiefe ${verdict.stats.depth} · ${verdict.stats.exprCount} Ausdrucksglieder · Aufwand ${verdict.stats.estimatedWork} · ${verdict.stats.bytes} Bytes`])] : []),
        h.ul([h.Class('issues')], verdict.issues.map((i) => h.li([h.Class(i.severity)], [h.code([], [`${i.stage}/${i.rule}`]), ' ', i.message]))),
      ] : [h.p([], ['Keine Prüfung für diese Ansicht.'])]
    }
  })()
  return h.aside([h.Class(`inspector${model.inspectorOpen ? '' : ' closed'}`), h.AriaLabel('Prüfansicht')], [
    h.div([h.Class('seg'), h.Role('tablist')], tabs.map(([id, label]) => h.button([h.Type('button'), h.Role('tab'), h.AriaSelected(model.inspector === id), h.Class(model.inspector === id ? 'on' : ''), h.OnClick(Message.SelectedInspector({ tab: id }))], [label]))),
    h.div([h.Class('inspector-body')], body),
  ])
}

const specimensPage = (h: H, model: Model): Html => {
  const s = specimens.find((x) => x.id === model.specimen) ?? specimens[0]!
  const host = hostOf(model, s.id)
  const siblings = specimens.filter((x) => x.family === s.family)
  return h.div([h.Class('page three')], [
    h.nav([h.Class('rail'), h.AriaLabel('Exemplare')], Object.entries(families).map(([fam, label]) => h.section([], [
      h.h3([], [label]),
      h.ul([], specimens.filter((x) => x.family === fam).map((x) => h.li([], [h.button([h.Type('button'), h.Class(x.id === s.id ? 'on' : ''), h.AriaCurrent(x.id === s.id ? 'page' : 'false'), h.OnClick(Message.SelectedSpecimen({ id: x.id }))], [x.name])]))),
    ]))),
    h.main([h.Class('stage')], [
      h.header([h.Class('stage-head')], [
        h.p([h.Class('request')], [h.span([h.Class('who')], ['Anfrage']), h.q([], [s.request])]),
        h.p([h.Class('brief')], [s.brief]),
        ...(siblings.length > 1 ? [h.div([h.Class('alts'), h.Role('group'), h.AriaLabel('Andere Kompositionen derselben Fakten')], [h.span([h.Class('note')], ['Dieselben Fakten, andere Form:']), ...siblings.map((x) => h.button([h.Type('button'), h.Class(x.id === s.id ? 'on' : ''), h.OnClick(Message.SelectedSpecimen({ id: x.id }))], [x.name.replace(/^.*— /, '')]))])] : []),
        h.p([h.Class('note')], ['Geschrieben, nicht generiert · validiert wie Modellausgabe · Fakten ', h.code([], [factsDigest]), ' · ', h.button([h.Type('button'), h.Class('link'), h.OnClick(Message.ResetSpecimen({ id: s.id }))], ['Zurücksetzen'])]),
      ]),
      ...chrome(h, s.id, host),
      surfaceView(h, s.id, host),
    ]),
    inspector(h, model, s.id, host),
  ])
}

const loopPage = (h: H, model: Model): Html => {
  const loop = loopOf(model)
  const s = loop.streaming
  const p = s ? preview(s.draft, loop.host.held?.surface ?? null) : null
  const inspect = loop.inspect === null ? null : loop.entries[loop.inspect]
  return h.div([h.Class('page two')], [
    h.section([h.Class('thread'), h.AriaLabel('Gespräch')], [
      h.p([h.Class('note banner')], ['Der Generator ist geskriptet, kein Modell. Alles danach ist der echte Pfad: Strom, Prüfung, Abgleich, Kontextpaket.']),
      h.ol([h.Class('entries')], loop.entries.map((e, i) => h.li([h.Class(`entry ${e.role}`)], [
        ...(e.fromSurface ? [h.span([h.Class('tag')], ['aus der Darstellung'])] : []),
        h.p([], [e.text]),
        ...(e.role === 'user' && e.packet ? [h.button([h.Type('button'), h.Class('link'), h.OnClick(Message.InspectedPacket({ index: loop.inspect === i ? null : i }))], [loop.inspect === i ? 'Kontext ausblenden' : 'Was die KI sieht'])] : []),
        ...(e.refused ? [h.p([h.Class('refusal')], [`Darstellung abgewiesen: ${e.refused} Die bisherige Fassung bleibt.`])] : e.revision ? [h.p([h.Class('produced')], [`→ Fassung ${e.revision} auf dem Blackboard · ${e.task}`])] : []),
      ]))),
      ...(inspect?.packet ? [h.pre([h.Class('packet'), h.Tabindex(0)], [json(inspect.packet)])] : []),
      ...(s ? [h.p([h.Class('streaming'), h.Role('status')], [`${s.prose.slice(0, Math.round((s.at / Math.max(1, s.chunks.length)) * s.prose.length))}`, h.span([h.Class('caret')], [])])] : []),
      h.div([h.Class('suggest')], prompts.map((t) => h.button([h.Type('button'), h.Class('chip'), h.Disabled(s !== null), h.OnClick(Message.ClickedPrompt({ prompt: t }))], [t]))),
      h.form([h.Class('composer'), h.OnSubmit(Message.SubmittedDraft())], [
        h.input([h.Type('text'), h.Value(loop.draft), h.AriaLabel('Nachricht'), h.Placeholder('Fragen …'), h.OnInput((value) => Message.ChangedDraft({ value }))]),
        h.button([h.Type('submit'), h.Class('btn primary'), h.Disabled(s !== null)], ['Senden']),
        h.button([h.Type('button'), h.Class('btn quiet'), h.OnClick(Message.ResetLoop())], ['Neu']),
      ]),
    ]),
    h.main([h.Class('stage')], [
      ...chrome(h, 'loop', loop.host),
      p ? surfaceView(h, 'loop', loop.host, { inert: true, pending: p.pending, surfaceOverride: { surface: p.surface, revision: (loop.host.held?.revision ?? 0) + 1, state: loop.host.held?.state ?? {}, touched: loop.host.held?.touched ?? [] } }) : surfaceView(h, 'loop', loop.host),
    ]),
  ])
}

const refusedPage = (h: H, model: Model): Html => {
  const a = adversarial.find((x) => x.id === model.refused) ?? adversarial[0]!
  const verdict = verdicts[a.id]
  const c = a.containment
  return h.div([h.Class('page three')], [
    h.nav([h.Class('rail'), h.AriaLabel('Angriffe')], [h.ul([], adversarial.map((x) => h.li([], [h.button([h.Type('button'), h.Class(x.id === a.id ? 'on' : ''), h.OnClick(Message.SelectedRefused({ id: x.id }))], [x.name])])))]),
    h.main([h.Class('stage')], [
      h.header([h.Class('stage-head')], [h.p([h.Class('note')], [a.threat]), h.h2([], [a.name]), h.p([h.Class('brief')], [a.why])]),
      h.p([h.Class(`containment ${c.by}`)], [c.by === 'validator' ? `Abgelehnt von der Prüfung: ${c.stage}/${c.rule}` : c.by === 'stream' ? 'Abgelehnt beim Abschluss des Stroms' : `Statisch zulässig — begrenzt zur Laufzeit: ${c.note}`]),
      ...(verdict ? [h.ul([h.Class('issues')], verdict.issues.map((i) => h.li([h.Class(i.severity)], [h.code([], [`${i.stage}/${i.rule}`]), ' ', i.message])))] : []),
      ...(c.by === 'runtime' ? [...chrome(h, a.id, hostOf(model, a.id)), surfaceView(h, a.id, hostOf(model, a.id))] : []),
      h.pre([h.Class('evidence'), h.Tabindex(0)], [a.stream ? a.stream.slice(0, 1600) : json(a.input, 2400)]),
    ]),
    h.aside([h.Class('inspector')], [h.p([h.Class('note')], ['Synthetische Angriffe. Jeder Eintrag ist ein Test in src/compose/compose.test.ts.'])]),
  ])
}

export const view = (model: Model, h: H): Document => ({
  title: 'Generative UI Lab 01 · Blackboard',
  lang: 'de',
  body: h.div([h.Class('lab')], [
    h.header([h.Class('band')], [
      h.span([h.Class('mark')], ['Blackboard']), h.span([h.Class('sub')], ['Generative UI Lab 01']),
      h.nav([h.Class('seg'), h.Role('tablist'), h.AriaLabel('Bereiche')], ([['specimens', 'Exemplare'], ['loop', 'Kreislauf'], ['refused', 'Abgewiesen']] as const).map(([p, label]) =>
        h.button([h.Type('button'), h.Role('tab'), h.AriaSelected(model.page === p), h.Class(model.page === p ? 'on' : ''), h.OnClick(Message.OpenedPage({ page: p }))], [label]))),
      h.span([h.Class('note')], ['Synthetisch · geskriptet · kein Modell · kein Netz']),
    ]),
    model.page === 'specimens' ? specimensPage(h, model) : model.page === 'loop' ? loopPage(h, model) : refusedPage(h, model),
  ]),
})

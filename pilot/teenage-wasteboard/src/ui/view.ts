// S2 · View on atoms. Renders `Model` (src/app.ts) through the pure projections in src/project/. Placement comes from
// the specimen, the why from the host (why.ts), never from reply prose or a turn number.
import { Option } from 'effect'
import type { Document, HtmlBuilder } from 'foldkit/html'
import { Message, type ChatEntry, type Model } from '../app.ts'
import type { Id } from '../contract/atoms.ts'
import type { State, View } from '../contract/state.ts'
import { eventLine } from '../store/index.ts'
import { labelOf, why } from '../why/why.ts'
import { equalWeightScores } from '../compute/score.ts'
import { draftedProject } from '../engine/index.ts'
import { LiftToBoard } from './lift.ts'
import { FocusIfLost, FocusOnMount } from './focus.ts'
import { COLS, OFF, ON, PITCH, ROWS, litDots } from './matrix.ts'
import { elapsedText, failure, refusal, showElapsed } from '../project/live.ts'
import {
  COLOR, LANES, NAME, SOURCE_KIND, layout, linkify, memoryWhy, openScenario, project, related, sideOf, summary, titleOf, type GraphNode,
  type BarData, type CardData, type ComparisonData, type DecisionsData, type EvidenceData, type FactData, type ProposalData,
  type ScheduleData, type Side, type Slot, type SummaryData, type TasksData, type TimelineData, type ViewData,
} from '../project/index.ts'

type H = HtmlBuilder<Message>
type Ctx = { readonly state: State; readonly model: Model; readonly hot: ReadonlySet<Id> }

// ── small parts ──
const SEG: Record<string, readonly [number, number, number, number]> = {
  a: [4, 0, 12, 3.6], d: [4, 32.4, 12, 3.6], g: [4, 16.2, 12, 3.6], f: [0, 3, 3.6, 13.4], b: [16.4, 3, 3.6, 13.4], e: [0, 19.6, 3.6, 13.4], c: [16.4, 19.6, 3.6, 13.4],
}
const segments = (h: H, digits: ReadonlyArray<string>, label: string) =>
  h.svg([h.Attribute('class', 'seg7'), h.Attribute('role', 'img'), h.AriaLabel(label), h.Style({ '--h': '18px' }), h.Attribute('viewBox', `-3 -1 ${digits.length * 27 + 2} 38`)],
    digits.map((on, i) => h.g([h.Attribute('transform', `translate(${i * 27},0) skewX(-6)`)], [
      ...Object.entries(SEG).map(([k, r]) => h.rect([h.Attribute('x', String(r[0])), h.Attribute('y', String(r[1])), h.Attribute('width', String(r[2])), h.Attribute('height', String(r[3])), h.Attribute('rx', '1.4'), h.Attribute('class', on.includes(k) ? 'on' : '')])),
    ])))
const dots = (h: H, n: number, of = 5) => h.span([h.Class('dots')], Array.from({ length: of }, (_, i) => h.i([h.Class(i < n ? 'on' : '')])))
const hotIf = (ctx: Ctx, ids: ReadonlyArray<Id>) => (ids.some((x) => ctx.hot.has(x)) ? ' lit' : '')
const focusOn = (ids: ReadonlyArray<Id>) => Message.Focused({ ids: [...ids] })
const pct = (w: number, span: number) => `${(100 * w) / span}%`
const msgNo = (model: Model, messageId: string | null): string => {
  if (!messageId) return ''
  const humans = model.chat.filter((e) => e.from === 'human')
  let i = humans.findIndex((e) => e.id === messageId)
  if (i < 0) {
    const at = model.chat.findIndex((e) => e.id === messageId)
    i = at < 0 ? -1 : model.chat.slice(0, at).filter((e) => e.from === 'human').length - 1
  }
  return i < 0 ? '' : `#${String(i + 1).padStart(2, '0')}`
}

// ── faces: comparison ──
const comparisonFull = (h: H, ctx: Ctx, d: ComparisonData) => {
  const order = d.rows
  const reference = new Map(equalWeightScores(ctx.state).map((score) => [score.entity, score.value]))
  const rows = [...order].sort((x, y) => x.label.localeCompare(y.label))
  return h.div([h.Class('face full')], [
    h.div([h.Class('wts')], d.weights.map((w) => h.div([], [
      h.span([h.Class('lg')], [`${w.label} `, h.b([], [`×${w.value.toFixed(1)}`])]),
      h.div([h.Class('hf'), h.Style({ '--c': 'var(--navy)', '--v': String((w.value - w.min) / (w.max - w.min || 1)) })], [
        h.span([h.Class('groove')]), h.span([h.Class('fcap')]),
        h.input([h.Type('range'), h.Min(String(w.min)), h.Max(String(w.max)), h.Step(String(w.step)), h.Value(String(w.value)), h.AriaLabel(w.label),
          h.Style({ position: 'absolute', inset: '0', width: '100%', margin: '0', opacity: '0' }),
          h.OnInput((v) => Message.SetAssumption({ assumption: w.assumption, value: Number(v) }))]),
      ]),
    ]))),
    h.div([h.Class('mhead')], [...['', d.optionNoun.toUpperCase(), ...d.criteria.map((c) => c.label)].map((x) => h.span([], [x])), h.span([h.Style({ 'text-align': 'right' })], ['SCORE · Δ'])]),
    h.div([h.Class('mrows'), h.Style({ height: `${order.length * 50 - 6}px` })], rows.map((r) => {
      const toPreview = previews(ctx.state, r.entity)
      const baseline = reference.get(r.entity)
      const delta = baseline === undefined ? '–' : new Intl.NumberFormat('de', { signDisplay: 'exceptZero' }).format(r.value - baseline)
      return h.keyed('button')(r.entity, [
        h.Class(`mrow${r.lead ? ' lead' : ''}${r.selected ? ' sel' : ''}${r.preview?.selected ? ' pre' : ''}${hotIf(ctx, [r.entity])}`),
        h.Style({ top: `${(r.rank - 1) * 50}px` }),
        h.OnClick(toPreview ? Message.OpenedScenario({ entity: r.entity }) : Message.Selected({ entity: r.entity })),
        h.OnFocus(focusOn([r.entity])),
        h.AriaPressed(String(r.selected)), h.AriaDescription(`${toPreview ? "Preview, " : ""}${r.label} ${r.value}, rank ${r.rank}, change ${delta}`),
      ], [
        h.span([h.Class('rk'), h.AriaHidden(true)], [String(r.rank)]),
        h.span([], [r.label, ...(r.preview ? [h.small([h.Class('pvtag')], [` PREVIEW ${r.preview.value}`])] : [])]),
        ...d.criteria.map((c) => dots(h, r.scores.find((s) => s.criterion === c.id)?.value ?? 0)),
        h.span([h.Class('score-reference')], [
          segments(h, r.digits, String(r.value)),
          h.span([h.Class('score-delta'), h.AriaHidden(true), h.Title('Punkte gegenüber Gleichgewichtung')], [delta]),
        ]),
      ])
    })),
    h.p([h.Class('sr'), h.Role('status')], [
      order.map((r) => {
        const baseline = reference.get(r.entity)
        return baseline === undefined ? r.label : r.label + ' ' +
          new Intl.NumberFormat('de', { signDisplay: 'exceptZero' }).format(r.value - baseline)
      }).join(', ') + ' Punkte gegenüber Gleichgewichtung',
    ]),
    previewBar(h, ctx, d),
  ])
}
// Once there is a plan for the selected option, choosing another option opens a preview instead of reselecting.
const hasPlan = (s: State) => s.accepted.project !== null || Object.values(s.atoms).some((a) => a._tag === 'task' && a.origin === 'draft')
const previews = (s: State, entity: Id) => hasPlan(s) && s.accepted.selected !== null && entity !== s.accepted.selected && openScenario(s) === undefined
// Deliberate "Preview <option>" control (a reply can never open a scenario; only this human control does).
const previewBar = (h: H, ctx: Ctx, d: ComparisonData) => {
  const sel = ctx.state.accepted.selected
  if (sel === null || openScenario(ctx.state) !== undefined) return h.empty
  return h.div([h.Class('pvbar')], [h.span([h.Class('lg')], ['PREVIEW']), ...d.rows.filter((r) => r.entity !== sel).map((r) =>
    h.button([h.Class('chip'), h.AriaLabel(`Preview ${r.label} beside ${labelOf(ctx.state, sel)}`), h.OnClick(Message.OpenedScenario({ entity: r.entity }))], [`${r.label} beside ${labelOf(ctx.state, sel)}`]))])
}
const comparisonCompact = (h: H, ctx: Ctx, d: ComparisonData) =>
  h.div([h.Class('face compact')], [h.div([h.Class('strip')], d.rows.map((r) => {
    const toPreview = previews(ctx.state, r.entity)
    return h.button([
      h.Class(`pill${r.selected ? ' sel' : ''}${hotIf(ctx, [r.entity])}`), h.AriaPressed(String(r.selected)),
      h.AriaLabel(`${toPreview ? 'Preview ' : ''}${r.label} ${r.value}`),
      h.OnClick(toPreview ? Message.OpenedScenario({ entity: r.entity }) : Message.Selected({ entity: r.entity })),
    ], [h.span([h.Class('rk'), h.AriaHidden(true)], [String(r.rank)]), r.label, segments(h, r.digits, String(r.value))])
  }))])

// ── faces: evidence ──
const claimCard = (h: H, ctx: Ctx, c: EvidenceData['pro'][number], cls: string) =>
  h.button([h.Class(`card ${cls}${hotIf(ctx, [c.id])}`), h.OnClick(focusOn([c.id, ...(c.contradicts ? [c.contradicts] : [])])), h.Title(`Source: ${c.source}`)], [c.text])
const evidenceFull = (h: H, ctx: Ctx, d: EvidenceData) =>
  h.div([h.Class('face full')], [
    // Only undisputed claims sit in AGAINST/FOR; with none, empty headers would read as labels for the conflict below.
    d.con.length + d.pro.length === 0 ? h.empty : h.div([h.Class('ev')], [
      h.div([], [h.h4([], ['AGAINST']), ...d.con.map((c) => claimCard(h, ctx, c, 'neg'))]),
      h.div([], [h.h4([], ['FOR']), ...d.pro.map((c) => claimCard(h, ctx, c, 'pos'))]),
    ]),
    ...d.conflicts.map((cf) => h.button([h.Class(`conf${hotIf(ctx, [cf.a.id, cf.b.id])}`), h.AriaLabel(`Conflict on ${cf.point}`), h.OnClick(focusOn([cf.a.id, cf.b.id]))], [
      h.span([h.Class('tag')], ['CONFLICT']),
      ...[cf.a, cf.b].map((c) => h.span([h.Class('card'), h.Title(`Source: ${c.source}`)], [h.small([], [(SOURCE_KIND[c.sourceKind] ?? c.sourceKind).toUpperCase()]), c.text])),
    ])),
    ...(d.proposed.length ? [h.div([h.Class('pfacts')], d.proposed.map((c) => h.div([h.Class('lg')], [`PROPOSED · ${c.text} · ${c.source}`])))] : []),
  ])
const evidenceCompact = (h: H, ctx: Ctx, d: EvidenceData) =>
  h.div([h.Class('face compact')], [h.button([h.Class(`plain proj${hotIf(ctx, d.conflicts.flatMap((c) => [c.a.id, c.b.id]))}`), h.OnClick(focusOn(d.conflicts.flatMap((c) => [c.a.id, c.b.id])))], [
    h.span([h.Class('evd')], [...d.con.map(() => h.i([])), ...d.conflicts.map(() => h.i([h.Class('c')]))]),
    `${d.subjectLabel}: ${d.con.length} risks · ${d.conflicts.length} conflict${d.conflicts.length === 1 ? '' : 's'}${d.conflicts[0] ? ` on ${d.conflicts[0].point}` : ''}`,
  ])])

// ── faces: timeline ──
const gantt = (h: H, ctx: Ctx, d: TimelineData, s: ScheduleData, opts: { readonly live: boolean; readonly label?: string; readonly ghosts?: ReadonlyArray<ProposalData> }) => {
  const span = d.spanWeeks
  const row = (b: BarData) => {
    const flex = opts.live && d.flexible?.task === b.task ? d.flexible : null
    const ghost = opts.ghosts?.find((p) => p.task === b.task && p.ghost && !p.accepted)
    return h.keyed('div')(b.task, [h.Class(`grow${hotIf(ctx, b.ids)}`)], [
      h.button([h.Class('gl plain'), h.OnClick(focusOn(b.ids))], [b.label]),
      h.span([h.Class(`bar2${b.flexible ? ' flex' : ''}${b.critical ? ' crit' : ''}${opts.live ? '' : ' pv'}`), h.Style({ left: pct(b.startWeek, span), width: pct(b.durationWeeks, span) }), h.Title(`${b.label}: weeks ${b.startWeek}–${b.endWeek}`)],
        flex ? [h.i([h.Class('handle')])] : []),
      ...(ghost?.ghost ? [h.span([h.Class('bar2 ghost'), h.Style({ left: pct(ghost.ghost.startWeek, span), width: pct(ghost.ghost.endWeek - ghost.ghost.startWeek, span) })])] : []),
      ...(flex ? [h.input([
        h.Class('shift'), h.AriaLabel(`${flex.label} in weeks`), h.Type('range'),
        h.AriaValuetext(`${flex.value >= 0 ? '+' : ''}${flex.value} weeks · ${flex.taskLabel} starts ${flex.startLabel} · go-live ${s.launch.label}`), h.Min(String(flex.min)), h.Max(String(flex.max)), h.Step(String(flex.step)), h.Value(String(flex.value)),
        // The thumb sits on the bar centre at every value: the input spans (max − min) weeks starting at the bar centre.
        h.Style({ left: `calc(${pct(flex.baseStartWeek + flex.min + flex.durationWeeks / 2, span)} - 8px)`, width: `calc(${pct(flex.max - flex.min, span)} + 16px)` }),
        h.OnInput((v) => Message.SetAssumption({ assumption: flex.assumption, value: Number(v) })),
      ])] : []),
    ])
  }
  const chart = h.div([h.Class(`gw${opts.live ? '' : ' gpv'}`)], [
    ...d.months.map((m) => h.span([h.Class('mo'), h.Style({ left: pct(m.week, span) })], [m.label])),
    ...s.bars.map(row),
    h.div([h.Class('grow')], [h.span([h.Class('gl')], ['Go-live']), h.span([h.Class(`ms${s.late ? ' late' : ''}`), h.Style({ left: pct(s.launch.week, span) })])]),
    h.div([h.Class('sem'), h.Style({ left: pct(s.deadline.week, span) })], [h.span([], [s.deadline.label])]),
  ])
  return opts.label ? h.div([h.Class('pvwrap')], [h.div([h.Class('pvlabel')], [opts.label]), chart]) : chart
}
const factRow = (h: H, f: FactData) =>
  h.div([h.Class('prop fact')], [
    h.div([], [f.text, h.small([], [`PROPOSED FACT · ${f.source.toUpperCase()}${f.supersedes ? ` · KEEPS ${f.supersedes.text.toUpperCase()}` : ''}`])]),
    h.span([h.Class('acts')], [
      h.button([h.Class('btn sm'), h.AriaLabel(`Reject fact ${f.text}`), h.OnClick(Message.RejectedFact({ fact: f.id }))], [h.span([], ['Reject'])]),
      h.button([h.Class('btn sm dark'), h.AriaLabel(`Accept fact ${f.text}`), h.OnClick(Message.AcceptedFact({ fact: f.id }))], [h.span([], ['Accept'])]),
    ]),
  ])
const deltaText = (p: ProposalData) =>
  [p.deltaWeeks !== null ? `${p.effect === 'duration' ? 'DURATION' : 'START'} ${p.deltaWeeks > 0 ? '+' : ''}${p.deltaWeeks} WKS` : null,
    p.launchDeltaDays !== null && p.launchIfToggled ? `${p.accepted ? 'WITHOUT IT' : 'IF ACCEPTED'}: GO-LIVE ${p.launchIfToggled.toUpperCase()}` : null].filter(Boolean).join(' · ')
const proposalRow = (h: H, model: Model, p: ProposalData, where: string) =>
  h.keyed('div')(p.decision, [h.Class(`prop${p.accepted ? ' ok' : ''}`)], [
    h.div([], [p.label, h.small([], [`${p.accepted ? 'ACCEPTED · APPLIED TO PLAN' : `PROPOSED${p.fromMessage ? ` IN ${msgNo(model, p.fromMessage) || 'REPLY'}` : ''}`} · ${deltaText(p)}`])]),
    h.button([h.Class(`btn sm${p.accepted ? '' : ' dark'}`), h.AriaLabel(`${p.accepted ? 'Withdraw' : 'Accept'} ${p.label}${where}`),
      h.OnClick(p.accepted ? Message.WithdrewDecision({ decision: p.decision }) : Message.AcceptedDecision({ decision: p.decision }))], [h.span([], [p.accepted ? 'Withdraw' : 'Accept'])]),
  ])
const timelineFull = (h: H, ctx: Ctx, d: TimelineData) => {
  const a = d.accepted
  if ('undefined' in a) return h.div([h.Class('face full')], [h.p([h.Class('lg')], [`NOT COMPUTED · ${a.undefined.toUpperCase()}`])])
  const pv = d.preview
  return h.div([h.Class('face full')], [
    gantt(h, ctx, d, a, { live: true, ghosts: d.proposals }),
    h.div([h.Class('gro')], [
      h.div([], [h.div([h.Class('lg')], [`GO-LIVE · ${d.subjectLabel.toUpperCase()}`]), h.div([h.Class('big')], [a.launch.label])]),
      ...(pv && !('undefined' in pv.schedule) ? [h.div([h.Class('pvd')], [h.div([h.Class('lg')], [`PREVIEW · ${pv.label.toUpperCase()}`]), h.div([h.Class('big')], [pv.schedule.launch.label])])] : []),
      h.span([h.Class(`mg${a.late ? ' late' : ''}`)], [`${a.marginText} · ${a.deadline.name}`.toUpperCase()]),
    ]),
    ...(pv ? ['undefined' in pv.schedule ? h.p([h.Class('lg')], [`PREVIEW · ${pv.label.toUpperCase()} · NOT COMPUTED`]) : gantt(h, ctx, d, pv.schedule, { live: false, label: `PREVIEW · ${pv.label.toUpperCase()} · ${pv.schedule.marginText.toUpperCase()}` })] : []),
    ...(d.proposals.length || d.proposedFacts.length ? [h.div([h.Class('props')], [...d.proposals.map((p) => proposalRow(h, ctx.model, p, '')), ...d.proposedFacts.map((f) => factRow(h, f))])] : []),
  ])
}
const timelineCompact = (h: H, d: TimelineData) =>
  h.div([h.Class('face compact')], [h.div([h.Class('plain proj')], 'undefined' in d.accepted ? ['Schedule not computed'] : [
    h.div([h.Class('ttl')], [`Go-live ${d.accepted.launch.label}`]), h.div([h.Class('meta')], [d.accepted.marginText]),
  ])])

// ── faces: decisions ──
// N2 · B3: node graph (semantics from the north-star decision map). Nodes focus their atoms (linked highlight);
// accept / withdraw stay explicit buttons below the graph, never a click on a node.
const graphNode = (h: H, ctx: Ctx, n: GraphNode) => {
  const shape = n.kind === 'input'
    ? h.circle([h.Attribute('cx', String(n.x)), h.Attribute('cy', String(n.y)), h.Attribute('r', '8'), h.Attribute('class', `dn ${n.tone}`)])
    : n.kind === 'proposal'
      ? h.rect([h.Attribute('x', String(n.x - 9)), h.Attribute('y', String(n.y - 9)), h.Attribute('width', '18'), h.Attribute('height', '18'), h.Attribute('rx', '3'), h.Attribute('class', `dn prop${n.on ? ' on' : ''}`)])
      : h.rect([h.Attribute('x', String(n.x - 10)), h.Attribute('y', String(n.y - 10)), h.Attribute('width', '20'), h.Attribute('height', '20'), h.Attribute('rx', '3'), h.Attribute('class', `dn ${n.kind}${n.late ? ' late' : ''}`)])
  const what = n.kind === 'proposal' ? (n.on ? 'Accepted proposal' : 'Proposal') : n.kind === 'input' ? 'Input' : 'Decided'
  return h.keyed('g')(n.key, [
    h.Attribute('class', `node${hotIf(ctx, n.ids)}`), h.Tabindex(0), h.Role('button'), h.AriaLabel(`${what}: ${n.full}`),
    h.OnClick(focusOn(n.ids)), h.OnFocus(focusOn(n.ids)),
  ], [h.title([], [n.full]), shape, h.text([h.Attribute('x', String(n.x)), h.Attribute('y', String(n.y + 22)), h.Attribute('text-anchor', 'middle')], [n.label])])
}
const decisionsFull = (h: H, ctx: Ctx, d: DecisionsData) => {
  const at = new Map(d.graph.nodes.map((n) => [n.key, n]))
  return h.div([h.Class('face full dm')], [
    h.svg([h.Attribute('viewBox', `0 0 360 ${d.graph.height}`), h.Attribute('preserveAspectRatio', 'xMidYMin meet'), h.Role('group'), h.AriaLabel('Decision map')], [
      ...d.graph.edges.map((e) => {
        const a = at.get(e.from)!, b = at.get(e.to)!
        return h.line([h.Attribute('x1', String(a.x)), h.Attribute('y1', String(a.y)), h.Attribute('x2', String(b.x)), h.Attribute('y2', String(b.y)), h.Attribute('class', `de${e.dashed ? ' dashed' : ''}`)])
      }),
      ...d.graph.nodes.map((n) => graphNode(h, ctx, n)),
    ]),
    ...(d.items.length ? [h.div([h.Class('props')], d.items.map((p) => proposalRow(h, ctx.model, p, ' on the decision map')))] : []),
    ...(d.proposedFacts.length ? [h.div([h.Class('props')], d.proposedFacts.map((f) => factRow(h, f)))] : []),
  ])
}
const decisionsCompact = (h: H, d: DecisionsData) =>
  h.div([h.Class('face compact')], [h.div([h.Class('plain proj')], [
    h.span([h.Class('evd')], d.items.map((p) => h.i([h.Class(p.accepted ? '' : 'o')]))),
    `${d.items.length} decisions · ${d.acceptedCount} of ${d.proposalCount} proposals accepted`,
  ])])

// ── faces: tasks ──
// One grid for all three lanes: every card keeps its place in the DOM (stable order) and only changes its column,
// so a keyboard move keeps focus on the moved card and a pointer drag needs no re-creation.
const kanban = (h: H, ctx: Ctx, cards: ReadonlyArray<CardData>, live: boolean) => {
  const drag = live ? ctx.model.ui.drag : null
  const dropTo = (status: CardData['status'], self?: Id) =>
    drag && drag !== self ? [h.AllowDrop(), h.OnDrop(Message.MovedTask({ task: drag, status }))] : []
  const col = (status: CardData['status']) => String(LANES.findIndex((l) => l.status === status) + 1)
  return h.div([h.Class(`kb lanes${live ? '' : ' pv'}${drag ? ' dragging' : ''}`)], [
    ...LANES.map((l) => h.div([h.Class(`kc${drag ? ' drop' : ''}`), h.AriaHidden(true), ...dropTo(l.status)])),
    ...LANES.map((l) => h.h4([h.Class('kh'), h.Style({ 'grid-column': col(l.status) }), ...dropTo(l.status)], [l.label, h.span([], [String(cards.filter((c) => c.status === l.status).length)])])),
    ...cards.map((t) => {
      const idx = LANES.findIndex((x) => x.status === t.status)
      const lane = LANES[idx]!
      return h.keyed('div')(t.id, [
        h.Class(`kcard${hotIf(ctx, [t.id])}${drag === t.id ? ' dragged' : ''}`), h.Style({ 'grid-column': col(t.status) }),
        h.Attribute('data-task', t.id), h.Attribute('data-status', t.status),
        ...(live ? [
          h.Tabindex(0), h.AriaLabel(`Task ${t.title}, ${lane.label}`), h.AriaDescription('Arrow left or right moves it between lanes'),
          h.Draggable(true), h.OnDragStart(Message.DraggedTask({ task: t.id })), h.OnDragEnd(Message.DraggedTask({ task: null })),
          ...dropTo(t.status, t.id),
          h.OnKeyDownPreventDefault((key) => {
            const to = key === 'ArrowRight' ? LANES[idx + 1] : key === 'ArrowLeft' ? LANES[idx - 1] : undefined
            return to ? Option.some(Message.MovedTask({ task: t.id, status: to.status })) : Option.none()
          }),
        ] : [h.AriaLabel(`Preview task ${t.title}, ${lane.label}`)]),
      ], [
        t.title,
        h.small([], [h.span([], [msgNo(ctx.model, t.fromMessage) || '··']), h.span([], [t.provenance === 'accepted' ? '— owner' : t.provenance.toUpperCase()])]),
      ])
    }),
  ])
}
const tasksFull = (h: H, ctx: Ctx, d: TasksData) =>
  h.div([h.Class('face full')], [
    ...(!d.adopted && draftedProject(ctx.state) !== null ? [h.div([h.Class('adopt')], [h.span([h.Class('lg')], [`DRAFT · ${d.total} TASKS FOR ${d.subjectLabel.toUpperCase()}`]), h.button([h.Class('btn sm dark'), h.OnClick(Message.AdoptedProject())], [h.span([], ['Adopt project'])])])] : []),
    kanban(h, ctx, d.cards, true),
    ...(d.preview ? [
      h.p([h.Class('preview')], [`PREVIEW · ${d.preview.subjectLabel} · ${d.subjectLabel} tasks unchanged`]),
      kanban(h, ctx, d.preview.cards, false),
    ] : []),
  ])
const tasksCompact = (h: H, d: TasksData) =>
  h.div([h.Class('face compact')], [h.div([h.Class('plain proj')], [h.div([h.Class('ttl')], [`${d.subjectLabel} · ${d.total} tasks`]), h.div([h.Class('meta')], [d.lanes.map((l) => `${l.cards.length} ${l.label}`).join(' · ')])])])

// ── faces: summary ──
const summaryFull = (h: H, ctx: Ctx, d: SummaryData) =>
  h.div([h.Class('face full sum')], [h.ul([], d.lines.map((l) => h.li([h.Class(`${l.preview ? 'pvline' : ''}${hotIf(ctx, l.ids)}`)], [
    h.span([h.Class('t')], [msgNo(ctx.model, l.from) || '··']), h.button([h.Class('plain'), h.OnClick(focusOn(l.ids))], [l.text]),
  ])))])
const summaryCompact = (h: H, d: SummaryData) =>
  h.div([h.Class('face compact')], [h.div([h.Class('plain proj')], [h.div([h.Class('lg')], [d.subjectLabel ? 'PROJECT' : 'SHORTLIST']), h.div([h.Class('ttl')], [d.subjectLabel ?? d.title]), h.div([h.Class('meta')], [d.meta])])])

const face = (h: H, ctx: Ctx, d: ViewData, compact: boolean) => h.keyed('div')(compact ? 'compact' : 'full', [h.Class('fc')], [faceOf(h, ctx, d, compact)])
const faceOf = (h: H, ctx: Ctx, d: ViewData, compact: boolean) => {
  switch (d.kind) {
    case 'comparison': return compact ? comparisonCompact(h, ctx, d) : comparisonFull(h, ctx, d)
    case 'evidence': return compact ? evidenceCompact(h, ctx, d) : evidenceFull(h, ctx, d)
    case 'timeline': return compact ? timelineCompact(h, d) : timelineFull(h, ctx, d)
    case 'decisions': return compact ? decisionsCompact(h, d) : decisionsFull(h, ctx, d)
    case 'tasks': return compact ? tasksCompact(h, d) : tasksFull(h, ctx, d)
    case 'summary': return compact ? summaryCompact(h, d) : summaryFull(h, ctx, d)
  }
}

// ── board panels ──
const whySheet = (h: H, ctx: Ctx, view: View) => {
  const w = why(ctx.state, view.id)
  const from = ctx.model.chat.find((e) => e.id === view.bornIn)
  const asked = from ? ctx.model.chat[ctx.model.chat.indexOf(from) - 1] : undefined
  return h.div([h.Class('why'), h.Role('region'), h.AriaLabel(`Why ${NAME[view.specimen]}`)], [
    h.span([h.Class('k')], ['ORIGIN']),
    h.span([], [`${msgNo(ctx.model, view.bornIn) || 'reply'} · `, ...(asked?.from === 'human' ? [h.q([], [asked.text])] : [view.bornIn])]),
    h.span([h.Class('k')], ['WHY SHOWN · HOST-COMPUTED']),
    ...w.shown.map((l) => h.div([h.Class('wl')], [l.text])),
    h.span([h.Class('k')], ['NOT SHOWN']),
    ...(w.notShown.length ? w.notShown.map((l) => h.div([h.Class('wl')], [l.text])) : [h.div([], ['Nothing of this kind is left out.'])]),
  ])
}
const panel = (h: H, ctx: Ctx, slot: Slot) => {
  const { view, compact } = slot
  const m = ctx.model
  const d = project(ctx.state, view)
  const flip = m.ui.why === view.id
  const lifting = m.ui.lifting === view.id
  const title = titleOf(ctx.state, view)
  return h.keyed('section')(view.id, [
    h.Class(`po on ${view.specimen}${flip ? ' flip' : ''}${lifting ? ' lift' : ''}`),
    h.Attribute('data-face', compact ? 'compact' : 'full'), h.Attribute('data-view', view.id), h.Attribute('data-specimen', view.specimen),
    h.Style({ '--c': COLOR[view.specimen] }), h.AriaLabel(title),
  ], [
    h.div([h.Class('poh')], [
      h.span([h.Class('dot')]),
      h.button([h.Class('nm plain'), h.AriaLabel(`${compact ? 'Expand' : 'Compact'} ${title}`), h.AriaExpanded(!compact), h.OnClick(Message.ToggledCompact({ view: view.id }))], [title.toUpperCase()]),
      h.span([h.Class('from')], [msgNo(m, view.bornIn) || '··']),
      h.button([h.Class('mini'), h.AriaLabel(`Why ${title}`), h.AriaPressed(String(flip)), h.OnClick(Message.ToggledWhy({ view: view.id }))], ['?']),
    ]),
    h.div([h.Class('pob'), ...(flip ? [h.Inert(true)] : [])], [face(h, ctx, d, compact)]),
    ...(flip ? [whySheet(h, ctx, view)] : []),
  ])
}
// The living summary has no view id, so its "?" sheet is a native disclosure (no model state); same rule: host lines only.
const memorySheet = (h: H, ctx: Ctx) => {
  const w = memoryWhy(ctx.state)
  return h.details([h.Class('mwhy')], [
    h.summary([h.Class('mini'), h.AriaLabel('Why Living summary')], ['?']),
    h.div([h.Class('why'), h.Role('region'), h.AriaLabel('Why Living summary')], [
      h.span([h.Class('k')], ['ORIGIN']), h.span([], ['Host memory · kept from accepted state and your own changes']),
      h.span([h.Class('k')], ['WHY SHOWN · HOST-COMPUTED']), ...w.shown.map((l) => h.div([h.Class('wl')], [l])),
      h.span([h.Class('k')], ['NOT SHOWN']),
      ...(w.notShown.length ? w.notShown.map((l) => h.div([h.Class('wl')], [l])) : [h.div([], ['Nothing of this kind is left out.'])]),
    ]),
  ])
}
// The host's living summary: memory, not a placed view; compact once a left view is full.
const memory = (h: H, ctx: Ctx, compact: boolean) => {
  const d = summary(ctx.state, null)
  return h.keyed('section')('memory', [h.Class('po on summary memory'), h.Attribute('data-face', compact ? 'compact' : 'full'), h.Style({ '--c': COLOR.summary }), h.AriaLabel('Living summary')], [
    h.div([h.Class('poh')], [h.span([h.Class('dot')]), h.span([h.Class('nm')], ['LIVING SUMMARY']), h.span([h.Class('from')], ['HOST'])]),
    h.div([h.Class('pob')], [face(h, ctx, d, compact)]),
    memorySheet(h, ctx),
  ])
}
const side = (h: H, ctx: Ctx, slots: ReadonlyArray<Slot>, dir: Side) => {
  const mine = slots.filter((s) => s.side === dir)
  const showMemory = dir === 'left' && (ctx.state.views.length > 0 || ctx.model.chat.some((e) => e.from === 'model'))
  return h.div([h.Class(`side ${dir}`)], [
    ...(showMemory ? [memory(h, ctx, mine.some((s) => !s.compact))] : []),
    ...mine.map((s) => panel(h, ctx, s)),
  ])
}

// ── chat ──
const prose = (h: H, ctx: Ctx, text: string) =>
  text.split('\n\n').map((para) => h.p([], linkify(ctx.state, para).map((seg) => typeof seg === 'string' ? seg
    : h.button([h.Class(`ent plain${hotIf(ctx, seg.ids)}`), h.OnClick(focusOn(seg.ids)), h.OnMouseEnter(focusOn(seg.ids))], [seg.text]))))
const inline = (h: H, ctx: Ctx, viewId: Id) => {
  const view = ctx.state.views.find((v) => v.id === viewId)
  if (!view) return h.div([h.Class('slip token gone')], [h.span([h.Class('tk')], ['View no longer on the board'])])
  const where = sideOf(view.specimen)
  if (ctx.model.ui.lifting === viewId && !ctx.model.ui.reducedMotion) {
    // Keyed so this element is inserted fresh when the lift starts: its Mount measures both rects and flies the panel.
    return h.keyed('div')(`lift-${viewId}`, [h.Class('slip lifting'), h.OnMount(LiftToBoard({ view: viewId }))], [
      h.div([h.Class('sh')], [h.b([], [NAME[view.specimen].toUpperCase()]), `LIFTING · ${where.toUpperCase()}`]),
      h.div([h.Class('scan')]),
      h.div([h.Class('pv'), h.Inert(true)], [face(h, ctx, project(ctx.state, view), false)]),
    ])
  }
  return h.keyed('button')(`token-${viewId}`, [h.Class('slip token'), h.OnClick(focusOn(view.refs.slice(0, 1)))], [
    h.span([h.Class('tk')], [h.i([h.Style({ background: COLOR[view.specimen] })]), `↗ ${NAME[view.specimen].toUpperCase()}`, h.small([], [`ON THE BOARD · ${where.toUpperCase()}`])]),
  ])
}
const packetLines = (p: NonNullable<ChatEntry['packet']>): string[] => {
  const b = p.board
  return b
    ? [`Board revision ${b.revision} · ${b.atoms.length} facts${b.omitted.length ? ` (${b.omitted.length} omitted)` : ''} · ${b.views.length} views`,
      ...(b.recentHuman.length ? [`Your changes: ${b.recentHuman.join(' · ')}`] : []),
      `Selected: ${b.accepted.selected ?? 'none'}${b.scenario ? ` · preview ${b.scenario.label}` : ''}`, `Focus: ${b.focus.join(', ') || 'none'}`]
    : ['Board context off: no facts, ids, changes or derived values were sent.']
}
const packetView = (h: H, e: ChatEntry) => {
  const p = e.packet
  if (!p) return h.empty
  const lines = packetLines(p)
  return h.details([h.Class('saw')], [
    h.summary([], ['What the model saw']),
    h.div([h.Class('lg')], [`QUESTION · ${p.question}`]),
    ...lines.map((l) => h.div([], [l])),
    ...(p.recent.length ? [h.div([h.Class('lg')], [`RECENT CHAT · ${p.recent.length} LINES`])] : []),
  ])
}
const entry = (h: H, ctx: Ctx, e: ChatEntry, humanNo: number) => {
  if (e.from === 'human') {
    const chips = netChips(e.packet?.board?.recentHuman ?? [])
    return h.keyed('div')(e.id, [h.Class('turn u'), h.Id(`turn-${e.id}`), h.Tabindex(-1)], [
      h.div([h.Class('gut')], [h.span([h.Class('no')], [`#${String(humanNo).padStart(2, '0')}`])]),
      h.div([h.Class('uwrap')], [h.div([h.Class('uctx')], chips.map((x) => h.span([], [x]))), h.div([h.Class('ub')], [e.text]), packetView(h, e)]),
    ])
  }
  if (e.failure !== undefined || (e.from === 'system' && e.outcome === 'rejected')) return failed(h, ctx, e)
  if (e.outcome === 'rejected') return refused(h, ctx, e)
  if (e.from === 'system' || e.outcome === 'dropped') {
    const text = e.outcome === 'dropped' ? 'Cancelled · nothing reached the board' : e.text
    return h.keyed('div')(e.id, [h.Class('turn sys'), h.Role('status')], [h.div([h.Class('gut')]), h.div([h.Class('sysline')], [text])])
  }
  return h.keyed('div')(e.id, [h.Class('turn a')], [
    h.div([h.Class('gut')], [h.span([h.Class('mk')])]),
    h.div([h.Class('body')], [...prose(h, ctx, e.text), ...e.views.map((v) => inline(h, ctx, v))]),
  ])
}
// ── live-call states (host copy from src/project/live.ts; the board is never touched by these entries) ──
const note = (h: H, e: ChatEntry, cls: string, label: ReadonlyArray<string>, body: ReadonlyArray<ReturnType<H['div']>>) =>
  h.keyed('div')(e.id, [h.Class(`turn note ${cls}`), h.Role('status')], [
    h.div([h.Class('gut')], [h.span([h.Class('mk off')])]),
    h.div([h.Class('body')], [h.div([h.Class('nt')], [
      h.div([h.Class('nh')], label.map((x, i) => (i === 0 ? h.b([], [x]) : h.span([], [x])))),
      ...body,
    ])]),
  ])
// The human entry this reply answered (what the model saw), found by position: the nearest human line before it.
const askedBy = (m: Model, e: ChatEntry): ChatEntry | undefined => {
  const before = m.chat.slice(0, Math.max(m.chat.indexOf(e), 0))
  return [...before].reverse().find((x) => x.from === 'human')
}
const refused = (h: H, ctx: Ctx, e: ChatEntry) => {
  const r = refusal(e.rejection)
  const asked = askedBy(ctx.model, e)
  return note(h, e, 'refused', ['NOT APPLIED', `CHECK · ${r.name.toUpperCase()}`], [
    h.p([], [`The model's reply was not applied. ${r.plain}`]),
    h.p([h.Class('nd')], ['Board unchanged']),
    // A version/identity refusal can simply be asked again against the board as it is now (newest entry only).
    ...(r.check === 'stale' && ctx.model.chat.at(-1) === e && ctx.model.pending === null && ctx.model.ui.retry !== null
      ? [h.div([h.Class('nact')], [h.button([h.Class('btn sm dark'), h.OnClick(Message.Retried())], [h.span([], ['Ask again'])])])]
      : []),
    // Technical detail and the raw reply only inside the disclosure, in a capped frame that scrolls on its own, so the
    // plain outcome above stays in view when it opens.
    h.details([h.Class('saw raw')], [
      h.summary([], ['What the model saw']),
      h.div([h.Class('sawbody')], [
        h.div([h.Class('lg')], [`REFUSED AT · ${(r.check ?? 'host check').toUpperCase()}`]),
        ...(r.detail ? [h.div([h.Class('detail')], [`Detail: ${r.detail}`])] : []),
        h.div([h.Class('lg')], ['REPLY AS RECEIVED']),
        h.pre([h.Class('rawtext'), h.Tabindex(0), h.AriaLabel('Reply as received')], [e.raw ?? '(not recorded)']),
        ...(asked?.packet ? [h.div([h.Class('lg')], [`QUESTION · ${asked.packet.question}`]), ...packetLines(asked.packet).map((l) => h.div([], [l]))] : []),
      ]),
    ]),
  ])
}
const failed = (h: H, ctx: Ctx, e: ChatEntry) => {
  const f = failure(e.failure ?? 'unavailable', e.rejection)
  const m = ctx.model
  const last = m.chat.at(-1) === e
  const offer = last && m.pending === null && m.ui.retry !== null
  return note(h, e, f.kind === 'budget' ? 'budget' : 'failed', [f.title.toUpperCase(), 'BOARD UNCHANGED'], [
    h.p([], [f.plain]),
    ...(f.detail ? [h.p([h.Class('nd')], [f.detail])] : []),
    ...(offer ? [h.div([h.Class('nact')], [h.button([h.Class('btn sm dark'), h.OnClick(Message.Retried())], [h.span([], ['Retry'])])])] : []),
  ])
}
const waiting = (h: H, m: Model, ticket: NonNullable<Model['pending']>) => {
  const slow = showElapsed(m.ui.elapsed)
  return h.keyed('div')(`pending-${ticket.requestId}`, [h.Class('turn a'), h.AriaBusy(true)], [
    h.div([h.Class('gut')], [h.span([h.Class('mk live')])]),
    h.div([h.Class('body')], [h.div([h.Class(`slip wait${slow ? ' slow' : ''}`)], [
      h.div([h.Class('sh')], [
        h.b([], ['THINKING']),
        h.span([h.Class('prov')], [m.ui.provider.toUpperCase()]),
        ...(slow ? [h.span([h.Class('el'), h.Role('timer'), h.AriaLabel(`Waiting ${m.ui.elapsed} seconds`)], [elapsedText(m.ui.elapsed)])] : []),
        h.button([h.Type('button'), h.Class('cancel plain'), h.AriaLabel('Cancel question'), h.OnMount(FocusOnMount()), h.OnClick(Message.Cancelled())], ['Cancel']),
      ]),
      h.div([h.Class('scan')]),
      ...(slow ? [h.p([h.Class('slowline')], ['Still waiting for the reply. The board stays as it is until a reply passes the host checks.'])] : []),
    ])]),
  ])
}
const thread = (h: H, ctx: Ctx) => {
  const m = ctx.model
  if (m.chat.length === 0 && !m.pending) {
    return [h.div([h.Class('hello')], [h.span([h.Class('mk')]), h.h2([], ['What are we working on?']), h.p([], ['Ask a question below, or pick a suggestion.'])])]
  }
  let n = 0
  const out = m.chat.map((e) => entry(h, ctx, e, e.from === 'human' ? ++n : n))
  if (m.pending) out.push(waiting(h, m, m.pending))
  return out
}
// Your changes since the last question (what the next packet will carry as recent human events).
/** Display only (the packet keeps the full log under "What the model saw"): one chip per subject, its latest state, at most 3. */
const netChips = (lines: ReadonlyArray<string>): string[] => {
  const latest = new Map<string, string>()
  for (const l of lines) {
    const key = l.replace(/^(Undo: )?(Accepted|Withdrawn|Rejected|Selected|Moved|Done|Adopted|Discarded)[^:]*: /i, '').replace(/ [+-]?\d+(\.\d+)? ?\w*$/, '')
    latest.delete(key); latest.set(key, l)
  }
  return [...latest.values()].slice(-3)
}
const recentHumanLines = (m: Model): string[] => {
  const last = [...m.chat].reverse().find((e) => e.from === 'human' && e.packet?.board)
  const since = last?.packet?.board?.revision ?? 0
  return m.state.events.slice(since).filter((e) => e.actor === 'human' && e.type !== 'focus' && e.type !== 'view-compacted' && e.type !== 'undo')
    .slice(-4).map(eventLine).filter((x) => x.length > 0)
}

const dock = (h: H, ctx: Ctx) => {
  const m = ctx.model, s = ctx.state
  const lastModel = [...m.chat].reverse().find((e) => e.from === 'model')
  const sugs = m.pending ? [] : (lastModel?.suggestions ?? (m.chat.length === 0 ? ['What are our options?'] : []))
  const changes = s.sharing ? recentHumanLines(m) : []
  // A question that ended in this session (reply, refusal, failure or cancel) keys the field; after a reload it is null,
  // so a restored conversation never pulls focus into the composer.
  const settled = m.pending === null ? m.ui.settled : null
  return h.div([h.Class('dock')], [h.div([h.Class('in')], [
    ...(sugs.length ? [h.div([h.Class('sugs')], sugs.map((t) => h.button([h.Class('sug'), h.OnClick(Message.PickedSuggestion({ text: t }))], [t])))] : []),
    h.form([h.Class('composer'), h.OnSubmit(Message.Sent())], [
      h.div([h.Class('ctx')], changes.length ? [h.span([h.Class('lab')], ['NEXT']), ...changes.map((x) => h.span([h.Class('cx')], [x]))] : []),
      // When a pending question ends the field is re-created (new key) and takes focus back only if focus was lost
      // with the removed Cancel button; focus the user moved elsewhere stays where it is.
      h.keyed('input')(settled ? `q-after-${settled}` : 'q', [
        h.AriaLabel('Question'), h.Placeholder('Ask, or point at something on the board'), h.Value(m.draft), h.Disabled(m.pending !== null),
        h.OnInput((text) => Message.ChangedDraft({ text })), ...(settled ? [h.OnMount(FocusIfLost())] : []),
      ]),
      h.div([h.Class('crow')], [
        h.button([h.Type('button'), h.Class('chip'), h.AriaPressed(String(s.sharing)), h.OnClick(Message.ToggledSharing())], [h.i([h.Class('d')]), s.sharing ? 'Board context' : 'Board context off']),
        h.button([h.Type('button'), h.Class('chip'), h.AriaLabel('Undo last change'), h.OnClick(Message.Undo())], ['↶ Undo']),
        h.span([h.Class('sp')]),
        m.pending
          ? h.button([h.Type('button'), h.Class('send stop'), h.AriaLabel('Stop'), h.OnClick(Message.Cancelled())], ['■'])
          : h.button([h.Type('submit'), h.Class(`send${m.draft.trim() ? ' ready' : ''}`), h.AriaLabel('Send')], ['↑']),
      ]),
    ]),
    h.div([h.Class('foot')], [
      h.div([h.Class('fine'), h.Role('status')], [m.ui.notice || 'Local demo · fictional data']),
      h.span([h.Class('prov'), h.AriaLabel(`Provider ${m.ui.provider}`), h.Title('Who answers questions in this session')], [h.i([]), m.ui.provider]),
    ]),
  ])])
}
const scenarioBar = (h: H, s: State) => {
  const sc = openScenario(s)
  if (!sc) return h.empty
  const accepted = s.accepted.selected ? labelOf(s, s.accepted.selected) : 'nothing selected'
  return h.div([h.Class('scbar'), h.Role('status')], [
    h.span([h.Class('lg')], ['PREVIEW']), h.span([], [`${sc.label} beside accepted ${accepted} — accepted dates and tasks unchanged`]),
    h.button([h.Class('btn sm'), h.OnClick(Message.DiscardedScenario())], [h.span([], ['Discard'])]),
    h.button([h.Class('btn sm dark'), h.OnClick(Message.AdoptedScenario())], [h.span([], [`Adopt ${sc.label}`])]),
  ])
}
// Polite live region: the latest placement, read from the store (so the reduced-motion path announces without travel).
const announce = (h: H, ctx: Ctx) => {
  const e = [...ctx.state.events].reverse().find((x) => x.type === 'view-placed' || x.type === 'view-updated')
  const v = e ? ctx.state.views.find((x) => e.subjects.includes(x.id)) : undefined
  return h.div([h.Class('sr announce'), h.AriaLive('polite'), h.Role('status')], v ? [`${NAME[v.specimen]} ${e!.type === 'view-placed' ? 'placed' : 'updated'} on the board, ${sideOf(v.specimen)}`] : [])
}

// Chat-header state as a dot matrix (north-star treatment); the word is the accessible name.
const lcd = (h: H, word: 'READY' | 'THINK') => {
  const lit = litDots(word)
  const r = (PITCH * 0.38).toFixed(2)
  return h.span([h.Class(`lcd ${word.toLowerCase()}`), h.Role('img'), h.AriaLabel(word === 'THINK' ? 'Thinking' : 'Ready')], [
    h.svg([h.Attribute('viewBox', `0 0 ${COLS * PITCH} ${ROWS * PITCH}`), h.Attribute('width', String(COLS * PITCH * 2)), h.Attribute('height', String(ROWS * PITCH * 2)), h.AriaHidden(true)],
      Array.from({ length: COLS * ROWS }, (_, i) => {
        const x = i % COLS, y = Math.floor(i / COLS)
        return h.circle([h.Attribute('cx', String(x * PITCH + PITCH / 2)), h.Attribute('cy', String(y * PITCH + PITCH / 2)), h.Attribute('r', r), h.Attribute('fill', lit.has(`${x},${y}`) ? ON[word]! : OFF)])
      })),
  ])
}
export function view(model: Model, h: H): Document {
  const state = model.state
  const ctx: Ctx = { state, model, hot: related(state, model.ui.focus) }
  const slots = layout(state, model.ui.compact)
  const present = new Set(state.views.map((v) => v.specimen))
  const steps: ReadonlyArray<readonly [string, string]> = [['comparison', 'OPTIONS'], ['evidence', 'EVIDENCE'], ['timeline', 'TIMING'], ['decisions', 'RECOVERY'], ['tasks', 'PROJECT']]
  const title = summary(state, null).title
  return {
    title: 'Teenage Wasteboard · Blackboard',
    lang: 'en',
    body: h.div([], [
      h.header([h.Class('bar')], [
        h.h1([], [h.b([], ['PANEL 01']), ' / TEENAGE WASTEBOARD']),
        h.span([h.Class('ladder')], steps.map(([sp, label]) => h.span([h.Class(present.has(sp as View['specimen']) ? 'on' : '')], [h.i([]), label]))),
        h.div([h.Class('ctl')], [h.button([h.Class('btn sm'), h.OnClick(Message.Reset())], [h.span([], ['Start over'])])]),
      ]),
      h.nav([h.AriaLabel('Workspace')], [h.div([h.Class('tabs'), h.Role('tablist')], (['chat', 'board'] as const).map((t) =>
        h.button([h.Role('tab'), h.AriaSelected(model.ui.tab === t), h.OnClick(Message.SwitchedTab({ tab: t }))], [t === 'chat' ? 'Chat' : `Board · ${state.views.length}`])))]),
      h.main([h.Attribute('data-tab', model.ui.tab)], [
        h.section([h.Class('chat')], [h.div([h.Class('screen')], [
          h.div([h.Class('shdr')], [
            lcd(h, model.pending ? 'THINK' : 'READY'),
            h.span([h.Class('ttl')], [model.chat.length ? title : 'New conversation']),
            h.span([h.Class('onboard')], [h.span([h.Class('pips')], slots.map((s) => h.i([h.Style({ background: COLOR[s.view.specimen] })]))), `${slots.length} ON BOARD`]),
          ]),
          scenarioBar(h, state),
          h.div([h.Class('scroll')], [h.div([h.Class('thread')], thread(h, ctx))]),
          dock(h, ctx),
        ])]),
        h.div([h.Class('board')], [side(h, ctx, slots, 'left'), side(h, ctx, slots, 'right')]),
        announce(h, ctx),
      ]),
    ]),
  }
}

// The Workspace host. It owns the journal (the one authoritative record) and nothing else that matters: every module
// is a controlled view of data derived from it. It decides every request — by the experience's mandates, the engine's
// checks and the proposal validator — and leaves a receipt. It issues the Ask command and persists the journal.
// Layout ("Surround"): the conversation in the centre, what is established on the left, instruments on the right. A figure
// starts in the answer that brought it and moves aside from there; it is one figure with one state throughout.
import { slotContent } from './slot.ts'
import { Schema } from 'effect'
import { Command, UiSchema, type View } from 'effect/ui'
import { Html, HtmlSubscription } from 'effect/ui/html'
import { Activity } from '../modules/activity/Activity.ts'
import { Comparison } from '../modules/comparison/Comparison.ts'
import { Composer } from '../modules/conversation/Composer.ts'
import type { FigureLink } from '../modules/conversation/schema.ts'
import { Turn } from '../modules/conversation/Turn.ts'
import { Plan } from '../modules/plan/Plan.ts'
import { Decisions } from '../modules/decisions/Decisions.ts'
import { Evidence } from '../modules/evidence/Evidence.ts'
import { Summary } from '../modules/summary/Summary.ts'
import { Tasks } from '../modules/tasks/Tasks.ts'
import { Timeline } from '../modules/timeline/Timeline.ts'
import * as B from '../bridge/engine.ts'
import * as A from './actions.ts'
import { Ask, AskResult } from './Ask.ts'
import { CATALOGUE } from './catalogue.ts'
import { derive } from './derive.ts'
import { comparison, type ComparisonFigure, current, type Figure, isShown } from './figures.ts'
import { EXPERIENCES, experienceById } from './experiences.ts'
import { Entry, HumanDecision, KeptDecision, LayoutOp, ModuleId, Place, type Region } from './journal.ts'
import { GoTo, Refocus, transitionName } from './motion.ts'
import { BESIDE_FROM } from './place.ts'
import * as P from './props.ts'
import { Erase, Save, saveNotice, SaveResult, SaveStatus } from './store.ts'
import type { Instance } from './validate.ts'

export const WorkspaceProps = Schema.Struct({
  experience: Schema.String,
  initial: Schema.Array(Entry),
  decisions: Schema.optional(Schema.Array(KeptDecision)),
  conversation: Schema.optional(Schema.Number),
  notice: Schema.String,
  assistantLabel: Schema.String,
})

export const WorkspaceMessage = UiSchema.TaggedEnum({
  RequestedSend: { question: Schema.String, excluded: Schema.Array(Schema.String) },
  RequestedCancel: {},
  ChangedExcluded: { excluded: Schema.Array(Schema.String) },
  RequestedRetry: { question: Schema.String },
  RequestedProposal: { id: Schema.String, accept: Schema.Boolean },
  RequestedProposals: { ids: Schema.Array(Schema.String) },
  Received: { result: AskResult },
  /** `figure`: the comparison or timeline it was made in; the guided examples have one board and name none. */
  Decided: { by: ModuleId, decision: HumanDecision, figure: Schema.optionalKey(Schema.String) },
  /** A rating cell pressed in an open session's comparison: engine ids, mapped to the frame here. */
  Rated: { figure: Schema.String, entity: Schema.String, criterion: Schema.String, value: Schema.Number },
  Removed: { figure: Schema.String, entity: Schema.String },
  /** A step of a plan as it should be afterwards. */
  PlanEdited: { figure: Schema.String, step: Schema.String, days: Schema.Number, gapBefore: Schema.Number },
  KeptPlan: { figure: Schema.String },
  AskedToUpdatePlan: { figure: Schema.String },
  Reverted: { event: Schema.String },
  ChangedLayout: { op: LayoutOp },
  /** A figure moved or pinned by hand. */
  /** `focus`: the controls that should have the focus afterwards, the first that exists. */
  Placed: { figure: Schema.String, place: Schema.Union([Place, Schema.Literal('back')]), focus: Schema.Array(Schema.String) },
  /** A look at one figure in full: this view's own state, not the record's. */
  Expanded: { figure: Schema.NullOr(Schema.String) },
  ClickedLink: { figure: Schema.String },
  ChangedWidth: { wide: Schema.Boolean },
  Settled: {},
  Pinned: { figure: Schema.String, pinned: Schema.Boolean },
  PickedSubject: { instance: Schema.String, subject: Schema.String },
  PickedAdd: { module: Schema.String },
  ClickedAdd: {},
  ClickedReset: {},
  /** `nothing` keeps the conversation; `conversation` keeps the decisions made in it. */
  ConfirmedReset: { erase: Erase },
  Saved: { result: SaveResult },
  FailedModule: { instance: Schema.String },
})
type Msg = typeof WorkspaceMessage.Type
/** Where a figure is drawn: in its answer, beside the conversation, or alone in the large view. */
type Where = 'inline' | 'beside' | 'expanded'

/** Room beside the conversation? The tests have no window. */
const isWide = () => globalThis.window?.matchMedia?.(`(min-width: ${BESIDE_FROM}px)`).matches ?? true

export const Workspace = Html.component({
  name: 'Workspace',
  props: WorkspaceProps,
  model: Schema.Struct({
    journal: Schema.Array(Entry),
    /** Every decision made, as the store last returned it: past conversations included. */
    decisions: Schema.Array(KeptDecision),
    conversation: Schema.Number,
    saving: SaveStatus,
    /** Presentation only (not journaled): which option each evidence instance inspects. */
    subjects: Schema.Record(Schema.String, Schema.String),
    adding: Schema.String,
    confirmReset: Schema.Boolean,
    failed: Schema.Array(Schema.String),
    /** What the composer leaves out of the next question, so that asking again leaves out the same. */
    excluded: Schema.Array(Schema.String),
    wide: Schema.Boolean,
    expanded: Schema.NullOr(Schema.String),
    /** The last movement in words, for people who don't see it. */
    moved: Schema.String,
  }),
  message: WorkspaceMessage,
}).make({
  init: ({ props }) => ({ journal: props.initial, decisions: props.decisions ?? [], conversation: props.conversation ?? 1, saving: 'saved' as const, subjects: {}, adding: '', confirmReset: false, failed: [], excluded: [], wide: isWide(), expanded: null, moved: '' }),
  subscriptions: () => [HtmlSubscription.onMediaQuery(`(min-width: ${BESIDE_FROM}px)`, (wide) => WorkspaceMessage.ChangedWidth({ wide }))],
  update: ($, msg) => {
    const x = experienceById($.props.experience)
    const j = $.model.journal
    const write = (r: Omit<Parameters<typeof Save.make>[0], 'experience'>) =>
      Save.make({ experience: x.id, ...r }).pipe(Command.map((result) => WorkspaceMessage.Saved({ result })))
    const save = (next: ReadonlyArray<Entry>) => write({ journal: next, decisions: $.model.decisions, conversation: $.model.conversation, erase: 'nothing' })
    const commit = (next: ReadonlyArray<Entry>) => (next === j ? $.model : $.evolve({ journal: () => next }).run(save(next)))
    const pending = () => derive(x, j).pending
    /** Commit a change that may move a figure: carried by a transition, said in words, focus kept on its control. */
    const moving = (next: ReadonlyArray<Entry>, focus: ReadonlyArray<string>, patch: { readonly expanded?: string | null } = {}) => {
      const was = derive(x, j).figures, now = derive(x, next).figures
      const told = now.filter((f) => was.some((v) => v.id === f.id && v.place !== f.place)).map((f) => P.movedText(f, $.model.wide)).join(' ')
      const t = $.evolve({ journal: () => next, ...(told ? { moved: () => told } : {}), ...('expanded' in patch ? { expanded: () => patch.expanded ?? null } : {}) })
      const s = next === j ? t : t.run(save(next))
      const f = focus.length ? s.run(Refocus.make({ keys: [...focus] }).pipe(Command.map(() => WorkspaceMessage.Settled()))) : s
      return f.viewTransition(['figure'])
    }
    const sendQuestion = (question: string, excluded: ReadonlyArray<string>) => {
      const a = A.send(x, j, question, excluded, $.model.wide ? A.WIDE : 0)
      return a ? moving(a.journal, []).run(Ask.make({ request: a.request }).pipe(Command.map((result) => WorkspaceMessage.Received({ result })))) : $.model
    }
    switch (msg._tag) {
      case 'RequestedSend': return sendQuestion(msg.question, msg.excluded)
      case 'RequestedRetry': {
        const live = new Set(P.pendingEvents(derive(x, j)).map((e) => e.id))
        return sendQuestion(msg.question, $.model.excluded.filter((id) => x.kind !== 'open' || live.has(id)))
      }
      case 'ChangedExcluded': return $.evolve({ excluded: () => msg.excluded })
      case 'RequestedCancel': {
        const p = pending()
        if (!p) return $.model
        const next = [...j, A.cancelled(j, p.requestId)]
        return $.evolve({ journal: () => next }).run(save(next)).run(Command.interrupt(Ask))
      }
      case 'Received': {
        const r = msg.result
        const next = r.ok ? A.receive(x, j, r.requestId, r.raw) : [...j, A.failed(j, r.requestId, r.failure, r.message)]
        return moving(next, [])
      }
      case 'RequestedProposal': {
        // A board proposal (a decision or fact the assistant minted) is decided like any human decision, through the
        // conversation's `accept` right; the engine still checks it.
        const kind = x.kind === 'open' ? undefined : derive(x, j).state.atoms[msg.id]?._tag
        if (kind === 'decision') return msg.accept ? commit([...j, A.human(j, 'conversation', { kind: 'decision', decision: msg.id, accept: true })]) : $.model
        if (kind === 'claim' || kind === 'quantity') return commit([...j, A.human(j, 'conversation', { kind: 'fact', fact: msg.id, accept: msg.accept })])
        const e = msg.accept ? A.acceptProposal(x, j, msg.id) : A.dismissed(j, msg.id)
        return e ? moving([...j, e], []) : $.model
      }
      case 'RequestedProposals':
        return moving(A.applyAll(j, msg.ids.map((id) => (jj: ReadonlyArray<Entry>) => A.acceptProposal(x, jj, id))), [])
      case 'Decided':
        return commit([...j, A.human(j, msg.by, msg.decision, 'user', msg.figure)])
      case 'Rated': {
        const f = comparison(derive(x, j).figures, msg.figure)
        if (!f) return $.model
        const crit = B.comparisonData(f.state).criteria.find((c) => c.id === msg.criterion)?.label
        const o = f.frame.options.find((v) => v.label === B.labelOf(f.state, msg.entity))
        const c = f.frame.criteria.find((v) => v.label.toUpperCase() === crit)
        return o && c ? commit([...j, A.human(j, 'comparison', { kind: 'rate', option: o.key, criterion: c.key, value: msg.value, basis: 'you' }, 'user', f.id)]) : $.model
      }
      case 'Removed': {
        const f = comparison(derive(x, j).figures, msg.figure)
        const o = f?.frame.options.find((v) => v.label === B.labelOf(f.state, msg.entity))
        return f && o ? commit([...j, A.drop(j, f.id, o.key)]) : $.model
      }
      case 'Placed': return moving(A.movedByHand(x, j, msg.figure, msg.place), msg.focus, { expanded: null })
      case 'Expanded': return moving(j, [`${msg.figure ?? $.model.expanded}:expand`, `${$.model.expanded}:link`], { expanded: msg.figure })
      case 'ClickedLink': {
        const f = derive(x, j).figures.find((v) => v.id === msg.figure)
        if (!f) return $.model
        return f.place === 'dormant' || f.place === 'removed' ? moving(A.movedByHand(x, j, f.id, 'back'), [`${f.id}:link`, `${f.id}:title`])
          : $.model.expanded === f.id ? $.model
            : $.run(GoTo.make({ figure: f.id }).pipe(Command.map(() => WorkspaceMessage.Settled())))
      }
      case 'ChangedWidth': return $.evolve({ wide: () => msg.wide })
      case 'Settled': return $.model
      case 'Pinned': return commit([...j, A.pin(j, msg.figure, msg.pinned)])
      case 'PlanEdited': return commit([...j, A.planEdit(j, msg.figure, msg.step, msg.days, msg.gapBefore)])
      case 'KeptPlan': {
        const e = A.keepPlan(x, j, msg.figure)
        return e ? commit([...j, e]) : $.model
      }
      case 'AskedToUpdatePlan': {
        const q = A.updateQuestion(x, j, msg.figure)
        return q ? sendQuestion(q, []) : $.model
      }
      case 'Reverted': {
        const e = A.revertEntry(x, j, msg.event)
        return e ? commit([...j, e]) : $.model
      }
      case 'ChangedLayout': {
        const d = derive(x, j)
        let next: ReadonlyArray<Entry> = j
        // Closing the conversation while it waits cancels the request: the answer would have nowhere to land.
        const closingConversation = msg.op.op === 'unmount' && d.instances.find((i) => i.id === (msg.op as { instance: string }).instance)?.module === 'conversation'
        if (closingConversation && d.pending) next = [...next, A.cancelled(next, d.pending.requestId)]
        next = [...next, A.layout(next, msg.op)]
        const t = $.evolve({ journal: () => next }).run(save(next))
        return closingConversation && d.pending ? t.run(Command.interrupt(Ask)) : t
      }
      case 'PickedSubject':
        return $.evolve({ subjects: (s) => ({ ...s, [msg.instance]: msg.subject }) })
      case 'PickedAdd':
        return $.evolve({ adding: () => msg.module })
      case 'ClickedAdd': {
        const m = $.model.adding as ModuleId
        if (!x.modules.includes(m)) return $.model
        const region = CATALOGUE[m].regions[0]!
        return $.evolve({ adding: () => '', journal: () => [...j, A.layout(j, { op: 'mount', module: m, mode: 'full', region })] }).run(save([...j, A.layout(j, { op: 'mount', module: m, mode: 'full', region })]))
      }
      case 'ClickedReset':
        return $.evolve({ confirmReset: () => true })
      case 'ConfirmedReset': {
        if (msg.erase === 'nothing') return $.evolve({ confirmReset: () => false })
        const start = { journal: [], decisions: msg.erase === 'everything' ? [] : $.model.decisions, conversation: $.model.conversation + 1 }
        return $.evolve({ confirmReset: () => false, journal: () => start.journal, decisions: () => start.decisions, conversation: () => start.conversation, subjects: () => ({}), failed: () => [], excluded: () => [], expanded: () => null, moved: () => '' })
          .run(write({ ...start, erase: msg.erase })).run(Command.interrupt(Ask))
      }
      case 'Saved':
        return $.evolve({ decisions: () => msg.result.decisions, saving: () => msg.result.status })
      case 'FailedModule':
        return $.evolve({ failed: (f) => (f.includes(msg.instance) ? f : [...f, msg.instance]) })
    }
  },
  view: (h, model) => {
    const x = experienceById(h.props.experience)
    const d = derive(x, model.journal)
    const decided = (by: ModuleId) => (decision: typeof HumanDecision.Type, figure?: string): Msg => WorkspaceMessage.Decided({ by, decision, ...(figure ? { figure } : {}) })
    const layout = (op: typeof LayoutOp.Type): Msg => WorkspaceMessage.ChangedLayout({ op })
    const open = x.kind === 'open'
    const fallback = (title: string) => () => h.p.class('mod-fail').attr('role', 'alert').children(`${title} stopped working. The rest of the workspace is unaffected.`)

    /** The figure an instance draws; the guided examples have none. */
    const figure = (i: Instance) => d.figures.find((f) => f.id === i.id)
    const body = (i: Instance) => {
      const common = { key: i.id, onFailure: () => WorkspaceMessage.FailedModule({ instance: i.id }), fallback: fallback(CATALOGUE[i.module].title) }
      switch (i.module) {
        case 'conversation': return null // placed separately (it carries the slot)
        case 'comparison': return Comparison(h, { ...common, props: open ? P.openComparisonProps(x, figure(i) as ComparisonFigure, i.mode) : P.comparisonProps(x, d, i.mode), onEmit: {
          RequestedWeight: (e) => decided('comparison')({ kind: 'assumption', assumption: e.assumption, value: e.value }, figure(i)?.id),
          RequestedSelect: (e) => decided('comparison')({ kind: 'select', entity: e.entity }, figure(i)?.id),
          RequestedRate: (e) => WorkspaceMessage.Rated({ figure: i.id, entity: e.entity, criterion: e.criterion, value: e.value }),
          RequestedRemove: (e) => WorkspaceMessage.Removed({ figure: i.id, entity: e.entity }),
        } })
        case 'timeline': {
          const f = figure(i)
          return f?.kind === 'timeline'
            ? Plan(h, { ...common, props: P.planProps(x, d, f, i.mode), onEmit: {
                RequestedEdit: (e) => WorkspaceMessage.PlanEdited({ figure: f.id, step: e.step, days: e.days, gapBefore: e.gapBefore }),
                RequestedKeep: () => WorkspaceMessage.KeptPlan({ figure: f.id }),
                RequestedAskUpdate: () => WorkspaceMessage.AskedToUpdatePlan({ figure: f.id }),
              } })
            : Timeline(h, { ...common, props: P.timelineProps(x, d, i.mode), onEmit: {
                RequestedShift: (e) => decided('timeline')({ kind: 'assumption', assumption: e.assumption, value: e.value }),
              } })
        }
        case 'decisions': return Decisions(h, { ...common, props: open ? P.openDecisionsProps(x, d, i.mode) : P.decisionsProps(x, d, i.mode), onEmit: {
          RequestedDecision: (e) => decided('decisions')({ kind: 'decision', decision: e.decision, accept: e.accept }),
        } })
        case 'evidence': return Evidence(h, { ...common, props: open ? P.openEvidenceProps(x, d, i.mode, model.subjects[i.id] ?? null) : P.evidenceProps(x, d, i.mode, model.subjects[i.id] ?? null), onEmit: {
          RequestedSubject: (e) => WorkspaceMessage.PickedSubject({ instance: i.id, subject: e.subject }),
          RequestedFact: (e) => decided('evidence')({ kind: 'fact', fact: e.fact, accept: e.accept }),
        } })
        case 'tasks': return Tasks(h, { ...common, props: open ? P.openTasksProps(x, d, i.mode) : P.tasksProps(x, d, i.mode), onEmit: {
          RequestedAdopt: () => decided('tasks')({ kind: 'adopt-project' }),
          RequestedMove: (e) => decided('tasks')({ kind: 'task', task: e.task, status: e.status }, current(d.figures, 'timeline')?.id),
        } })
        case 'summary': return Summary(h, { ...common, props: (open ? P.openSummaryProps : P.summaryProps)(x, d, i.mode, model.decisions) })
        case 'activity': return Activity(h, { ...common, props: P.activityProps(d, i.mode) })
      }
    }

    // The same LayoutOp vocabulary as the assistant's proposals; here the user is the source.
    const panelChrome = (i: Instance) => {
      const c = CATALOGUE[i.module]
      const move = (region: Region, label: string) =>
        c.regions.includes(region) && i.region !== region
          ? h.button.attrs({ type: 'button', 'aria-label': label === 'into the conversation' ? `Show ${c.title} in chat` : `Move ${c.title} ${label}` }).on('click', layout({ op: 'present', instance: i.id, mode: i.mode, region })).children(label === 'into the conversation' ? 'IN CHAT' : label === 'left' ? '◀' : '▶')
          : null
      return h.div.class('inst-bar').children(
        h.span.class('inst-title').children(c.title.toUpperCase()),
        h.span.class('inst-id').children(i.id),
        h.span.class('inst-tools').children(
          c.modes.length > 1
            ? h.button.attrs({ type: 'button', 'aria-pressed': `${i.mode === 'compact'}`, 'aria-label': `${i.mode === 'full' ? 'Compact' : 'Full'} ${c.title}` }).on('click', layout({ op: 'present', instance: i.id, mode: i.mode === 'full' ? 'compact' : 'full', region: i.region })).children(i.mode === 'full' ? 'COMPACT' : 'FULL')
            : null,
          move('left', 'left'), move('inline', 'into the conversation'), move('right', 'right'),
          open
            ? h.button.attrs({ type: 'button', 'aria-pressed': `${i.pinned === true}`, 'aria-label': `${i.pinned ? 'Unpin' : 'Pin'} ${c.title}`, title: i.pinned ? 'Pinned: the assistant will not put it away' : 'Pin: keep it here when the conversation moves on' })
                .class(i.pinned ? 'inst-pin is-on' : 'inst-pin').on('click', layout({ op: 'pin', instance: i.id, pinned: !i.pinned })).children(i.pinned ? 'PINNED' : 'PIN')
            : null,
          // Closing puts the instrument away. Its accepted work stays in the record; asking brings it back.
          h.button.attrs({ type: 'button', 'aria-label': `Put away ${c.title} (its work is kept)`, title: 'Put away. Nothing is deleted.' }).on('click', layout({ op: 'unmount', instance: i.id })).children('×'),
        ),
      )
    }
    /** One bar for a figure wherever it is. Each control keeps its `data-focus` key through every move. */
    const figureChrome = (f: Figure, at: Where) => {
      const name = P.figureName(f)
      const tool = (key: string, text: string, label: string, msg: Msg, pressed?: boolean) =>
        h.button.key(key).attrs({ type: 'button', 'data-focus': `${f.id}:${key}`, 'aria-label': `${label} ${name}`, ...(pressed === undefined ? {} : { 'aria-pressed': `${pressed}` }) }).class(pressed ? 'is-on' : '').on('click', msg).children(text)
      const go = (key: string, place: Place | 'back') => WorkspaceMessage.Placed({ figure: f.id, place, focus: [`${f.id}:${key}`, `${f.id}:title`] })
      return h.div.class('inst-bar').children(
        h.span.class('inst-title').children(CATALOGUE[f.kind].title.toUpperCase()),
        h.h3.class('inst-what').attrs({ tabindex: '-1', 'data-focus': `${f.id}:title` }).children(f.title),
        h.span.class('inst-tools').children(
          at === 'expanded' ? null : model.wide
            ? at === 'inline' ? tool('place', 'LIFT', 'Move beside the conversation:', go('place', 'beside')) : tool('place', 'TO ANSWER', 'Back to its answer:', go('place', 'inline'))
            : null,
          at === 'beside' ? tool('compact', f.place === 'compact' ? 'FULL' : 'COMPACT', f.place === 'compact' ? 'Show in full size:' : 'Compact', go('compact', f.place === 'compact' ? 'beside' : 'compact')) : null,
          at === 'expanded'
            ? tool('expand', 'BACK TO ANSWER', 'Close the large view of', WorkspaceMessage.Expanded({ figure: null }))
            : tool('expand', 'EXPAND', 'Open large view of', WorkspaceMessage.Expanded({ figure: f.id })),
          tool('pin', f.pinned ? 'PINNED' : 'PIN', f.pinned ? 'Unpin' : 'Pin', WorkspaceMessage.Pinned({ figure: f.id, pinned: !f.pinned }), f.pinned),
          h.button.key('close').attrs({ type: 'button', 'data-focus': `${f.id}:close`, 'aria-label': `Put away ${name} (its work is kept)`, title: 'Put away. Nothing is deleted.' })
            .on('click', WorkspaceMessage.Placed({ figure: f.id, place: 'dormant', focus: [`${f.id}:link`] })).children('×'),
        ),
      )
    }
    const placed = (i: Instance) => h.div.key(i.id).class(`inst inst-${i.module} is-${i.mode}${i.pinned ? ' is-pinned' : ''}`).children(panelChrome(i), body(i))
    /** Where a figure is drawn now. Without room beside the conversation it is in its answer, or opened in full. */
    const where = (f: Figure): Where => (model.expanded === f.id ? 'expanded' : f.place === 'inline' || !model.wide ? 'inline' : 'beside')
    const drawn = (f: Figure) => {
      const at = where(f), mode = f.place === 'compact' && at !== 'expanded' ? 'compact' : 'full'
      return h.div.key(f.id).class(`inst is-figure inst-${f.kind} is-${mode} at-${at}${f.pinned ? ' is-pinned' : ''}`)
        .attrs({ role: 'group', 'aria-label': P.figureName(f) }).style({ viewTransitionName: transitionName(f.id) })
        .children(figureChrome(f, at), body({ id: f.id, module: f.kind, mode, region: 'right' }))
    }
    const figures = d.figures.filter(isShown)
    const drawnAt = (at: Where) => figures.filter((f) => where(f) === at)

    const conv = d.instances.find((i) => i.module === 'conversation')
    const convProps = P.conversationProps(x, d, conv?.mode ?? 'full', h.props.assistantLabel)
    const panels = d.instances.filter((i) => i.module !== 'conversation' && !d.figures.some((f) => f.id === i.id))
    const left = panels.filter((i) => i.region === 'left')
    const right = panels.filter((i) => i.region === 'right')
    const inline = panels.filter((i) => i.region === 'inline')
    const attached: View.Content<Msg, never> | null = inline.length ? h.div.class('cv-attached').children(...inline.map(placed)) : null
    const addable = x.modules.filter((m) => m !== 'conversation' && !d.instances.some((i) => i.module === m))
    const turns = conv?.mode === 'compact' ? convProps.turns.slice(-2) : convProps.turns
    // A figure whose answer is not on screen (a shortened conversation) is drawn beside it rather than lost.
    const homeless = drawnAt('inline').filter((f) => !turns.some((t) => t.requestId === f.born))
    const beside = [...drawnAt('beside'), ...homeless]
    const links = (request: string): ReadonlyArray<FigureLink> => d.figures.filter((f) => f.born === request && f.ready).map((f) =>
      ({ figure: f.id, label: P.figureName(f), place: f.place === 'dormant' || f.place === 'removed' ? f.place : where(f) === 'beside' ? (f.place === 'compact' ? 'compact' : 'beside') : where(f) }) as FigureLink)
    const turn = (t: (typeof turns)[number]) => {
      const mine = drawnAt('inline').filter((f) => f.born === t.requestId)
      return Turn(h, {
        key: t.requestId,
        props: { turn: t, latest: t === turns.at(-1), mandate: convProps.mandate, links: links(t.requestId) },
        onEmit: {
          RequestedRetry: (e) => WorkspaceMessage.RequestedRetry({ question: e.question }),
          RequestedProposal: (e) => WorkspaceMessage.RequestedProposal({ id: e.id, accept: e.accept }),
          RequestedProposals: (e) => WorkspaceMessage.RequestedProposals({ ids: e.ids }),
          RequestedFigure: (e) => WorkspaceMessage.ClickedLink({ figure: e.figure }),
          RequestedRemoval: (e) => WorkspaceMessage.Placed({ figure: e.figure, place: 'removed', focus: [`${e.figure}:link`] }),
        },
        onFailure: () => WorkspaceMessage.FailedModule({ instance: conv!.id }),
        fallback: fallback('This answer'),
        slots: { figure: slotContent<Msg>(mine.length ? h.div.class('cv-figure').children(...mine.map(drawn)) : null) },
      })
    }
    const params = (experience: string) => `?experience=${experience}`

    const conversation = conv
      ? h.div.key(conv.id).class(`inst inst-conversation is-${conv.mode}`).children(
          open ? null : h.div.class('inst-bar').children(
            h.span.class('inst-title').children('CONVERSATION'),
            h.button.attrs({ type: 'button', 'aria-label': 'Close the conversation' })
              .on('click', layout({ op: 'unmount', instance: conv.id })).children('×'),
          ),
          h.section.class(`cv cv-${conv.mode}`).attr('aria-label', 'Conversation').children(
            h.header.class('cv-head').children(
              h.span.class('cv-title').children('CONVERSATION'),
              h.span.class('cv-who').attr('title', 'Who answers').children(h.props.assistantLabel),
            ),
            turns.length === 0
              ? open
                ? h.div.class('cv-ready').children(
                    h.p.class('cv-lcd').attr('aria-hidden', 'true').children('READY'),
                    h.p.class('cv-ready-line').children('Say what you are thinking about. Tools appear when they help, and leave when you are done.'),
                  )
                : null
              // column-reverse scroller: stays pinned to the newest turn, and keeps your place if you scroll back up.
              : h.div.class('cv-scroll').attrs({ tabindex: '0', role: 'region', 'aria-label': 'Conversation so far' }).children(h.ol.class('cv-log').attr('aria-live', 'polite').children(...turns.map(turn))),
            attached,
            Composer(h, {
              key: conv.id,
              props: {
                pending: d.pending !== null, context: convProps.context, suggestions: convProps.suggestions, mandate: convProps.mandate, mode: conv.mode,
                starters: convProps.starters, empty: turns.length === 0, ...(open ? { contextChips: true } : {}),
              },
              onEmit: {
                RequestedSend: (e) => WorkspaceMessage.RequestedSend({ question: e.question, excluded: e.excluded }),
                RequestedCancel: () => WorkspaceMessage.RequestedCancel(),
                ChangedExcluded: (e) => WorkspaceMessage.ChangedExcluded({ excluded: e.excluded }),
              },
              onFailure: () => WorkspaceMessage.FailedModule({ instance: conv.id }),
              fallback: fallback('Conversation'),
            }),
          ),
        )
      : h.div.class('ws-reopen').children(
          h.p.children('The conversation is closed. Its transcript is kept in the record.'),
          h.button.attrs({ type: 'button' }).on('click', layout({ op: 'mount', module: 'conversation', mode: 'full', region: 'left' })).children('Reopen conversation'),
          ...inline.map(placed),
        )

    // LEFT · what have we established. Open sessions: the accepted record, readable without any instrument open.
    const established = open ? establishedPanel() : null
    function establishedPanel() {
      const figures = d.figures.filter((f) => f.place !== 'removed')
      if (figures.length === 0) return null
      const facts = (f: (typeof figures)[number]): ReadonlyArray<readonly [string, string, string?]> => {
        if (f.kind === 'timeline') return [
          ['STEPS', f.plan.tasks.map((t) => `${t.label} ${P.taskLength(t)}`).join(' · ')],
          ['ENDS', P.planEnd(f)],
          ...(f.about ? [['FOR', f.about.option] as const] : []),
        ]
        const weighted = B.comparisonData(f.state).weights.filter((w) => w.value !== 1)
        const chosen = B.selected(f.state)
        return [
          ['OPTIONS', f.frame.options.map((o) => o.label).join(' · ') || '—'],
          ['WHAT MATTERS', f.frame.criteria.map((c) => c.label).join(' · ') || 'not said yet'],
          ['WEIGHTS', weighted.length ? weighted.map((w) => `${w.label.replace(/ WEIGHT$/, '')} ×${w.value}`).join(' · ') : 'equal'],
          ['RATINGS', `${f.ratings.length} of ${f.frame.options.length * f.frame.criteria.length}, all from you`],
          ['CHOICE', chosen ? `${B.labelOf(f.state, chosen)} · chosen by you` : 'not decided', chosen ? 'est-chosen' : ''],
        ]
      }
      const putAway = d.away.filter((m) => !d.instances.some((i) => i.module === m))
      const dormant = figures.filter((f) => f.place === 'dormant')
      // The last few board changes that can be undone (newest first). Undo is a new change; history is never rewritten.
      const recentChanges = d.events.filter((e) => (e.kind === 'weight' || e.kind === 'rating' || e.kind === 'schedule') ? e.before !== null : e.kind === 'choice' || e.kind === 'removed').slice(-3).reverse()
      return h.section.key('established').class('inst est').attr('aria-label', 'Established').children(
        h.div.class('inst-bar').children(h.span.class('inst-title').children('ESTABLISHED'), h.span.class('inst-id').children(`rev ${d.boardRevision}`)),
        ...figures.map((f) => h.div.key(f.id).attrs({ role: 'group', 'aria-label': f.title }).children(
          figures.length > 1 ? h.h3.class('est-figure').children(f.title) : null,
          h.dl.class('est-list').children(...facts(f).flatMap(([k, v, c]) => [h.dt.children(k), h.dd.class(c ?? '').children(v)])),
        )),
        recentChanges.length
          ? h.div.class('est-changes').children(
              h.span.class('est-away-label').children('YOUR RECENT CHANGES'),
              h.ul.children(...recentChanges.map((e) => h.li.key(e.id).children(
                h.span.children(e.kind === 'removed' ? `removed ${e.subject}` : e.kind === 'choice' ? `chose ${e.after ?? 'nothing'}` : `${e.subject.replace(/ on /, ' · ')} ${e.before ?? '–'} → ${e.after}`, P.inTitle(d, e.figure)),
                h.button.attrs({ type: 'button', 'aria-label': `Undo: ${e.kind === 'removed' ? `removed ${e.subject}` : `${e.subject} ${e.before ?? ''} to ${e.after ?? ''}`}` }).on('click', WorkspaceMessage.Reverted({ event: e.id })).children('Undo'),
              ))),
            )
          : null,
        putAway.length || dormant.length
          ? h.div.class('est-away').children(
              h.span.class('est-away-label').children('PUT AWAY · WORK KEPT'),
              ...dormant.map((f) => h.button.key(f.id).attrs({ type: 'button' }).attr('data-focus', `${f.id}:back`).on('click', WorkspaceMessage.Placed({ figure: f.id, place: 'back', focus: [`${f.id}:title`] })).children(`Bring back ${f.kind === 'timeline' ? 'timeline' : 'comparison'}${dormant.filter((v) => v.kind === f.kind).length > 1 || figures.filter((v) => v.kind === f.kind).length > 1 ? `: ${f.title}` : ''}`)),
              ...putAway.map((m) => h.button.key(m).attrs({ type: 'button' }).on('click', layout({ op: 'mount', module: m, mode: 'full', region: CATALOGUE[m].regions.includes('right') ? 'right' : CATALOGUE[m].regions[0]! })).children(`Bring back ${CATALOGUE[m].title.toLowerCase()}`)),
            )
          : null,
      )
    }

    // Every decision, newest first, with what was behind it then. Read from the record, never recalculated.
    const decisions = P.keptDecisions(model.decisions)
    const kept = decisions.length
      ? h.section.key('kept').class('inst kept').attr('aria-label', 'Decisions').children(
          h.div.class('inst-bar').children(h.span.class('inst-title').children('DECISIONS'), h.span.class('inst-id').children('as you made them')),
          ...decisions.map((k, i) => h.details.key(k.id).attrs(i === 0 ? { open: '' } : {}).children(
            h.summary.children(h.strong.children(k.option), h.span.class('kept-from').children(k.from), h.span.class('kept-when').children(k.when)),
            k.since ? h.p.children(k.since) : null,
            h.dl.class('est-list').children(...k.basis.flatMap((b) => [h.dt.children(b.label.toUpperCase()), h.dd.children(b.value)])),
          )),
        )
      : null

    const expanded = drawnAt('expanded')[0] ?? null
    const lamp = h.props.assistantLabel.startsWith('live') ? 'is-live' : h.props.assistantLabel.startsWith('fault') ? 'is-fault' : 'is-offline'
    return h.div.class(`ws ${open ? 'ws-open' : 'ws-guided'} ${right.length || beside.length ? 'has-right' : 'no-right'} ${left.length || established || kept ? 'has-left' : 'no-left'}${expanded ? ' is-covered' : ''}`).children(
      h.header.class('ws-bar').children(
        h.h1.class('ws-brand').children('BLACKBOARD', h.span.class('ws-brand-sub').children(' · TEENAGE WASTEBOARD')),
        h.span.class(`ws-provider ${lamp}`).attr('title', 'Who answers').children(h.span.class('ws-lamp').attr('aria-hidden', 'true'), h.props.assistantLabel.toUpperCase()),
        h.details.class('ws-examples').children(
          h.summary.children(open ? 'Examples' : x.title),
          h.nav.attr('aria-label', 'Guided examples').children(
            h.a.attrs({ href: '?', 'aria-current': open ? 'page' : 'false' }).children('Open conversation'),
            ...EXPERIENCES.filter((e) => e.kind !== 'open').map((e) => h.a.key(e.id).attrs({ href: params(e.id), 'aria-current': e.id === x.id ? 'page' : 'false' }).children(`Guided · ${e.title}`)),
            h.a.attrs({ href: `?view=scales` }).children('Research · Scales'),
            h.a.attrs({ href: `?view=matrix` }).children('Research · Matrix'),
            open ? null : h.a.attrs({ href: `?app=comparison&experience=${x.id}` }).children('Comparison app'),
          ),
        ),
      ),
      open ? null : h.div.attrs({ role: 'region', 'aria-labelledby': 'workspace-purpose' }).children(
        h.h2.class('ws-purpose').attr('id', 'workspace-purpose').children(x.purpose),
      ),
      h.props.notice ? h.p.class('ws-notice').attr('role', 'status').children(h.props.notice) : null,
      model.saving === 'saved' ? null : h.p.class('ws-notice is-unsaved').attr('role', 'alert').children(saveNotice(model.saving)),
      h.p.class('sr-only').attr('role', 'status').children(model.moved),
      h.main.class('ws-grid').attrs(expanded ? { inert: '' } : {}).children(
        h.aside.class('ws-col ws-left').attr('aria-label', 'Established').children(established, kept, ...left.map(placed)),
        h.div.class('ws-col ws-centre').children(conversation),
        h.aside.class('ws-col ws-right').attr('aria-label', 'Instruments').children(...beside.map(drawn), ...right.map(placed)),
      ),
      expanded
        ? h.div.class('ws-focus').attrs({ role: 'dialog', 'aria-modal': 'true', 'aria-label': `${P.figureName(expanded)}, large view` })
            .on('keydown', ({ key }) => (key === 'Escape' ? WorkspaceMessage.Expanded({ figure: null }) : WorkspaceMessage.Settled())).children(drawn(expanded))
        : null,
      h.footer.class('ws-foot').children(
        h.span.children(`BOARD rev ${open ? d.boardRevision : d.state.revision}`),
        h.span.children(`LAYOUT rev ${d.layoutRevision}`),
        h.span.children(`RECORD ${model.journal.length} entries`),
        addable.length && !open
          ? h.span.class('ws-add').children(
              h.select.attrs({ 'aria-label': 'Add a module' }).value(model.adding).on('change', ({ value }) => WorkspaceMessage.PickedAdd({ module: value })).children(
                h.option.attrs({ value: '' }).children('Add module…'),
                ...addable.map((m) => h.option.key(m).attrs({ value: m }).children(CATALOGUE[m].title)),
              ),
              h.button.attrs({ type: 'button' }).disabled(model.adding === '').on('click', WorkspaceMessage.ClickedAdd()).children('Add'),
            )
          : null,
        model.confirmReset
          ? h.span.class('ws-reset').children(
              !open ? 'Clear this experience\'s saved record?' : decisions.length ? 'Delete this conversation and its board? Your decisions stay unless you delete everything. This cannot be undone.' : 'Delete this conversation and everything established? This cannot be undone.',
              h.button.attrs({ type: 'button' }).class('is-danger').on('click', WorkspaceMessage.ConfirmedReset({ erase: 'conversation' })).children(decisions.length ? 'Delete, keep decisions' : 'Delete'),
              decisions.length ? h.button.attrs({ type: 'button' }).class('is-danger').on('click', WorkspaceMessage.ConfirmedReset({ erase: 'everything' })).children('Delete everything') : null,
              h.button.attrs({ type: 'button' }).class('is-quiet').on('click', WorkspaceMessage.ConfirmedReset({ erase: 'nothing' })).children('Keep'),
            )
          : h.button.attrs({ type: 'button' }).class('is-quiet').on('click', WorkspaceMessage.ClickedReset()).children(open ? 'New conversation…' : 'Reset'),
      ),
    )
  },
})

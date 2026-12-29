// The Workspace host. It owns the journal (the one authoritative record) and nothing else that matters: every module
// is a controlled view of data derived from it. It decides every request — by the experience's mandates, the engine's
// checks and the proposal validator — and leaves a receipt. It issues the Ask command and persists the journal.
// Layout ("Surround"): conversation and left instances in one column, instruments on the right; `inline` instances
// are placed into the conversation's `attached` slot.
import { slotContent } from './slot.ts'
import { Schema } from 'effect'
import { Command, UiSchema, type View } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Activity } from '../modules/activity/Activity.ts'
import { Comparison } from '../modules/comparison/Comparison.ts'
import { Conversation } from '../modules/conversation/Conversation.ts'
import type { ConversationProps } from '../modules/conversation/schema.ts'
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
import { comparison, type ComparisonFigure, current, type TimelineFigure } from './figures.ts'
import { EXPERIENCES, experienceById } from './experiences.ts'
import { Entry, HumanDecision, KeptDecision, LayoutOp, ModuleId, Place, type Region } from './journal.ts'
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
  RequestedProposal: { id: Schema.String, accept: Schema.Boolean },
  RequestedProposals: { ids: Schema.Array(Schema.String) },
  Received: { result: AskResult },
  /** `figure`: the comparison or timeline it was made in; the guided examples have one board and name none. */
  Decided: { by: ModuleId, decision: HumanDecision, figure: Schema.optionalKey(Schema.String) },
  /** A rating cell pressed in an open session's comparison: engine ids, mapped to the frame here. */
  Rated: { figure: Schema.String, entity: Schema.String, criterion: Schema.String, value: Schema.Number },
  Removed: { figure: Schema.String, entity: Schema.String },
  Reverted: { event: Schema.String },
  ChangedLayout: { op: LayoutOp },
  /** A figure moved or pinned by hand. */
  Placed: { figure: Schema.String, place: Place },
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

/** Read when an answer arrives; the tests have no window. */
const windowWidth = () => globalThis.window?.innerWidth ?? A.WIDE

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
  }),
  message: WorkspaceMessage,
}).make({
  init: ({ props }) => ({ journal: props.initial, decisions: props.decisions ?? [], conversation: props.conversation ?? 1, saving: 'saved' as const, subjects: {}, adding: '', confirmReset: false, failed: [] }),
  update: ($, msg) => {
    const x = experienceById($.props.experience)
    const j = $.model.journal
    const write = (r: Omit<Parameters<typeof Save.make>[0], 'experience'>) =>
      Save.make({ experience: x.id, ...r }).pipe(Command.map((result) => WorkspaceMessage.Saved({ result })))
    const save = (next: ReadonlyArray<Entry>) => write({ journal: next, decisions: $.model.decisions, conversation: $.model.conversation, erase: 'nothing' })
    const commit = (next: ReadonlyArray<Entry>) => (next === j ? $.model : $.evolve({ journal: () => next }).run(save(next)))
    const pending = () => derive(x, j).pending
    switch (msg._tag) {
      case 'RequestedSend': {
        const a = A.ask(x, j, msg.question, msg.excluded)
        if (!a) return $.model
        const next = [...j, a.entry]
        return $.evolve({ journal: () => next }).run(save(next)).run(
          Ask.make({ request: a.request }).pipe(Command.map((result) => WorkspaceMessage.Received({ result }))),
        )
      }
      case 'RequestedCancel': {
        const p = pending()
        if (!p) return $.model
        const next = [...j, A.cancelled(j, p.requestId)]
        return $.evolve({ journal: () => next }).run(save(next)).run(Command.interrupt(Ask))
      }
      case 'Received': {
        const r = msg.result
        const next = r.ok ? A.receive(x, j, r.requestId, r.raw, windowWidth()) : [...j, A.failed(j, r.requestId, r.failure, r.message)]
        return commit(next)
      }
      case 'RequestedProposal': {
        // A board proposal (a decision or fact the assistant minted) is decided like any human decision, through the
        // conversation's `accept` right; the engine still checks it.
        const kind = x.kind === 'open' ? undefined : derive(x, j).state.atoms[msg.id]?._tag
        if (kind === 'decision') return msg.accept ? commit([...j, A.human(j, 'conversation', { kind: 'decision', decision: msg.id, accept: true })]) : $.model
        if (kind === 'claim' || kind === 'quantity') return commit([...j, A.human(j, 'conversation', { kind: 'fact', fact: msg.id, accept: msg.accept })])
        const e = msg.accept ? A.acceptProposal(x, j, msg.id) : A.dismissed(j, msg.id)
        return e ? commit(A.settle(x, [...j, e], windowWidth())) : $.model
      }
      case 'RequestedProposals':
        return commit(A.settle(x, A.applyAll(j, msg.ids.map((id) => (jj: ReadonlyArray<Entry>) => A.acceptProposal(x, jj, id))), windowWidth()))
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
      case 'Placed': return commit([...j, A.place(j, msg.figure, msg.place)])
      case 'Pinned': return commit([...j, A.pin(j, msg.figure, msg.pinned)])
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
        return $.evolve({ confirmReset: () => false, journal: () => start.journal, decisions: () => start.decisions, conversation: () => start.conversation, subjects: () => ({}), failed: () => [] })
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
    const heading = (i: Instance) => { const f = figure(i); return f ? `${CATALOGUE[i.module].title}: ${f.title}` : CATALOGUE[i.module].title }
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
        case 'timeline': return Timeline(h, { ...common, props: open ? P.openTimelineProps(x, figure(i) as TimelineFigure, i.mode) : P.timelineProps(x, d, i.mode), onEmit: {
          RequestedShift: (e) => decided('timeline')({ kind: 'assumption', assumption: e.assumption, value: e.value }),
        } })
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
    const chrome = (i: Instance) => {
      const c = { ...CATALOGUE[i.module], title: heading(i) }
      const f = figure(i)
      const move = (region: Region, label: string) =>
        !f && c.regions.includes(region) && i.region !== region
          ? h.button.attrs({ type: 'button', 'aria-label': label === 'into the conversation' ? `Show ${c.title} in chat` : `Move ${c.title} ${label}` }).on('click', layout({ op: 'present', instance: i.id, mode: i.mode, region })).children(label === 'into the conversation' ? 'IN CHAT' : label === 'left' ? '◀' : '▶')
          : null
      return h.div.class('inst-bar').children(
        h.span.class('inst-title').children(CATALOGUE[i.module].title.toUpperCase()),
        h.span.class(f ? 'inst-what' : 'inst-id').children(f ? f.title : i.id),
        h.span.class('inst-tools').children(
          c.modes.length > 1
            ? h.button.attrs({ type: 'button', 'aria-pressed': `${i.mode === 'compact'}`, 'aria-label': `${i.mode === 'full' ? 'Compact' : 'Full'} ${c.title}` }).on('click', f ? WorkspaceMessage.Placed({ figure: f.id, place: i.mode === 'full' ? 'compact' : 'beside' }) : layout({ op: 'present', instance: i.id, mode: i.mode === 'full' ? 'compact' : 'full', region: i.region })).children(i.mode === 'full' ? 'COMPACT' : 'FULL')
            : null,
          move('left', 'left'), move('inline', 'into the conversation'), move('right', 'right'),
          open
            ? h.button.attrs({ type: 'button', 'aria-pressed': `${i.pinned === true}`, 'aria-label': `${i.pinned ? 'Unpin' : 'Pin'} ${c.title}`, title: i.pinned ? 'Pinned: the assistant will not put it away' : 'Pin: keep it here when the conversation moves on' })
                .class(i.pinned ? 'inst-pin is-on' : 'inst-pin').on('click', f ? WorkspaceMessage.Pinned({ figure: f.id, pinned: !i.pinned }) : layout({ op: 'pin', instance: i.id, pinned: !i.pinned })).children(i.pinned ? 'PINNED' : 'PIN')
            : null,
          // Closing puts the instrument away. Its accepted work stays in the record; asking brings it back.
          h.button.attrs({ type: 'button', 'aria-label': `Put away ${c.title} (its work is kept)`, title: 'Put away. Nothing is deleted.' }).on('click', f ? WorkspaceMessage.Placed({ figure: f.id, place: 'dormant' }) : layout({ op: 'unmount', instance: i.id })).children('×'),
        ),
      )
    }
    const placed = (i: Instance) => h.div.key(i.id).class(`inst inst-${i.module} is-${i.mode}${i.pinned ? ' is-pinned' : ''}`).attrs(figure(i) ? { role: 'group', 'aria-label': heading(i) } : {}).children(chrome(i), body(i))

    const conv = d.instances.find((i) => i.module === 'conversation')
    const convProps: ConversationProps = P.conversationProps(x, d, conv?.mode ?? 'full', h.props.assistantLabel)
    const left = d.instances.filter((i) => i.region === 'left' && i.module !== 'conversation')
    const right = d.instances.filter((i) => i.region === 'right' && i.module !== 'conversation')
    const inline = d.instances.filter((i) => i.region === 'inline')
    const attached: View.Content<Msg, never> | null = inline.length ? h.div.class('cv-attached').children(...inline.map(placed)) : null
    const addable = x.modules.filter((m) => m !== 'conversation' && !d.instances.some((i) => i.module === m))
    const params = (experience: string) => `?experience=${experience}`

    const conversation = conv
      ? h.div.key(conv.id).class(`inst inst-conversation is-${conv.mode}`).children(
          open ? null : h.div.class('inst-bar').children(
            h.span.class('inst-title').children('CONVERSATION'),
            h.button.attrs({ type: 'button', 'aria-label': 'Close the conversation' })
              .on('click', layout({ op: 'unmount', instance: conv.id })).children('×'),
          ),
          Conversation(h, {
            key: conv.id,
            props: convProps,
            onEmit: {
              RequestedSend: (e) => WorkspaceMessage.RequestedSend({ question: e.question, excluded: e.excluded }),
              RequestedCancel: () => WorkspaceMessage.RequestedCancel(),
              RequestedProposal: (e) => WorkspaceMessage.RequestedProposal({ id: e.id, accept: e.accept }),
              RequestedProposals: (e) => WorkspaceMessage.RequestedProposals({ ids: e.ids }),
            },
            onFailure: () => WorkspaceMessage.FailedModule({ instance: conv.id }),
            fallback: fallback('Conversation'),
            slots: { attached: slotContent<Msg>(attached) },
          }),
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
      const recentChanges = d.events.filter((e) => (e.kind === 'weight' || e.kind === 'rating') ? e.before !== null : e.kind === 'choice' || e.kind === 'removed').slice(-3).reverse()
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
              ...dormant.map((f) => h.button.key(f.id).attrs({ type: 'button' }).on('click', WorkspaceMessage.Placed({ figure: f.id, place: f.lastPlace })).children(`Bring back ${f.kind === 'timeline' ? 'timeline' : 'comparison'}${dormant.filter((v) => v.kind === f.kind).length > 1 || figures.filter((v) => v.kind === f.kind).length > 1 ? `: ${f.title}` : ''}`)),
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

    const lamp = h.props.assistantLabel.startsWith('live') ? 'is-live' : h.props.assistantLabel.startsWith('fault') ? 'is-fault' : 'is-offline'
    return h.div.class(`ws ${open ? 'ws-open' : 'ws-guided'} ${right.length ? 'has-right' : 'no-right'} ${left.length || established || kept ? 'has-left' : 'no-left'}`).children(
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
      h.main.class('ws-grid').children(
        h.aside.class('ws-col ws-left').attr('aria-label', 'Established').children(established, kept, ...left.map(placed)),
        h.div.class('ws-col ws-centre').children(conversation),
        h.aside.class('ws-col ws-right').attr('aria-label', 'Instruments').children(...right.map(placed)),
      ),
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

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
import { GoTo } from '../look/goto.ts'
import { Decisions } from '../modules/decisions/Decisions.ts'
import { Evidence } from '../modules/evidence/Evidence.ts'
import { Mixer } from '../modules/mixer/Mixer.ts'
import { Summary } from '../modules/summary/Summary.ts'
import { Tasks } from '../modules/tasks/Tasks.ts'
import { Timeline } from '../modules/timeline/Timeline.ts'
import * as B from '../bridge/engine.ts'
import * as A from './actions.ts'
import { Ask, AskResult } from './Ask.ts'
import { CATALOGUE } from './catalogue.ts'
import { derive } from './derive.ts'
import { EXPERIENCES, experienceById } from './experiences.ts'
import { Entry, HumanDecision, LayoutOp, ModuleId, type Region } from './journal.ts'
import * as P from './props.ts'
import { Save } from './store.ts'
import type { Instance } from './validate.ts'

export const WorkspaceProps = Schema.Struct({
  experience: Schema.String,
  initial: Schema.Array(Entry),
  notice: Schema.String,
  assistantLabel: Schema.String,
})

export const WorkspaceMessage = UiSchema.TaggedEnum({
  RequestedSend: { question: Schema.String, excluded: Schema.Array(Schema.String) },
  RequestedCancel: {},
  RequestedProposal: { id: Schema.String, accept: Schema.Boolean },
  RequestedProposals: { ids: Schema.Array(Schema.String) },
  Received: { result: AskResult },
  Decided: { by: ModuleId, decision: HumanDecision },
  /** A rating cell pressed in an open session's comparison: engine ids, mapped to the frame here. */
  Rated: { entity: Schema.String, criterion: Schema.String, value: Schema.Number },
  Removed: { entity: Schema.String },
  ResetWeights: {},
  ClickedTurn: { turn: Schema.Number },
  Settled: {},
  Reverted: { event: Schema.String },
  ChangedLayout: { op: LayoutOp },
  PickedSubject: { instance: Schema.String, subject: Schema.String },
  PickedAdd: { module: Schema.String },
  ClickedAdd: {},
  ClickedReset: {},
  ConfirmedReset: { confirm: Schema.Boolean },
  FailedModule: { instance: Schema.String },
})
type Msg = typeof WorkspaceMessage.Type

export const Workspace = Html.component({
  name: 'Workspace',
  props: WorkspaceProps,
  model: Schema.Struct({
    journal: Schema.Array(Entry),
    /** Presentation only (not journaled): which option each evidence instance inspects. */
    subjects: Schema.Record(Schema.String, Schema.String),
    adding: Schema.String,
    confirmReset: Schema.Boolean,
    failed: Schema.Array(Schema.String),
  }),
  message: WorkspaceMessage,
}).make({
  init: ({ props }) => ({ journal: props.initial, subjects: {}, adding: '', confirmReset: false, failed: [] }),
  update: ($, msg) => {
    const x = experienceById($.props.experience)
    const j = $.model.journal
    const save = (next: ReadonlyArray<Entry>) => Save.make({ experience: x.id, journal: next }).pipe(Command.asNoop)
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
        let next: ReadonlyArray<Entry> = [...j, r.ok ? A.reply(j, r.requestId, r.raw) : A.failed(j, r.requestId, r.failure, r.message)]
        if (r.ok) for (const id of A.autoApplicable(x, next, r.requestId)) { const e = A.acceptProposal(x, next, id); if (e) next = [...next, e] }
        return commit(next)
      }
      case 'RequestedProposal': {
        // A board proposal (a decision or fact the assistant minted) is decided like any human decision, through the
        // conversation's `accept` right; the engine still checks it.
        const kind = derive(x, j).state.atoms[msg.id]?._tag
        if (kind === 'decision') return msg.accept ? commit([...j, A.human(j, 'conversation', { kind: 'decision', decision: msg.id, accept: true })]) : $.model
        if (kind === 'claim' || kind === 'quantity') return commit([...j, A.human(j, 'conversation', { kind: 'fact', fact: msg.id, accept: msg.accept })])
        const e = msg.accept ? A.acceptProposal(x, j, msg.id) : A.dismissed(j, msg.id)
        return e ? commit([...j, e]) : $.model
      }
      case 'RequestedProposals':
        return commit(A.applyAll(j, msg.ids.map((id) => (jj: ReadonlyArray<Entry>) => A.acceptProposal(x, jj, id))))
      case 'Decided':
        return commit([...j, A.human(j, msg.by, msg.decision)])
      case 'Rated': {
        const d = derive(x, j)
        const s = d.state
        const label = B.labelOf(s, msg.entity)
        const crit = B.comparisonData(s).criteria.find((c) => c.id === msg.criterion)?.label
        const o = d.frame?.options.find((f) => f.label === label)
        const c = d.frame?.criteria.find((f) => f.label.toUpperCase() === crit)
        if (!o || !c) return $.model
        return commit([...j, A.human(j, 'comparison', { kind: 'rate', option: o.key, criterion: c.key, value: msg.value, basis: 'you' })])
      }
      case 'Removed': {
        const d = derive(x, j)
        const o = d.frame?.options.find((f) => f.label === B.labelOf(d.state, msg.entity))
        return o ? commit([...j, A.drop(j, o.key)]) : $.model
      }
      case 'ResetWeights':
        return commit(A.applyAll(j, B.comparisonData(derive(x, j).state).weights.filter((w) => w.value !== 1).map((w) => (jj: ReadonlyArray<Entry>) => A.human(jj, 'comparison', { kind: 'assumption', assumption: w.assumption, value: 1 }))))
      case 'ClickedTurn': return $.run(GoTo.make({ selector: `[data-turn="${msg.turn}"]` }).pipe(Command.map(() => WorkspaceMessage.Settled())))
      case 'Settled': return $.model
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
      case 'ConfirmedReset':
        return msg.confirm
          ? $.evolve({ confirmReset: () => false, journal: () => [], subjects: () => ({}), failed: () => [] }).run(save([])).run(Command.interrupt(Ask))
          : $.evolve({ confirmReset: () => false })
      case 'FailedModule':
        return $.evolve({ failed: (f) => (f.includes(msg.instance) ? f : [...f, msg.instance]) })
    }
  },
  view: (h, model) => {
    const x = experienceById(h.props.experience)
    const d = derive(x, model.journal)
    const decided = (by: ModuleId) => (decision: typeof HumanDecision.Type): Msg => WorkspaceMessage.Decided({ by, decision })
    const layout = (op: typeof LayoutOp.Type): Msg => WorkspaceMessage.ChangedLayout({ op })
    const open = x.kind === 'open'
    const fallback = (title: string) => () => h.p.class('mod-fail').attr('role', 'alert').children(`${title} stopped working. The rest of the workspace is unaffected.`)

    const body = (i: Instance) => {
      const common = { key: i.id, onFailure: () => WorkspaceMessage.FailedModule({ instance: i.id }), fallback: fallback(CATALOGUE[i.module].title) }
      switch (i.module) {
        case 'conversation': return null // placed separately (it carries the slot)
        case 'comparison': return Comparison(h, { ...common, props: open ? P.openComparisonProps(x, d, i.mode) : P.comparisonProps(x, d, i.mode), onEmit: {
          RequestedWeight: (e) => decided('comparison')({ kind: 'assumption', assumption: e.assumption, value: e.value }),
          RequestedSelect: (e) => decided('comparison')({ kind: 'select', entity: e.entity }),
          RequestedRate: (e) => WorkspaceMessage.Rated({ entity: e.entity, criterion: e.criterion, value: e.value }),
          RequestedRemove: (e) => WorkspaceMessage.Removed({ entity: e.entity }),
        } })
        case 'timeline': return Timeline(h, { ...common, props: open ? P.openTimelineProps(x, d, i.mode) : P.timelineProps(x, d, i.mode), onEmit: {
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
          RequestedMove: (e) => decided('tasks')({ kind: 'task', task: e.task, status: e.status }),
        } })
        case 'summary': return Summary(h, { ...common, props: P.summaryProps(x, d, i.mode) })
        case 'activity': return Activity(h, { ...common, props: P.activityProps(d, i.mode) })
      }
    }

    // The same LayoutOp vocabulary as the assistant's proposals; here the user is the source.
    const chrome = (i: Instance) => {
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
    const placed = (i: Instance) => h.div.key(i.id).class(`inst inst-${i.module} is-${i.mode}${i.pinned ? ' is-pinned' : ''}`).children(chrome(i), body(i))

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
      if (!d.frame) return null
      const f = d.frame
      const data = B.comparisonData(d.state)
      const chosen = B.selected(d.state)
      const weighted = data.weights.filter((w) => w.value !== 1)
      const putAway = d.away.filter((m) => !d.instances.some((i) => i.module === m))
      // The last few board changes that can be undone (newest first). Undo is a new change; history is never rewritten.
      const recentChanges = d.events.filter((e) => (e.kind === 'weight' || e.kind === 'rating') ? e.before !== null : e.kind === 'choice' || e.kind === 'removed').slice(-3).reverse()
      return h.section.key('established').class('inst est').attr('aria-label', 'Established').children(
        h.div.class('inst-bar').children(h.span.class('inst-title').children('ESTABLISHED'), h.span.class('inst-id').children(`rev ${d.state.revision}`)),
        h.dl.class('est-list').children(
          h.dt.children(f.noun.toUpperCase() + 'S'), h.dd.children(f.options.map((o) => o.label).join(' · ') || '—'),
          h.dt.children('WHAT MATTERS'), h.dd.children(f.criteria.map((c) => c.label).join(' · ') || 'not said yet'),
          h.dt.children('WEIGHTS'), h.dd.children(weighted.length ? weighted.map((w) => `${w.label.replace(/ WEIGHT$/, '')} ×${w.value}`).join(' · ') : 'equal'),
          h.dt.children('RATINGS'), h.dd.children(`${d.ratings.length} of ${f.options.length * f.criteria.length}, all from you`),
          h.dt.children('CHOICE'), h.dd.class(chosen ? 'est-chosen' : '').children(chosen ? `${B.labelOf(d.state, chosen)} · chosen by you` : 'not decided'),
        ),
        recentChanges.length
          ? h.div.class('est-changes').children(
              h.span.class('est-away-label').children('YOUR RECENT CHANGES'),
              h.ul.children(...recentChanges.map((e) => h.li.key(e.id).children(
                h.span.children(e.kind === 'removed' ? `removed ${e.subject}` : e.kind === 'choice' ? `chose ${e.after ?? 'nothing'}` : `${e.subject.replace(/ on /, ' · ')} ${e.before ?? '–'} → ${e.after}`),
                h.button.attrs({ type: 'button', 'aria-label': `Undo: ${e.kind === 'removed' ? `removed ${e.subject}` : `${e.subject} ${e.before ?? ''} to ${e.after ?? ''}`}` }).on('click', WorkspaceMessage.Reverted({ event: e.id })).children('Undo'),
              ))),
            )
          : null,
        putAway.length
          ? h.div.class('est-away').children(
              h.span.class('est-away-label').children('PUT AWAY · WORK KEPT'),
              ...putAway.map((m) => h.button.key(m).attrs({ type: 'button' }).on('click', layout({ op: 'mount', module: m, mode: 'full', region: CATALOGUE[m].regions.includes('right') ? 'right' : CATALOGUE[m].regions[0]! })).children(`Bring back ${CATALOGUE[m].title.toLowerCase()}`)),
            )
          : null,
      )
    }

    if (open) return surround()
    const lamp = h.props.assistantLabel.startsWith('live') ? 'is-live' : h.props.assistantLabel.startsWith('fault') ? 'is-fault' : 'is-offline'
    return h.div.class(`ws ${open ? 'ws-open' : 'ws-guided'} ${right.length ? 'has-right' : 'no-right'} ${left.length || established ? 'has-left' : 'no-left'}`).children(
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
      h.main.class('ws-grid').children(
        h.aside.class('ws-col ws-left').attr('aria-label', 'Established').children(established, ...left.map(placed)),
        h.div.class('ws-col ws-centre').children(conversation),
        h.aside.class('ws-col ws-right').attr('aria-label', 'Instruments').children(...right.map(placed)),
      ),
      h.footer.class('ws-foot').children(
        h.span.children(`BOARD rev ${d.state.revision}`),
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
              open ? 'Delete this conversation and everything established? This cannot be undone.' : 'Clear this experience\'s saved record?',
              h.button.attrs({ type: 'button' }).class('is-danger').on('click', WorkspaceMessage.ConfirmedReset({ confirm: true })).children('Delete'),
              h.button.attrs({ type: 'button' }).class('is-quiet').on('click', WorkspaceMessage.ConfirmedReset({ confirm: false })).children('Keep'),
            )
          : h.button.attrs({ type: 'button' }).class('is-quiet').on('click', WorkspaceMessage.ClickedReset()).children(open ? 'New conversation…' : 'Reset'),
      ),
    )

    /** Open conversations: Surround 16's page. Chat in the centre, what is established on the left, instruments right. */
    function surround() {
      const lines = P.livingSummary(d)
      const mixer = d.instances.find((i) => i.module === 'comparison')
      const others = d.instances.filter((i) => i.module !== 'conversation' && i !== mixer)
      const away = d.away.filter((m) => !d.instances.some((i) => i.module === m))
      const changes = d.events.filter((e) => ((e.kind === 'weight' || e.kind === 'rating') ? e.before !== null : e.kind === 'choice' || e.kind === 'removed')).slice(-2).reverse()
      const said = (e: (typeof changes)[number]) => (e.kind === 'removed' ? `Removed ${e.subject}` : e.kind === 'choice' ? (e.after ? `Accepted ${e.after}` : `Took back ${e.before}`) : `${e.subject.replace(/ on /, ' · ')} ${e.before} → ${e.after}`)
      const answered = d.turns.filter((t) => t.by).at(-1)?.by ?? null
      const pill = (who: 'rules' | 'device', name: string) => h.span.class(answered === who ? 'on cur' : d.turns.some((t) => t.by === who) ? 'on' : '').children(h.i.attr('aria-hidden', 'true'), name)
      const summary = lines.length || away.length
      const chat = conv ? Conversation(h, {
        key: conv.id,
        props: { ...convProps, surround: { title: d.turns[0]?.question ?? 'New conversation', onBoard: [...(summary ? ['gray' as const] : []), ...(mixer ? ['navy' as const] : []), ...others.map(() => 'ochre' as const)] } },
        onEmit: {
          RequestedSend: (e) => WorkspaceMessage.RequestedSend({ question: e.question, excluded: e.excluded }),
          RequestedCancel: () => WorkspaceMessage.RequestedCancel(),
          RequestedProposal: (e) => WorkspaceMessage.RequestedProposal({ id: e.id, accept: e.accept }),
          RequestedProposals: (e) => WorkspaceMessage.RequestedProposals({ ids: e.ids }),
        },
        onFailure: () => WorkspaceMessage.FailedModule({ instance: conv.id }), fallback: fallback('Conversation'), slots: { attached: null },
      }) : null
      return h.div.class(`s16 ${mixer || others.length ? 'has-right' : ''}`).children(
        h.header.class('bar').children(
          h.h1.children(h.b.children('BLACKBOARD'), ' / SURROUND'),
          h.span.class('ladder').attrs({ title: 'Who answers: rules first, then the model on this Mac' }).children(pill('rules', 'RULES'), pill('device', 'ON-DEVICE MODEL')),
          h.span.class('ctl').children(
            model.confirmReset
              ? h.span.class('sure').children('DELETE THIS CONVERSATION?', h.button.class('btn sm orange').attrs({ type: 'button' }).on('click', WorkspaceMessage.ConfirmedReset({ confirm: true })).children(h.span.children('Delete')), h.button.class('btn sm').attrs({ type: 'button' }).on('click', WorkspaceMessage.ConfirmedReset({ confirm: false })).children(h.span.children('Keep')))
              : h.button.class('btn sm').attrs({ type: 'button' }).on('click', WorkspaceMessage.ClickedReset()).children(h.span.children('Start over')),
          ),
        ),
        h.props.notice ? h.p.class('notice').attr('role', 'status').children(h.props.notice) : null,
        h.main.children(
          h.div.class('chat').children(chat),
          h.aside.class('side s16-left').attr('aria-label', 'Established').children(
            summary
              ? h.section.class('po').children(
                  h.header.class('poh').children(h.i.class('dot').attr('aria-hidden', 'true'), h.h2.class('nm').children('LIVING SUMMARY')),
                  h.div.class('pob sum').children(
                    h.ul.children(...lines.map((l) => h.li.key(`${l.key} ${l.text}`).class(l.strong ? 'is-kept' : '').children(
                      h.button.class('t').attrs({ type: 'button', 'aria-label': `Go to turn ${l.turn}` }).on('click', WorkspaceMessage.ClickedTurn({ turn: l.turn })).children(`#${String(l.turn).padStart(2, '0')}`), h.span.children(l.text),
                    ))),
                    changes.length || away.length
                      ? h.div.class('props').children(
                          ...away.map((m) => h.div.key(m).class('prop').children(h.span.children(CATALOGUE[m].title === 'Comparison' ? 'Decision Mixer' : CATALOGUE[m].title, h.small.children('put away · work kept')),
                            h.button.class('btn sm dark').attrs({ type: 'button', 'aria-label': `Bring back ${CATALOGUE[m].title.toLowerCase()}` }).on('click', layout({ op: 'mount', module: m, mode: 'full', region: CATALOGUE[m].regions.includes('right') ? 'right' : CATALOGUE[m].regions[0]! })).children(h.span.children('Show')))),
                          ...changes.map((e) => h.div.key(e.id).class('prop').children(h.span.children(said(e), h.small.children('changed by you')),
                            h.button.class('btn sm').attrs({ type: 'button', 'aria-label': `Undo: ${said(e)}` }).on('click', WorkspaceMessage.Reverted({ event: e.id })).children(h.span.children('Undo')))),
                        )
                      : null,
                  ),
                )
              : null,
          ),
          h.aside.class('side s16-right').attr('aria-label', 'Instruments').children(
            mixer
              ? Mixer(h, { key: mixer.id, props: P.mixerProps(x, d, mixer.pinned === true), onFailure: () => WorkspaceMessage.FailedModule({ instance: mixer.id }), fallback: fallback('The Decision Mixer'), onEmit: {
                  RequestedWeight: (e) => decided('comparison')({ kind: 'assumption', assumption: e.assumption, value: e.value }),
                  RequestedSelect: (e) => decided('comparison')({ kind: 'select', entity: e.entity }),
                  RequestedRate: (e) => WorkspaceMessage.Rated({ entity: e.entity, criterion: e.criterion, value: e.value }),
                  RequestedRemove: (e) => WorkspaceMessage.Removed({ entity: e.entity }),
                  RequestedReset: () => WorkspaceMessage.ResetWeights(),
                  RequestedPin: (e) => layout({ op: 'pin', instance: mixer.id, pinned: e.pinned }),
                  RequestedPutAway: () => layout({ op: 'unmount', instance: mixer.id }),
                } })
              : null,
            // Not redesigned yet: the other instruments keep their own inside, on a plain sheet.
            ...others.map((i) => h.section.key(i.id).class('po').children(
              h.header.class('poh').children(h.i.class('dot ochre').attr('aria-hidden', 'true'), h.h2.class('nm').children(CATALOGUE[i.module].title.toUpperCase()),
                h.button.class('mini').attrs({ type: 'button', 'aria-label': `Put away ${CATALOGUE[i.module].title} (its work is kept)` }).on('click', layout({ op: 'unmount', instance: i.id })).children('×')),
              h.div.class('pob').children(body(i)),
            )),
          ),
        ),
      )
    }
  },
})

/**
 * Studio view: rail · conversation · Blackboard.
 *
 * Every catalogue primitive has exactly one host renderer here. Interactive
 * objects render as buttons (keyboard reachable) that dispatch typed messages;
 * nothing in a representation can attach its own handler.
 *
 * Correspondence: an object under the pointer (`model.hover`) or in the
 * selection is marked on both sides — inline references in the chat and the
 * object on the Blackboard.
 */

import type { Document, HtmlBuilder } from 'foldkit/html'
import { Option } from 'effect'

import { artifactDocument } from './artifact.js'
import { labelOf } from './context.js'
import { starters } from './director.js'
import { blocks, inlines, streamSafe } from './markdown.js'
import { Message, type ExplicitAction } from './message.js'
import { type ChatEntry, type Model, type Pane, active, assumptionValues } from './model.js'
import { AutoGrow, FollowStudioChat, RevealActiveTab, TrackRailExpanded } from './mount.js'
import { evaluate, objectIndex, type Expr, type Node, type Representation, type Tone } from './spec.js'
import { nudgeFrom, undiscussed } from './update.js'
import { OverviewId, overviewOf, promotable } from './derive.js'

type H = HtmlBuilder<Message>
type Html = ReturnType<H['div']>

const nf = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 1 })
const minus = (s: string) => s.replace('-', '−')
const fmt = (value: number, unit?: string) => {
  if (!Number.isFinite(value)) return '—'
  const compact = unit === 'CHF' && Math.abs(value) >= 10_000 ? `${nf.format(value / 1000)}k` : nf.format(value)
  const signed = minus(compact)
  return unit && unit !== '%' ? `${signed} ${unit}` : unit === '%' ? `${signed} %` : signed
}
const fmtFull = (value: number, unit?: string) => (Number.isFinite(value) ? `${minus(nf.format(value))}${unit ? (unit === '%' ? ' %' : ` ${unit}`) : ''}` : '—')

const time = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })
}

/** Object ids whose content differs from the previous revision. */
const changedIds = (pane: Pane): Set<string> => {
  const before = pane.history[0]
  if (!before) return new Set()
  const snapshot = (root: unknown): Map<string, string> => {
    const out = new Map<string, string>()
    const visit = (value: unknown): void => {
      if (Array.isArray(value)) { value.forEach(visit); return }
      if (!value || typeof value !== 'object') return
      const record = value as Record<string, unknown>
      if (typeof record['id'] === 'string' && !('children' in record)) out.set(record['id'], JSON.stringify(record))
      Object.values(record).forEach(visit)
    }
    visit(root)
    return out
  }
  const old = snapshot(before.root)
  const changed = new Set<string>()
  for (const [id, json] of snapshot(pane.rep.root)) if (old.get(id) !== json) changed.add(id)
  return changed
}

const nodesOf = (node: Node): Node[] => [node, ...('children' in node ? node.children.flatMap(nodesOf) : [])]

/** What a representation is, named from its first substantive node. */
const kindNames: Partial<Record<Node['type'], string>> = {
  diagram: 'Diagramm', matrix: 'Matrix', table: 'Tabelle', board: 'Plan', timeline: 'Zeitachse',
  assumptions: 'Rechner', records: 'Befunde', sources: 'Quellen', artifact: 'Artefakt',
}
const kindPriority: ReadonlyArray<Node['type']> = ['matrix', 'diagram', 'board', 'timeline', 'assumptions', 'artifact', 'table', 'records', 'sources']
const kindOf = (root: Node): Node['type'] | undefined => {
  const types = new Set(nodesOf(root).map((n) => n.type))
  return kindPriority.find((t) => types.has(t))
}
/** First substantive node in reading order (decides how a companion pane shares the width). */
const leadType = (root: Node): Node['type'] | undefined => nodesOf(root).find((n) => kindNames[n.type])?.type
const tabId = (paneId: string) => `tab-${paneId.replace(/[^\w-]/g, '_')}`

/** Human edits (assumption values, moved cards) that touch objects in this pane. */
const hasHumanEdits = (pane: Pane, c: ReturnType<typeof active>) => {
  const ids = objectIndex(pane.rep.root)
  return [...Object.keys(c.assumptions), ...Object.keys(c.cards)].some((id) => ids.has(id))
}

export const studioView = (model: Model, h: H, deps: { restoreNote: string | undefined; bootedAt: string }): Document => {
  const c = active(model)
  const selected = new Set(c.selection.map((s) => s.objectId))
  const hover = model.hover ?? null
  const values = assumptionValues(c)
  const busy = !!model.streaming
  // Until the human sizes it (drag or keyboard), the thread keeps its fixed measure and the Blackboard takes all
  // remaining width. A human-set width wins.
  const autoBoard = !model.boardSized
  const boardWidth = `${model.boardWidth}px`

  const hoverOn = (id: string) => [h.OnMouseEnter(Message.HoveredObject({ objectId: id })), h.OnMouseLeave(Message.HoveredObject({ objectId: null }))]

  // Labels of representations still arriving with the streaming answer: never paint a raw id.
  const pendingLabels = new Map<string, { kind: string; label: string }>()
  const streamingPatch = model.streaming?.patch as { upsert?: ReadonlyArray<Representation> } | null | undefined
  for (const rep of streamingPatch?.upsert ?? []) for (const [id, entry] of objectIndex(rep.root)) pendingLabels.set(id, entry)
  // One thousands separator everywhere (de-CH typographic apostrophe).
  const typo = (text: string) => text.replace(/(\d)'(\d{3})/g, '$1’$2')

  // ------------------------------------------------------------ inline text
  const inlineNodes = (text: string): Array<Html | string> =>
    inlines(text).map((part) => {
      switch (part.kind) {
        case 'text': return typo(part.text)
        case 'strong': return h.strong([], [typo(part.text)])
        case 'em': return h.em([], [part.text])
        case 'code': return h.code([], [part.text])
        case 'ref': {
          const label = labelOf(c, part.id)
          if (!label) {
            const pending = pendingLabels.get(part.id)
            return pending
              ? h.span([h.Class('ref pending'), h.Title('Erscheint gleich auf dem Blackboard')], [pending.label])
              : h.span([h.Class('ref missing'), h.Title('Nicht mehr auf dem Blackboard')], [part.id])
          }
          return h.span([
            h.Role('button'), h.Tabindex(0),
            h.Class(`ref${selected.has(part.id) ? ' on' : ''}${hover === part.id ? ' linked' : ''}`),
            h.Title(`${label.kind} · auf dem Blackboard zeigen`),
            h.OnClick(Message.ClickedRef({ objectId: part.id })),
            ...hoverOn(part.id),
            h.OnKeyDownPreventDefault((key) => (key === 'Enter' || key === ' ' ? Option.some(Message.ClickedRef({ objectId: part.id })) : Option.none())),
          ], [label.label])
        }
      }
    })

  const prose = (markdown: string, cls = 'prose'): Html =>
    h.div([h.Class(cls)], blocks(markdown).map((b) => {
      switch (b.kind) {
        case 'heading': return b.level <= 2 ? h.h3([h.Class('md-h')], inlineNodes(b.text)) : h.h4([h.Class('md-h')], inlineNodes(b.text))
        case 'paragraph': return h.p([], inlineNodes(b.text))
        case 'quote': return h.blockquote([], [h.p([], inlineNodes(b.text))])
        case 'rule': return h.hr([])
        case 'code': return h.div([h.Class('md-code')], [
          ...(b.lang ? [h.div([h.Class('md-code-head')], [b.lang])] : []),
          h.pre([], [h.code([], [b.text])]),
        ])
        case 'list': return (b.ordered ? h.ol : h.ul)([], b.items.map((i) => h.li([], inlineNodes(i))))
        case 'table': return h.div([h.Class('md-table')], [h.table([], [
          h.thead([], [h.tr([], b.head.map((cell, i) => h.th([h.Class(b.align[i] === 'end' ? 'num' : '')], inlineNodes(cell))))]),
          h.tbody([], b.rows.map((row) => h.tr([], row.map((cell, i) => h.td([h.Class(b.align[i] === 'end' ? 'num' : '')], inlineNodes(cell)))))),
        ])])
      }
    }))

  // ------------------------------------------------------------ rail
  const pinnedPanes = model.conversations.flatMap((conv) => conv.panes.filter((p) => p.pinned).map((p) => ({ conv, p }))).slice(0, 6)
  const rail = h.nav([h.Class('rail'), h.AriaLabel('Navigation')], [
    h.div([h.Class('rail-top')], [
      h.div([h.Class('brand')], [h.span([h.Class('mark'), h.AriaHidden(true)], []), h.span([], ['Blackboard'])]),
      h.button([h.Type('button'), h.Class('icon rail-close'), h.AriaLabel('Navigation schliessen'), h.OnClick(Message.ToggledRail())], [closeIcon(h)]),
    ]),
    h.button([h.Type('button'), h.Class('new-chat'), h.OnClick(Message.StartedConversation())], [plusIcon(h), h.span([], ['Neues Gespräch'])]),
    h.div([h.Class('rail-group grow')], [
      h.h2([h.Class('rail-h')], ['Gespräche']),
      ...model.conversations.map((conv) =>
        h.button([
          h.Type('button'),
          h.Class(`rail-item conv${conv.id === c.id ? ' current' : ''}`),
          h.AriaCurrent(conv.id === c.id ? 'page' : 'false'),
          h.OnClick(Message.SelectedConversation({ id: conv.id })),
        ], [h.span([h.Class('conv-title')], [conv.title])])),
    ]),
    ...(pinnedPanes.length ? [h.div([h.Class('rail-group')], [
      h.h2([h.Class('rail-h')], ['Angeheftet']),
      ...pinnedPanes.map(({ conv, p }) => h.button([
        h.Type('button'), h.Class('rail-item pinned-item'),
        h.OnClick(Message.OpenedRecentPane({ conversationId: conv.id, paneId: p.rep.id })),
      ], [pinIcon(h), h.span([h.Class('conv-title')], [p.rep.title]), h.span([h.Class('rail-sub')], [conv.title])])),
    ])] : []),
    h.div([h.Class('rail-foot')], [
      h.p([h.Class('rail-note'), h.Title('Antworten stammen aus Fixtures, kein Modell angebunden')], ['Synthetisch · Fixtures, kein Modell']),
      h.button([h.Type('button'), h.Class('link'), h.OnClick(Message.ResetStudio())], ['Labor zurücksetzen']),
    ]),
  ])

  // ------------------------------------------------------------ chat
  const streaming = model.streaming && model.streaming.conversationId === c.id ? model.streaming : null
  const lastUserId = [...c.messages].reverse().find((m) => m.role === 'user')?.id
  const lastAssistantId = [...c.messages].reverse().find((m) => m.role === 'assistant')?.id

  const iconButton = (label: string, icon: Html, message: Message, extra: string = '') =>
    h.button([h.Type('button'), h.Class(`msg-act${extra}`), h.AriaLabel(label), h.Title(label), h.OnClick(message)], [icon])

  const message = (entry: ChatEntry, live = false): Html => {
    if (entry.role === 'user') {
      const last = entry.id === lastUserId
      return h.li([h.Class(`msg user${model.editing === entry.id ? ' editing' : ''}`), h.Key(entry.id)], [
        h.div([h.Class('msg-who')], [
          h.span([h.Class('who')], ['Sie']),
          ...(entry.context.length ? [h.span([h.Class('who-with')], ['mit']), ...entry.context.map((ref) =>
            h.button([h.Type('button'), h.Class(`ctx${hover === ref.objectId ? ' linked' : ''}${selected.has(ref.objectId) ? ' on' : ''}`), h.Title(ref.kind), h.OnClick(Message.ClickedRef({ objectId: ref.objectId })), ...hoverOn(ref.objectId)], [ref.label]))] : []),
        ]),
        h.div([h.Class('msg-body')], [prose(entry.markdown)]),
        h.div([h.Class(`msg-actions${last ? ' last' : ''}`)], [
          ...(entry.packet ? [iconButton('Was die KI sieht', infoIcon(h), Message.InspectedPacket({ messageId: entry.id }))] : []),
          iconButton(model.copied === entry.id ? 'Kopiert' : 'Kopieren', model.copied === entry.id ? checkIcon(h) : copyIcon(h), Message.CopiedMessage({ messageId: entry.id })),
          ...(last && !busy ? [iconButton('Bearbeiten', editIcon(h), Message.EditedLast())] : []),
        ]),
      ])
    }
    const last = entry.id === lastAssistantId
    const thinking = live && streaming !== null && streaming.shown === 0
    const blocksToPromote = !live ? promotable(entry) : []
    return h.li([h.Class(`msg assistant${live ? ' live' : ''}`), h.Key(live ? 'live' : entry.id), ...(live ? [h.AriaBusy(true)] : [])], [
      thinking
        ? h.div([h.Class('thinking'), h.Role('status')], [h.span([h.Class('thinking-dot'), h.AriaHidden(true)], []), 'Denkt nach'])
        : prose(live ? streamSafe(entry.markdown) : entry.markdown),
      ...(entry.refused ? [h.p([h.Class('refused'), h.Role('status')], [entry.refused])] : []),
      ...(entry.stopped ? [h.p([h.Class('stopped')], ['Angehalten. Das Blackboard wurde nicht verändert.'])] : []),
      // One produced row per representation this answer created or evolved: a row that opens the pane.
      ...(!live && entry.touched.length ? [h.div([h.Class('produced'), h.Role('group'), h.AriaLabel('Auf dem Blackboard')], entry.touched.map((id) => {
        const pane = c.panes.find((p) => p.rep.id === id)
        if (!pane) return h.span([h.Class('produced-row gone'), h.Title('Nicht mehr auf dem Blackboard')], [h.span([h.Class('pr-title')], [id])])
        const type = kindOf(pane.rep.root)
        return h.button([
          h.Type('button'), h.Class(`produced-row${c.focusPaneId === id ? ' on' : ''}`),
          h.Title('Auf dem Blackboard öffnen'), h.OnClick(Message.FocusedPane({ paneId: id })),
        ], [
          kindIcon(h, type),
          h.span([h.Class('pr-title')], [pane.rep.title]),
          h.span([h.Class('pr-kind')], [type ? kindNames[type]! : 'Darstellung']),
          ...(pane.revision > 1 ? [h.span([h.Class('pr-ver')], [`Fassung ${pane.revision}`])] : []),
          ...(pane.pinned ? [pinIcon(h)] : []),
          ...(hasHumanEdits(pane, c) ? [h.span([h.Class('mine-dot'), h.Title('enthält Ihre Änderungen')], [h.span([h.Class('sr')], ['enthält Ihre Änderungen'])])] : []),
        ])
      }))] : []),
      ...(!live ? [h.div([h.Class(`msg-actions${last ? ' last' : ''}`)], [
        iconButton(model.copied === entry.id ? 'Kopiert' : 'Kopieren', model.copied === entry.id ? checkIcon(h) : copyIcon(h), Message.CopiedMessage({ messageId: entry.id })),
        ...(last && !busy ? [iconButton('Neu generieren', retryIcon(h), Message.RetriedLast())] : []),
        ...blocksToPromote.map((index) => {
          const id = `chat.${entry.id}.b${index}`
          const there = c.panes.some((p) => p.rep.id === id)
          return h.button([
            h.Type('button'), h.Class(`promote${there ? ' done' : ''}`),
            h.OnClick(there ? Message.FocusedPane({ paneId: id }) : Message.PromotedBlock({ messageId: entry.id, block: index })),
          ], [there ? 'Auf dem Blackboard' : (blocks(entry.markdown)[index]?.kind === 'table' ? 'Tabelle aufs Blackboard' : 'Liste aufs Blackboard')])
        }),
        h.span([h.Class('spacer')], []),
        ...(entry.origin === 'replay' ? [h.span([h.Class('origin'), h.Title('Antwort im Modellformat, während der Entwicklung verfasst und über den Katalog-Validator geladen — kein Live-Modell')], ['Wiedergabe'])] : []),
      ])] : []),
    ])
  }

  const emptyChat = h.div([h.Class('empty')], [
    h.h2([h.Class('empty-title')], ['Woran denken wir heute?']),
    h.p([h.Class('empty-lede')], ['Das Gespräch bleibt hier. Was dabei an Struktur entsteht — Alternativen, Zahlen, Befunde, Pläne —, legt Blackboard daneben ab, wo Sie damit weiterarbeiten.']),
    h.div([h.Class('starters')], starters.map((s) => h.button([h.Type('button'), h.Class('starter'), h.OnClick(Message.ClickedStarter({ prompt: s.prompt }))], [
      h.span([h.Class('starter-label')], [s.label]),
      h.span([h.Class('starter-prompt')], [s.prompt]),
    ]))),
  ])

  // Context: what the workspace is telling the conversation.
  const edits = undiscussed(c, 'edit-assumption')
  const moves = undiscussed(c, 'move-card')
  const kinds = new Set(c.selection.map((s) => s.kind))
  const one = c.selection.length === 1 ? c.selection[0] : undefined
  const actions: Array<[ExplicitAction, string]> = []
  if (c.selection.length >= 2 && kinds.size === 1 && (kinds.has('Option') || kinds.has('Befund'))) actions.push(['compare', 'Vergleichen'])
  if (one && ['Entscheidung', 'Option', 'Befund'].includes(one.kind)) actions.push(['ask-why', 'Warum?'])
  if (one && (one.kind === 'Quelle' || one.objectId.startsWith('s.'))) actions.push(['inspect-source', 'Relevanz prüfen'])
  if (one && ['Komponente', 'Datenpunkt', 'Offene Frage', 'Aufgabe', 'Phase', 'Kennzahl'].includes(one.kind)) actions.push(['investigate', 'Untersuchen'])
  const actButton = (action: ExplicitAction, label: string) =>
    h.button([h.Type('button'), h.Class('act'), h.Disabled(busy), h.OnClick(Message.ClickedAction({ action }))], [label])
  const countOf = (list: ReadonlyArray<{ objectIds: ReadonlyArray<string> }>) => new Set(list.flatMap((e) => e.objectIds)).size
  const trayRows: Html[] = [
    ...(c.selection.length ? [h.div([h.Class('tray-row sel')], [
      h.div([h.Class('tray-chips')], c.selection.map((s) => h.span([h.Class(`chip${hover === s.objectId ? ' linked' : ''}`), h.Title(s.kind), ...hoverOn(s.objectId)], [
        h.span([h.Class('chip-label')], [s.label]),
        h.button([h.Type('button'), h.Class('chip-x'), h.AriaLabel(`${s.label} aus dem Kontext entfernen`), h.OnClick(Message.RemovedContext({ objectId: s.objectId }))], [closeIcon(h)]),
      ]))),
      h.div([h.Class('tray-acts')], actions.map(([action, label]) => actButton(action, label))),
    ])] : []),
    ...(edits.length ? [h.div([h.Class('tray-row')], [
      h.div([h.Class('tray-chips')], [h.span([h.Class('chip human')], [`${countOf(edits)} geänderte Annahme${countOf(edits) === 1 ? '' : 'n'}`])]),
      h.div([h.Class('tray-acts')], [actButton('edit-assumption', 'Auswirkungen besprechen')]),
    ])] : []),
    ...(moves.length ? [h.div([h.Class('tray-row')], [
      h.div([h.Class('tray-chips')], [h.span([h.Class('chip human')], [`${countOf(moves)} verschobene Aufgabe${countOf(moves) === 1 ? '' : 'n'}`])]),
      h.div([h.Class('tray-acts')], [actButton('move-card', 'Plan neu bewerten')]),
    ])] : []),
    ...(c.pendingArtifact ? [h.div([h.Class('tray-row')], [
      h.div([h.Class('tray-chips')], [h.span([h.Class('chip human')], [`Simulator-Szenario: ${String(c.pendingArtifact.payload['weeks'] ?? '?').replace('.', ',')} Wochen`])]),
      h.div([h.Class('tray-acts')], [
        h.button([h.Type('button'), h.Class('quiet'), h.OnClick(Message.DiscardedArtifactEvent())], ['Verwerfen']),
        actButton('artifact-event', 'Im Gespräch aufgreifen'),
      ]),
    ])] : []),
  ]

  const composer = h.form([h.Class('composer'), h.OnSubmit(Message.SubmittedDraft())], [
    h.button([h.Type('button'), h.Class('jump'), h.AriaLabel('Zum Ende des Gesprächs'), h.Title('Zum Ende'), h.OnClick(Message.JumpedToLatest())], [arrowDownIcon(h)]),
    h.div([h.Class(`composer-box${trayRows.length ? ' with-tray' : ''}`)], [
      ...(model.editing ? [h.div([h.Class('editing-bar')], [
        h.span([], ['Letzte Frage bearbeiten — die Antwort wird ersetzt, das Blackboard behält alle Fassungen.']),
        h.button([h.Type('button'), h.Class('quiet'), h.OnClick(Message.CancelledEdit())], ['Abbrechen']),
      ])] : []),
      ...(trayRows.length ? [h.div([h.Class('tray'), h.Role('group'), h.AriaLabel('Kontext aus dem Blackboard')], trayRows)] : []),
      h.textarea([
        h.AriaLabel('Nachricht'), h.Rows(1),
        h.Placeholder(c.selection.length ? 'Frage zur Auswahl …' : c.messages.length ? 'Antworten …' : 'Nachricht an Blackboard …'),
        h.Value(c.draft), h.OnInput((value) => Message.ChangedDraft({ value })),
        h.OnMount(AutoGrow()),
        h.OnKeyDownPreventDefault((key, mods) => key === 'Enter' && !mods.shiftKey && !mods.altKey && !mods.metaKey && !mods.ctrlKey
          ? Option.some(Message.SubmittedDraft()) : Option.none()),
      ]),
      h.div([h.Class('composer-foot')], [
        h.span([h.Class('composer-hint')], [c.selection.length ? `${c.selection.length} Element${c.selection.length === 1 ? '' : 'e'} als Kontext · ↵ senden` : '↵ senden · ⇧↵ Zeile']),
        streaming
          ? h.button([h.Type('button'), h.Class('send stop'), h.AriaLabel('Antwort anhalten'), h.Title('Anhalten (Esc)'), h.OnClick(Message.StoppedStream())], [stopIcon(h)])
          : h.button([h.Type('submit'), h.Class('send'), h.AriaLabel(model.editing ? 'Bearbeitete Frage senden' : 'Senden'), h.Disabled(!c.draft.trim() || busy)], [sendIcon(h)]),
      ]),
    ]),
  ])

  const packetEntry = model.inspectPacket ? c.messages.find((m) => m.id === model.inspectPacket) : undefined

  const narrowSwitch = h.div([h.Class('segmented narrow-only'), h.Role('tablist'), h.AriaLabel('Ansicht')], [
    h.button([h.Type('button'), h.Role('tab'), h.AriaSelected(model.narrowView === 'chat'), h.Class(model.narrowView === 'chat' ? 'on' : ''), h.OnClick(Message.SelectedNarrowView({ view: 'chat' }))], ['Chat']),
    h.button([h.Type('button'), h.Role('tab'), h.AriaSelected(model.narrowView === 'board'), h.Class(model.narrowView === 'board' ? 'on' : ''), h.OnClick(Message.SelectedNarrowView({ view: 'board' }))], [
      'Blackboard',
      ...(model.boardUnseen && model.narrowView === 'chat' ? [h.span([h.Class('unseen'), h.AriaLabel('neu')], [])] : []),
    ]),
  ])

  const chat = h.main([h.Class('chat'), h.AriaLabel('Gespräch')], [
    h.header([h.Class('chat-head')], [
      h.button([h.Type('button'), h.Class('icon rail-toggle'), h.AriaLabel('Navigation ein- oder ausblenden'), h.OnMount(TrackRailExpanded()), h.OnClick(Message.ToggledRail())], [sidebarIcon(h)]),
      h.h1([h.Class('chat-title')], [c.title]),
      narrowSwitch,
    ]),
    ...(deps.restoreNote && !model.restoreDismissed && c.messages.length && (c.messages.at(-1)?.at ?? '') < deps.bootedAt ? [h.div([h.Class('restore'), h.Role('status')], [
      h.span([], [deps.restoreNote]),
      h.button([h.Type('button'), h.Class('icon small'), h.AriaLabel('Hinweis schliessen'), h.OnClick(Message.DismissedRestore())], [closeIcon(h)]),
    ])] : []),
    c.messages.length === 0 && !streaming
      ? emptyChat
      : h.ol([h.Class('messages'), h.OnMount(FollowStudioChat()), h.AriaLive('polite')], [
          ...c.messages.map((m) => message(m)),
          ...(streaming ? [message({ ...streaming.entry, markdown: streaming.entry.markdown.slice(0, streaming.shown) || '' }, true)] : []),
        ]),
    composer,
    ...(packetEntry?.packet ? [h.div([h.Class('sheet'), h.Role('dialog'), h.AriaLabel('Kontextpaket')], [
      h.div([h.Class('sheet-head')], [
        h.div([], [h.strong([], ['Was die KI sieht']), h.p([h.Class('sheet-sub')], ['Das begrenzte Kontextpaket dieser Frage — Auswahl, Ihre Änderungen, Fokus.'])]),
        h.button([h.Type('button'), h.Class('icon small'), h.AriaLabel('Schliessen'), h.OnClick(Message.ClosedPacket())], [closeIcon(h)]),
      ]),
      h.pre([h.Class('packet')], [packetEntry.packet]),
    ])] : []),
  ])

  // ------------------------------------------------------------ node renderers
  const pick = (paneId: string, id: string) => Message.ToggledObject({ paneId, objectId: id })
  const toneClass = (tone: Tone | undefined) => (tone ? ` tone-${tone}` : '')

  const render = (node: Node, pane: Pane, changed: ReadonlySet<string>): Html => {
    const paneId = pane.rep.id
    const derived = pane.rep.derived ?? {}
    const valueOf = (ref: string) => (ref in values ? values[ref]! : evaluate({ ref } as Expr, values, derived))
    const mark = (id: string) => `${selected.has(id) ? ' selected' : ''}${hover === id ? ' linked' : ''}${changed.has(id) ? ' changed' : ''}`
    const child = (n: Node) => render(n, pane, changed)
    switch (node.type) {
      case 'section':
        return h.section([h.Class(`n-section${node.title ? ' titled' : ''}`)], [
          ...(node.title ? [h.h3([h.Class('n-title')], [node.title])] : []),
          ...(node.note ? [h.p([h.Class('n-note')], [node.note])] : []),
          ...node.children.map(child),
        ])
      case 'grid':
        return h.div([h.Class('n-grid'), h.Style({ '--cols': String(Math.min(4, Math.max(1, node.columns))) })], node.children.map(child))
      case 'text':
        return prose(node.markdown, 'prose n-text')
      case 'callout': {
        if (node.showIf) {
          const v = valueOf(node.showIf.ref)
          if (!Number.isFinite(v) || (node.showIf.min !== undefined && v < node.showIf.min) || (node.showIf.max !== undefined && v >= node.showIf.max)) return h.span([h.Hidden(true)], [])
        }
        return h.div([h.Class(`n-callout${toneClass(node.tone)}`), ...(node.showIf ? [h.Role('status')] : [])], [
          ...(node.title ? [h.strong([h.Class('callout-title')], [node.title])] : []),
          prose(node.markdown),
        ])
      }
      case 'metric': {
        const value = node.derived ? valueOf(node.derived) : (node.value ?? Number.NaN)
        const tone = node.tone ?? (node.derived === 'reserve' || node.derived === 'reserveShare' ? (value < 0 ? 'critical' : node.derived === 'reserveShare' && value < 8 ? 'caution' : undefined) : undefined)
        return h.button([h.Type('button'), h.Class(`n-metric${mark(node.id)}${toneClass(tone)}`), h.AriaPressed(String(selected.has(node.id))), h.OnClick(pick(paneId, node.id)), ...hoverOn(node.id)], [
          h.span([h.Class('metric-label')], [...(tone && tone !== 'neutral' ? [h.span([h.Class(`tone-dot tone-${tone}`), h.AriaHidden(true)], [])] : []), node.label]),
          h.span([h.Class('metric-value')], [
            minus(node.unit === 'CHF' && Math.abs(value) >= 10_000 ? nf.format(value / 1000) + 'k' : Number.isFinite(value) ? nf.format(value) : '—'),
            ...(node.unit ? [h.small([], [node.unit === 'CHF' ? ' CHF' : ` ${node.unit}`])] : []),
          ]),
          ...(node.note ? [h.span([h.Class('metric-note')], [node.note])] : []),
        ])
      }
      case 'table':
        return h.div([h.Class('n-table')], [h.table([], [
          h.thead([], [h.tr([], node.columns.map((col) => h.th([h.Class(col.align === 'end' ? 'num' : ''), h.Attribute('scope', 'col')], [col.label])))]),
          h.tbody([], node.rows.map((row) => h.tr([
            h.Class(`${node.selectable ? 'pickable' : ''}${mark(row.id)}${toneClass(row.tone)}`),
            ...(node.selectable ? [h.Tabindex(0), h.AriaSelected(selected.has(row.id)), h.OnClick(pick(paneId, row.id)), ...hoverOn(row.id), h.OnKeyDownPreventDefault((key) => (key === 'Enter' || key === ' ' ? Option.some(pick(paneId, row.id)) : Option.none()))] : []),
          ], node.columns.map((col) => {
            const v = row.cells[col.key]
            return h.td([h.Class(col.align === 'end' ? 'num' : '')], [typeof v === 'number' ? minus(nf.format(v)) : (v ?? '')])
          })))),
        ])])
      case 'matrix': {
        const weightOf = (cr: (typeof node.criteria)[number]) => (cr.assumption && values[cr.assumption] !== undefined ? values[cr.assumption]! : cr.weight)
        const total = (id: string) => node.criteria.reduce((sum, cr) => sum + (node.scores[id]?.[cr.id] ?? 0) * weightOf(cr), 0)
        const max = Math.max(1, node.criteria.reduce((sum, cr) => sum + 5 * weightOf(cr), 0))
        const best = [...node.options].sort((a, b) => total(b.id) - total(a.id))[0]?.id
        const col = (id: string) => `${id === best ? ' best-col' : ''}${mark(id)}`
        const weightClass = (cr: (typeof node.criteria)[number]) => `weight${cr.assumption && c.assumptions[cr.assumption] ? ' edited' : ''}`
        // Narrow Blackboards (phone, stacked split): option totals pinned on top, each criterion a row with one
        // narrow column per option, so a criterion still compares across options without sideways scrolling.
        const cards = h.div([h.Class('matrix-cards'), h.Style({ '--n': String(node.options.length) })], [
          h.div([h.Class('mc-opts')], node.options.map((o) => h.button([
            h.Type('button'), h.Class(`mc-opt${o.id === best ? ' best' : ''}${mark(o.id)}`), h.AriaPressed(String(selected.has(o.id))), h.OnClick(pick(paneId, o.id)), ...hoverOn(o.id),
          ], [
            h.span([h.Class('mc-label')], [o.label]),
            h.span([h.Class('mc-total')], [h.span([h.Class('total-num')], [`${total(o.id)}`]), h.span([h.Class('mc-max')], [` / ${max}`])]),
            h.span([h.Class('total-bar')], [h.span([h.Style({ width: `${(total(o.id) / max) * 100}%` })], [])]),
            h.span([h.Class('best-note')], [o.id === best ? 'vorn' : '\u00a0']),
          ]))),
          ...node.criteria.map((cr) => h.div([h.Class('mc-row')], [
            h.div([h.Class('mc-crit')], [cr.label, h.span([h.Class(weightClass(cr)), h.Title('Gewicht')], [`×${weightOf(cr)}`])]),
            h.div([h.Class('mc-cells')], node.options.map((o) => {
              const s = node.scores[o.id]?.[cr.id] ?? 0
              return h.span([h.Class(`mc-cell${o.id === best ? ' best' : ''}${mark(o.id)}`), h.Role('img'), h.AriaLabel(`${o.label}: ${s} von 5`)], [0, 1, 2, 3, 4].map((i) => h.span([h.Class(i < s ? 'pip on' : 'pip')], [])))
            })),
          ])),
        ])
        return h.div([h.Class('matrix')], [cards, h.div([h.Class('n-matrix')], [h.table([], [
          h.thead([], [h.tr([], [
            h.th([h.Class('crit'), h.Attribute('scope', 'col')], ['Kriterium']),
            ...node.options.map((o) => h.th([h.Class(`opt${col(o.id)}`), h.Attribute('scope', 'col')], [h.button([h.Type('button'), h.Class(`opt-head${mark(o.id)}`), h.AriaPressed(String(selected.has(o.id))), h.OnClick(pick(paneId, o.id)), ...hoverOn(o.id)], [
              o.label,
            ])])),
          ])]),
          h.tbody([], [
            ...node.criteria.map((cr) => h.tr([], [
              h.th([h.Class('crit'), h.Attribute('scope', 'row')], [
                h.span([], [cr.label]),
                h.span([h.Class(`weight${cr.assumption && c.assumptions[cr.assumption] ? ' edited' : ''}`), h.Title('Gewicht')], [`×${weightOf(cr)}`]),
              ]),
              ...node.options.map((o) => {
                const s = node.scores[o.id]?.[cr.id] ?? 0
                return h.td([h.Class(`score${col(o.id)}`)], [
                  h.span([h.Class('score-cell'), h.Role('img'), h.AriaLabel(`${s} von 5`)], [
                    h.span([h.Class('score-v'), h.AriaHidden(true)], [String(s)]),
                    h.span([h.Class(`score-bar v${Math.max(0, Math.min(5, Math.round(s)))}`), h.AriaHidden(true)], []),
                  ]),
                ])
              }),
            ])),
            h.tr([h.Class('total')], [
              h.th([h.Class('crit'), h.Attribute('scope', 'row')], ['Gewichtet']),
              ...node.options.map((o) => h.td([h.Class(`${o.id === best ? 'best' : ''}${col(o.id)}`)], [
                h.span([h.Class('total-line')], [h.span([h.Class('total-num')], [`${total(o.id)}`]), ...(o.id === best ? [h.span([h.Class('best-note')], ['vorn'])] : [])]),
                h.span([h.Class('total-bar')], [h.span([h.Style({ width: `${(total(o.id) / max) * 100}%` })], [])]),
              ])),
            ]),
          ]),
        ])])])
      }
      case 'bars': {
        const items = node.items.map((i) => ({ ...i, v: i.assumption ? valueOf(i.assumption) : (i.value ?? 0) }))
        const max = Math.max(1, ...items.map((i) => Math.abs(i.v)))
        return h.figure([h.Class('n-bars')], [
          ...(node.title ? [h.figcaption([], [node.title])] : []),
          h.ul([], items.map((i) => h.li([], [h.button([
            h.Type('button'), h.Class(`bar-row${mark(i.id)}${toneClass(i.tone)}${i.v < 0 ? ' negative' : ''}`),
            h.AriaPressed(String(selected.has(i.id))), h.OnClick(pick(paneId, i.id)), ...hoverOn(i.id),
          ], [
            h.span([h.Class('bar-label')], [i.label]),
            h.span([h.Class('bar-track')], [h.span([h.Class('bar-fill'), h.Style({ width: `${Math.max(0.6, (Math.abs(i.v) / max) * 100)}%` })], [])]),
            h.span([h.Class('bar-value')], [fmt(i.v, node.unit)]),
          ])]))),
        ])
      }
      case 'diagram': return diagram(h, node, paneId, selected, hover, changed)
      case 'timeline': {
        const weeks = Array.from({ length: Math.max(1, node.span) }, (_, i) => i)
        const tones = new Set<string>(node.items.map((i) => i.tone ?? 'none'))
        const legend: Array<[string, string]> = ([['positive', 'erledigt'], ['accent', 'in Arbeit'], ['none', 'geplant'], ['caution', 'Risiko']] as Array<[string, string]>).filter(([t]) => tones.has(t))
        return h.div([h.Class('n-timeline'), h.Style({ '--span': String(node.span) })], [
          h.div([h.Class('tl-scroll')], [
            h.div([h.Class('tl-head'), h.AriaHidden(true)], [h.span([], []), ...weeks.map((w) => h.span([], [`W${w + 1}`]))]),
            ...node.items.flatMap((item, index) => [
              ...(item.lane && item.lane !== node.items[index - 1]?.lane ? [h.div([h.Class('tl-group')], [item.lane])] : []),
              h.div([h.Class(`tl-row${mark(item.id)}`), ...hoverOn(item.id)], [
                h.span([h.Class('tl-label')], [item.label]),
                ...weeks.map((w) => h.span([h.Class('tl-cell'), h.Style({ gridColumn: String(w + 2) }), h.AriaHidden(true)], [])),
                h.button([
                  h.Type('button'),
                  h.Class(`tl-bar${item.milestone ? ' milestone' : ''}${toneClass(item.tone)}${mark(item.id)}`),
                  h.Style({ gridColumn: `${item.start + 2} / span ${Math.max(1, item.length)}` }),
                  h.AriaLabel(`${item.label}: Woche ${item.start + 1} bis ${item.start + item.length}${!item.milestone && item.length >= 3 ? ` · ${item.length} W` : ''}`),
                  h.AriaPressed(String(selected.has(item.id))),
                  h.OnClick(pick(paneId, item.id)),
                ], [item.milestone ? '' : (item.length >= 3 ? `${item.length} W` : '')]),
              ]),
            ]),
          ]),
          ...(legend.length > 1 || node.items.some((i) => i.milestone) ? [h.div([h.Class('tl-legend')], [
            ...legend.map(([t, l]) => h.span([], [h.span([h.Class(`sw tone-${t}`)], []), l])),
            ...(node.items.some((i) => i.milestone) ? [h.span([], [h.span([h.Class('sw milestone')], []), 'Meilenstein'])] : []),
          ])] : []),
        ])
      }
      case 'board': {
        const laneOf = (id: string, proposed: string) => c.cards[id] ?? proposed
        return h.div([h.Class(`n-board${model.dragCard ? ' dragging' : ''}`), h.Style({ '--lanes': String(node.lanes.length) })], node.lanes.map((lane, li) => {
          const cards = node.cards.filter((card) => laneOf(card.id, card.lane) === lane.id)
          return h.section([
            h.Class(`lane${model.dragOver === lane.id ? ' over' : ''}`), h.AriaLabel(lane.label),
            h.AllowDrop(), h.OnDrop(Message.DroppedCard({ paneId, lane: lane.id })),
            h.OnDragEnter(Message.DraggedOverLane({ lane: lane.id })),
          ], [
            h.h3([h.Class('lane-head')], [h.span([], [lane.label]), h.span([h.Class('count')], [String(cards.length)])]),
            ...cards.map((card) => {
              const moved = c.cards[card.id] !== undefined
              return h.div([
                h.Class(`card${mark(card.id)}${moved ? ' moved' : ''}${model.dragCard === card.id ? ' lifted' : ''}`), h.Draggable(true),
                h.OnDragStart(Message.StartedCardDrag({ cardId: card.id })), h.OnDragEnd(Message.EndedDrag()),
                ...hoverOn(card.id),
              ], [
                h.button([h.Type('button'), h.Class('card-main'), h.AriaPressed(String(selected.has(card.id))), h.OnClick(pick(paneId, card.id))], [
                  h.span([h.Class('card-title')], [card.title]),
                  ...(card.owner || moved ? [h.span([h.Class('card-meta')], [
                    ...(card.owner ? [card.owner] : []),
                    ...(moved ? [h.span([h.Class('moved-note')], [card.owner ? ' · von Ihnen verschoben' : 'von Ihnen verschoben'])] : []),
                  ])] : []),
                ]),
                h.div([h.Class('card-moves')], [
                  ...(li > 0 ? [h.button([h.Type('button'), h.Class('mini'), h.AriaLabel(`${card.title} nach ${node.lanes[li - 1]!.label}`), h.Title(`Nach ${node.lanes[li - 1]!.label}`), h.OnClick(Message.MovedCard({ paneId, cardId: card.id, lane: node.lanes[li - 1]!.id }))], [chevronIcon(h, 'left')])] : []),
                  ...(li < node.lanes.length - 1 ? [h.button([h.Type('button'), h.Class('mini'), h.AriaLabel(`${card.title} nach ${node.lanes[li + 1]!.label}`), h.Title(`Nach ${node.lanes[li + 1]!.label}`), h.OnClick(Message.MovedCard({ paneId, cardId: card.id, lane: node.lanes[li + 1]!.id }))], [chevronIcon(h, 'right')])] : []),
                ]),
              ])
            }),
            ...(cards.length === 0 ? [h.p([h.Class('lane-empty')], ['Hierher ziehen'])] : []),
          ])
        }))
      }
      case 'records':
        return h.ul([h.Class(`n-records v-${node.variant}`)], node.items.map((item, index) => h.li([], [h.button([
          h.Type('button'), h.Class(`record${mark(item.id)}${toneClass(item.tone)}`),
          h.AriaPressed(String(selected.has(item.id))), h.OnClick(pick(paneId, item.id)), ...hoverOn(item.id),
        ], [
          h.span([h.Class('rec-mark'), h.AriaHidden(true)], [
            node.variant === 'option' ? String.fromCharCode(65 + index) : node.variant === 'question' ? '?' : '',
          ]),
          h.span([h.Class('rec-body')], [
            h.span([h.Class('rec-title')], [item.title]),
            ...(item.detail ? [h.span([h.Class('rec-detail')], [item.detail])] : []),
            ...(item.sources?.length || item.strength ? [h.span([h.Class('rec-meta')], [
              ...(item.strength ? [h.span([h.Class('strength'), h.Title(`Belegstärke ${item.strength} von 3`)], [
                h.span([h.Class('strength-label')], [['', 'schwach belegt', 'gut belegt', 'stark belegt'][item.strength] ?? '']),
              ])] : []),
              ...(item.sources ?? []).map((s) => h.span([h.Class('src-tag')], [labelOf(c, s)?.label ?? s])),
            ])] : []),
          ]),
          ...(item.meta ? [h.span([h.Class(`rec-badge${item.meta === 'Empfohlen' || item.tone === 'positive' ? ' rec' : ''}`)], [item.meta])] : []),
        ])])))
      case 'sources':
        return h.ul([h.Class('n-sources')], node.items.map((s) => h.li([], [h.button([
          h.Type('button'), h.Class(`source${mark(s.id)}`), h.AriaPressed(String(selected.has(s.id))), h.OnClick(pick(paneId, s.id)), ...hoverOn(s.id),
        ], [
          h.span([h.Class('src-title')], [s.title]),
          h.span([h.Class('src-origin')], [[s.origin, s.year ? String(s.year) : '', s.kind ?? ''].filter(Boolean).join(' · ')]),
          ...(s.excerpt ? [h.span([h.Class('src-excerpt')], [`„${s.excerpt}“`])] : []),
        ])])))
      case 'assumptions':
        return h.div([h.Class('n-assumptions')], node.items.map((item) => {
          const edit = c.assumptions[item.id]
          const value = values[item.id] ?? item.value
          const share = item.max > item.min ? ((value - item.min) / (item.max - item.min)) * 100 : 0
          return h.div([h.Class(`assumption${edit ? ' edited' : ''}${mark(item.id)}`), ...hoverOn(item.id)], [
            h.div([h.Class('as-row')], [
              h.button([h.Type('button'), h.Class('as-label'), h.AriaPressed(String(selected.has(item.id))), h.OnClick(pick(paneId, item.id))], [item.label]),
              h.output([h.Class('as-value')], [fmtFull(value, item.unit)]),
            ]),
            h.input([
              h.Type('range'), h.Min(String(item.min)), h.Max(String(item.max)), h.Step(String(item.step)), h.Value(String(value)),
              h.AriaLabel(item.label), h.Style({ '--p': `${share}%` }),
              h.OnInput((v) => Message.ChangedAssumption({ paneId, id: item.id, value: Number(v) })),
            ]),
            ...(edit ? [h.div([h.Class('as-edit')], [
              h.span([h.Class('as-edit-note')], [`Ihr Wert · Vorschlag ${fmtFull(edit.proposed, item.unit)}`]),
              h.button([h.Type('button'), h.Class('link'), h.OnClick(Message.ResetAssumption({ id: item.id }))], ['Zurücksetzen']),
            ])] : []),
          ])
        }))
      case 'action':
        return h.button([h.Type('button'), h.Class('n-action'), h.Disabled(busy), h.OnClick(Message.ClickedPaneAction({ paneId, prompt: node.prompt }))], [node.label, arrowRightIcon(h)])
      case 'artifact':
        return h.figure([h.Class('n-artifact')], [
          h.figcaption([h.Title('Läuft isoliert: ohne Netzwerk, Speicher oder Zugriff auf diese Seite')], [h.span([h.Class('artifact-title')], [node.title])]),
          h.keyed('iframe')(`${paneId}/${node.id}/${pane.revision}/${prefersDark() ? 'd' : 'l'}`, [
            h.Title(node.title),
            h.Sandbox('allow-scripts'),
            h.Attribute('referrerpolicy', 'no-referrer'),
            h.Attribute('allow', ''),
            h.DataAttribute('artifact-id', node.id),
            h.DataAttribute('pane-id', paneId),
            h.Srcdoc(artifactDocument(node.html, prefersDark())),
            h.Style({ height: `${Math.min(720, Math.max(120, model.artifactHeights[`${paneId}/${node.id}`] ?? node.height ?? 280))}px` }),
          ], []),
        ])
    }
  }

  // ------------------------------------------------------------ board
  const artifactIds = new Set(c.panes.flatMap((p) => [...objectIndex(p.rep.root).entries()].filter(([, v]) => v.kind === 'Artefakt').map(([id]) => id)))
  const bridgeHere = model.bridgeLog.filter((b) => artifactIds.has(b.artifactId) || (b.artifactId === '—' && artifactIds.size > 0))
  const overview = overviewOf(c)
  const overviewPane: Pane | undefined = overview ? { rep: overview, revision: 0, turnId: '', pinned: false, history: [] } : undefined
  const focus = c.focusPaneId === OverviewId && overviewPane ? overviewPane : (c.panes.find((p) => p.rep.id === c.focusPaneId) ?? c.panes[0])
  const ordered = [...(overviewPane ? [overviewPane] : []), ...c.panes.filter((p) => p.pinned), ...c.panes.filter((p) => !p.pinned)]
  const pendingPatch = streaming?.patch as { upsert: Array<{ id: string; title: string }> } | null | undefined
  const secondary = model.split ? c.panes.find((p) => p.pinned && p !== focus) : undefined
  const canSplit = c.panes.some((p) => p.pinned && p !== focus)
  // Without an explicit split, the neighbouring representation sits beside the focus once the Blackboard is wide
  // enough (CSS container query on .board). Artifacts never auto-open beside: they run code.
  const rotated = focus ? [...ordered.slice(ordered.indexOf(focus) + 1), ...ordered.slice(0, Math.max(0, ordered.indexOf(focus)))] : []
  const companion = secondary ? undefined : rotated.find((p) => p !== focus && p !== overviewPane && !nodesOf(p.rep.root).some((n) => n.type === 'artifact'))
  const evenSplit = !!companion && leadType(companion.rep.root) === 'diagram'
  const paneView = (pane: Pane, role: 'primary' | 'secondary' | 'auto'): Html => {
    const derivedPane = pane.rep.id === OverviewId
    const fresh = !derivedPane && pane.turnId === lastAssistantId && pane.history.length > 0
    const arrived = !derivedPane && pane.turnId === lastAssistantId
    const changed = fresh ? changedIds(pane) : new Set<string>()
    const turn = c.messages.find((m) => m.id === pane.turnId)
    const human = hasHumanEdits(pane, c)
    const meta: Html[] = derivedPane ? [] : [
      ...(pane.revision > 1 ? [h.span([h.Title(turn ? `aus der Antwort von ${time(turn.at)}` : '')], [`Fassung ${pane.revision}`])] : []),
      ...(changed.size ? [h.span([h.Class('changed-note'), h.Title(`${changed.size} ${changed.size === 1 ? 'Element' : 'Elemente'} neu oder geändert`)], [`${changed.size} geändert`])] : []),
      ...(human ? [h.span([h.Class('human')], ['Ihre Änderungen'])] : []),
      ...(pane.pinned ? [h.span([h.Class('pinned-note')], ['Angeheftet'])] : []),
    ]
    return h.div([
      h.Class(`pane ${role === 'auto' ? 'secondary auto' : role}${streaming && pendingPatch?.upsert.some((r) => r.id === pane.rep.id) ? ' refreshing' : ''}`),
      h.Key(`${role}/${pane.rep.id}`),
      ...(role === 'primary' ? [h.Id('bb-panel'), h.Role('tabpanel'), h.AriaLabelledBy(tabId(pane.rep.id))] : [h.Role('region'), h.AriaLabel(pane.rep.title)]),
    ], [
      // Title block: title with the icon tools on its line, the purpose beneath (full), meta beneath when there is any.
      h.div([h.Class('pane-head')], [
        h.div([h.Class('pane-title-row')], [
          h.h2([], [pane.rep.title]),
          ...(derivedPane ? [] : [h.div([h.Class('pane-tools')], [
            ...(pane.history.length && !pane.pinned ? [h.button([h.Type('button'), h.Class('tool'), h.AriaLabel('Vorherige Fassung wiederherstellen'), h.Title('Vorherige Fassung wiederherstellen'), h.OnClick(Message.RestoredRevision({ paneId: pane.rep.id }))], [historyIcon(h)])] : []),
            h.button([h.Type('button'), h.Class(`tool${pane.pinned ? ' on' : ''}`), h.AriaPressed(String(pane.pinned)), h.AriaLabel(pane.pinned ? 'Angeheftet' : 'Anheften'), h.Title(pane.pinned ? 'Angeheftete Fassungen werden nicht überschrieben' : 'Diese Fassung festhalten'), h.OnClick(Message.ToggledPin({ paneId: pane.rep.id }))], [pinIcon(h)]),
            ...(!pane.pinned ? [h.button([h.Type('button'), h.Class('tool'), h.AriaLabel('Darstellung schliessen'), h.Title('Schliessen'), h.OnClick(Message.ClosedPane({ paneId: pane.rep.id }))], [closeIcon(h)])] : []),
          ])]),
        ]),
        ...(pane.rep.purpose ? [h.p([h.Class('purpose')], [pane.rep.purpose])] : []),
        ...(meta.length ? [h.div([h.Class('pane-meta')], meta)] : []),
      ]),
      h.keyed('div')(`${pane.rep.id}/${pane.revision}`, [h.Class(`pane-body${arrived ? ' arriving' : ''}`)], [render(pane.rep.root, pane, changed)]),
    ])
  }
  const shownLabels = c.selection.slice(0, 2).map((s) => s.label).join(' · ')
  const board = h.aside([h.Class(`board${secondary ? ' split' : ''}`), h.AriaLabel('Blackboard'), h.Style({ '--board-w': boardWidth })], [
    h.div([
      h.Class('handle'), h.Role('separator'), h.AriaOrientation('vertical'), h.AriaLabel('Breite des Blackboards'), h.Tabindex(0),
      // A focusable separator must expose a value; while the Blackboard fills, the text says so.
      h.AriaValuenow(model.boardWidth), ...(model.boardSized ? [] : [h.Attribute('aria-valuetext', 'füllt den verfügbaren Platz')]),
      h.OnPointerDown(() => Option.some(Message.StartedResize())),
      h.OnKeyDownPreventDefault((key) => {
        if (key !== 'ArrowLeft' && key !== 'ArrowRight') return Option.none()
        // While the board fills, nudge from the width it is actually rendered at, measured at key time.
        const rendered = typeof document === 'undefined' ? undefined : document.querySelector('.board')?.getBoundingClientRect().width
        return Option.some(nudgeFrom(model, rendered, key === 'ArrowLeft' ? 40 : -40))
      }),
    ], []),
    h.header([h.Class(`board-head${streaming && pendingPatch ? ' busy' : ''}`)], [
      h.div([h.Class('tabs'), h.Role('tablist'), h.AriaLabel('Darstellungen'), h.OnMount(RevealActiveTab())], [
        ...ordered.map((p) => h.button([
          h.Type('button'), h.Role('tab'), h.AriaSelected(p === focus), h.Id(tabId(p.rep.id)), h.DataAttribute('pane', p.rep.id),
          h.Tabindex(p === focus ? 0 : -1), ...(p === focus ? [h.AriaControls('bb-panel')] : []),
          h.Class(`tab${p === focus ? ' on' : ''}${p === secondary ? ' beside' : ''}${p === companion ? ' beside auto' : ''}${p.pinned ? ' pinned' : ''}${p === overviewPane ? ' overview' : ''}${pendingPatch?.upsert.some((r) => r.id === p.rep.id) ? ' updating' : ''}`),
          h.OnClick(Message.FocusedPane({ paneId: p.rep.id })),
          // Roving focus: ←/→/Home/End focus the neighbouring pane (RevealActiveTab moves DOM focus); Alt+←/→ reorders.
          h.OnKeyDownPreventDefault((key, mods) => {
            if (mods.altKey && p !== overviewPane && (key === 'ArrowLeft' || key === 'ArrowRight')) return Option.some(Message.MovedPaneBy({ paneId: p.rep.id, delta: key === 'ArrowLeft' ? -1 : 1 }))
            if (mods.altKey || mods.metaKey || mods.ctrlKey) return Option.none()
            const i = ordered.indexOf(p)
            const target = key === 'ArrowLeft' ? ordered[(i - 1 + ordered.length) % ordered.length] : key === 'ArrowRight' ? ordered[(i + 1) % ordered.length]
              : key === 'Home' ? ordered[0] : key === 'End' ? ordered[ordered.length - 1] : undefined
            return target ? Option.some(Message.FocusedPane({ paneId: target.rep.id })) : Option.none()
          }),
          ...(p === overviewPane ? [] : [
            h.Draggable(true), h.OnDragStart(Message.StartedPaneDrag({ paneId: p.rep.id })), h.OnDragEnd(Message.EndedDrag()),
            h.AllowDrop(), h.OnDrop(Message.DroppedPaneBefore({ paneId: p.rep.id })),
            h.Title('Ziehen zum Umordnen · Alt+←/→'),
          ]),
        ], [
          ...(p.pinned ? [pinIcon(h)] : []),
          h.span([h.Class('tab-label')], [p.rep.title]),
          ...(p === secondary || p === companion ? [h.span([h.Class('beside-mark'), h.AriaHidden(true)], [splitIcon(h)]), h.span([h.Class('sr beside-sr')], [', daneben gezeigt'])] : []),
          ...(p !== overviewPane && hasHumanEdits(p, c) ? [h.span([h.Class('mine-dot'), h.Title('enthält Ihre Änderungen')], [h.span([h.Class('sr')], ['enthält Ihre Änderungen'])])] : []),
        ])),
        ...(pendingPatch?.upsert.filter((r) => !c.panes.some((p) => p.rep.id === r.id)).map((r) => h.span([h.Class('tab ghost-tab'), h.AriaHidden(true)], [h.span([h.Class('tab-label')], [r.title])])) ?? []),
      ]),
      h.div([h.Class('board-tools')], [
        h.button([
          h.Type('button'), h.Class(`icon split-toggle${model.split ? ' on' : ''}`), h.Disabled(!canSplit),
          h.AriaPressed(String(model.split)), h.AriaLabel('Angeheftete Darstellung daneben zeigen'),
          h.Title(canSplit ? 'Angeheftete Darstellung daneben zeigen' : 'Heften Sie eine Darstellung an, um sie daneben zu zeigen'),
          h.OnClick(Message.ToggledSplit()),
        ], [splitIcon(h)]),
        h.button([h.Type('button'), h.Class(`icon log-toggle${model.showLog ? ' on' : ''}`), h.AriaPressed(String(model.showLog)), h.AriaLabel('Interaktionsprotokoll'), h.Title('Interaktionsprotokoll (technisch)'), h.OnClick(Message.ToggledLog())], [listIcon(h)]),
      ]),
    ]),
    focus
      ? (secondary
          ? h.div([h.Class('panes')], [paneView(focus, 'primary'), paneView(secondary, 'secondary')])
          : companion
            ? h.div([h.Class(`panes auto${evenSplit ? ' even' : ''}`)], [paneView(focus, 'primary'), paneView(companion, 'auto')])
            : paneView(focus, 'primary'))
      : h.div([h.Class('board-empty')], [
          ...(streaming && pendingPatch ? [
            h.div([h.Class('progress'), h.AriaHidden(true)], [h.span([], [])]),
            h.p([h.Class('board-empty-title')], [pendingPatch.upsert.map((r) => r.title).join(' · ')]),
            h.p([h.Class('board-empty-sub')], ['entsteht, sobald die Antwort steht']),
          ] : [
            h.p([h.Class('board-empty-title')], ['Noch leer']),
            h.p([h.Class('board-empty-sub')], ['Sobald das Gespräch Struktur bekommt, erscheint sie hier — und bleibt, während Sie weiterdenken.']),
            // What can appear here: informational, not actions.
            h.ul([h.Class('board-empty-kinds'), h.AriaLabel('Was hier entstehen kann')], ([
              ['matrix', 'Matrix', 'Alternativen gewichten und vergleichen'],
              ['diagram', 'Diagramm', 'Systeme und Abhängigkeiten'],
              ['board', 'Plan', 'Aufgaben und Zeitachse'],
              ['assumptions', 'Rechner', 'Annahmen verschieben, Folgen sehen'],
              ['records', 'Befunde', 'Quellen und offene Fragen'],
            ] as Array<[Node['type'], string, string]>).map(([type, name, what]) => h.li([], [kindIcon(h, type), h.span([h.Class('bek-name')], [name]), h.span([h.Class('bek-what')], [`— ${what}`])]))),
          ]),
        ]),
    // Selection bar: floats at the foot of the Blackboard; the actions happen where the selection is.
    ...(c.selection.length ? [h.div([h.Class('board-tray'), h.Role('group'), h.AriaLabel('Auswahl auf dem Blackboard')], [
      h.span([h.Class('board-tray-count')], [`${c.selection.length} ausgewählt`]),
      h.span([h.Class('board-tray-labels'), h.Title(c.selection.map((s) => s.label).join(' · '))], [
        h.span([h.Class('board-tray-names')], [shownLabels]),
        ...(c.selection.length > 2 ? [h.span([h.Class('board-tray-more')], [`+${c.selection.length - 2}`])] : []),
      ]),
      h.span([h.Class('board-tray-acts')], [
        ...actions.map(([action, label]) => actButton(action, label)),
        h.button([h.Type('button'), h.Class('act ghost-act'), h.OnClick(Message.AskedAboutSelection())], ['Fragen']),
        h.button([h.Type('button'), h.Class('quiet tray-clear'), h.Title('Auswahl aufheben (Esc)'), h.OnClick(Message.ClearedSelection())], ['Aufheben', h.kbd([h.Class('kh')], ['Esc'])]),
      ]),
    ])] : []),
    ...(model.showLog ? [h.div([h.Class('log'), h.Role('region'), h.AriaLabel('Interaktionsprotokoll')], [
      h.div([h.Class('log-head')], [h.h3([], ['Interaktionsprotokoll']), h.span([h.Class('faint')], ['typisiert, neueste zuerst'])]),
      h.ol([], [...c.interactions].reverse().slice(0, 14).map((i) => h.li([h.Class(i.explicit ? 'explicit' : '')], [
        h.code([], [i.type]),
        ' ', i.objectIds.map((id) => labelOf(c, id)?.label ?? id).join(', '),
        h.span([h.Class('faint')], [` · ${i.paneId || '—'} r${i.paneRevision} · ${time(i.at)}${i.explicit ? ' · Turn' : ''}`]),
      ]))),
      ...(bridgeHere.length ? [
        h.h3([], ['Artefakt-Brücke']),
        h.ol([], bridgeHere.slice(0, 6).map((b) => h.li([h.Class(b.accepted ? '' : 'rejected')], [b.accepted ? '✓ ' : '✕ ', b.detail, h.span([h.Class('faint')], [` · ${b.artifactId}`])]))),
      ] : []),
    ])] : []),
  ])

  return {
    title: `${c.title} · Blackboard`,
    lang: 'de',
    body: h.div([
      h.Class(`studio${model.railOpen ? '' : ' rail-closed'}${model.resizing ? ' resizing' : ''}${autoBoard ? ' board-auto' : ''} view-${model.narrowView}`),
      h.Style({ '--board-w': boardWidth }),
    ], [
      rail,
      h.div([h.Class('scrim'), h.AriaHidden(true), h.OnClick(Message.ToggledRail())], []),
      chat,
      board,
      ...(model.saveFailed ? [h.div([h.Class('toast'), h.Role('alert')], ['Lokales Speichern ist fehlgeschlagen. Änderungen gehen beim Neuladen verloren.'])] : []),
      ...(model.notice ? [h.div([h.Class('toast'), h.Role('status')], [model.notice, h.button([h.Type('button'), h.Class('link'), h.OnClick(Message.DismissedNotice())], ['OK'])])] : []),
    ]),
  }
}

const prefersDark = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches

// ------------------------------------------------------------ diagram

/** Greedy word wrap to at most `lines` lines of `width` characters; the last line ellipsises. */
const wrap = (text: string, width: number, lines: number): string[] => {
  const out: string[] = []
  let line = ''
  const words = text.split(/\s+/)
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!
    const next = line ? `${line} ${word}` : word
    if (next.length <= width) { line = next; continue }
    if (line) out.push(line)
    line = word
    if (out.length === lines - 1) {
      const rest = words.slice(i).join(' ')
      out.push(rest.length > width ? `${rest.slice(0, width - 1).trimEnd()}…` : rest)
      return out
    }
  }
  if (line) out.push(line)
  return out.slice(0, lines)
}

const diagram = (h: H, node: Extract<Node, { type: 'diagram' }>, paneId: string, selected: ReadonlySet<string>, hover: string | null, changed: ReadonlySet<string>): Html => {
  const layers = Math.max(1, ...node.nodes.map((n) => n.layer + 1))
  // Wide systems (four or more layers) read top-down so they fit a Blackboard column at real type size.
  const vertical = layers >= 4
  const nodeW = 164, gapX = vertical ? 20 : 44, gapY = vertical ? 46 : 14, padX = 12
  const labelLines = new Map(node.nodes.map((n) => [n.id, wrap(n.label, 19, 2)]))
  const detailLines = new Map(node.nodes.map((n) => [n.id, n.detail ? wrap(n.detail, 24, 2) : []]))
  const heightOf = (id: string) => 18 + (labelLines.get(id)!.length * 17) + (detailLines.get(id)!.length * 15) + 4
  const perLayer = Array.from({ length: layers }, (_, l) => node.nodes.filter((n) => n.layer === l))
  const pos = new Map<string, { x: number; y: number; h: number }>()
  const bands: Array<{ x: number; y: number; w: number; h: number; label: string | undefined }> = []
  let W: number
  let H: number
  if (vertical) {
    const widest = Math.max(...perLayer.map((l) => l.length))
    W = widest * nodeW + (widest - 1) * gapX + padX * 2
    const labelH = node.layers ? 26 : 8
    let y = 4
    perLayer.forEach((list, l) => {
      const rowH = Math.max(40, ...list.map((n) => heightOf(n.id)))
      const rowW = list.length * nodeW + Math.max(0, list.length - 1) * gapX
      let x = (W - rowW) / 2
      bands.push({ x: 4, y, w: W - 8, h: labelH + rowH + 12, label: node.layers?.[l] })
      list.forEach((n) => {
        pos.set(n.id, { x, y: y + labelH + (rowH - heightOf(n.id)) / 2, h: heightOf(n.id) })
        x += nodeW + gapX
      })
      y += labelH + rowH + 12 + (l < layers - 1 ? gapY - 12 : 0)
    })
    H = y + 6
  } else {
    const top = node.layers ? 34 : 12
    W = layers * nodeW + (layers - 1) * gapX + padX * 2
    const columnHeight = (list: typeof node.nodes) => list.reduce((sum, n) => sum + heightOf(n.id) + gapY, -gapY)
    const tallest = Math.max(...perLayer.map(columnHeight))
    H = top + tallest + 34
    perLayer.forEach((list, l) => {
      const x = padX + l * (nodeW + gapX)
      bands.push({ x: x - 8, y: 4, w: nodeW + 16, h: H - 8, label: node.layers?.[l] })
      let y = top + (tallest - columnHeight(list)) / 2
      list.forEach((n) => {
        const nh = heightOf(n.id)
        pos.set(n.id, { x, y, h: nh })
        y += nh + gapY
      })
    })
  }
  const focusId = [...selected].find((id) => pos.has(id)) ?? (hover && pos.has(hover) ? hover : undefined)
  const lit = (id: string) => selected.has(id) || hover === id
  const hasFocus = focusId !== undefined
  const touches = (e: { from: string; to: string }) => lit(e.from) || lit(e.to)
  const edge = (e: (typeof node.edges)[number], i: number) => {
    const a = pos.get(e.from), b = pos.get(e.to)
    if (!a || !b) return h.g([], [])
    let d: string
    const forward = vertical ? b.y > a.y + a.h / 2 : b.x > a.x
    const backward = vertical ? b.y + b.h / 2 < a.y : b.x < a.x
    if (vertical && forward) {
      const x1 = a.x + nodeW / 2, y1 = a.y + a.h, x2 = b.x + nodeW / 2, y2 = b.y - 5, my = (y1 + y2) / 2
      d = `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`
    } else if (vertical && backward) {
      const side = Math.max(a.x, b.x) + nodeW, x1 = a.x + nodeW, y1 = a.y + a.h / 2, x2 = b.x + nodeW + 5, y2 = b.y + b.h / 2
      d = `M${x1},${y1} C${side + 28},${y1} ${side + 28},${y2} ${x2},${y2}`
    } else if (vertical) {
      const leftToRight = b.x > a.x
      const x1 = leftToRight ? a.x + nodeW : a.x, x2 = leftToRight ? b.x - 5 : b.x + nodeW + 5, y1 = a.y + a.h / 2, y2 = b.y + b.h / 2
      d = `M${x1},${y1} L${x2},${y2}`
    } else if (forward) {
      const x1 = a.x + nodeW, y1 = a.y + a.h / 2, x2 = b.x - 5, y2 = b.y + b.h / 2, mx = (x1 + x2) / 2
      d = `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`
    } else if (backward) {
      const x1 = a.x + nodeW / 2, y1 = a.y + a.h, x2 = b.x + nodeW / 2, y2 = b.y + b.h + 5, low = Math.max(y1, y2) + 26
      d = `M${x1},${y1} C${x1},${low} ${x2},${low} ${x2},${y2}`
    } else {
      const x = a.x + nodeW / 2, y1 = a.y + (b.y > a.y ? a.h : 0), y2 = b.y + (b.y > a.y ? -5 : b.h + 5)
      d = `M${x},${y1} L${x},${y2}`
    }
    return h.path([h.Key(`e${i}`), h.D(d), h.Class(`edge${e.dashed ? ' dashed' : ''}${hasFocus ? (touches(e) ? ' lit' : ' dim') : ''}`), h.MarkerEnd(`url(#arrow-${paneId.replace(/[^\w-]/g, '')})`)], [])
  }
  const focused = focusId ? node.nodes.find((n) => n.id === focusId) : undefined
  const label = (id: string) => node.nodes.find((n) => n.id === id)?.label ?? id
  const incoming = focused ? node.edges.filter((e) => e.to === focused.id) : []
  const outgoing = focused ? node.edges.filter((e) => e.from === focused.id) : []
  const markerId = `arrow-${paneId.replace(/[^\w-]/g, '')}`
  return h.figure([h.Class('n-diagram')], [
    h.div([h.Class('diagram-scroll')], [h.svg([h.ViewBox(`0 0 ${W} ${H}`), h.Style({ width: '100%', maxWidth: `${Math.round(W * 1.08)}px`, minWidth: `${Math.round((W * 11) / 12)}px`, height: 'auto' }), h.Role('group'), h.AriaLabel('Diagramm')], [
      h.defs([], [h.marker([h.Id(markerId), h.Attribute('viewBox', '0 0 8 8'), h.Attribute('refX', '7'), h.Attribute('refY', '4'), h.Attribute('markerWidth', '6'), h.Attribute('markerHeight', '6'), h.Attribute('orient', 'auto-start-reverse')], [
        h.path([h.D('M0,0 L8,4 L0,8 z'), h.Class('arrow-head')], []),
      ])]),
      // Layer bands: hairline-separated rows (vertical) or columns (horizontal), no filled containers.
      ...(node.layers ? bands.map((band, i) => h.g([], [
        h.rect([h.X(String(band.x)), h.Y(String(band.y)), h.Width(String(band.w)), h.Height(String(band.h)), h.Class('layer-band')], []),
        ...(i > 0 ? [vertical
          ? h.line([h.X1('0'), h.Y1(String(band.y - 0.5)), h.X2(String(W)), h.Y2(String(band.y - 0.5)), h.Class('layer-line')], [])
          : h.line([h.X1(String(band.x - 0.5)), h.Y1('0'), h.X2(String(band.x - 0.5)), h.Y2(String(H)), h.Class('layer-line')], [])] : []),
        ...(band.label ? [h.text([h.X(String(band.x + 8)), h.Y(String(band.y + 16)), h.Class('layer-label')], [band.label])] : []),
      ])) : []),
      ...node.edges.map(edge),
      ...node.nodes.map((n) => {
        const p = pos.get(n.id)!
        const on = selected.has(n.id)
        const near = hasFocus && node.edges.some((e) => (e.from === n.id && lit(e.to)) || (e.to === n.id && lit(e.from)))
        const lines = labelLines.get(n.id)!
        const details = detailLines.get(n.id)!
        return h.g([
          h.Class(`dnode${on ? ' selected' : ''}${hover === n.id ? ' linked' : ''}${near ? ' near' : ''}${hasFocus && !lit(n.id) && !near ? ' dim' : ''}${n.tone ? ` tone-${n.tone}` : ''}${changed.has(n.id) ? ' changed' : ''}`),
          h.Transform(`translate(${p.x},${p.y})`),
          h.Tabindex(0), h.Role('button'), ...(n.detail ? [h.AriaDescription(n.detail)] : []), h.AriaPressed(String(on)),
          h.OnClick(Message.ToggledObject({ paneId, objectId: n.id })),
          h.OnMouseEnter(Message.HoveredObject({ objectId: n.id })), h.OnMouseLeave(Message.HoveredObject({ objectId: null })),
          h.OnKeyDownPreventDefault((key) => (key === 'Enter' || key === ' ' ? Option.some(Message.ToggledObject({ paneId, objectId: n.id })) : Option.none())),
        ], [
          h.rect([h.Width(String(nodeW)), h.Height(String(p.h)), h.Rx('6')], []),
          h.text([h.X('12'), h.Y('22'), h.Class('dn-label')], lines.map((line, i) => h.tspan([h.X('12'), h.Attribute('dy', i === 0 ? '0' : '17')], [line]))),
          ...(details.length ? [h.text([h.X('12'), h.Y(String(22 + lines.length * 17)), h.Class('dn-detail')], details.map((line, i) => h.tspan([h.X('12'), h.Attribute('dy', i === 0 ? '0' : '15')], [line])))] : []),
        ])
      }),
    ])]),
    // Narrow Blackboards: the same system as a layered outline at reading size, flow shown as "→" targets.
    h.ol([h.Class('diagram-outline'), h.AriaLabel('Diagramm als Liste')], perLayer.filter((list) => list.length).map((list) => h.li([h.Class('do-layer')], [
      ...(node.layers?.[list[0]!.layer] ? [h.div([h.Class('do-layer-label')], [node.layers[list[0]!.layer]!])] : []),
      h.ul([], list.map((n) => {
        const on = selected.has(n.id)
        const near = hasFocus && node.edges.some((e) => (e.from === n.id && lit(e.to)) || (e.to === n.id && lit(e.from)))
        const targets = node.edges.filter((e) => e.from === n.id)
        return h.li([], [h.button([
          h.Type('button'),
          h.Class(`do-node${on ? ' selected' : ''}${hover === n.id ? ' linked' : ''}${near ? ' near' : ''}${n.tone ? ` tone-${n.tone}` : ''}${changed.has(n.id) ? ' changed' : ''}`),
          h.AriaPressed(String(on)),
          h.OnClick(Message.ToggledObject({ paneId, objectId: n.id })),
          h.OnMouseEnter(Message.HoveredObject({ objectId: n.id })), h.OnMouseLeave(Message.HoveredObject({ objectId: null })),
        ], [
          h.span([h.Class('do-label')], [n.label]),
          ...(n.detail ? [h.span([h.Class('do-detail')], [n.detail])] : []),
          ...(on && node.edges.some((e) => e.to === n.id) ? [h.span([h.Class('do-flow do-from')], [`Von ${node.edges.filter((e) => e.to === n.id).map((e) => `${label(e.from)}${e.label ? ` (${e.label})` : ''}`).join(', ')}`])] : []),
          ...(targets.length ? [h.span([h.Class('do-flow')], [arrowRightIcon(h), targets.map((e) => `${label(e.to)}${on && e.label ? ` (${e.label})` : ''}`).join(', ')])] : []),
        ])])
      })),
    ]))),
    ...(focused ? [h.figcaption([h.Class('inspector'), h.AriaLive('polite')], [
      h.div([h.Class('inspector-title')], [focused.label]),
      ...(focused.detail ? [h.p([h.Class('inspector-detail')], [focused.detail])] : []),
      ...(incoming.length || outgoing.length ? [h.dl([h.Class('inspector-links')], [
        ...(incoming.length ? [h.dt([], ['Von']), h.dd([], incoming.map((e) => h.button([h.Type('button'), h.Class('inline-link'), h.OnClick(Message.ToggledObject({ paneId, objectId: e.from }))], [`${label(e.from)}${e.label ? ` · ${e.label}` : ''}`])))] : []),
        ...(outgoing.length ? [h.dt([], ['Nach']), h.dd([], outgoing.map((e) => h.button([h.Type('button'), h.Class('inline-link'), h.OnClick(Message.ToggledObject({ paneId, objectId: e.to }))], [`${label(e.to)}${e.label ? ` · ${e.label}` : ''}`])))] : []),
      ])] : []),
    ])] : [h.figcaption([h.Class('diagram-hint')], ['Element wählen, um Details und Verbindungen zu sehen.'])]),
  ])
}

// ------------------------------------------------------------ icons (functional only, 16px line icons)

const icon = (h: H, d: string, cls = 'i'): Html =>
  h.svg([h.Class(cls), h.ViewBox('0 0 16 16'), h.AriaHidden(true)], [h.path([h.D(d)], [])])
const pinIcon = (h: H) => icon(h, 'M6 2.5h4M7 2.5v4L4.5 9h7L9 6.5v-4M8 9v4.5', 'i pin-icon')
const closeIcon = (h: H) => icon(h, 'M4.5 4.5l7 7M11.5 4.5l-7 7')
const plusIcon = (h: H) => icon(h, 'M8 3.5v9M3.5 8h9')
const copyIcon = (h: H) => icon(h, 'M5.5 5.5V3.8c0-.7.6-1.3 1.3-1.3h5.4c.7 0 1.3.6 1.3 1.3v5.4c0 .7-.6 1.3-1.3 1.3h-1.7M3.8 5.5h5.4c.7 0 1.3.6 1.3 1.3v5.4c0 .7-.6 1.3-1.3 1.3H3.8c-.7 0-1.3-.6-1.3-1.3V6.8c0-.7.6-1.3 1.3-1.3z')
const checkIcon = (h: H) => icon(h, 'M3.5 8.5l3 3 6-7')
const editIcon = (h: H) => icon(h, 'M10.5 3l2.5 2.5L6 12.5H3.5V10z')
const retryIcon = (h: H) => icon(h, 'M12.5 8a4.5 4.5 0 1 1-1.3-3.2M12.5 3v2.5H10')
const sendIcon = (h: H) => icon(h, 'M8 12.5v-9M4 7.5l4-4 4 4')
const stopIcon = (h: H): Html => h.svg([h.Class('i'), h.ViewBox('0 0 16 16'), h.AriaHidden(true)], [h.rect([h.X('5'), h.Y('5'), h.Width('6'), h.Height('6'), h.Rx('1'), h.Class('fill')], [])])
const arrowDownIcon = (h: H) => icon(h, 'M8 3.5v9M4 8.5l4 4 4-4')
const arrowRightIcon = (h: H) => icon(h, 'M3.5 8h9M8.5 4l4 4-4 4')
const chevronIcon = (h: H, dir: 'left' | 'right') => icon(h, dir === 'left' ? 'M10 4L6 8l4 4' : 'M6 4l4 4-4 4')
const sidebarIcon = (h: H) => icon(h, 'M2.5 3.5h11v9h-11zM6 3.5v9')
const splitIcon = (h: H) => icon(h, 'M2.5 3.5h11v9h-11zM8 3.5v9')
const infoIcon = (h: H) => icon(h, 'M8 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8 7.3v3.7M8 5h.01')
const listIcon = (h: H) => icon(h, 'M3 4.5h10M3 8h10M3 11.5h6')
const historyIcon = (h: H) => icon(h, 'M3.2 8a4.8 4.8 0 1 0 1.4-3.4M3 3v2.6h2.6M8 5.5V8l1.8 1.3')
/** Small glyph naming a representation's kind (produced rows). */
const kindIcon = (h: H, type: Node['type'] | undefined): Html => {
  const d: Partial<Record<Node['type'], string>> = {
    diagram: 'M2.5 2.5h4.5v3.5H2.5zM9 2.5h4.5v3.5H9zM5.5 10h5v3.5h-5zM4.7 6v2h6.6V6M8 8v2',
    matrix: 'M2.5 2.5h11v11h-11zM2.5 6.2h11M2.5 9.8h11M6.2 2.5v11',
    table: 'M2.5 3.5h11v9h-11zM2.5 6.5h11M2.5 9.5h11',
    board: 'M2.5 2.5h3v11h-3zM6.5 2.5h3v7h-3zM10.5 2.5h3v9h-3z',
    timeline: 'M2.5 4h5M5 8h6M9 12h4.5',
    assumptions: 'M2.5 5h11M2.5 11h11M6 3.5v3M10.5 9.5v3',
    records: 'M5.5 4.5h8M5.5 8h8M5.5 11.5h6M2.5 4.5h.01M2.5 8h.01M2.5 11.5h.01',
    sources: 'M5.5 4.5h8M5.5 8h8M5.5 11.5h6M2.5 4.5h.01M2.5 8h.01M2.5 11.5h.01',
    artifact: 'M2.5 3.5h11v9h-11zM2.5 6h11',
  }
  return icon(h, (type && d[type]) ?? 'M3 3h10v10H3z', 'i kind-icon')
}

export type { Representation }

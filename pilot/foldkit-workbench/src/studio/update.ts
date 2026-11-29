import { streamSafe, nextShown, loadMath } from './markdown.js'
/**
 * The studio's single pure update.
 *
 * Rules:
 * 1. Selection establishes context and never starts a turn.
 * 2. Only an explicit action or a submitted message starts a turn. Each turn
 *    carries a bounded context packet built from this conversation alone.
 * 3. A turn's workspace patch is untrusted: it is decoded with the catalogue
 *    schema and refused as a whole when invalid; the previous view stays.
 * 4. Human-owned values (assumptions, card lanes, pins, selection) are kept
 *    beside representations, keyed by stable ids, so a regenerated
 *    representation cannot erase them. A pinned pane is never overwritten.
 * 5. Artifact messages arrive here already sender-bound and are reviewed
 *    against the artifact's own allowed events before they become context.
 */

import { Command } from 'foldkit'
import { Effect, Schema } from 'effect'
import type { Return } from 'foldkit/update'

import { postArtifactState, reviewArtifactMessage } from './artifact.js'
import { promoteBlock } from './derive.js'
import { buildPacket, findInPane, findObject, refFor } from './context.js'
import { respond } from './director.js'
import { Message, type ExplicitAction } from './message.js'
import {
  type ChatEntry, type ContextRef, type Conversation, type Interaction, type Model, type Pane,
  Persisted, StudioStorageKey, active, assumptionValues, emptyConversation, initialModel,
} from './model.js'
import { decodePatch, objectIndex, type Representation } from './spec.js'

type Result = Return<Model, Message>

export type StudioDeps = Readonly<{ now: () => string }>

export const SaveStudio = Command.define('SaveStudio', {
  args: { payload: Schema.String },
  messages: [Message.Saved, Message.FailedSave],
  execute: ({ payload }) => Effect.try({
    try: () => {
      globalThis.localStorage?.setItem(StudioStorageKey, payload)
      return Message.Saved()
    },
    catch: (cause) => String(cause),
  }).pipe(Effect.catch((cause) => Effect.succeed(Message.FailedSave({ message: String(cause) })))),
})

export const SendArtifactState = Command.define('SendArtifactState', {
  args: { artifactId: Schema.String, state: Schema.Record(Schema.String, Schema.Union([Schema.String, Schema.Number, Schema.Boolean])) },
  messages: [Message.SentArtifactState],
  execute: ({ artifactId, state }) => Effect.sync(() => {
    try { postArtifactState(artifactId, state) } catch { /* the frame may be gone */ }
    return Message.SentArtifactState()
  }),
})

export const CopyText = Command.define('CopyText', {
  args: { messageId: Schema.String, text: Schema.String },
  messages: [Message.FinishedCopy],
  execute: ({ messageId, text }) => Effect.promise(async () => {
    try {
      if (!globalThis.navigator?.clipboard?.writeText) throw new Error('Clipboard unavailable')
      await globalThis.navigator.clipboard.writeText(text)
      return Message.FinishedCopy({ messageId })
    } catch { return Message.FinishedCopy({ messageId: null }) }
  }),
})

export const ClearCopiedLater = Command.define('ClearCopiedLater', {
  args: { messageId: Schema.String },
  messages: [Message.ClearedCopied],
  execute: ({ messageId }) => Effect.promise(async () => {
    await new Promise(resolve => setTimeout(resolve, 1600))
    return Message.ClearedCopied({ messageId })
  }),
})

export const FocusComposer = Command.define('FocusComposer', {
  args: {},
  messages: [Message.Saved],
  execute: () => Effect.sync(() => {
    const field = globalThis.document?.querySelector<HTMLTextAreaElement>('.composer textarea')
    if (field) {
      field.focus()
      field.setSelectionRange(field.value.length, field.value.length)
    }
    return Message.Saved()
  }),
})

export const ScrollChatToEnd = Command.define('ScrollChatToEnd', {
  args: {},
  messages: [Message.Saved],
  execute: () => Effect.sync(() => {
    const list = globalThis.document?.querySelector<HTMLElement>('.messages')
    list?.scrollTo({ top: list.scrollHeight, behavior: 'instant' })
    return Message.Saved()
  }),
})

/** Plain text for the clipboard: workspace references become their labels. */
export const plainText = (c: Conversation, markdown: string): string =>
  markdown.replace(/\[\[([^\]]+)\]\]/g, (_, id: string) => refFor(c, id)?.label ?? id)

export const LoadMath = Command.define('LoadMath', {
  args: {},
  messages: [Message.LoadedMath],
  execute: () => Effect.promise(() => loadMath()).pipe(Effect.map((ready) => Message.LoadedMath({ ready }))),
})

export const encodeStudio = (model: Model): string =>
  JSON.stringify({ version: 1, conversations: model.conversations, activeId: model.activeId, boardWidth: model.boardWidth, boardSized: model.boardSized === true })

export const restoreStudio = (raw: string | null, at: string): { model: Model; restored: boolean; ignored: boolean } => {
  const fresh = initialModel(at)
  if (!raw) return { model: fresh, restored: false, ignored: false }
  try {
    const decoded = Schema.decodeUnknownResult(Persisted)(JSON.parse(raw))
    if (decoded._tag === 'Failure' || decoded.success.conversations.length === 0) return { model: fresh, restored: false, ignored: true }
    const { conversations, activeId } = decoded.success
    const boardWidth = clampWidth(decoded.success.boardWidth)
    // States saved before the flag existed carry no provenance. A width other than the 560 default is kept as a
    // fixed width (compatible with what was on screen); it may have been dragged or parked by an open split.
    const boardSized = decoded.success.boardSized ?? decoded.success.boardWidth !== DefaultBoardWidth
    const sequence = conversations.reduce((n, c) => n + c.messages.length + c.interactions.length + 1, 1)
    return {
      model: { ...fresh, conversations, activeId: conversations.some((c) => c.id === activeId) ? activeId : conversations[0]!.id, boardWidth, boardSized, sequence: sequence + 100 },
      restored: true,
      ignored: false,
    }
  } catch {
    return { model: fresh, restored: false, ignored: true }
  }
}

const MaxInteractions = 120
const MaxHistory = 5
/** Deterministic pacing: a short think, then a few words per tick, pausing at sentence and block ends. */
const ThinkTicks = 14
const pace = (seed: string, step: number) => {
  let h = 2166136261
  for (const ch of `${seed}:${step}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return (h >>> 0) % 1000
}
export const nextStreamCut = (text: string, from: number, seed: string, step: number): { shown: number; hold: number } => {
  const words = 1 + (pace(seed, step) % 4)
  let i = from
  for (let w = 0; w < words && i < text.length; w++) {
    while (i < text.length && /\s/.test(text[i]!)) i++
    while (i < text.length && !/\s/.test(text[i]!)) i++
  }
  const tail = text.slice(Math.max(0, i - 2), i + 2)
  const hold = /\n\n/.test(text.slice(i, i + 2)) ? 7 : /[.!?:]$/.test(text.slice(0, i)) ? 3 + (pace(seed, step + 7) % 3) : /\n/.test(tail) ? 2 : 0
  return { shown: Math.min(text.length, i), hold }
}

const updateActive = (model: Model, change: (c: Conversation) => Conversation): Model => ({
  ...model,
  conversations: model.conversations.map((c) => (c.id === model.activeId ? change(c) : c)),
})

const paneRevision = (c: Conversation, paneId: string) => c.panes.find((p) => p.rep.id === paneId)?.revision ?? 0

const record = (model: Model, c: Conversation, at: string, i: Omit<Interaction, 'id' | 'at' | 'paneRevision'>): [Conversation, Interaction, number] => {
  const interaction: Interaction = { ...i, id: `i-${model.sequence}`, at, paneRevision: paneRevision(c, i.paneId) }
  return [{ ...c, interactions: [...c.interactions, interaction].slice(-MaxInteractions), updatedAt: at }, interaction, model.sequence + 1]
}

/** Interactions of a type that happened after the last explicit action of the same family. */
export const undiscussed = (c: Conversation, type: 'edit-assumption' | 'move-card' | 'artifact-event'): Interaction[] => {
  let lastExplicit = -1
  c.interactions.forEach((i, index) => { if (i.type === type && i.explicit) lastExplicit = index })
  return c.interactions.filter((i, index) => index > lastExplicit && i.type === type && !i.explicit)
}

const userText = (action: ExplicitAction, selection: ReadonlyArray<ContextRef>, c: Conversation): string => {
  const names = selection.map((s) => `„${s.label}“`)
  const join = (list: string[]) => list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} und ${list.at(-1)}`
  switch (action) {
    case 'ask-why': return `Warum ${names[0] ?? 'das'}?`
    case 'compare': return `Vergleiche ${join(names)}.`
    case 'investigate': return `Untersuche ${names[0] ?? 'die Auswahl'}.`
    case 'inspect-source': return `Wie relevant ist ${names[0] ?? 'diese Quelle'}?`
    case 'edit-assumption': {
      const ids = [...new Set(undiscussed(c, 'edit-assumption').flatMap((i) => i.objectIds))]
      const labels = ids.map((id) => refFor(c, id)?.label ?? id)
      return `Was bedeuten meine Änderungen an ${join(labels.map((l) => `„${l}“`)) || 'den Annahmen'}?`
    }
    case 'move-card': return `Ich habe ${undiscussed(c, 'move-card').length === 1 ? 'eine Aufgabe' : 'Aufgaben'} verschoben. Bitte bewerte den Plan neu.`
    case 'artifact-event': return 'Ich habe im Simulator ein Szenario gewählt. Was heisst das für uns?'
  }
}

/** Start an assistant turn: compose the packet, run the director, review its patch. */
const beginTurn = (model: Model, text: string, interaction: Interaction | null, at: string, context?: ReadonlyArray<ContextRef>): Model => {
  if (model.streaming) return model
  const c0 = active(model)
  const c = context ? { ...c0, selection: [...context] } : c0
  const selection = interaction?.type === 'edit-assumption' || interaction?.type === 'move-card' || interaction?.type === 'artifact-event'
    ? []
    : c.selection
  const packet = buildPacket(c, text, interaction, selection)
  const userEntry: ChatEntry = {
    id: `m-${model.sequence}`, role: 'user', markdown: text, at,
    context: [...selection], packet: JSON.stringify(packet, null, 2), touched: [],
    ...(interaction ? { interactionId: interaction.id } : {}),
  }
  const withUser: Conversation = { ...c, messages: [...c.messages, userEntry], selection: [], draft: '', updatedAt: at }
  const turn = respond(withUser, packet)
  let patch: Representation[] | null = null
  let focus: string | undefined
  let basis: ReadonlyArray<{ id: string; revision: number }> | undefined
  let refused: string | undefined
  if (turn.patch !== null && turn.patch !== undefined) {
    const decoded = decodePatch(turn.patch)
    const stale = decoded._tag === 'Success' ? staleBasis(withUser, decoded.success.basis) : null
    if (decoded._tag === 'Success' && stale) {
      refused = stale
    } else if (decoded._tag === 'Success') {
      patch = [...decoded.success.upsert]
      focus = decoded.success.focus
      basis = decoded.success.basis
    } else {
      refused = 'Die vorgeschlagene Darstellung war ungültig und wurde nicht übernommen. Die bisherige Arbeitsfläche bleibt erhalten.'
    }
  }
  const assistant: ChatEntry = {
    id: `m-${model.sequence + 1}`, role: 'assistant', markdown: turn.markdown, at, context: [],
    touched: patch?.map((r) => r.id) ?? [], ...(refused ? { refused } : {}), ...(turn.origin ? { origin: turn.origin } : {}),
  }
  return {
    ...updateActive(model, () => withUser),
    sequence: model.sequence + 2,
    narrowView: 'chat',
    editing: null,
    streaming: {
      conversationId: c.id, entry: assistant, shown: 0, step: 0, hold: ThinkTicks,
      patch: patch ? { upsert: patch, focus, ...(basis ? { basis } : {}) } : null,
      scenario: turn.scenario ?? c.scenario,
      ...(turn.title ? { title: turn.title } : {}),
    },
  }
}

/**
 * A proposal composed from revisions that are no longer current is stale: refused as a whole.
 * A basis pane that no longer exists is stale too — the reply was about something the human removed.
 */
export const staleBasis = (c: Conversation, basis: ReadonlyArray<{ id: string; revision: number }> | undefined): string | null => {
  for (const b of basis ?? []) {
    const pane = c.panes.find((p) => p.rep.id === b.id)
    if (!pane) return `Die Antwort bezog sich auf eine Darstellung, die nicht mehr auf dem Blackboard liegt. Sie wurde nicht übernommen; die Arbeitsfläche bleibt, wie sie ist.`
    if (pane.revision !== b.revision) return `Die Antwort bezog sich auf Fassung ${b.revision} von „${pane.rep.title}“, inzwischen gilt Fassung ${pane.revision}. Sie wurde nicht übernommen; die Arbeitsfläche bleibt, wie sie ist.`
  }
  return null
}

/** Merge validated representations into the conversation, preserving pins and history. */
export const applyPatch = (c: Conversation, upsert: ReadonlyArray<Representation>, focus: string | undefined, turnId: string): Conversation =>
  placePatch(c, upsert, focus, turnId).conversation

/** As `applyPatch`, and report the pane ids the patch actually landed in (a pinned pane's successor has its own id). */
export const placePatch = (c: Conversation, upsert: ReadonlyArray<Representation>, focus: string | undefined, turnId: string): { conversation: Conversation; placed: string[] } => {
  const placed: string[] = []
  let panes = [...c.panes]
  let focusPaneId = focus ?? c.focusPaneId
  for (const rep of upsert) {
    const index = panes.findIndex((p) => p.rep.id === rep.id)
    const existing = panes[index]
    if (existing === undefined) {
      panes.push({ rep, revision: 1, turnId, pinned: false, history: [] })
      placed.push(rep.id)
    } else if (existing.pinned) {
      // A pinned pane is frozen. The new version goes to its successor: an unpinned successor evolves (with
      // history), a pinned one is skipped. Successor ids derive from the base id, so they never nest.
      const base = rep.id.replace(/\.v\d+$/, '')
      let k = existing.revision + 1
      let id = `${base}.v${k}`
      while (panes.find((p) => p.rep.id === id)?.pinned) id = `${base}.v${++k}`
      const sibling = panes.findIndex((p) => p.rep.id === id)
      const prior = panes[sibling]
      if (prior) {
        panes[sibling] = { ...prior, rep: { ...rep, id }, revision: prior.revision + 1, turnId, history: [prior.rep, ...prior.history].slice(0, MaxHistory) }
      } else {
        panes.splice(index + 1, 0, { rep: { ...rep, id }, revision: existing.revision + 1, turnId, pinned: false, history: [] })
      }
      if (focusPaneId === rep.id) focusPaneId = id
      placed.push(id)
    } else {
      panes[index] = {
        ...existing, rep, revision: existing.revision + 1, turnId,
        history: [existing.rep, ...existing.history].slice(0, MaxHistory),
      }
      placed.push(rep.id)
    }
  }
  return { conversation: { ...c, panes, focusPaneId: focusPaneId ?? panes[0]?.rep.id ?? null }, placed }
}

const finishStream = (model: Model, at: string): Model => {
  const s = model.streaming
  if (!s) return model
  const patch = s.patch as { upsert: Representation[]; focus?: string; basis?: ReadonlyArray<{ id: string; revision: number }> } | null
  const target = model.conversations.find((c) => c.id === s.conversationId)
  // Re-check at commit: the human may have restored or closed the surface while the answer streamed.
  const stale = patch && target ? staleBasis(target, patch.basis) : null
  const accepted = stale ? null : patch
  return {
    ...model,
    streaming: null,
    boardUnseen: Boolean(accepted) || model.boardUnseen === true,
    conversations: model.conversations.map((c) => {
      if (c.id !== s.conversationId) return c
      const placed = accepted ? placePatch(c, accepted.upsert, accepted.focus, s.entry.id) : { conversation: c, placed: [] }
      const next = placed.conversation
      const entry: ChatEntry = stale
        ? { ...s.entry, at, touched: [], refused: stale }
        : { ...s.entry, at, touched: accepted ? placed.placed : s.entry.touched }
      return {
        ...next,
        scenario: s.scenario,
        ...(s.title && c.title === 'Neues Gespräch' ? { title: s.title } : {}),
        messages: [...next.messages, entry],
        updatedAt: at,
      }
    }),
  }
}

/** Keep what was shown; drop the workspace patch — a half answer must not reshape the Blackboard. */
const stopStream = (model: Model, at: string): Model => {
  const s = model.streaming
  if (!s) return model
  // References to objects that never reached the Blackboard become their plain labels.
  const patch = s.patch as { upsert?: ReadonlyArray<Representation> } | null
  const labels = new Map<string, string>()
  for (const rep of patch?.upsert ?? []) for (const [id, entry] of objectIndex(rep.root)) labels.set(id, entry.label)
  const conversation = model.conversations.find((x) => x.id === s.conversationId)
  const kept = streamSafe(s.entry.markdown.slice(0, s.shown)).trimEnd()
    .replace(/\[\[[^\]]*$/, '')
    .replace(/\[\[([^\]]+)\]\]/g, (whole, id: string) => (conversation && refFor(conversation, id) ? whole : labels.get(id) ?? id))
  return {
    ...model,
    streaming: null,
    conversations: model.conversations.map((x) => x.id !== s.conversationId ? x : {
      ...x,
      messages: [...x.messages, { ...s.entry, markdown: kept, touched: [], stopped: true, at }],
      updatedAt: at,
    }),
  }
}

export const makeStudioUpdate = (deps: StudioDeps) => (model: Model, message: Message): Result => {
  const at = deps.now()
  const save = (next: Model): Result => ({ model: next, commands: [SaveStudio({ payload: encodeStudio(next) })] })
  const c = active(model)

  return Message.match(message, {
    // ------------------------------------------------------------ navigation
    SelectedConversation: ({ id }) => model.conversations.some((x) => x.id === id) && !model.streaming
      ? save({ ...model, activeId: id, tabMenu: false, inspectPacket: null, railOpen: true, ...(model.split ? { split: false, boardWidth: model.widthBeforeSplit ?? model.boardWidth, widthBeforeSplit: null } : {}) })
      : { model },
    StartedConversation: () => {
      if (model.streaming) return { model }
      const empty = model.conversations.find((x) => x.messages.length === 0)
      if (empty) return save({ ...model, activeId: empty.id, tabMenu: false, narrowView: 'chat', railOpen: true })
      const id = `c-${model.sequence}`
      return save({ ...model, conversations: [emptyConversation(id, at), ...model.conversations], activeId: id, tabMenu: false, sequence: model.sequence + 1, narrowView: 'chat', railOpen: true })
    },
    ToggledRail: () => ({ model: { ...model, railOpen: !model.railOpen } }),
    SelectedNarrowView: ({ view }) => ({ model: { ...model, narrowView: view, ...(view === 'board' ? { boardUnseen: false } : {}) } }),
    OpenedRecentPane: ({ conversationId, paneId }) => model.streaming ? { model } : save({
      ...model,
      activeId: conversationId, tabMenu: false,
      narrowView: 'board',
      conversations: model.conversations.map((x) => x.id === conversationId ? { ...x, focusPaneId: paneId } : x),
    }),
    ResetStudio: () => save({ ...initialModel(at), boardWidth: model.boardWidth, boardSized: model.boardSized === true }),
    DismissedNotice: () => ({ model: { ...model, notice: null } }),

    // ------------------------------------------------------------ conversation
    ChangedDraft: ({ value }) => save(updateActive(model, (x) => ({ ...x, draft: value.slice(0, 2000) }))),
    PressedComposerKey: ({ key, shift }) => {
      if (key !== 'Enter' || shift) return { model }
      const text = c.draft.trim()
      return text ? save(beginTurn(model, text, null, at)) : { model }
    },
    SubmittedDraft: () => {
      const text = c.draft.trim()
      if (!text) return { model }
      const editing = model.editing ? c.messages.findIndex((m) => m.id === model.editing) : -1
      if (editing >= 0 && !model.streaming) {
        // Editing the last question replaces that turn. The Blackboard keeps its revisions and every human edit.
        const trimmed = updateActive(model, (x) => ({ ...x, messages: x.messages.slice(0, editing) }))
        return save(beginTurn(trimmed, text, null, at, c.messages[editing]!.context))
      }
      return save(beginTurn(model, text, null, at))
    },
    ClickedStarter: ({ prompt }) => save(beginTurn(model, prompt, null, at)),
    ClickedRef: ({ objectId }) => {
      const ref = refFor(c, objectId)
      if (!ref) return { model: { ...model, notice: 'Dieses Element ist nicht mehr auf der Arbeitsfläche.' } }
      const already = c.selection.some((s) => s.objectId === objectId)
      return save({
        ...updateActive(model, (x) => ({ ...x, focusPaneId: ref.paneId, selection: already ? x.selection : [...x.selection, ref] })),
        narrowView: 'board',
        boardUnseen: false,
      })
    },
    InspectedPacket: ({ messageId }) => ({ model: { ...model, inspectPacket: messageId } }),
    ClosedPacket: () => ({ model: { ...model, inspectPacket: null } }),
    LoadedMath: ({ ready }) => ({ model: { ...model, mathReady: ready } }),
    TickedStream: ({ reduced }) => {
      const s = model.streaming
      if (!s) return { model }
      const step = (s.step ?? 0) + 1
      if ((s.hold ?? 0) > 0) return { model: { ...model, streaming: { ...s, step, hold: (s.hold ?? 0) - 1 } } }
      if (s.shown >= s.entry.markdown.length) return save(finishStream(model, at))
      const cadence = nextStreamCut(s.entry.markdown, s.shown, s.entry.id, step)
      const cut = { shown: nextShown(s.entry.markdown, s.shown, reduced, Math.max(1, cadence.shown - s.shown)), hold: reduced ? 0 : cadence.hold }
      return { model: { ...model, streaming: { ...s, step, shown: cut.shown, hold: cut.hold } } }
    },
    StoppedStream: () => (model.streaming ? save(stopStream(model, at)) : { model }),
    CopiedMessage: ({ messageId }) => {
      const entry = c.messages.find((m) => m.id === messageId)
      if (!entry) return { model }
      return { model, commands: [CopyText({ messageId, text: plainText(c, entry.markdown) })] }
    },
    FinishedCopy: ({ messageId }) => messageId
      ? { model: { ...model, copied: messageId }, commands: [ClearCopiedLater({ messageId })] }
      : { model: { ...model, copied: null, notice: 'Kopieren wurde vom Browser nicht erlaubt.' } },
    CopiedCode: ({ key, text }) => ({ model, commands: [CopyText({ messageId: key, text })] }),
    ToggledTabMenu: () => ({ model: { ...model, tabMenu: !model.tabMenu } }),
    ClearedCopied: ({ messageId }) => ({ model: model.copied === messageId ? { ...model, copied: null } : model }),
    RetriedLast: () => {
      if (model.streaming) return { model }
      const lastUser = [...c.messages].reverse().find((m) => m.role === 'user')
      if (!lastUser) return { model }
      const index = c.messages.indexOf(lastUser)
      const interaction = lastUser.interactionId ? c.interactions.find((i) => i.id === lastUser.interactionId) ?? null : null
      const trimmed = updateActive(model, (x) => ({ ...x, messages: x.messages.slice(0, index) }))
      return save(beginTurn(trimmed, lastUser.markdown, interaction, at, lastUser.context))
    },
    EditedLast: () => {
      if (model.streaming) return { model }
      const lastUser = [...c.messages].reverse().find((m) => m.role === 'user')
      if (!lastUser) return { model }
      return {
        model: { ...updateActive(model, (x) => ({ ...x, draft: lastUser.markdown })), editing: lastUser.id, narrowView: 'chat' as const },
        commands: [FocusComposer({})],
      }
    },
    CancelledEdit: () => save({ ...updateActive(model, (x) => ({ ...x, draft: '' })), editing: null }),
    PressedGlobalKey: ({ key, inField, meta }) => {
      if (key === 'Escape') {
        if (model.streaming) return save(stopStream(model, at))
        if (model.tabMenu) return { model: { ...model, tabMenu: false } }
        if (model.inspectPacket) return { model: { ...model, inspectPacket: null } }
        if (model.editing) return save({ ...updateActive(model, (x) => ({ ...x, draft: '' })), editing: null })
        if (c.selection.length) return save(updateActive(model, (x) => ({ ...x, selection: [] })))
        return { model }
      }
      if (!inField && !meta && key === '/') return { model, commands: [FocusComposer({})] }
      if (inField && key === 'ArrowUp' && !c.draft && !model.streaming) {
        const lastUser = [...c.messages].reverse().find((m) => m.role === 'user')
        return lastUser
          ? { model: { ...updateActive(model, (x) => ({ ...x, draft: lastUser.markdown })), editing: lastUser.id }, commands: [FocusComposer({})] }
          : { model }
      }
      return { model }
    },
    FocusedComposer: () => ({ model, commands: [FocusComposer({})] }),
    AskedAboutSelection: () => ({ model: { ...model, narrowView: 'chat' as const }, commands: [FocusComposer({})] }),
    JumpedToLatest: () => ({ model, commands: [ScrollChatToEnd({})] }),
    HoveredObject: ({ objectId }) => (model.hover ?? null) === objectId ? { model } : { model: { ...model, hover: objectId } },

    // ------------------------------------------------------------ workspace → conversation
    ToggledObject: ({ paneId, objectId }) => {
      const selected = c.selection.some((s) => s.objectId === objectId)
      const ref = refFor(c, objectId)
      if (!ref) return { model }
      const [withLog, , sequence] = record(model, c, at, { type: 'select', paneId, objectIds: [objectId], payload: { selected: !selected }, explicit: false })
      const selection = selected ? c.selection.filter((s) => s.objectId !== objectId) : [...c.selection, { ...ref, paneId }].slice(-4)
      return save({ ...updateActive(model, () => ({ ...withLog, selection })), sequence })
    },
    RemovedContext: ({ objectId }) => save(updateActive(model, (x) => ({ ...x, selection: x.selection.filter((s) => s.objectId !== objectId) }))),
    ClearedSelection: () => save(updateActive(model, (x) => ({ ...x, selection: [] }))),
    ClickedAction: ({ action }) => {
      if (model.streaming) return { model }
      const family = action === 'edit-assumption' || action === 'move-card' || action === 'artifact-event'
      const pending = family ? undiscussed(c, action) : []
      const paneId = c.selection[0]?.paneId ?? pending.at(-1)?.paneId ?? c.focusPaneId ?? ''
      const payload = action === 'artifact-event'
        ? (c.pendingArtifact?.payload ?? {})
        : { count: family ? pending.length : c.selection.length }
      const objectIds = family ? [...new Set(pending.flatMap((i) => i.objectIds))] : c.selection.map((s) => s.objectId)
      const [withLog, interaction, sequence] = record(model, c, at, { type: action, paneId, objectIds, payload, explicit: true })
      const text = userText(action, c.selection, c)
      const next = updateActive({ ...model, sequence }, () => ({ ...withLog, ...(action === 'artifact-event' ? { pendingArtifact: null } : {}) }))
      return save(beginTurn(next, text, interaction, at))
    },
    ClickedPaneAction: ({ prompt }) => save(beginTurn(model, prompt, null, at)),
    ChangedAssumption: ({ paneId, id, value }) => {
      if (!Number.isFinite(value)) return { model }
      // Resolve against the pane the control belongs to: a pinned predecessor and its successor share
      // parameter ids but may propose different values and ranges.
      const own = c.panes.find((p) => p.rep.id === paneId)
      const found = (own && findInPane(own, id)) ?? findObject(c, id)
      const item = found?.item as { value?: number; min?: number; max?: number } | undefined
      if (!item || typeof item.value !== 'number') return { model }
      const clamped = Math.min(item.max ?? value, Math.max(item.min ?? value, value))
      const previous = c.assumptions[id]
      const proposed = own && found?.pane === own ? item.value : previous?.proposed ?? item.value
      const [withLog, , sequence] = record(model, c, at, { type: 'edit-assumption', paneId, objectIds: [id], payload: { from: assumptionValues(c)[id] ?? proposed, to: clamped }, explicit: false })
      // Collapse a drag into one record: replace the last edit of the same id.
      const interactions = (() => {
        const list = withLog.interactions
        const last = list.at(-2)
        return last && last.type === 'edit-assumption' && !last.explicit && last.objectIds[0] === id
          ? [...list.slice(0, -2), { ...list.at(-1)!, payload: { from: last.payload['from'] ?? proposed, to: clamped } }]
          : list
      })()
      const assumptions = { ...withLog.assumptions }
      if (clamped === proposed) delete assumptions[id]
      else assumptions[id] = { value: clamped, at, proposed }
      return save({ ...updateActive(model, () => ({ ...withLog, interactions, assumptions })), sequence })
    },
    ResetAssumption: ({ id }) => {
      const edit = c.assumptions[id]
      if (!edit) return { model }
      const [withLog, , sequence] = record(model, c, at, { type: 'reset-assumption', paneId: findObject(c, id)?.pane.rep.id ?? '', objectIds: [id], payload: { to: edit.proposed }, explicit: false })
      const assumptions = { ...withLog.assumptions }
      delete assumptions[id]
      return save({ ...updateActive(model, () => ({ ...withLog, assumptions })), sequence })
    },
    StartedCardDrag: ({ cardId }) => ({ model: { ...model, dragCard: cardId } }),
    DroppedCard: ({ paneId, lane }) => {
      const cardId = model.dragCard
      if (!cardId) return { model: { ...model, dragOver: null } }
      return moveCard({ ...model, dragCard: null, dragOver: null }, c, paneId, cardId, lane, at, save)
    },
    DraggedOverLane: ({ lane }) => (model.dragOver ?? null) === lane ? { model } : { model: { ...model, dragOver: lane } },
    EndedDrag: () => ({ model: { ...model, dragCard: null, dragPane: null, dragOver: null } }),
    MovedCard: ({ paneId, cardId, lane }) => moveCard(model, c, paneId, cardId, lane, at, save),
    DiscardedArtifactEvent: () => save(updateActive(model, (x) => ({ ...x, pendingArtifact: null }))),

    // ------------------------------------------------------------ panes
    FocusedPane: ({ paneId }) => save({ ...updateActive(model, (x) => ({ ...x, focusPaneId: paneId })), narrowView: 'board', boardUnseen: false, tabMenu: false }),
    ToggledPin: ({ paneId }) => {
      const pane = c.panes.find((p) => p.rep.id === paneId)
      if (!pane) return { model }
      const [withLog, , sequence] = record(model, c, at, { type: pane.pinned ? 'unpin' : 'pin', paneId, objectIds: [], payload: {}, explicit: false })
      return save({ ...updateActive(model, () => ({ ...withLog, panes: withLog.panes.map((p) => p.rep.id === paneId ? { ...p, pinned: !p.pinned } : p) })), sequence })
    },
    ClosedPane: ({ paneId }) => {
      const pane = c.panes.find((p) => p.rep.id === paneId)
      if (!pane || pane.pinned) return { model }
      const [withLog, , sequence] = record(model, c, at, { type: 'close-pane', paneId, objectIds: [], payload: {}, explicit: false })
      const panes = withLog.panes.filter((p) => p.rep.id !== paneId)
      const index = c.panes.findIndex((p) => p.rep.id === paneId)
      return save({
        ...updateActive(model, () => ({
          ...withLog, panes,
          selection: withLog.selection.filter((s) => s.paneId !== paneId),
          focusPaneId: withLog.focusPaneId === paneId ? (panes[Math.max(0, index - 1)]?.rep.id ?? null) : withLog.focusPaneId,
        })),
        sequence,
      })
    },
    RestoredRevision: ({ paneId }) => save(updateActive(model, (x) => ({
      ...x,
      panes: x.panes.map((p) => p.rep.id === paneId && p.history[0] && !p.pinned
        // The restored version belongs to the human action, not to the answer that produced the replaced one.
        ? { ...p, rep: p.history[0], history: [p.rep, ...p.history.slice(1)], revision: p.revision + 1, turnId: `restore:${p.revision + 1}` }
        : p),
    }))),
    ToggledLog: () => ({ model: { ...model, showLog: !model.showLog } }),
    ToggledSplit: () => save(model.split
      ? { ...model, split: false, boardWidth: model.widthBeforeSplit ?? model.boardWidth, widthBeforeSplit: null }
      : { ...model, split: true, boardWidth: Math.max(model.boardWidth, 900), widthBeforeSplit: model.boardWidth }),
    StartedPaneDrag: ({ paneId }) => ({ model: { ...model, dragPane: paneId } }),
    DroppedPaneBefore: ({ paneId }) => {
      const moving = model.dragPane
      if (!moving || moving === paneId) return { model: { ...model, dragPane: null } }
      return save({ ...updateActive({ ...model, dragPane: null }, (x) => ({ ...x, panes: reorder(x.panes, moving, paneId) })) })
    },
    MovedPaneBy: ({ paneId, delta }) => {
      const index = c.panes.findIndex((p) => p.rep.id === paneId)
      const target = c.panes[index + (delta < 0 ? -1 : 2)]
      if (index < 0) return { model }
      return save(updateActive(model, (x) => ({ ...x, panes: target ? reorder(x.panes, paneId, target.rep.id) : delta > 0 ? [...x.panes.filter((p) => p.rep.id !== paneId), x.panes[index]!] : x.panes })))
    },
    DismissedRestore: () => ({ model: { ...model, restoreDismissed: true } }),
    SentArtifactState: () => ({ model }),
    PromotedBlock: ({ messageId, block }) => {
      const entry = c.messages.find((m) => m.id === messageId && m.role === 'assistant')
      const rep = entry ? promoteBlock(entry, block, entry.at) : undefined
      if (!rep) return { model }
      const [withLog, , sequence] = record(model, c, at, { type: 'promote', paneId: rep.id, objectIds: [], payload: { message: messageId, block }, explicit: false })
      const next = applyPatch(withLog, [rep], rep.id, messageId)
      return save({ ...updateActive({ ...model, narrowView: 'board' }, () => next), sequence })
    },

    // ------------------------------------------------------------ layout
    StartedResize: () => ({ model: { ...model, resizing: true } }),
    // A width the human sets while the split is open is theirs: it supersedes the width parked for closing the
    // split, so width and ownership always travel together (closing never yields an unchosen "sized" width).
    MovedResize: ({ width }) => ({ model: { ...model, boardWidth: clampWidth(width), boardSized: true, widthBeforeSplit: null } }),
    EndedResize: () => save({ ...model, resizing: false, resizingSplit: false }),
    ResetBoardWidth: () => save({ ...model, boardWidth: DefaultBoardWidth, boardSized: false }),
    StartedSplitResize: () => ({ model: { ...model, resizingSplit: true } }),
    MovedSplit: ({ ratio }) => ({ model: { ...model, splitRatio: Number.isFinite(ratio) ? Math.max(0.3, Math.min(0.7, ratio)) : 0.5 } }),
    NudgedSplit: ({ delta }) => ({ model: { ...model, splitRatio: Math.max(0.3, Math.min(0.7, model.splitRatio + delta)) } }),
    NudgedBoard: ({ delta }) => save({ ...model, boardWidth: clampWidth(model.boardWidth + delta), boardSized: true, widthBeforeSplit: null }),

    // ------------------------------------------------------------ artifact bridge
    ReceivedArtifactMessage: ({ artifactId, paneId, raw }) => {
      const pane = c.panes.find((p) => p.rep.id === paneId)
      const node = pane ? findObject(c, artifactId) : undefined
      const allowed = node?.node.type === 'artifact' ? node.node.allowedEvents : []
      const log = (accepted: boolean, detail: string) => [{ at, artifactId, accepted, detail }, ...model.bridgeLog].slice(0, 20)
      if (!node || node.node.type !== 'artifact') return { model: { ...model, bridgeLog: log(false, 'unbekanntes Artefakt') } }
      const verdict = reviewArtifactMessage(raw, allowed)
      if (verdict._tag === 'Rejected') return { model: { ...model, bridgeLog: log(false, verdict.reason) } }
      if (verdict._tag === 'Resized') return { model: { ...model, artifactHeights: { ...model.artifactHeights, [`${paneId}/${artifactId}`]: verdict.height } } }
      if (verdict._tag === 'Initialized') {
        // Continuity: hand the artifact the last state the human accepted from it.
        const last = [...c.interactions].reverse().find((i) => i.type === 'artifact-event' && i.objectIds[0] === artifactId && i.payload['event'] !== 'sandbox.probe')
        const state = last ? Object.fromEntries(Object.entries(last.payload).filter(([k]) => k !== 'event')) : null
        return {
          model: { ...model, bridgeLog: log(true, state ? 'initialisiert · letzter Zustand übergeben' : 'initialisiert') },
          ...(state ? { commands: [SendArtifactState({ artifactId, state })] } : {}),
        }
      }
      if (verdict.name === 'sandbox.probe') {
        const sealed = Object.values(verdict.payload).every((v) => v === true)
        return { model: { ...model, bridgeLog: log(true, sealed ? 'Isolationsprüfung: Speicher, DOM und Netzwerk gesperrt' : `Isolationsprüfung unvollständig: ${JSON.stringify(verdict.payload)}`) } }
      }
      const [withLog, interaction, sequence] = record(model, c, at, { type: 'artifact-event', paneId, objectIds: [artifactId], payload: { event: verdict.name, ...verdict.payload }, explicit: false })
      return save({
        ...updateActive({ ...model, bridgeLog: log(true, `${verdict.name} angenommen`) }, () => ({ ...withLog, pendingArtifact: interaction })),
        sequence,
      })
    },
    RejectedArtifactSender: ({ detail }) => ({ model: { ...model, bridgeLog: [{ at, artifactId: '—', accepted: false, detail }, ...model.bridgeLog].slice(0, 20) } }),

    // ------------------------------------------------------------ persistence
    Saved: () => (model.saveFailed ? { model: { ...model, saveFailed: false } } : { model }),
    FailedSave: () => ({ model: { ...model, saveFailed: true } }),
  })
}

/** Move pane `moving` to sit just before pane `before`. Pure presentation order. */
export const reorder = (panes: ReadonlyArray<Pane>, moving: string, before: string): Pane[] => {
  const item = panes.find((p) => p.rep.id === moving)
  if (!item) return [...panes]
  const rest = panes.filter((p) => p.rep.id !== moving)
  const at = rest.findIndex((p) => p.rep.id === before)
  return at < 0 ? [...rest, item] : [...rest.slice(0, at), item, ...rest.slice(at)]
}

/** One range for drag, keyboard, restore and the separator's ARIA values. */
export const BoardWidthMin = 380
export const BoardWidthMax = 1600
export const DefaultBoardWidth = 560
const clampWidth = (width: number) => (Number.isFinite(width) ? Math.round(Math.min(BoardWidthMax, Math.max(BoardWidthMin, width))) : DefaultBoardWidth)

const moveCard = (model: Model, c: Conversation, paneId: string, cardId: string, lane: string, at: string, save: (m: Model) => Result): Result => {
  const found = findObject(c, cardId)
  if (!found || found.node.type !== 'board' || !found.node.lanes.some((l) => l.id === lane)) return { model }
  const proposed = (found.item as { lane: string }).lane
  const from = c.cards[cardId] ?? proposed
  if (from === lane) return { model }
  const [withLog, , sequence] = record(model, c, at, { type: 'move-card', paneId, objectIds: [cardId], payload: { from, to: lane }, explicit: false })
  const cards = { ...withLog.cards }
  if (lane === proposed) delete cards[cardId]
  else cards[cardId] = lane
  return save({ ...updateActive(model, () => ({ ...withLog, cards })), sequence })
}

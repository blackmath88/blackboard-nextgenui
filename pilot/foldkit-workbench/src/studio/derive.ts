/**
 * Representations the host derives itself — no model call involved.
 *
 * - `promoteBlock` lifts a table or list out of a chat reply into a native,
 *   persistent Blackboard pane (with a chart when a column is numeric). This is
 *   the "emancipate in-chat visuals" move: the reply stays in the transcript,
 *   the structure becomes a workspace object with stable ids.
 * - `overviewOf` is the standing Überblick: decisions, human edits, pins and
 *   open questions, recomputed from session state on every render.
 */

import { labelOf } from './context.js'
import { blocks, type Block } from './markdown.js'
import type { ChatEntry, Conversation, Pane } from './model.js'
import type { Node, Representation } from './spec.js'

const plain = (text: string) => text.replace(/\[\[([^\]]+)\]\]/g, '$1').replace(/\*\*|`|\*/g, '').trim()

/** Parse "210 000 CHF", "43,8 %", "1'280" → number. */
export const numeric = (text: string): number | undefined => {
  const cleaned = text.replace(/[’'   ]/g, '').replace(/CHF|EUR|%|Wochen|W$/gi, '').replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return undefined
  return Number(cleaned)
}

/** An item's own text on one line: soft-wrapped continuation lines belong to it (nested blocks are held separately). */
const oneLine = (text: string) => plain(text.replace(/\s*\n\s*/g, ' '))

/** Plain text of nested blocks under a list item, so promotion does not drop them. */
const nestedText = (list: ReadonlyArray<Block>): string => list.map((b): string => {
  switch (b.kind) {
    case 'list': return b.items.map((item) => [`${item.checked === true ? '✓ ' : item.checked === false ? '☐ ' : ''}${oneLine(item.text)}`, nestedText(item.blocks)].filter(Boolean).join(' (') + (item.blocks.length ? ')' : '')).join(' · ')
    case 'paragraph': case 'heading': return oneLine(b.text)
    case 'quote': return nestedText(b.blocks)
    case 'code': return b.text
    case 'math': return b.tex
    case 'table': return b.rows.map((row) => row.map(plain).join(' | ')).join(' · ')
    case 'rule': return ''
  }
}).filter(Boolean).join(' — ')

export const promotable = (entry: ChatEntry): number[] =>
  blocks(entry.markdown).flatMap((b, i) => (b.kind === 'table' || (b.kind === 'list' && b.items.length >= 3) ? [i] : []))

export const promoteBlock = (entry: ChatEntry, index: number, at: string): Representation | undefined => {
  const all = blocks(entry.markdown)
  const block = all[index]
  if (!block) return undefined
  const base = `chat.${entry.id}.b${index}`
  void at
  const heading = all.slice(0, index).reverse().find((b) => b.kind === 'heading')
  if (block.kind === 'table') {
    const columns = block.head.map((label, i) => ({ key: `c${i}`, label: plain(label) || `Spalte ${i + 1}`, ...(block.align[i] === 'end' ? { align: 'end' as const } : {}) }))
    const rows = block.rows.slice(0, 40).map((row, r) => ({
      id: `${base}.r${r}`,
      cells: Object.fromEntries(columns.map((c, i) => [c.key, plain(row[i] ?? '')])),
    }))
    const numericColumn = columns.findIndex((_, i) => i > 0 && rows.length > 1 && rows.every((row) => numeric(String(row.cells[`c${i}`] ?? '')) !== undefined))
    const children: Node[] = [{ type: 'table', id: `${base}.t`, columns: columns.slice(0, 8), rows, selectable: true }]
    if (numericColumn > 0) {
      const unitSample = block.rows[0]?.[numericColumn] ?? ''
      const unit = /CHF/.test(unitSample) ? 'CHF' : /%/.test(unitSample) ? '%' : undefined
      children.unshift({
        type: 'bars', id: `${base}.chart`, title: columns[numericColumn]!.label, ...(unit ? { unit } : {}),
        items: rows.slice(0, 16).map((row, r) => ({ id: `${row.id}.v`, label: String(row.cells['c0'] ?? `Zeile ${r + 1}`), value: numeric(String(row.cells[`c${numericColumn}`])) ?? 0 })),
      })
    }
    return {
      id: base,
      title: heading && heading.kind === 'heading' ? plain(heading.text).slice(0, 60) : `${columns.slice(0, 2).map((c) => c.label).join(' & ')}`,
      purpose: 'Aus dem Gespräch übernommen — bleibt hier, auch wenn der Chat weiterläuft',
      root: { type: 'section', children },
    }
  }
  if (block.kind === 'list') {
    return {
      id: base,
      title: heading && heading.kind === 'heading' ? plain(heading.text).slice(0, 60) : `${plain(block.items[0]?.text ?? 'Punkte').split(/\s+—\s+|:\s+/)[0]!.slice(0, 28)} …`,
      purpose: 'Aus dem Gespräch übernommen — einzeln auswählbar',
      root: {
        type: 'records', id: `${base}.list`, variant: 'finding',
        items: block.items.slice(0, 20).map((item, i) => {
          // The first line becomes title/detail; nested content and task state travel with the item.
          const text = oneLine(item.text)
          const [title, ...rest] = text.split(/\s+—\s+|:\s+/)
          const detail = [rest.join(' — '), nestedText(item.blocks)].filter(Boolean).join(' — ')
          return {
            id: `${base}.i${i}`, title: (title ?? text).slice(0, 160),
            ...(detail ? { detail: detail.slice(0, 600) } : {}),
            ...(item.checked !== undefined ? { meta: item.checked ? 'Erledigt' : 'Offen', ...(item.checked ? { tone: 'positive' as const } : {}) } : {}),
          }
        }),
      },
    }
  }
  return undefined
}

const collect = (node: Node): Node[] => (node.type === 'section' || node.type === 'grid' ? [node, ...node.children.flatMap(collect)] : [node])

export const OverviewId = 'overview'

/** Every object with a stable id in a representation, serialised for comparison. */
const snapshot = (value: unknown, into: Map<string, string> = new Map()): Map<string, string> => {
  if (Array.isArray(value)) value.forEach((v) => snapshot(v, into))
  else if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    if (typeof record['id'] === 'string') into.set(record['id'], JSON.stringify(record))
    Object.values(record).forEach((v) => snapshot(v, into))
  }
  return into
}

/**
 * What the pane's current revision added or changed against the one it
 * replaced, by stable object id. Empty for a first revision. Presentation only:
 * it tells the reader where to look after a reply evolved a representation.
 */
export const revisionChanges = (pane: Pane): Map<string, 'new' | 'changed'> => {
  const out = new Map<string, 'new' | 'changed'>()
  const previous = pane.history[0]
  if (!previous) return out
  const before = snapshot(previous.root)
  for (const [id, data] of snapshot(pane.rep.root)) {
    const old = before.get(id)
    if (old === undefined) out.set(id, 'new')
    else if (old !== data) out.set(id, 'changed')
  }
  return out
}

const pending = (c: Conversation, type: 'edit-assumption' | 'move-card'): number => {
  let lastExplicit = -1
  c.interactions.forEach((i, index) => { if (i.type === type && i.explicit) lastExplicit = index })
  return new Set(c.interactions.filter((i, index) => index > lastExplicit && i.type === type && !i.explicit).flatMap((i) => i.objectIds)).size
}

const clock = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })
}

/**
 * The standing Überblick, in the order a returning reader needs it:
 * what to do next, what is decided, what is open, what the human changed,
 * and what the workspace holds. Recomputed from state; no model call.
 */
export const overviewOf = (c: Conversation): Representation | undefined => {
  if (c.panes.length === 0) return undefined
  const nodes = c.panes.flatMap((p) => collect(p.rep.root))
  const decisions = nodes.flatMap((n) => (n.type === 'records' && n.variant === 'decision' ? n.items : []))
  const questions = nodes.flatMap((n) => (n.type === 'records' && n.variant === 'question' ? n.items : []))
  const edits = Object.entries(c.assumptions)
  const moves = Object.entries(c.cards)
  const has = (id: string) => c.panes.some((p) => p.rep.id === id || p.rep.id.startsWith(`${id}.v`))
  const children: Node[] = []

  // ---- next steps: hints the host can state for certain, plus prompts the conversation can take up
  const openEdits = pending(c, 'edit-assumption')
  const openMoves = pending(c, 'move-card')
  const hints: string[] = []
  if (openEdits) hints.push(`**${openEdits} ${openEdits === 1 ? 'Änderung' : 'Änderungen'} an Annahmen** ${openEdits === 1 ? 'ist' : 'sind'} noch nicht besprochen — *Auswirkungen besprechen* über dem Eingabefeld bringt sie ins Gespräch.`)
  if (openMoves) hints.push(`**${openMoves} verschobene ${openMoves === 1 ? 'Aufgabe' : 'Aufgaben'}** ${openMoves === 1 ? 'ist' : 'sind'} noch nicht bewertet — *Plan neu bewerten* prüft Abhängigkeiten.`)
  if (c.pendingArtifact) hints.push('**Ein Szenario aus dem Simulator** wartet darauf, im Gespräch aufgegriffen zu werden.')
  if (questions.length) hints.push(`**${questions.length} offene ${questions.length === 1 ? 'Frage' : 'Fragen'}** — eine auswählen und *Untersuchen*, um sie zu klären.`)
  const proposed = decisions.filter((d) => /vorgeschlagen/i.test(d.meta ?? '')).length
  if (proposed) hints.push(`**${proposed} ${proposed === 1 ? 'Entscheidung ist' : 'Entscheidungen sind'} erst vorgeschlagen** — auswählen und *Warum?* fragen, bevor sie gilt.`)
  const boards = nodes.flatMap((n) => (n.type === 'board' ? [n] : []))
  const lanes = new Map(boards.flatMap((b) => b.lanes.map((l) => [l.id, l.label] as const)))
  const cards = boards.flatMap((b) => b.cards.map((card) => ({ ...card, now: c.cards[card.id] ?? card.lane, last: b.lanes.at(-1)?.id })))
  const unfinished = cards.filter((card) => card.now !== card.last).length
  if (cards.length && unfinished && !openMoves) hints.push(`**${unfinished} von ${cards.length} Aufgaben** sind noch nicht abgeschlossen — Karten verschieben, dann *Plan neu bewerten*.`)
  if (!c.panes.some((p) => p.pinned)) hints.push('Eine Darstellung **anheften**, damit spätere Antworten sie nicht überschreiben.')
  const prompts: Array<{ label: string; prompt: string }> = []
  if (c.scenario === 'architecture' && !has('arch.plan')) prompts.push({ label: 'Umsetzungsplan erstellen', prompt: 'Mach daraus einen Umsetzungsplan.' })
  if (c.scenario === 'research' && !has('research.simulator')) prompts.push({ label: 'Simulator bauen', prompt: 'Baue mir einen interaktiven Simulator für die Einarbeitungszeit.' })
  if (c.scenario === 'budget') prompts.push(edits.length
    ? { label: 'Folgen meiner Werte prüfen', prompt: 'Was bedeuten meine geänderten Werte für die Reserve?' }
    : { label: 'Zwei Einstellungen durchrechnen', prompt: 'Was passiert, wenn wir zwei Personen einstellen?' })
  if (hints.length || prompts.length) {
    children.push({
      type: 'section', title: 'Nächste Schritte', children: [
        ...(hints.length ? [{ type: 'text' as const, markdown: hints.slice(0, 4).map((line) => `- ${line}`).join('\n') }] : []),
        ...prompts.map((p, i) => ({ type: 'action' as const, id: `ov.next.${i}`, label: p.label, prompt: p.prompt })),
      ],
    })
  }

  if (decisions.length) children.push({ type: 'section', title: 'Entscheidungen', children: [{ type: 'records', id: 'ov.decisions', variant: 'decision', items: decisions.map((d) => ({ ...d })) }] })
  if (questions.length) children.push({ type: 'section', title: 'Offen', children: [{ type: 'records', id: 'ov.questions', variant: 'question', items: questions.map((q) => ({ ...q })) }] })
  if (edits.length || moves.length) {
    children.push({
      type: 'section', title: 'Von Ihnen geändert', children: [{
        type: 'table', id: 'ov.human',
        columns: [{ key: 'what', label: 'Was' }, { key: 'from', label: 'Vorschlag', align: 'end' }, { key: 'to', label: 'Jetzt', align: 'end' }],
        rows: [
          ...edits.map(([id, e]) => ({ id: `ov.e.${id}`, cells: { what: labelOf(c, id)?.label ?? id, from: e.proposed.toLocaleString('de-CH'), to: e.value.toLocaleString('de-CH') }, tone: 'accent' as const })),
          ...moves.map(([id, lane]) => ({ id: `ov.m.${id}`, cells: { what: labelOf(c, id)?.label ?? id, from: lanes.get(cards.find((card) => card.id === id)?.lane ?? '') ?? '—', to: lanes.get(lane) ?? lane }, tone: 'accent' as const })),
        ],
      }],
    })
  }
  if (!decisions.length && !questions.length && !edits.length && !moves.length) {
    children.push({ type: 'callout', tone: 'neutral', markdown: 'Noch keine Entscheidungen, offenen Fragen oder eigenen Änderungen. Sobald welche entstehen, sammeln sie sich hier.' })
  }

  // ---- what the workspace holds, newest change first
  const turnAt = (id: string) => c.messages.find((m) => m.id === id)?.at ?? ''
  const held = [...c.panes].sort((a, b) => turnAt(b.turnId).localeCompare(turnAt(a.turnId)))
  children.push({
    type: 'section', title: 'Auf der Fläche', children: [{
      type: 'table', id: 'ov.panes',
      columns: [{ key: 'pane', label: 'Darstellung' }, { key: 'state', label: 'Stand' }, { key: 'at', label: 'Zuletzt', align: 'end' }],
      rows: held.slice(0, 12).map((p) => ({
        id: `ov.p.${p.rep.id}`,
        cells: { pane: p.rep.title, state: `Rev. ${p.revision}${p.pinned ? ' · angeheftet' : ''}`, at: clock(turnAt(p.turnId)) || '—' },
        ...(p.pinned ? { tone: 'positive' as const } : {}),
      })),
    }],
  })
  return { id: OverviewId, title: 'Überblick', purpose: 'Nächste Schritte, Entscheidungen, Offenes und Ihre Änderungen — aus dem Sitzungszustand abgeleitet, ohne Modellaufruf', root: { type: 'section', children } }
}

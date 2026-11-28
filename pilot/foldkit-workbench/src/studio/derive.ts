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
import { assumptionValues, type ChatEntry, type Conversation, type Pane } from './model.js'
import { evaluate, type Node, type Representation } from './spec.js'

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

/** Every object with a stable id in a representation, serialised for comparison. */
const snapshot = (value: unknown, into: Map<string, string> = new Map()): Map<string, string> => {
  if (Array.isArray(value)) value.forEach((v) => snapshot(v, into))
  else if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    if (typeof record['id'] === 'string' && !('children' in record)) into.set(record['id'], JSON.stringify(record))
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

export const OverviewId = 'overview'

const lanesDone = /done|erledigt|fertig|abgeschlossen/i

export const overviewOf = (c: Conversation): Representation | undefined => {
  if (c.panes.length === 0) return undefined
  const nodes = c.panes.flatMap((p) => collect(p.rep.root))
  const unique = <T extends { id: string }>(list: T[]) => [...new Map(list.map((x) => [x.id, x])).values()]
  const decisions = unique(nodes.flatMap((n) => (n.type === 'records' && n.variant === 'decision' ? n.items : [])))
  const questions = unique(nodes.flatMap((n) => (n.type === 'records' && n.variant === 'question' ? n.items : [])))
  const risks = unique(nodes.flatMap((n) => (n.type === 'records' && n.variant === 'risk' ? n.items : [])))
  const edits = Object.entries(c.assumptions)
  const moves = Object.entries(c.cards)
  const answers = c.messages.filter((m) => m.role === 'assistant')
  const lastQuestion = [...c.messages].reverse().find((m) => m.role === 'user')

  // Where we stand: one sentence, not a dashboard.
  const count = (n: number, one: string, many: string) => `${n === 0 ? 'keine' : n} ${n === 1 ? one : many}`
  const stand = [
    `${count(answers.length, 'Antwort', 'Antworten')}, ${count(c.panes.length, 'Darstellung', 'Darstellungen')}`,
    edits.length + moves.length ? `${count(edits.length + moves.length, 'eigene Änderung', 'eigene Änderungen')}` : '',
    c.panes.some((p) => p.pinned) ? `${count(c.panes.filter((p) => p.pinned).length, 'angeheftete Fassung', 'angeheftete Fassungen')}` : '',
  ].filter(Boolean).join(' · ')
  void stand
  const children: Node[] = lastQuestion ? [{ type: 'text', markdown: `Zuletzt gefragt: *${plain(lastQuestion.markdown).slice(0, 140)}*` }] : []

  // Next steps, derived from what is unresolved — each one points at a real object.
  const steps: string[] = []
  // Warnings the Blackboard is showing right now (e.g. an overdrawn budget) come first.
  const values = assumptionValues(c)
  for (const pane of c.panes) {
    for (const n of collect(pane.rep.root)) {
      if (n.type !== 'callout' || (n.tone !== 'critical' && n.tone !== 'caution')) continue
      if (n.showIf) {
        const v = n.showIf.ref in values ? values[n.showIf.ref]! : evaluate({ ref: n.showIf.ref }, values, pane.rep.derived ?? {})
        if (!Number.isFinite(v) || (n.showIf.min !== undefined && v < n.showIf.min) || (n.showIf.max !== undefined && v >= n.showIf.max)) continue
      }
      steps.push(`**${n.title ?? 'Achtung'}** in *${pane.rep.title}* — ${plain(n.markdown).split(/(?<=\.)\s/)[0]}`)
    }
  }
  const undiscussedEdits = (() => {
    let last = -1
    c.interactions.forEach((i, index) => { if (i.type === 'edit-assumption' && i.explicit) last = index })
    return [...new Set(c.interactions.filter((i, index) => index > last && i.type === 'edit-assumption' && !i.explicit).flatMap((i) => i.objectIds))]
  })()
  if (undiscussedEdits.length) steps.push(`Auswirkungen Ihrer Änderung an ${undiscussedEdits.slice(0, 3).map((id) => `[[${id}]]`).join(', ')} besprechen`)
  if (c.pendingArtifact) steps.push('Das im Simulator gewählte Szenario im Gespräch aufgreifen')
  for (const q of questions.slice(0, 2)) steps.push(`Klären: [[${q.id}]]`)
  for (const r of risks.filter((r) => r.tone === 'caution' || r.tone === 'critical').slice(0, 2)) steps.push(`Risiko absichern: [[${r.id}]]`)
  const openCards = nodes.flatMap((n) => {
    if (n.type !== 'board') return []
    const doneLanes = new Set(n.lanes.filter((l) => lanesDone.test(l.id) || lanesDone.test(l.label)).map((l) => l.id))
    return n.cards.filter((card) => !doneLanes.has(c.cards[card.id] ?? card.lane))
  })
  for (const card of openCards.slice(0, 3)) steps.push(`Weiter mit [[${card.id}]]`)
  if (steps.length) children.push({ type: 'section', title: 'Nächste Schritte', children: [{ type: 'text', markdown: steps.slice(0, 6).map((step, i) => `${i + 1}. ${step}`).join('\n') }] })

  if (decisions.length) children.push({ type: 'section', title: 'Entscheidungen', children: [{ type: 'records', id: 'ov.decisions', variant: 'decision', items: decisions.map((d) => ({ ...d })) }] })
  if (questions.length) children.push({ type: 'section', title: 'Offene Fragen', children: [{ type: 'records', id: 'ov.questions', variant: 'question', items: questions.map((q) => ({ ...q })) }] })

  if (edits.length || moves.length) {
    children.push({
      type: 'section', title: 'Ihre Änderungen', note: 'Gehören Ihnen und bleiben erhalten, auch wenn eine Darstellung neu entsteht.',
      children: [{
        type: 'table', id: 'ov.human',
        columns: [{ key: 'what', label: 'Element' }, { key: 'from', label: 'Vorschlag', align: 'end' }, { key: 'to', label: 'Jetzt', align: 'end' }],
        rows: [
          ...edits.map(([id, e]) => {
            const unit = nodes.flatMap((n) => (n.type === 'assumptions' ? n.items : [])).find((item) => item.id === id)?.unit
            const show = (v: number) => `${v.toLocaleString('de-CH')}${unit ? (unit === '%' ? ' %' : ` ${unit}`) : ''}`
            return { id: `ov.e.${id}`, cells: { what: labelOf(c, id)?.label ?? id, from: show(e.proposed), to: show(e.value) }, tone: 'accent' as const }
          }),
          ...moves.map(([id, lane]) => ({ id: `ov.m.${id}`, cells: { what: labelOf(c, id)?.label ?? id, from: 'verschoben', to: ({ open: 'Offen', doing: 'In Arbeit', done: 'Erledigt' } as Record<string, string>)[lane] ?? lane }, tone: 'accent' as const })),
        ],
      }],
    })
  }

  // How the workspace grew, turn by turn.
  const history = answers.filter((m) => m.touched.length).slice(-6).map((m) => {
    const index = c.messages.indexOf(m)
    const asked = [...c.messages.slice(0, index)].reverse().find((x) => x.role === 'user')
    const question = asked ? plain(asked.markdown) : ''
    const titles = m.touched.map((id) => c.panes.find((p) => p.rep.id === id)?.rep.title ?? id)
    return `- ${question.length > 70 ? `${question.slice(0, 68).trimEnd()} …` : question} → **${titles.join(', ')}**`
  })
  if (history.length) children.push({ type: 'section', title: 'Verlauf', children: [{ type: 'text', markdown: history.join('\n') }] })
  children.push({
    type: 'section', title: 'Auf dem Blackboard',
    children: [{ type: 'text', markdown: c.panes.map((p) => `- **${p.rep.title}**${p.pinned ? ' (angeheftet)' : ''}${p.rep.purpose ? ` — ${p.rep.purpose}` : ''}`).join('\n') }],
  })
  if (!decisions.length && !questions.length && !steps.length) {
    children.splice(lastQuestion ? 1 : 0, 0, { type: 'callout', tone: 'neutral', markdown: 'Noch keine Entscheidungen oder offenen Fragen. Sobald das Gespräch welche hervorbringt, sammeln sie sich hier — zusammen mit Ihren Änderungen und den nächsten Schritten.' })
  }

  return { id: OverviewId, title: 'Überblick', purpose: 'Entscheidungen, offene Fragen, Ihre Änderungen und was als Nächstes ansteht', root: { type: 'section', children } }
}

import { describe, expect, it } from 'vitest'

import { overviewOf, promotable, promoteBlock, revisionChanges } from './derive.js'
import { starters } from './director.js'
import { blocks, inlines, loadMath, mathMarkup, nextShown, streamSafe, type Block, type Inline } from './markdown.js'
import { Message } from './message.js'
import { type Model, active, initialModel } from './model.js'
import { replays } from './replay.js'
import { BoardWidthMax, BoardWidthMin, encodeStudio, makeStudioUpdate, restoreStudio } from './update.js'
import { boardFills, listDe, matrixLeaders, matrixScoreLine, tabId } from './view.js'

let tick = 0
const update = makeStudioUpdate({ now: () => new Date(Date.UTC(2026, 10, 28, 9, 0, tick++)).toISOString() })
const run = (model: Model, ...messages: Message[]) => messages.reduce((m, msg) => update(m, msg).model, model)
const settle = (model: Model) => {
  let m = model
  for (let i = 0; i < 600 && m.streaming; i++) m = update(m, Message.TickedStream({})).model
  return m
}
const start = (prompt: string) => settle(run(initialModel('2026-11-28T08:00:00.000Z'), Message.ClickedStarter({ prompt })))
const budget = starters.find((s) => /Budget/.test(s.label))!.prompt
const architecture = starters.find((s) => /Architektur/.test(s.label))!.prompt
const formula = replays.find((r) => r.label === 'Rechenweg')!

const kinds = (list: Block[]) => list.map((b) => b.kind)
const flat = (parts: Inline[]): Inline[] => parts.flatMap((p) => ('children' in p ? [p, ...flat(p.children)] : [p]))

describe('rich Markdown', () => {
  it('parses headings, nested and task lists, tables with alignment, fenced code, rules and quotes', () => {
    const parsed = blocks([
      '## Titel', '', 'Absatz mit **fett**, *kursiv*, ~~alt~~ und `code`.', '',
      '1. eins', '   - innen a', '   - innen b', '2. zwei', '',
      '- [x] erledigt', '- [ ] offen', '',
      '| A | B | C |', '| :-- | :-: | --: |', '| 1 | 2 | 3 |', '',
      '```ts', 'const a = 1', '```', '', '---', '', '> Zitat', '> weiter',
    ].join('\n'))
    expect(kinds(parsed)).toEqual(['heading', 'paragraph', 'list', 'list', 'table', 'code', 'rule', 'quote'])
    const [, para, ordered, tasks, table, code] = parsed
    expect(para!.kind === 'paragraph' && flat(para!.inline).map((i) => i.kind)).toEqual(expect.arrayContaining(['strong', 'em', 'del', 'code']))
    expect(ordered!.kind === 'list' && ordered!.ordered && ordered!.items[0]!.blocks[0]!.kind).toBe('list')
    expect(tasks!.kind === 'list' && tasks!.items.map((i) => i.checked)).toEqual([true, false])
    expect(table!.kind === 'table' && table!.align).toEqual(['start', 'center', 'end'])
    expect(code).toMatchObject({ kind: 'code', lang: 'ts', text: 'const a = 1' })
  })

  it('keeps raw HTML as literal text and drops unsafe link targets and remote images', () => {
    const parsed = blocks('Hallo <img src=x onerror="alert(1)"> <b>fett</b> [a](javascript:alert(1)) [b](https://example.org) ![Bild](https://example.org/x.png)\n\n<script>alert(1)</script>')
    const all = parsed.flatMap((b) => ('inline' in b ? flat(b.inline) : []))
    // the vocabulary has no HTML node at all: everything hostile is text
    expect(all.every((i) => ['text', 'link'].includes(i.kind))).toBe(true)
    const text = all.filter((i) => i.kind === 'text').map((i) => (i as { text: string }).text).join('')
    expect(text).toContain('<img src=x onerror="alert(1)">')
    expect(text).toContain('<script>alert(1)</script>')
    expect(text).toContain('[Bild: Bild]')
    const links = all.filter((i) => i.kind === 'link') as Array<{ href: string }>
    expect(links.map((l) => l.href)).toEqual(['https://example.org'])
  })

  it('recognises workspace references and math, and leaves currency alone', () => {
    const parts = inlines('Siehe [[opt.events]] und **[[b.dev]]**: $R = B - p_i$ kostet 5 $ oder 6 $.')
    expect(parts.filter((p) => p.kind === 'ref').map((p) => (p as { id: string }).id)).toEqual(['opt.events', 'b.dev'])
    expect(parts.filter((p) => p.kind === 'math')).toEqual([{ kind: 'math', tex: 'R = B - p_i' }])
    expect(kinds(blocks('Vorher\n\n$$\nR = \\frac{a}{b}\n$$\n\nNachher'))).toEqual(['paragraph', 'math', 'paragraph'])
  })

  it('renders math to MathML without trusting the source', async () => {
    expect(mathMarkup('x', false)).toBe('') // not loaded yet: the view falls back to TeX source
    expect(await loadMath()).toBe(true)
    const html = mathMarkup('\\frac{R}{B}', true)
    expect(html).toContain('<math')
    expect(html).not.toContain('<script')
    const hostile = mathMarkup('\\href{javascript:alert(1)}{x} \\htmlClass{a}{b} <img onerror=1>', false)
    expect(hostile).not.toMatch(/href="javascript:/)
    expect(hostile).not.toContain('<img')
    expect(() => mathMarkup('\\frac{', false)).not.toThrow()
  })

  it('the replayed formula reply uses the whole vocabulary and its table can be promoted', () => {
    const m = settle(run(start(budget), Message.ChangedDraft({ value: formula.prompt }), Message.SubmittedDraft()))
    const reply = active(m).messages.at(-1)!
    expect(reply.origin).toBe('replay')
    expect(new Set(kinds(blocks(reply.markdown)))).toEqual(new Set(['heading', 'paragraph', 'math', 'table', 'code', 'list', 'quote']))
    expect(promotable(reply).length).toBeGreaterThanOrEqual(1)
  })
})

describe('deterministic streaming', () => {
  const text = formula.raw

  it('advances by whole words, and by whole lines inside tables, code and display math', () => {
    const cuts: number[] = []
    for (let at = 0; at < text.length;) { at = nextShown(text, at); cuts.push(at) }
    expect(cuts.at(-1)).toBe(text.length)
    expect(cuts.every((c, i) => i === 0 || c > cuts[i - 1]!)).toBe(true)
    for (const cut of cuts.slice(0, -1)) {
      const before = text[cut - 1]!, after = text[cut]!
      expect(/\s/.test(before) || /\s/.test(after), `cut inside a word at ${cut}: …${text.slice(cut - 8, cut)}|${text.slice(cut, cut + 8)}…`).toBe(true)
      const lineStart = text.lastIndexOf('\n', cut - 1) + 1
      const line = text.slice(lineStart, text.indexOf('\n', lineStart) < 0 ? text.length : text.indexOf('\n', lineStart))
      if (/^\s*\|/.test(line) && cut > lineStart) throw new Error(`cut inside a table row at ${cut}`)
    }
    // same input, same cadence
    const again: number[] = []
    for (let at = 0; at < text.length;) { at = nextShown(text, at); again.push(at) }
    expect(again).toEqual(cuts)
  })

  it('with reduced motion the reply arrives a block at a time', () => {
    const cuts: number[] = []
    for (let at = 0; at < text.length;) { at = nextShown(text, at, true); cuts.push(at) }
    const words: number[] = []
    for (let at = 0; at < text.length;) { at = nextShown(text, at); words.push(at) }
    expect(cuts.length).toBeLessThan(words.length / 3)
    expect(cuts.slice(0, -1).every((c) => text.slice(c - 2, c) === '\n\n')).toBe(true)
  })

  it('never shows half-built syntax while streaming', () => {
    expect(streamSafe('Siehe [[opt.ev')).toBe('Siehe ')
    expect(streamSafe('Text **fe')).toBe('Text fe')
    expect(streamSafe('Wert $R = B')).toBe('Wert ')
    expect(streamSafe('Vorher\n\n$$\nR = B')).toBe('Vorher\n\n')
    expect(streamSafe('Vorher\n\n| A | B |\n')).toBe('Vorher\n\n')
    expect(streamSafe('Vorher\n\n| A | B |\n| --- | --- |\n| 1 | 2')).toBe('Vorher\n\n| A | B |\n| --- | --- |\n')
    // every prefix of the reply parses, and stays fast on pipe-heavy text
    const started = performance.now()
    for (let at = 0; at <= text.length; at += 7) blocks(streamSafe(text.slice(0, at)))
    streamSafe(`${'| a '.repeat(4000)}\n${'|'.repeat(4000)}x`)
    expect(performance.now() - started).toBeLessThan(2000)
  })

  it('stopping never reveals withheld math or table syntax', () => {
    for (const prefix of ['Text\n\n$$\nx = 2', 'Text $x +', 'Text\n\n| Wert | Reserve |']) {
      const begun = run(initialModel('2026-11-28T08:00:00.000Z'), Message.ClickedStarter({ prompt: budget }))
      const streaming = begun.streaming!
      const pending = { ...begun, streaming: { ...streaming, entry: { ...streaming.entry, markdown: prefix + '\nmore' }, shown: prefix.length } }
      const stopped = run(pending, Message.StoppedStream())
      expect(active(stopped).messages.at(-1)!.markdown).toBe(streamSafe(prefix).trimEnd())
      expect(active(stopped).panes).toEqual(active(begun).panes)
    }
  })

  it('stopping a stream keeps the workspace unchanged instead of applying a partial patch', () => {
    const begun = run(initialModel('2026-11-28T08:00:00.000Z'), Message.ClickedStarter({ prompt: budget }))
    const stopped = run(begun, Message.StoppedStream())
    expect(stopped.streaming).toBeNull()
    expect(active(stopped).panes).toEqual(active(begun).panes)
  })

})

describe('workspace presentation state', () => {
  it('copy feedback waits for success and reports a browser refusal honestly', () => {
    const m = start(budget)
    const pending = run(m, Message.CopiedMessage({ messageId: active(m).messages.at(-1)!.id }))
    expect(pending.copied).toBe(m.copied)
    const denied = run(pending, Message.FinishedCopy({ messageId: null }))
    expect(denied.copied).toBeNull()
    expect(denied.notice).toContain('nicht erlaubt')
  })

  it('hover, split ratio and copy state never reach persisted state or start a turn', () => {
    const m = start(architecture)
    const before = JSON.stringify(active(m))
    const after = run(m, Message.HoveredObject({ objectId: 'opt.events' }), Message.NudgedSplit({ delta: 0.05 }), Message.MovedSplit({ ratio: 0.95 }), Message.FinishedCopy({ messageId: active(m).messages.at(-1)!.id }))
    expect(after.hover).toBe('opt.events')
    expect(after.splitRatio).toBe(0.7) // clamped
    expect(after.copied).toBe(active(m).messages.at(-1)!.id)
    expect(after.streaming).toBeNull()
    expect(JSON.stringify(active(after))).toBe(before)
    expect(run(after, Message.MovedSplit({ ratio: Number.NaN })).splitRatio).toBe(0.5)
  })

  it('choosing a conversation closes the off-canvas navigation state', () => {
    const m = run(start(budget), Message.ToggledRail())
    expect(m.railOpen).toBe(false)
    expect(run(m, Message.StartedConversation()).railOpen).toBe(true)
    expect(run(m, Message.SelectedConversation({ id: active(m).id })).railOpen).toBe(true)
  })

  it('a revised pane reports what the revision added or changed, by stable id', () => {
    let m = settle(run(start(architecture), Message.ChangedDraft({ value: 'Mach daraus einen Umsetzungsplan.' }), Message.SubmittedDraft()))
    const plan = () => active(m).panes.find((p) => p.rep.id === 'arch.plan')!
    expect(revisionChanges(plan()).size).toBe(0) // first revision: nothing to compare
    m = settle(run(m, Message.MovedCard({ paneId: 'arch.plan', cardId: 't.bridge', lane: 'done' }), Message.ClickedAction({ action: 'move-card' })))
    expect(plan().revision).toBe(2)
    const changes = revisionChanges(plan())
    expect(changes.size).toBeGreaterThan(0)
    expect([...changes.values()].every((v) => v === 'new' || v === 'changed')).toBe(true)
    // identity is preserved: the human's card move is still keyed by the same id
    expect(active(m).cards['t.bridge']).toBe('done')
  })

  it('the overview leads with next steps derived from state, and has no counter tiles', () => {
    let m = start(budget)
    const sections = (model: Model) => (overviewOf(active(model))!.root as unknown as { children: Array<{ title?: string; children?: Array<{ type: string; markdown?: string; label?: string }> }> }).children
    const titles = (model: Model) => sections(model).map((s) => s.title)
    expect(JSON.stringify(overviewOf(active(m))!.root)).not.toContain('"type":"metric"')
    m = run(m, Message.ChangedAssumption({ paneId: 'budget.plan', id: 'b.dev', value: 320000 }))
    expect(titles(m)).toContain('Nächste Schritte')
    expect(titles(m)).toContain('Ihre Änderungen')
    expect(JSON.stringify(overviewOf(active(m))!.root)).toMatch(/320/) // effective human value appears
    expect(titles(m)).toContain('Auf dem Blackboard')

  })
})

describe('Blackboard width ownership (integration 02)', () => {
  const at = '2026-11-28T08:00:00.000Z'
  const reload = (m: Model) => restoreStudio(encodeStudio(m), at).model
  const layout = (m: Model) => ({ width: m.boardWidth, sized: m.boardSized === true, fills: boardFills(m) })

  it('the Blackboard fills until the human sizes it, and that ownership survives a reload', () => {
    const fresh = initialModel(at)
    expect(layout(fresh)).toEqual({ width: 560, sized: false, fills: true })
    expect(layout(reload(fresh))).toEqual({ width: 560, sized: false, fills: true })
    const nudged = run(fresh, Message.NudgedBoard({ delta: 40 }))
    expect(layout(nudged)).toEqual({ width: 600, sized: true, fills: false })
    expect(layout(reload(nudged))).toEqual({ width: 600, sized: true, fills: false })
    // a drag back onto the default width is still a chosen width: the flag decides, never the number
    const dragged = run(fresh, Message.MovedResize({ width: 560 }))
    expect(layout(reload(dragged))).toEqual({ width: 560, sized: true, fills: false })
    expect(layout(reload(run(dragged, Message.ResetBoardWidth())))).toEqual({ width: 560, sized: false, fills: true })
    // resetting the lab keeps the layout the human chose
    expect(layout(run(nudged, Message.ResetStudio()))).toEqual({ width: 600, sized: true, fills: false })
  })

  it('drag, keyboard and restore share one range', () => {
    const fresh = initialModel(at)
    expect(run(fresh, Message.MovedResize({ width: 99999 })).boardWidth).toBe(BoardWidthMax)
    expect(run(fresh, Message.MovedResize({ width: 12 })).boardWidth).toBe(BoardWidthMin)
    expect(run(fresh, Message.NudgedBoard({ delta: -5000 })).boardWidth).toBe(BoardWidthMin)
    expect(run(fresh, Message.NudgedBoard({ delta: 5000 })).boardWidth).toBe(BoardWidthMax)
    const saved = (boardWidth: number, boardSized?: boolean) => restoreStudio(JSON.stringify({ version: 1, conversations: fresh.conversations, activeId: fresh.activeId, boardWidth, ...(boardSized === undefined ? {} : { boardSized }) }), at).model
    expect(layout(saved(5000, true))).toEqual({ width: BoardWidthMax, sized: true, fills: false })
    expect(layout(saved(100, true))).toEqual({ width: BoardWidthMin, sized: true, fills: false })
    // states saved before the flag existed: the default width fills, any other saved width is kept fixed
    expect(layout(saved(560))).toEqual({ width: 560, sized: false, fills: true })
    expect(layout(saved(720))).toEqual({ width: 720, sized: true, fills: false })
    // an explicit flag always wins over the width
    expect(layout(saved(720, false))).toEqual({ width: 720, sized: false, fills: true })
  })

  it('closing the split never leaves an unchosen width marked as sized', () => {
    const fresh = initialModel(at)
    const open = run(fresh, Message.ToggledSplit())
    expect(layout(open)).toEqual({ width: 900, sized: false, fills: true })
    // untouched split: the parked width and its (absent) ownership come back together
    expect(layout(run(open, Message.ToggledSplit()))).toEqual({ width: 560, sized: false, fills: true })
    // resized inside the split: the human's width is kept with its ownership — not 560 marked as sized
    for (const resize of [Message.MovedResize({ width: 1000 }), Message.NudgedBoard({ delta: 100 })]) {
      const resized = run(open, resize)
      expect(layout(run(resized, Message.ToggledSplit()))).toEqual({ width: 1000, sized: true, fills: false })
      expect(layout(run(resized, Message.SelectedConversation({ id: active(resized).id })))).toEqual({ width: 1000, sized: true, fills: false })
    }
    // a width chosen before the split is restored when the split closes untouched
    const chosen = run(fresh, Message.MovedResize({ width: 700 }), Message.ToggledSplit())
    expect(layout(chosen)).toEqual({ width: 900, sized: true, fills: false })
    expect(layout(run(chosen, Message.ToggledSplit()))).toEqual({ width: 700, sized: true, fills: false })
    expect(layout(run(chosen, Message.SelectedConversation({ id: active(chosen).id })))).toEqual({ width: 700, sized: true, fills: false })
  })
})

describe('tabs and matrix verdict (integration 02)', () => {
  it('tab ids are injective and valid as DOM ids', () => {
    const ids = ['arch.options', 'arch_options', 'arch-options', 'arch options', 'arch.options.v2', 'arch_2e_options', 'chat.m-4.b0', 'ä', 'a']
    const mapped = ids.map(tabId)
    expect(new Set(mapped).size).toBe(ids.length)
    expect(mapped.every((id) => /^tab-[A-Za-z0-9_-]+$/.test(id))).toBe(true)
    expect(tabId('arch-options')).toBe('tab-arch-options')
  })

  it('a tie has every leader, in declared order; a clear lead has one', () => {
    const options = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }]
    const by = (totals: Record<string, number>) => matrixLeaders(options, (id) => totals[id]!).map((o) => o.id)
    expect(by({ a: 3, b: 7, c: 5 })).toEqual(['b'])
    expect(by({ a: 7, b: 3, c: 7 })).toEqual(['a', 'c'])
    expect(by({ a: 0, b: 0, c: 0 })).toEqual(['a', 'b', 'c'])
    expect(matrixLeaders([], () => 0)).toEqual([])
    expect([listDe([]), listDe(['A']), listDe(['A', 'B']), listDe(['A', 'B', 'C'])]).toEqual(['', 'A', 'A und B', 'A, B und C'])
  })

  it('the verdict score uses the raw possible total, and says so when the weight sum is not positive', () => {
    expect(matrixScoreLine(17, 25, false)).toBe('17 von 25 Punkten')
    expect(matrixScoreLine(12, 25, true)).toBe('je 12 von 25 Punkten')
    // smallest positive sum keeps the ordinary line
    expect(matrixScoreLine(5, 5, false)).toBe('5 von 5 Punkten')
    // all weights 0 (e.g. every architecture weight set to 0): every option ties at 0, but nothing was possible —
    // the safe bar divisor (1) must never surface as "je 0 von 1 Punkten"
    const options = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]
    const leaders = matrixLeaders(options, () => 0)
    const zero = matrixScoreLine(0, 0, leaders.length > 1)
    expect(leaders.map((o) => o.id)).toEqual(['a', 'b'])
    expect(zero).toBe('je 0 Punkte · Summe der Gewichte nicht positiv')
    // weights +2 and −2 cancel: the sum is 0 but a leader can still have points — the line must not say "alle 0"
    const cancelled = matrixScoreLine(10, 0, false)
    expect(cancelled).toBe('10 Punkte · Summe der Gewichte nicht positiv')
    // a negative sum (spec weights are Schema.Number): actual points with a typographic minus, singular form
    expect(matrixScoreLine(-5, -15, false)).toBe('−5 Punkte · Summe der Gewichte nicht positiv')
    expect(matrixScoreLine(1, -5, false)).toBe('1 Punkt · Summe der Gewichte nicht positiv')
    for (const line of [zero, cancelled, matrixScoreLine(0, -15, true)]) {
      expect(line).not.toMatch(/von 1\b|von 0\b|von −|alle Gewichte sind 0/)
    }
  })

  it('the architecture options lead with the conclusion: options, decisions, then matrix and weights', () => {
    const pane = active(start(architecture)).panes.find((p) => p.rep.id === 'arch.options')!
    const children = (pane.rep.root as unknown as { children: Array<{ type: string; id?: string; children?: Array<{ type: string }> }> }).children
    expect(children.map((n) => n.id ?? n.children?.[0]?.type)).toEqual(['arch.alternatives', 'arch.decisions', 'arch.matrix', 'assumptions'])
  })
})

describe('review findings (Session 01.5)', () => {
  it('code spans stay literal: entities are not decoded inside backticks', () => {
    const parts = inlines('Schreiben Sie `&lt;div&gt; &amp; <b>` und Text &amp; mehr.')
    expect(parts.find((p) => p.kind === 'code')).toEqual({ kind: 'code', text: '&lt;div&gt; &amp; <b>' })
    expect(parts.filter((p) => p.kind === 'text').map((p) => (p as { text: string }).text).join('')).toContain('Text & mehr')
  })

  it('an ordered list keeps its starting number', () => {
    expect(blocks('3. drei\n4. vier')[0]).toMatchObject({ kind: 'list', ordered: true, start: 3 })
    expect((blocks('1. eins\n2. zwei')[0] as { start?: number }).start).toBeUndefined()
  })

  it('promoting a list keeps nested items and task state', () => {
    const markdown = ['- [x] Schema festlegen: Version 1', '  - Felder benennen', '  - Beispiele sammeln', '- [ ] Protokoll schreiben', '- Review'].join('\n')
    const entry = { id: 'm-9', role: 'assistant' as const, markdown, at: '2026-11-28T09:00:00.000Z', context: [], touched: [] }
    expect(promotable(entry)).toEqual([0])
    const rep = promoteBlock(entry, 0, entry.at)!
    const items = (rep.root as unknown as { items: Array<{ title: string; detail?: string; meta?: string }> }).items
    expect(items.map((i) => i.title)).toEqual(['Schema festlegen', 'Protokoll schreiben', 'Review'])
    expect(items[0]!.detail).toBe('Version 1 — Felder benennen · Beispiele sammeln')
    expect(items.map((i) => i.meta)).toEqual(['Erledigt', 'Offen', undefined])
  })

  it('promoting a list keeps soft-wrapped continuation lines, top-level and nested', () => {
    const promote = (markdown: string) => {
      const entry = { id: 'm-9', role: 'assistant' as const, markdown, at: '2026-11-28T09:00:00.000Z', context: [], touched: [] }
      return (promoteBlock(entry, 0, entry.at)!.root as unknown as { items: Array<{ title: string; detail?: string }> }).items
    }
    // top level: the continuation is part of the item, not dropped
    const top = promote('- First line\n  important continuation\n- Second\n- Third')
    expect(top.map((i) => i.title)).toEqual(['First line important continuation', 'Second', 'Third'])
    // with a title/detail separator the continuation stays in the detail
    const detailed = promote('- Schema: Version 1\n  gilt ab Januar\n- Zwei\n- Drei')
    expect(detailed[0]).toMatchObject({ title: 'Schema', detail: 'Version 1 gilt ab Januar' })
    // nested: continuation of a nested item survives too, next to its sibling
    const nested = promote('- Parent\n  - nested first\n    nested continuation\n  - nested second\n- Zwei\n- Drei')
    expect(nested[0]).toMatchObject({ title: 'Parent', detail: 'nested first nested continuation · nested second' })
    expect(JSON.stringify([top, detailed, nested])).not.toContain('\\n')
  })

  it('the overview does not call proposals decided', () => {
    const titles = (overviewOf(active(start(architecture)))!.root as unknown as { children: Array<{ title?: string }> }).children.map((s) => s.title)
    expect(titles).toContain('Entscheidungen')
    expect(titles).not.toContain('Entschieden')
  })
})

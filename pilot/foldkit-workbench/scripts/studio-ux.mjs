#!/usr/bin/env node
/**
 * Session 01.5 browser checks: reading and writing quality of the studio.
 *
 * Usage: started by scripts/verify/runner.mjs inside the sandbox (see README "Verification"):
 *   node scripts/studio-ux.mjs <ownedOrigin>/studio.html <outDir>   (vetted by scripts/verify/guard.mjs)
 *
 * Covers what `studio-acceptance.mjs` does not: rich safe Markdown (and that
 * raw HTML stays text), the composer (multiline, Enter / Shift+Enter / IME,
 * persisted draft), deterministic streaming sampled per animation frame,
 * reduced motion, scroll anchoring in a long conversation, chat ↔ workspace
 * cross-highlighting, revision marks, the split divider, the Überblick, the
 * off-canvas navigation and the sandboxed artifact on a phone — with axe scans
 * in light and dark at 390 / 1024 / 1440 px.
 *
 * Every run uses fresh, synthetic browser contexts. Exits non-zero when a
 * check fails or axe reports any violation.
 */
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { guardedStart } from './verify/guard.mjs'

const require = createRequire(import.meta.url)
// Refuses (exit 3) before any browser launch or navigation unless runner.mjs proved isolation
// and ownership of the server behind this exact origin. See scripts/verify/.
const { base, out, browser, blocked } = await guardedStart({ chromium, url: process.argv[2], out: process.argv[3] })
mkdirSync(join(out, 'shots'), { recursive: true })
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')

const report = { base, startedAt: new Date().toISOString(), checks: [], axe: {}, motion: {}, measures: {} }
const check = (name, ok, detail = '') => {
  report.checks.push({ name, ok: !!ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
}

// A hung page must not hang the run: hard stop after five minutes.
setTimeout(() => { console.error('FAIL  run exceeded 300 s — aborted'); browser.close().finally(() => process.exit(2)) }, 300_000).unref()
const errors = []
const open = async (width, height, scheme, extra = {}) => {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, locale: 'de-CH', ...extra })
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error' && !/Content Security Policy/.test(m.text())) errors.push(m.text()) })
  await page.goto(base)
  await page.locator('.starter').first().waitFor()
  return { context, page }
}
const settle = async (page) => {
  await page.waitForTimeout(120)
  await page.waitForFunction(() => !document.querySelector('.msg.live'), null, { timeout: 20000 })
  await page.waitForTimeout(300)
}
const shot = (page, name) => page.screenshot({ path: join(out, 'shots', `${name}.jpg`), type: 'jpeg', quality: 74 })
const axe = async (page, name) => {
  await page.waitForTimeout(400)
  await page.addScriptTag({ content: axeSource })
  report.axe[name] = await page.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const r = await axe.run(document, { resultTypes: ['violations'] })
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help, targets: v.nodes.slice(0, 4).map((n) => n.target.join(' ')) }))
  })
}
const send = async (page, text) => {
  await page.getByLabel('Nachricht').fill(text)
  await page.getByLabel('Nachricht').press('Enter')
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
const FormulaPrompt = 'Zeig mir die Formel für die Reserve mit einem Rechenweg.'

// ============================================================ 1 desktop, light: rich Markdown, composer, streaming
{
  const { context, page } = await open(1440, 900, 'light')
  await page.locator('.starter', { hasText: 'Budget planen' }).click()
  await settle(page)

  // ---- composer
  const box = page.getByLabel('Nachricht')
  const h1 = (await box.boundingBox()).height
  await box.click()
  await page.keyboard.type('Erste Zeile')
  await page.keyboard.press('Shift+Enter')
  await page.keyboard.type('Zweite Zeile')
  await page.keyboard.press('Shift+Enter')
  await page.keyboard.type('Dritte Zeile')
  const h3 = (await box.boundingBox()).height
  check('composer: Shift+Enter adds lines and the field grows', h3 > h1 + 30 && (await box.inputValue()).split('\n').length === 3, `${Math.round(h1)} px → ${Math.round(h3)} px`)
  check('composer: Shift+Enter does not send', (await page.locator('.msg').count()) === 2)
  // IME: the Enter that confirms a conversion must not send (isComposing, and the keyCode-229 variant)
  await box.evaluate((el) => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing: true }))
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, keyCode: 229 }))
  })
  await page.waitForTimeout(200)
  check('composer: Enter during IME composition does not send', (await page.locator('.msg').count()) === 2 && (await box.inputValue()).includes('Dritte Zeile'))
  await page.reload()
  await page.locator('.messages').waitFor()
  check('composer: multi-line draft survives reload', (await page.getByLabel('Nachricht').inputValue()) === 'Erste Zeile\nZweite Zeile\nDritte Zeile')
  await page.getByLabel('Nachricht').fill(Array.from({ length: 30 }, (_, i) => `Zeile ${i + 1}`).join('\n'))
  const tall = await page.getByLabel('Nachricht').evaluate((el) => ({ h: el.getBoundingClientRect().height, scrolls: el.scrollHeight > el.clientHeight }))
  check('composer: height is capped and scrolls inside', tall.h <= 242 && tall.scrolls, `${Math.round(tall.h)} px`)
  await shot(page, '01-composer-multiline')

  // ---- raw HTML stays text
  await send(page, 'Sicherheit: <img src=x onerror="window.__xss=1"> <b>fett</b> [klick](javascript:window.__xss=2) und <script>window.__xss=3</script>')
  await settle(page)
  const hostile = await page.evaluate(() => ({
    flag: window.__xss ?? null,
    img: document.querySelectorAll('.messages img, .messages script, .messages b').length,
    jsLinks: [...document.querySelectorAll('.messages a')].filter((a) => !/^https?:|^mailto:/.test(a.getAttribute('href') ?? '')).length,
    text: [...document.querySelectorAll('.msg.user')].at(-1)?.innerText ?? '',
  }))
  check('markdown: raw HTML and javascript: links are inert text', hostile.flag === null && hostile.img === 0 && hostile.jsLinks === 0 && hostile.text.includes('<img src=x'), JSON.stringify({ flag: hostile.flag, elements: hostile.img, jsLinks: hostile.jsLinks }))

  // ---- streaming, sampled once per animation frame
  await page.evaluate(() => {
    window.__samples = []
    const t0 = performance.now()
    const tick = () => {
      const live = document.querySelector('.msg.live')
      if (live) window.__samples.push([Math.round(performance.now() - t0), (live.querySelector('.prose')?.innerText ?? '').length, live.querySelector('.prose')?.innerText ?? ''])
      if (!window.__stop) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await send(page, FormulaPrompt)
  await page.locator('.msg.live').waitFor()
  await settle(page)
  const stream = await page.evaluate(() => { window.__stop = true; return window.__samples })
  const finalText = await page.locator('.msg.assistant').last().locator('.prose').innerText()
  const steps = stream.filter((s, i) => i === 0 || s[1] !== stream[i - 1][1])
  const deltas = steps.slice(1).map((s, i) => s[1] - steps[i][1])
  const gaps = steps.slice(1).map((s, i) => s[0] - steps[i][0])
  const monotonic = deltas.every((d) => d > 0)
  // every visible state ends on a word boundary of the final text (no half words)
  const norm = (t) => t.replace(/\s+/g, ' ').trim()
  const fin = norm(finalText)
  const midWord = steps.filter((s) => {
    const t = norm(s[2])
    if (!t || !fin.startsWith(t)) return false // structure (table/code/math) re-flows; judged by the monotonic check
    const next = fin[t.length]
    return next !== undefined && /[\p{L}\p{N}]/u.test(next) && /[\p{L}\p{N}]/u.test(t.at(-1))
  }).length
  report.motion.streaming = {
    frames: stream.length, steps: steps.length, durationMs: stream.at(-1)?.[0] - stream[0]?.[0], finalChars: finalText.length,
    charsPerStep: { median: [...deltas].sort((a, b) => a - b)[Math.floor(deltas.length / 2)], max: Math.max(...deltas) },
    msPerStep: { median: [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)], max: Math.max(...gaps) },
    midWordStates: midWord,
    samples: steps.slice(0, 60).map((s) => [s[0], s[1]]),
  }
  check('streaming: text only ever grows', monotonic && steps.length > 20, `${steps.length} steps over ${report.motion.streaming.durationMs} ms${monotonic ? '' : ' · shrank at ' + steps.slice(1).filter((s, i) => s[1] <= steps[i][1]).map((s) => JSON.stringify(s[2].slice(-40))).slice(0, 3).join(' ; ')}`)
  check('streaming: no state ends inside a word', midWord === 0, `${midWord} mid-word states`)
  check('streaming: paced deterministic reveal (median ≤ 80 ms, punctuation/structural pauses ≤ 750 ms)', report.motion.streaming.msPerStep.median <= 80 && report.motion.streaming.msPerStep.max <= 750, JSON.stringify(report.motion.streaming.msPerStep))

  // ---- the rich reply
  const rich = page.locator('.msg.assistant').last()
  const counts = await rich.evaluate((el) => ({
    h2: el.querySelectorAll('h2.md-h').length, h3: el.querySelectorAll('h3.md-h').length, table: el.querySelectorAll('.md-table table').length,
    rightAligned: el.querySelectorAll('.md-table td.num').length, code: el.querySelectorAll('.md-code pre code').length, lang: el.querySelector('.md-code-head > span')?.textContent ?? '',
    math: el.querySelectorAll('math').length, display: el.querySelectorAll('.math-block math').length, nested: el.querySelectorAll('ol li ul li').length, quote: el.querySelectorAll('blockquote').length,
    dollars: (el.querySelector('.prose')?.innerText.match(/\$/g) ?? []).length,
  }))
  check('markdown: headings, table, code, math, nested list and quote render as elements', counts.h2 === 1 && counts.h3 === 3 && counts.table === 1 && counts.rightAligned === 3 && counts.code === 1 && counts.lang === 'ts' && counts.math >= 5 && counts.display === 1 && counts.nested === 2 && counts.quote === 1 && counts.dollars === 0, JSON.stringify(counts))
  const measure = await rich.evaluate((el) => {
    const p = el.querySelector('.prose p')
    const cs = getComputedStyle(p)
    return { column: Math.round(el.getBoundingClientRect().width), fontSize: cs.fontSize, lineHeight: cs.lineHeight, family: cs.fontFamily.split(',')[0] }
  })
  report.measures.reading = measure
  // Integration 02: until the human sizes the Blackboard the thread is a fixed 480 px column at 1440 px and the
  // Blackboard takes the rest. The former 520–720 px reading column cannot hold inside a 480 px thread; the
  // lower bound follows the thread (480 px minus its padding and scrollbar gutter).
  const columns = await page.evaluate(() => {
    const w = (s) => Math.round(document.querySelector(s).getBoundingClientRect().width)
    return { auto: document.querySelector('.studio').classList.contains('board-auto'), rail: w('.rail'), chat: w('.chat'), board: w('.board'), viewport: innerWidth }
  })
  report.measures.columns = columns
  check('layout: an unsized Blackboard takes the room beside a fixed 480 px thread at 1440 px', columns.auto && columns.chat === 480 && columns.board === columns.viewport - columns.rail - 480, JSON.stringify(columns))
  check('typography: thread reading column 380–720 px at 15–16 px', measure.column >= 380 && measure.column <= 720 && parseFloat(measure.fontSize) >= 15 && parseFloat(measure.fontSize) <= 16, JSON.stringify(measure))
  await rich.scrollIntoViewIfNeeded()
  await page.locator('.messages').evaluate((el) => { const m = [...el.querySelectorAll('.msg.assistant')].at(-1); el.scrollTop = m.offsetTop - 20 })
  await page.waitForTimeout(200)
  await shot(page, '02-rich-markdown-light')
  await axe(page, 'rich-light-1440')

  // ---- message actions
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => undefined)
  await rich.hover()
  await rich.getByRole('button', { name: 'Kopieren', exact: true }).click()
  await rich.getByRole('button', { name: 'Kopiert', exact: true }).waitFor({ timeout: 3000 }).catch(() => undefined)
  const copied = await page.evaluate(() => navigator.clipboard.readText().catch(() => null))
  check('actions: reply copies as plain Markdown', typeof copied === 'string' && copied.includes('## Reserve in einer Formel'), copied === null ? 'clipboard not readable in this browser context' : `${copied.length} chars`)
  const firstReply = page.locator('.msg.assistant').first()
  const quietOpacity = await firstReply.locator('.msg-actions .msg-act').first().evaluate((el) => getComputedStyle(el).opacity)
  check('actions: older messages keep their actions out of the way until hover or focus', quietOpacity === '0', `opacity ${quietOpacity}`)

  // ---- skip the stream
  await send(page, 'Was passiert, wenn wir zwei Personen einstellen?')
  await page.locator('.msg.live').waitFor()
  await page.getByRole('button', { name: 'Antwort anhalten' }).click()
  await page.waitForTimeout(150)
  check('streaming: stop ends generation without applying a pending workspace revision', (await page.locator('.msg.live').count()) === 0 && await page.locator('.msg.assistant').last().innerText().then(t => /angehalten/i.test(t)))

  // ---- revision marks: a reply that evolves a pane says what changed
  await settle(page)
  const revised = await page.evaluate(() => ({ delta: document.querySelector('.pane .changed-note')?.textContent ?? '', marked: document.querySelectorAll('.pane .changed').length, rev: document.querySelector('.pane .pane-meta span')?.textContent ?? '' }))
  report.measures.revision = revised

  // ---- long conversation + scroll anchoring
  for (const q of ['Und mit drei Personen?', 'Was, wenn die Infrastruktur teurer wird?', 'Wie sicher ist die Reserve?', 'Was wäre die vorsichtigste Variante?']) { await send(page, q); await settle(page) }
  const list = page.locator('.messages')
  const long = await list.evaluate((el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight, messages: el.querySelectorAll('.msg').length, atEnd: el.scrollHeight - el.clientHeight - el.scrollTop < 4 }))
  check('long conversation: transcript follows to the newest message', long.messages >= 14 && long.scrollHeight > long.clientHeight * 3 && long.atEnd, JSON.stringify(long))
  await send(page, 'Fasse die Lage noch einmal zusammen.')
  await page.locator('.msg.live').waitFor()
  await list.evaluate((el) => { el.scrollTop = 200 }) // the reader goes back to older messages while the reply streams
  await page.waitForTimeout(60)
  const during = []
  for (let i = 0; i < 6; i++) { during.push(await list.evaluate((el) => el.scrollTop)); await page.waitForTimeout(90) }
  await settle(page)
  const after = await list.evaluate((el) => ({ top: el.scrollTop, away: el.hasAttribute('data-away') }))
  const jumpVisible = await page.locator('.jump').isVisible()
  check('scroll anchoring: reading older messages is not interrupted by the streaming reply', during.every((t) => t === 200) && after.top === 200, `scrollTop ${during.join(',')} → ${after.top}`)
  check('scroll anchoring: a "Neueste Nachricht" control appears while away', after.away && jumpVisible)
  await shot(page, '03-long-conversation-away')
  // growing the composer must not move a reader who is away from the end …
  await page.getByLabel('Nachricht').fill('eins\nzwei\ndrei\nvier\nfünf')
  await page.waitForTimeout(250)
  check('scroll anchoring: composer growth leaves an older reading position alone', (await list.evaluate((el) => el.scrollTop)) === 200)
  await page.getByLabel('Nachricht').fill('')
  await page.locator('.jump').click()
  await page.waitForFunction(() => { const el = document.querySelector('.messages'); return el.scrollHeight - el.clientHeight - el.scrollTop < 8 }, null, { timeout: 4000 }).catch(() => undefined)
  await page.waitForTimeout(200)
  const back = await list.evaluate((el) => ({ gap: el.scrollHeight - el.clientHeight - el.scrollTop, away: el.hasAttribute('data-away') }))
  check('scroll anchoring: the control returns to the newest message and hides', back.gap < 8 && !back.away && await page.locator('.jump').evaluate(el => getComputedStyle(el).opacity === '0' && getComputedStyle(el).pointerEvents === 'none'), JSON.stringify(back))
  // … and must keep a reader who is at the end at the end (the transcript gets shorter)
  await page.getByLabel('Nachricht').fill('eins\nzwei\ndrei\nvier\nfünf\nsechs')
  await page.waitForTimeout(300)
  const grown = await list.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.waitForTimeout(300)
  const resized = await list.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByLabel('Nachricht').fill('')
  await page.waitForTimeout(250)
  check('scroll anchoring: composer growth and window resize keep following at the end', grown < 8 && resized < 8, `gap ${grown} px after growth, ${resized} px after resize`)
  await list.evaluate((el) => { el.scrollTop = 0 })
  await send(page, 'Danke, das reicht.')
  await page.waitForTimeout(300)
  check('scroll anchoring: sending a message returns to the end', await list.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop < 80))
  await settle(page)
  const beforeEdit = await page.locator('.msg.user').count()
  await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
  await list.evaluate(el => { el.scrollTop = 200 })
  await page.getByLabel('Nachricht').fill('Danke, erläutere noch die Reserve.')
  await page.getByLabel('Nachricht').press('Enter')
  await page.waitForTimeout(500)
  check('scroll anchoring: replacing an edited turn follows the new user-message identity', (await page.locator('.msg.user').count()) === beforeEdit && await list.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop < 8))
  await settle(page)
  await list.evaluate(el => { el.scrollTop = 200 })
  await page.getByRole('button', { name: 'Neu generieren', exact: true }).evaluate(el => el.click())
  await page.waitForTimeout(500)
  check('scroll anchoring: retry follows the replacement turn without adding a user message', (await page.locator('.msg.user').count()) === beforeEdit && await list.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop < 8))
  await settle(page)
  check('no horizontal overflow at 1440 px with rich content', (await overflow(page)) <= 0)
  await context.close()
}

// ============================================================ 2 desktop, dark: cross-highlight, revision, split, overview
{
  const { context, page } = await open(1440, 900, 'dark')
  await page.locator('.starter', { hasText: 'Architektur erkunden' }).click()
  await settle(page)

  // chat → board
  const refId = await page.evaluate(() => [...document.querySelectorAll('.msg.assistant .ref')].map((r) => r.dataset.ref).find((id) => document.querySelector(`.pane .record[data-oid="${id}"]`)))
  const ref = page.locator(`.msg.assistant .ref[data-ref="${refId}"]`).first()
  await ref.hover()
  await page.waitForTimeout(150)
  const lit = await page.evaluate((id) => ({ board: document.querySelectorAll(`.pane [data-oid="${id}"].linked`).length, chat: document.querySelectorAll(`.ref[data-ref="${id}"].linked`).length }), refId)
  check('cross-highlight: hovering a reference lights its object on the board', lit.board >= 1 && lit.chat >= 1, `${refId} → ${JSON.stringify(lit)}`)
  await shot(page, '04-cross-highlight-dark')
  // board → chat
  await page.mouse.move(5, 5)
  const boardObject = page.locator(`.pane [data-oid="${refId}"]`).first()
  await boardObject.hover()
  await page.waitForTimeout(150)
  check('cross-highlight: hovering an object lights its reference in the chat', (await page.locator(`.ref[data-ref="${refId}"].linked`).count()) >= 1)
  await page.mouse.move(5, 5)
  await page.waitForTimeout(400)
  check('cross-highlight: clears when the pointer leaves', (await page.locator('.linked').count()) === 0)
  const refStyle = await ref.evaluate((el) => { const cs = getComputedStyle(el); return { color: cs.color, body: getComputedStyle(el.closest('.prose')).color } })
  check('references: neutral in the reading flow (same colour as the text)', refStyle.color === refStyle.body, JSON.stringify(refStyle))
  await ref.click()
  await page.waitForTimeout(500)
  check('references: a click selects the object and keeps it in view', await page.evaluate((id) => { const el = document.querySelector(`.pane [data-oid="${id}"]`); const pane = el?.closest('.pane'); if (!el || !pane) return false; const a = el.getBoundingClientRect(), b = pane.getBoundingClientRect(); return el.classList.contains('selected') && a.top >= b.top && a.bottom <= b.bottom }, refId))
  await page.locator('.chip-x').first().click()

  // roving tabs: one tab stop; an arrow key selects the neighbour and the DOM focus follows it
  const tabBefore = await page.locator('.tabs .tab.on').getAttribute('data-pane')
  await page.locator('.tabs .tab.on').focus()
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(250)
  const roving = await page.evaluate(() => {
    const a = document.activeElement
    return { pane: a?.getAttribute('data-pane') ?? null, role: a?.getAttribute('role') ?? null, on: a?.classList.contains('on') ?? false, selected: a?.getAttribute('aria-selected') ?? null, stops: document.querySelectorAll('.tabs [role=tab][tabindex="0"]').length, panel: document.getElementById(a?.getAttribute('aria-controls') ?? '')?.getAttribute('role') ?? null }
  })
  check('tabs: ArrowRight selects the next representation and focus follows the single tab stop', roving.role === 'tab' && roving.on && roving.selected === 'true' && roving.stops === 1 && roving.pane !== null && roving.pane !== tabBefore && roving.panel === 'tabpanel', JSON.stringify({ before: tabBefore, ...roving }))

  // revision: the plan pane is re-proposed after a card move → revision marks
  await send(page, 'Mach daraus einen Umsetzungsplan.')
  await settle(page)
  await page.getByRole('button', { name: 'Artefakt-Brücke härten nach In Arbeit' }).click()
  await page.getByRole('button', { name: 'Artefakt-Brücke härten nach Erledigt' }).click()
  await page.getByRole('button', { name: 'Plan neu bewerten' }).click()
  await settle(page)
  // The plan pane (arch.plan, aria-label "Umsetzungsplan") is Rev. 1 from the plan reply; the reassess
  // reply re-upserts it with re-toned timeline items → Rev. 2 with change marks. No fallback pass.
  const rev = await page.evaluate(() => {
    // The primary pane is a tabpanel named by its tab (aria-labelledby), so it is found by its heading.
    const pane = [...document.querySelectorAll('.pane.primary')].find((p) => p.querySelector('.pane-head h2')?.textContent === 'Umsetzungsplan')
    return {
      found: !!pane,
      rev: pane?.querySelector('.pane-meta span')?.textContent ?? '', delta: pane?.querySelector('.changed-note')?.textContent ?? '',
      marked: pane?.querySelectorAll('.changed').length ?? 0,
      bodyAnimation: pane ? getComputedStyle(pane.querySelector('.pane-body')).animationName : '',
    }
  })
  report.measures.revisionPlan = rev
  check('revision: an evolved pane names its revision and what changed', rev.found && rev.rev.trim() === 'Fassung 2' && rev.marked > 0 && /\d+ Elemente? neu oder geändert/.test(rev.delta), JSON.stringify(rev))
  await shot(page, '05-revision-dark')
  await axe(page, 'architecture-dark-1440')

  // split + divider
  await page.getByRole('button', { name: 'Anheften' }).click()
  await page.getByRole('tab', { name: 'Alternativen' }).click()
  await page.getByRole('button', { name: 'Angeheftete Darstellung daneben zeigen' }).click()
  await page.waitForTimeout(350)
  const handle = page.getByRole('separator', { name: 'Aufteilung der beiden Darstellungen' })
  const axis = await handle.getAttribute('aria-orientation')
  const dimension = box => axis === 'horizontal' ? box.height : box.width
  const w0 = dimension(await page.locator('.pane.primary').boundingBox())
  await handle.focus()
  await page.keyboard.press(axis === 'horizontal' ? 'ArrowDown' : 'ArrowRight')
  await page.keyboard.press(axis === 'horizontal' ? 'ArrowDown' : 'ArrowRight')
  await page.waitForTimeout(150)
  const w1 = dimension(await page.locator('.pane.primary').boundingBox())
  check('split: divider keyboard operation follows its actual orientation', w1 > w0 + 20 && (await handle.getAttribute('aria-valuenow')) === '60', `${axis}: ${Math.round(w0)} → ${Math.round(w1)} px`)
  const hb = await handle.boundingBox()
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2)
  await page.mouse.down()
  await page.mouse.move(hb.x + hb.width / 2 - (axis === 'vertical' ? 160 : 0), hb.y + hb.height / 2 - (axis === 'horizontal' ? 100 : 0), { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(150)
  const w2 = dimension(await page.locator('.pane.primary').boundingBox())
  check('split: the divider can be dragged on its active axis', w2 < w1 - 50, `${Math.round(w1)} → ${Math.round(w2)} px`)
  await page.setViewportSize({ width: 1920, height: 1000 })
  await page.waitForTimeout(250)
  const wide0 = (await page.locator('.pane.primary').boundingBox()).width
  await handle.focus(); await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(150)
  const wide1 = (await page.locator('.pane.primary').boundingBox()).width
  check('split: wide board uses a vertical separator and keyboard changes pane width', (await handle.getAttribute('aria-orientation')) === 'vertical' && wide1 > wide0 + 20, `${wide0} → ${wide1}`)
  await axe(page, 'split-wide-dark-1920')
  await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(200)
  check('split: fits the viewport', (await overflow(page)) <= 0)
  await shot(page, '06-split-dark')
  await axe(page, 'split-dark-1440')
  await page.getByRole('button', { name: 'Angeheftete Darstellung daneben zeigen' }).click()

  // overview
  await page.getByRole('tab', { name: 'Überblick' }).click()
  await page.waitForTimeout(300)
  const sections = await page.locator('.pane .n-title').allInnerTexts()
  const nextSteps = await page.locator('.pane .n-section', { has: page.locator('.n-title', { hasText: 'Nächste Schritte' }) }).last().innerText().catch(() => '')
  report.measures.overview = { sections, nextSteps }
  check('overview: next steps, decisions, own changes and panes — no counter tiles', ['Nächste Schritte', 'Entscheidungen', 'Ihre Änderungen', 'Auf dem Blackboard'].every((t) => sections.includes(t)) && /Weiter mit|Klären|Risiko|Auswirkungen/.test(nextSteps) && (await page.locator('.pane .n-metric').count()) === 0, sections.join(' · '))
  await shot(page, '07-overview-dark')
  await axe(page, 'overview-dark-1440')
  await context.close()
}

// ============================================================ 3 reduced motion
{
  const { context, page } = await open(1440, 900, 'light', { reducedMotion: 'reduce' })
  await page.locator('.starter', { hasText: 'Budget planen' }).click()
  await settle(page)
  await page.evaluate(() => {
    window.__lens = []
    const tick = () => { const live = document.querySelector('.msg.live .prose'); if (live) { const n = live.innerText.length; if (window.__lens.at(-1) !== n) window.__lens.push(n) } if (!window.__stop) requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  })
  await send(page, FormulaPrompt)
  await page.locator('.msg.live').waitFor()
  const anim = await page.evaluate(() => {
    const live = document.querySelector('.msg.live .prose > :last-child') ?? document.querySelector('.thinking-dot')
    return live ? getComputedStyle(live, live.matches('.thinking-dot') ? null : '::after').animationName : 'n/a'
  })
  await settle(page)
  const lens = await page.evaluate(() => { window.__stop = true; return window.__lens })
  const paneAnim = await page.evaluate(() => getComputedStyle(document.querySelector('.pane-body')).animationName)
  report.motion.reduced = { steps: lens.length, lengths: lens, liveAnimation: anim, paneAnimation: paneAnim }
  const normal = report.motion.streaming.steps
  check('reduced motion: the reply arrives in whole blocks, not word by word', lens.length >= 2 && lens.length <= 20 && lens.length < normal / 3, `${lens.length} steps (normal: ${normal})`)
  check('reduced motion: no running animations', anim === 'none' && paneAnim === 'none', `live ${anim}, pane ${paneAnim}`)
  await context.close()
}

// ============================================================ 4 phone, dark and light
for (const scheme of ['dark', 'light']) {
  const { context, page } = await open(390, 844, scheme, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  await page.locator('.starter', { hasText: 'Budget planen' }).click()
  await settle(page)
  await send(page, FormulaPrompt)
  await settle(page)
  check(`phone ${scheme}: no horizontal overflow with table, code and math`, (await overflow(page)) <= 0, `${await overflow(page)} px`)
  const inner = await page.evaluate(() => ({ table: (() => { const t = document.querySelector('.md-table'); return t ? t.scrollWidth - t.clientWidth : 0 })(), actions: getComputedStyle(document.querySelector('.msg.assistant .msg-actions .msg-act')).opacity, input: getComputedStyle(document.querySelector('.composer textarea')).fontSize }))
  check(`phone ${scheme}: actions visible without hover, 16 px input`, inner.actions === '1' && inner.input === '16px', JSON.stringify(inner))
  await page.locator('.messages').evaluate((el) => { const m = [...el.querySelectorAll('.msg.assistant')].at(-1); el.scrollTop = m.offsetTop - 12 })
  await page.waitForTimeout(200)
  await shot(page, `08-phone-rich-${scheme}`)
  await axe(page, `phone-chat-${scheme}-390`)

  {
    // ---- responsive loop: workspace edit → interaction → conversation → workspace (same selectors as the acceptance run)
    const budgetState = () => page.evaluate(() => JSON.parse(localStorage.getItem('blackboard.studio.v1') ?? '{}').conversations?.find((c) => c.scenario === 'budget') ?? null)
    await page.getByRole('tab', { name: /^Blackboard/ }).click()
    await page.waitForTimeout(350)
    await page.getByRole('tab', { name: 'Budget 2027' }).click()
    await page.waitForTimeout(250)
    const msgsBefore = (await budgetState())?.messages.length ?? -1
    const reserveBefore = await page.locator('.pane.primary .n-metric', { hasText: 'Reserve' }).first().innerText()
    await page.getByRole('slider', { name: 'Entwicklung' }).fill('320000')
    await page.waitForTimeout(250)
    const reserveAfter = await page.locator('.pane.primary .n-metric', { hasText: 'Reserve' }).first().innerText()
    check('phone loop: Entwicklung 320000 recalculates the reserve immediately', reserveBefore !== reserveAfter && /[−-]40/.test(reserveAfter), `${reserveBefore.replace(/\s+/g, ' ')} → ${reserveAfter.replace(/\s+/g, ' ')}`)
    const afterEdit = await budgetState()
    check('phone loop: the edit makes no turn', msgsBefore > 0 && afterEdit?.messages.length === msgsBefore && (await page.locator('.msg.live').count()) === 0, `${msgsBefore} → ${afterEdit?.messages.length}`)
    check('phone loop: local edit exposes the explicit conversation action on the board', await page.locator('.board-tray').getByRole('button', { name: 'Auswirkungen besprechen' }).isVisible())
    await shot(page, `12a-phone-edit-ready-${scheme}`)
    await page.getByRole('tab', { name: 'Chat' }).click()
    await page.waitForTimeout(250)
    const discuss = page.getByRole('button', { name: 'Auswirkungen besprechen' })
    check('phone loop: back in the chat, "Auswirkungen besprechen" is offered', await discuss.isVisible())
    await page.getByRole('tab', { name: /^Blackboard/ }).click()
    await page.locator('.board-tray').getByRole('button', { name: 'Auswirkungen besprechen' }).click()
    await settle(page)
    check('phone loop: explicit board action returns to the conversation', await page.getByRole('tab', { name: 'Chat', exact: true }).getAttribute('aria-selected') === 'true')
    const afterTurn = await budgetState()
    const added = afterTurn ? afterTurn.messages.slice(msgsBefore) : []
    check('phone loop: the interaction adds exactly two messages (user + reply)', added.length === 2 && added[0]?.role === 'user' && added[1]?.role === 'assistant', added.map((m) => m.role).join(','))
    check('phone loop: the reply names the changed value', /320.000/.test(await page.locator('.msg.assistant').last().innerText()))
    const packet = (() => { try { return JSON.parse([...(afterTurn?.messages ?? [])].reverse().find((m) => m.role === 'user')?.packet ?? 'null') } catch { return null } })()
    check('phone loop: the newest user packet carries values[b.dev] = 320000', packet?.values?.['b.dev'] === 320000, JSON.stringify({ dev: packet?.values?.['b.dev'], interaction: packet?.interaction?.type }))
    await page.getByRole('tab', { name: /^Blackboard/ }).click()
    await page.waitForTimeout(350)
    await page.getByRole('tab', { name: 'Budget 2027' }).click()
    await page.waitForTimeout(250)
    check('phone loop: back on the Blackboard, the slider still shows 320000', (await page.getByRole('slider', { name: 'Entwicklung' }).inputValue()) === '320000')
    await shot(page, `12-phone-loop-${scheme}`)
    await page.locator('.pane.primary').getByRole('button', { name: 'Anheften', exact: true }).click()
    await page.getByRole('tab', { name: 'Überblick', exact: true }).click()
    await page.getByRole('button', { name: 'Angeheftete Darstellung daneben zeigen' }).click()
    await page.waitForTimeout(350)
    const phoneSplit = await page.locator('.panes').evaluate(el => ({
      axis: el.querySelector('.split-resizer')?.getAttribute('aria-orientation'),
      panes: [...el.querySelectorAll(':scope > .pane')].map(p => { const r=p.getBoundingClientRect(); return { left:r.left, right:r.right, top:r.top, bottom:r.bottom, height:r.height } }),
    }))
    report.measures[`phoneSplit-${scheme}`] = phoneSplit
    check(`phone ${scheme}: pinned split stacks two usable panes within the viewport`, phoneSplit.axis === 'horizontal' && phoneSplit.panes.length === 2 && phoneSplit.panes.every(p => p.left >= 0 && p.right <= 390 && p.top >= 0 && p.bottom <= 844 && p.height >= 80), JSON.stringify(phoneSplit))
    const scrollPane = page.locator('.pane.primary')
    await scrollPane.focus()
    await scrollPane.evaluate(el => { el.scrollTop = 0 })
    await page.keyboard.press('PageDown')
    await page.waitForTimeout(200)
    check(`phone ${scheme}: a content-only split pane is keyboard reachable and scrolls`, await scrollPane.evaluate(el => el === document.activeElement && el.scrollTop > 0))
    await shot(page, `12b-phone-pinned-split-${scheme}`)
    await axe(page, `phone-pinned-split-${scheme}`)
    await page.getByRole('button', { name: 'Angeheftete Darstellung daneben zeigen' }).click()
    await page.getByRole('tab', { name: 'Chat' }).click()
    await page.waitForTimeout(250)

    // off-canvas navigation closes after a choice, and on a tap outside
    await page.getByRole('button', { name: 'Navigation ein- oder ausblenden' }).click()
    await page.getByRole('button', { name: 'Neues Gespräch' }).click()
    await page.waitForTimeout(250)
    check('phone: navigation closes after starting a conversation', !(await page.locator('.rail').isVisible()) && (await page.locator('.starter').first().isVisible()))
    await page.getByRole('button', { name: 'Navigation ein- oder ausblenden' }).click()
    await page.locator('.rail').waitFor({ state: 'visible' })
    await page.waitForTimeout(150)
    await page.mouse.click(360, 400)
    await page.waitForTimeout(250)
    check('phone: tapping outside closes the navigation', !(await page.locator('.rail').isVisible()))
    await page.locator('.starter', { hasText: 'Forschung verdichten' }).click()
    await settle(page)
    await send(page, 'Baue mir einen interaktiven Simulator für die Einarbeitungszeit.')
    await settle(page)
    await page.getByRole('tab', { name: /^Blackboard/ }).click()
    const frame = page.frameLocator('iframe[data-artifact-id="art.onboarding"]')
    await frame.locator('#probe').filter({ hasText: 'Netzwerk' }).waitFor({ timeout: 6000 })
    await page.waitForTimeout(400)
    const art = await frame.locator('#curve').evaluate((c) => ({ ratio: c.width / c.clientWidth, dpr: devicePixelRatio, theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor, overflow: document.documentElement.scrollWidth - innerWidth, probe: document.getElementById('probe').dataset.detail }))
    const hostPanel = await page.evaluate(() => getComputedStyle(document.querySelector('.n-artifact')).backgroundColor)
    check('artifact on a phone: canvas drawn at device resolution, theme matches the host panel, no inner overflow', Math.abs(art.ratio - art.dpr) < 0.05 && art.theme === scheme && art.bg === hostPanel && art.overflow <= 0, JSON.stringify({ ...art, hostPanel, probe: undefined }))
    check('artifact on a phone: sandbox still sealed', /Speicher: gesperrt/.test(art.probe) && /Host-DOM: gesperrt/.test(art.probe) && /Netzwerk: gesperrt/.test(art.probe), art.probe)
    check('phone board: no horizontal overflow', (await overflow(page)) <= 0)
    await shot(page, `09-phone-artifact-${scheme}`)
    await axe(page, `phone-board-${scheme}-390`)
    await frame.locator('#choose').click()
    await page.waitForTimeout(200)
    // Narrower than the primary phone fixture: verify action geometry, not only DOM visibility.
    await page.setViewportSize({ width: 360, height: 740 })
    await page.waitForTimeout(200)
    const dock = await page.locator('.board-tray').evaluate(el => ({
      overflow: el.scrollWidth - el.clientWidth,
      buttons: [...el.querySelectorAll('button')].map(b => { const r=b.getBoundingClientRect(); return { text: b.textContent, x:r.x, right:r.right, bottom:r.bottom, height:r.height } }),
      paneBottom: document.querySelector('.pane.primary').getBoundingClientRect().bottom,
      top: el.getBoundingClientRect().top,
    }))
    report.measures[`artifactDock360-${scheme}`] = dock
    check('phone artifact: every dock action fits at 360px without sideways scrolling or pane overlap', dock.overflow <= 1 && dock.buttons.every(b => b.x >= 0 && b.right <= 360 && b.bottom <= 740 && b.height >= 36) && dock.paneBottom <= dock.top + 1, JSON.stringify(dock))
    await shot(page, `09b-phone-artifact-pending-${scheme}-360`)
    await axe(page, `phone-artifact-pending-${scheme}-360`)
    check('phone artifact: choosing a scenario offers an explicit discussion on the board', await page.locator('.board-tray').getByRole('button', { name: 'Im Gespräch aufgreifen' }).isVisible() && (await page.locator('.msg.live').count()) === 0)
    await page.locator('.board-tray').getByRole('button', { name: 'Im Gespräch aufgreifen' }).click()
    await settle(page)
    check('phone artifact: explicit discuss returns to chat and acknowledges the scenario', await page.getByRole('tab', { name: 'Chat', exact: true }).getAttribute('aria-selected') === 'true' && /Wochen|Szenario/.test(await page.locator('.msg.assistant').last().innerText()))

  }
  await context.close()
}

// ============================================================ 5 tablet
for (const width of [820, 1024]) for (const scheme of ['light', 'dark']) {
  const { context, page } = await open(width, 768, scheme)
  await page.locator('.starter', { hasText: 'Forschung verdichten' }).click()
  await settle(page)
  await send(page, 'Baue mir einen interaktiven Simulator für die Einarbeitungszeit.')
  await settle(page)
  await page.waitForTimeout(600)
  check(`tablet ${width} ${scheme}: no horizontal overflow`, (await overflow(page)) <= 0)
  await axe(page, `tablet-${scheme}-${width}`)
  if (scheme === 'light') await shot(page, `10-tablet-${width}-artifact-light`)
  // Navigation shown at tablet width: rail + chat + board must fit. The body clips, so
  // document.scrollWidth cannot see an overflowing grid — measure the rectangles themselves.
  await page.getByRole('button', { name: 'Navigation ein- oder ausblenden' }).click()
  await page.locator('.rail').waitFor({ state: 'visible' })
  await page.waitForTimeout(250)
  await shot(page, `11-tablet-${width}-nav-open-${scheme}`) // final visual evidence for the tablet correction
  const fit = await page.evaluate(() => {
    const box = (selector) => { const r = document.querySelector(selector).getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width) } }
    return { viewport: window.innerWidth, rail: box('.rail'), chat: box('.chat'), board: box('.board'), railVisibility: getComputedStyle(document.querySelector('.rail')).visibility }
  })
  check(`tablet ${width} ${scheme}: with navigation shown, the board's rectangle fits the viewport`, fit.board.left >= 0 && fit.board.right <= fit.viewport && fit.board.width >= 200 && fit.chat.width >= 340 && fit.chat.right <= fit.board.left + 1, JSON.stringify(fit))
  check(`tablet ${width} ${scheme}: navigation overlays the chat within the viewport with a dismissing scrim`, fit.railVisibility === 'visible' && fit.rail.left >= 0 && fit.rail.width >= 200 && fit.rail.right <= fit.viewport && await page.locator('.scrim').isVisible(), JSON.stringify(fit.rail))
  await axe(page, `tablet-nav-open-${scheme}-${width}`)
  await context.close()
}

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close()
const violations = Object.values(report.axe).reduce((n, list) => n + list.length, 0)
check('axe: no violations in any scanned state', violations === 0, Object.entries(report.axe).filter(([, v]) => v.length).map(([k, v]) => `${k}: ${v.map((x) => `${x.id}×${x.nodes}`).join(', ')}`).join(' | '))
report.finishedAt = new Date().toISOString()
report.passed = report.checks.filter((c) => c.ok).length
report.failed = report.checks.filter((c) => !c.ok).length
report.blockedRequests = blocked // requests outside the owned origin, aborted by the guard (informational)
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2))
console.log(`\n${report.passed} passed, ${report.failed} failed → ${out}`)
console.log('axe:', Object.fromEntries(Object.entries(report.axe).map(([k, v]) => [k, v.map((x) => `${x.id}:${x.impact}×${x.nodes} ${x.targets.join(' | ')}`).join(', ') || 'clean'])))
process.exit(report.failed ? 1 : 0)

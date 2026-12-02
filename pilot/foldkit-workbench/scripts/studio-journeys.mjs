#!/usr/bin/env node
/**
 * Journey checks: the same end-to-end flow on a narrow phone, a large phone, a tablet and a desktop.
 *
 *   chat answer → Blackboard → explore and select → selection becomes context for the next turn →
 *   the Blackboard evolves → human edits and view state survive.
 *
 * Phones and the tablet run with touch emulation (hasTouch, isMobile, taps instead of clicks). This is
 * Chrome emulation, not a real device and not WebKit; the report says so.
 *
 * Usage (dev server running):  LABEL=mobile-round node scripts/studio-journeys.mjs [baseUrl]
 * Output: docs/build/evidence/<label>/journeys.json and docs/build/screenshots/<label>/<viewport>-NN-*.png
 * Deterministic fixtures only — no model route, synthetic storage in fresh contexts.
 */
import { chromium } from 'playwright-core'
import { guardedStart } from './verify/guard.mjs'
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { base, out, browser, blocked } = await guardedStart({ chromium, url: process.argv[2], out: process.argv[3] })
const shots = join(out, 'screenshots')
const evidence = out
mkdirSync(shots, { recursive: true })
mkdirSync(evidence, { recursive: true })
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')

const viewports = [
  { name: 'phone-360', width: 360, height: 740, touch: true },
  { name: 'phone-430', width: 430, height: 932, touch: true },
  { name: 'tablet-820', width: 820, height: 1180, touch: true },
  { name: 'desktop-1440', width: 1440, height: 900, touch: false },
]
const only = process.env.ONLY
const scheme = process.env.SCHEME ?? 'light'
const report = { base, startedAt: new Date().toISOString(), engine: 'Chrome (Playwright), touch emulation on phones and tablet', scheme, viewports: {} }
let failed = 0

for (const vp of viewports) {
  if (only && !vp.name.includes(only)) continue
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.touch ? 2 : 1, hasTouch: vp.touch, isMobile: vp.touch && vp.width < 760,
    colorScheme: scheme, locale: 'de-CH', permissions: ['clipboard-read', 'clipboard-write'],
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const phone = vp.width <= 760
  const result = { checks: [], axe: {}, smallTargets: {}, sideways: {} }
  report.viewports[vp.name] = result
  const check = (name, ok, detail = '') => {
    result.checks.push({ name, ok: !!ok, detail })
    if (!ok) failed++
    console.log(`${ok ? 'PASS' : 'FAIL'}  [${vp.name}] ${name}${detail ? ' — ' + detail : ''}`)
  }
  let n = 0
  const tag = `${vp.name}${scheme === 'dark' ? '-dark' : ''}`
  const shot = (name) => page.screenshot({ path: join(shots, `${tag}-${String(++n).padStart(2, '0')}-${name}.png`) })
  const press = (locator) => (vp.touch ? locator.tap() : locator.click())
  const settle = async () => {
    await page.waitForTimeout(200)
    await page.waitForFunction(() => !document.querySelector('.msg.live'), null, { timeout: 20000 })
    await page.waitForTimeout(450)
  }
  const view = async (name) => {
    if (!phone) return
    const tab = page.getByRole('tab', { name: name === 'board' ? /^Blackboard/ : /^Chat/ })
    if ((await tab.getAttribute('aria-selected')) !== 'true') { await press(tab); await page.waitForTimeout(350) }
  }
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // A tab's accessible name also carries its state (the "enthält Ihre Änderungen" dot), so an exact name match
  // breaks once the human edits a pane. Match the tab by its visible label, exactly, and keep the name as is.
  const tabNamed = (title) => page.locator('.tabs [role=tab]').filter({ has: page.locator('.tab-label', { hasText: new RegExp(`^\\s*${esc(title)}\\s*$`) }) })
  const openPane = async (title) => {
    await view('board')
    const direct = tabNamed(title)
    const toggle = page.getByRole('button', { name: 'Alle Darstellungen' })
    // Phones go through the menu on purpose: it is the reliable way to any pane.
    if (phone && await toggle.isVisible().catch(() => false)) {
      await press(toggle)
      await press(page.getByRole('menuitemradio', { name: new RegExp(`^${esc(title)}`) }))
    } else await press(direct)
    await page.waitForTimeout(350)
  }
  const send = async (text) => {
    await view('chat')
    await page.getByLabel('Nachricht').fill(text)
    await page.getByLabel('Nachricht').press('Enter')
  }
  const narrowOnPhone = () => vp.width <= 820
  const paneTitle = () => page.locator('.pane.primary h2').innerText()
  const sideways = () => page.evaluate(() => [...document.querySelectorAll('.board .pane *')]
    .filter((el) => el.offsetParent !== null && getComputedStyle(el).overflowX === 'auto' && el.scrollWidth > el.clientWidth + 1)
    .map((el) => String(el.className)))
  const smallTargets = (floor) => page.evaluate((min) => [...document.querySelectorAll('.board button, .board [role=button], .board input[type=range]')]
    .filter((el) => el.getClientRects().length && !el.closest('[aria-hidden=true]') && !el.disabled)
    .map((el) => { const r = el.getBoundingClientRect(); return { name: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40), cls: String(el.getAttribute('class') ?? '').slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) } })
    .filter((t) => t.w < min || t.h < min), floor)
  const axe = async (name) => {
    await page.addScriptTag({ content: axeSource })
    result.axe[name] = await page.evaluate(async () => {
      const r = await axe.run(document, { resultTypes: ['violations'] })
      return r.violations.map((v) => `${v.id}:${v.impact}×${v.nodes.length} ${v.nodes.slice(0, 2).map((x) => x.target.join(' ')).join(' | ')}`)
    })
    check(`axe clean: ${name}`, result.axe[name].length === 0, result.axe[name].join('; '))
  }

  await page.goto(base)
  await page.locator('.starter').first().waitFor()
  await shot('empty')

  // 1 — a chat answer generates a Blackboard
  await press(page.locator('.starter', { hasText: 'Architektur erkunden' }))
  await page.waitForTimeout(700)
  await shot('streaming')
  await settle()
  if (phone) {
    check('the answer stays in view on the phone; the Blackboard tab signals new content', await page.locator('.segmented .unseen, .segmented [class*=dot]').count() > 0 || /neu/i.test(await page.getByRole('tab', { name: /^Blackboard/ }).getAttribute('aria-label') ?? ''), await page.getByRole('tab', { name: /^Blackboard/ }).evaluate((el) => el.outerHTML.slice(0, 200)))
  } else {
    check('the Blackboard appears beside the chat', await page.locator('.board .pane.primary').isVisible())
  }
  await shot('answer')
  await view('board')
  check('the Blackboard holds what the answer produced', (await page.locator('.tabs [role=tab]').count()) >= 2)
  await shot('board')

  // 2 — explore and select; selection becomes context
  await openPane('Alternativen')
  await press(page.locator('.record', { hasText: 'Ereignisprotokoll mit abgeleitetem Zustand' }))
  await press(page.locator('.record', { hasText: 'Gemeinsames Dokument (CRDT)' }))
  await page.waitForTimeout(250)
  // One home for contextual actions wherever the Blackboard is on screen: its docked bar, in every layout.
  const tray = page.locator('.board-tray')
  check('two selected options offer "Vergleichen" on the Blackboard\'s docked bar', await tray.getByRole('button', { name: 'Vergleichen' }).isVisible())
  check('"Vergleichen" is offered exactly once on screen', (await page.getByRole('button', { name: 'Vergleichen' }).count()) === 1, `${await page.getByRole('button', { name: 'Vergleichen' }).count()} visible`)
  if (!phone) check('beside the Blackboard the composer still names the selection as context', (await page.locator('.composer-box .tray .chip').count()) === 2)
  const covered = await page.evaluate(() => {
    const bar = document.querySelector('.board-tray').getBoundingClientRect()
    const pane = document.querySelector('.pane.primary').getBoundingClientRect()
    const board = document.querySelector('.board').getBoundingClientRect()
    return { overlap: Math.round(pane.bottom - bar.top), inside: bar.left >= board.left - 1 && bar.right <= board.right + 1 && bar.bottom <= board.bottom + 1 }
  })
  check('the selection bar does not cover the pane and stays inside the Blackboard', covered.overlap <= 0 && covered.inside, JSON.stringify(covered))
  await shot('selection')
  result.smallTargets.options = await smallTargets(phone ? 32 : 20)
  await press(tray.getByRole('button', { name: 'Vergleichen' }))
  await page.waitForTimeout(500)
  if (phone) check('acting on a selection returns to the chat to read the answer', (await page.getByRole('tab', { name: /^Chat/ }).getAttribute('aria-selected')) === 'true')
  await settle()
  const reply = await page.locator('.msg.assistant').last().innerText()
  check('the next turn uses the selection as context', /Ereignisprotokoll/.test(reply) && /CRDT|Gemeinsames Dokument/.test(reply))
  await shot('compare-answer')
  await view('board')
  check('the Blackboard evolved: the comparison is in front', /Gegenüberstellung/.test(await paneTitle()), await paneTitle())
  result.sideways.compare = await sideways()
  check('the comparison pane fits without sideways scroll', !narrowOnPhone() || result.sideways.compare.length === 0, JSON.stringify(result.sideways.compare))
  await shot('compare-board')

  // 3 — matrix: comparison keeps its option names
  await openPane('Alternativen')
  // The Blackboard column decides the layout, not the device: a tablet's column is narrow too.
  const narrowBoard = await page.locator('.matrix-cards').isVisible()
  result.narrowBoard = narrowBoard
  if (narrowBoard) {
    check('narrow matrix: no sideways scroll', (await sideways()).length === 0, JSON.stringify(await sideways()))
    await page.locator('.mc-row').last().scrollIntoViewIfNeeded()
    await page.locator('.pane.primary').evaluate((el) => { el.scrollTop += 60 })
    await page.waitForTimeout(250)
    const pinned = await page.evaluate(() => {
      const pane = document.querySelector('.pane.primary').getBoundingClientRect()
      const names = document.querySelector('.mc-opts').getBoundingClientRect()
      const row = [...document.querySelectorAll('.mc-row')].at(-1).getBoundingClientRect()
      return { namesTop: Math.round(names.top - pane.top), namesVisible: names.top >= pane.top - 1 && names.bottom <= pane.bottom, rowVisible: row.top < pane.bottom && row.bottom > pane.top }
    })
    check('narrow matrix: option names stay pinned while the criteria scroll', pinned.namesVisible && pinned.rowVisible, JSON.stringify(pinned))
    await shot('matrix-pinned-names')
  } else {
    check('wide matrix: the table is shown', await page.locator('.matrix > .n-matrix').isVisible())
  }
  // a human edit: change a weight, the ranking recalculates locally
  const weight = page.getByRole('slider').first()
  await weight.scrollIntoViewIfNeeded()
  await weight.fill('1')
  await page.waitForTimeout(350)
  check('a weight edit is marked as yours', await page.locator('.pane-meta .human').isVisible())
  // The edit state stays in the tab's accessible name (layout-independent: the strip may sit behind the chooser).
  check('the edited pane\'s tab names the edit to assistive technology', (await page.locator('.tabs').getByRole('tab', { name: /Alternativen.*enthält Ihre Änderungen/, includeHidden: true }).count()) === 1)
  await shot('matrix-edited')

  // 4 — diagram: shape and readable detail without sideways scroll
  await openPane('Systemlandkarte')
  if (narrowBoard) {
    check('narrow diagram: a graph overview is shown and fits', await page.locator('.diagram-mini svg').isVisible() && (await sideways()).length === 0, JSON.stringify(await sideways()))
    const fit = await page.evaluate(() => { const s = document.querySelector('.diagram-mini svg').getBoundingClientRect(); const t = getComputedStyle(document.querySelector('.diagram-mini .dn-label')); return { scale: +(s.width / 344).toFixed(2), font: t.fontSize } })
    check('narrow diagram: labels render at a readable size', fit.scale * parseFloat(fit.font) >= 10.5, JSON.stringify(fit))
    await press(page.locator('.diagram-mini g.dnode', { hasText: 'Artefakt' }).first())
    await page.waitForTimeout(350)
    const insp = await page.evaluate(() => { const i = document.querySelector('.n-diagram > .inspector')?.getBoundingClientRect(); return i ? { top: Math.round(i.top), bottom: Math.round(i.bottom), vh: innerHeight } : null })
    check('narrow diagram: tapping a node shows its details in view', !!insp && insp.top < insp.vh - 80, JSON.stringify(insp))
    check('narrow diagram: the readable outline is still there', await page.locator('.diagram-outline .do-node').first().count() > 0)
  } else {
    await press(page.locator('.diagram-scroll g.dnode', { hasText: 'Artefakt-Brücke' }))
    await page.waitForTimeout(350)
    check('wide diagram: selecting a node opens the inspector', await page.locator('.n-diagram > .inspector').isVisible())
  }
  await shot('diagram-selected')
  result.smallTargets.diagram = await smallTargets(phone ? 32 : 20)
  await axe('diagram')
  await press(phone ? page.locator('.board-tray').getByRole('button', { name: 'Auswahl aufheben' }) : page.locator(`${narrowBoard ? '.diagram-mini' : '.diagram-scroll'} g.dnode.selected`))

  // 5 — the Blackboard evolves without losing the human edit
  await send('Mach daraus einen Umsetzungsplan.')
  await settle()
  await view('board')
  check('a new turn adds the plan and focuses it', /plan/i.test(await paneTitle()), await paneTitle())
  await shot('plan')
  await openPane('Alternativen')
  check('the earlier weight edit survived two turns', await page.locator('.pane-meta .human').isVisible())

  // 6 — touch-friendly plan manipulation and timeline semantics
  await openPane((await page.locator('.tabs [role=tab] .tab-label').filter({ hasText: /plan/i }).first().innerText()).trim())
  const legend = await page.locator('.tl-legend').innerText().catch(() => '')
  check('the timeline carries status from the start', /erledigt/.test(legend) && /in Arbeit/.test(legend) && /Risiko/.test(legend), legend.replace(/\n/g, ' '))
  const card = page.locator('.card', { hasText: 'Artefakt-Brücke härten' })
  await card.scrollIntoViewIfNeeded()
  await press(card.locator('.card-main'))
  await page.waitForTimeout(250)
  const pick = card.getByRole('button', { name: 'Verschieben nach In Arbeit' })
  check('a selected card offers its lanes', await pick.isVisible())
  const box = await pick.boundingBox()
  if (phone) check('lane buttons are touch-sized', !!box && box.height >= 36, JSON.stringify(box && { w: Math.round(box.width), h: Math.round(box.height) }))
  await shot('plan-card-selected')
  await press(pick)
  await page.waitForTimeout(300)
  check('the card moved and is marked as moved by you', await page.locator('section.lane', { hasText: 'In Arbeit' }).locator('.card.moved', { hasText: 'Artefakt-Brücke härten' }).isVisible())
  check('the risk stays flagged on the timeline after the move', /tone-caution/.test(await page.locator('.tl-bar[aria-label^="Artefakt-Brücke"]').getAttribute('class')))
  result.smallTargets.plan = await smallTargets(phone ? 32 : 20)
  result.sideways.plan = await sideways()
  await shot('plan-moved')
  const reassess = page.locator('.board-tray').getByRole('button', { name: 'Plan neu bewerten' })
  await press(reassess)
  await settle()
  check('reassessment answers with the timeline\'s own numbers', /Wochen\*{0,2} \(bis W8\)|Wochen \(bis W8\)/.test(await page.locator('.msg.assistant').last().innerText()))
  await view('board')
  check('the plan is now a second version', /Fassung 2/.test(await page.locator('.pane-meta').innerText()))
  await shot('plan-reassessed')

  // 7 — view state survives switching
  if (phone) {
    const pane = page.locator('.pane.primary')
    await pane.evaluate((el) => { el.scrollTop = 260 })
    const before = await pane.evaluate((el) => el.scrollTop)
    await view('chat'); await view('board')
    const after = await pane.evaluate((el) => el.scrollTop)
    check('the Blackboard keeps its scroll position across Chat ↔ Blackboard', Math.abs(after - before) <= 2, `${before} → ${after}`)
  }
  await page.reload()
  await page.locator('.msg').first().waitFor()
  await view('board')
  check('after a reload the conversation, panes and the moved card are restored', (await page.locator('.tabs [role=tab]').count()) >= 4 && await page.locator('.card.moved').count() > 0)

  // A completed/reassessed item must not retain its old positive tone when reopened.
  if (!/selected/.test(await card.getAttribute('class'))) await press(card.locator('.card-main'))
  await press(card.getByRole('button', { name: 'Verschieben nach Erledigt' }))
  await page.waitForFunction(() => document.querySelector('button[aria-label="Verschieben nach Erledigt"]')?.getAttribute('aria-pressed') === 'true')
  await press(reassess)
  await settle()
  await view('board')
  if (!/selected/.test(await card.getAttribute('class'))) await press(card.locator('.card-main'))
  await press(card.getByRole('button', { name: 'Verschieben nach Offen' }))
  await page.waitForFunction(() => document.querySelector('button[aria-label="Verschieben nach Offen"]')?.getAttribute('aria-pressed') === 'true')
  check('reopening a completed revision clears stale done/doing timeline status', !/tone-positive|tone-accent/.test(await page.locator('.tl-bar[aria-label^="Artefakt-Brücke"]').getAttribute('class')))

  // 8 — tab navigation: nothing is out of reach
  const toggle = page.getByRole('button', { name: 'Alle Darstellungen' })
  await press(toggle)
  await page.locator('.tab-menu').waitFor({ timeout: 3000 }).catch(() => undefined)
  await page.waitForTimeout(250)
  const items = await page.getByRole('menuitemradio').allInnerTexts()
  check('"Alle Darstellungen" lists every representation including Überblick', items.length >= 4 && items.some((t) => /^Überblick/.test(t)), items.map((t) => t.split('\n')[0]).join(', '))
  check('representation chooser focuses the current item', await page.evaluate(() => document.activeElement?.getAttribute('role') === 'menuitemradio'))
  await page.keyboard.press('End')
  check('End reaches the last representation', await page.evaluate(() => document.activeElement === [...document.querySelectorAll('.tab-menu [role="menuitemradio"]')].at(-1)))
  await page.keyboard.press('Home')
  check('Home reaches the first representation', await page.evaluate(() => document.activeElement === document.querySelector('.tab-menu [role="menuitemradio"]')))
  await page.keyboard.press('Escape')
  await page.locator('.tab-menu').waitFor({ state: 'hidden' })
  await page.waitForTimeout(100)
  check('Escape closes the chooser and restores its trigger', await page.locator('.tab-menu').count() === 0 && await toggle.evaluate(el => el === document.activeElement))
  await press(toggle)
  await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'menuitemradio')
  await page.keyboard.press('Tab')
  await page.locator('.tab-menu').waitFor({ state: 'hidden' })
  check('Tab leaves and dismisses the chooser', await page.locator('.tab-menu').count() === 0)
  await press(toggle)
  await shot('tab-menu')
  await press(page.getByRole('menuitemradio', { name: /^Überblick/ }))
  await page.waitForTimeout(300)
  check('choosing a representation restores the trigger focus', await toggle.evaluate(el => el === document.activeElement))
  check('the overview names decisions, changes and next steps', /Nächste Schritte/.test(await page.locator('.pane.primary').innerText()) && /Ihre Änderungen/.test(await page.locator('.pane.primary').innerText()))
  await shot('overview')
  await axe('overview')

  // 9 — code copy in a rich answer
  await page.locator('.new-chat').first().evaluate((b) => b.click())
  await page.locator('.starter').first().waitFor()
  if (await page.locator('nav.rail').isVisible().catch(() => false) && vp.width <= 1180) await page.getByRole('button', { name: /Navigation/ }).first().evaluate((b) => b.click())
  await send('Schreib mir eine Vorlage für Release-Notizen, die auch Nicht-Entwickler verstehen.')
  await settle()
  const copy = page.locator('.code-copy').first()
  if (await copy.count()) {
    await copy.scrollIntoViewIfNeeded()
    await press(copy)
    await page.waitForTimeout(200)
    const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '')
    check('a code block copies with one tap and confirms', /Kopiert/.test(await copy.innerText()) && clip.length > 10, `${clip.length} chars`)
    await shot('code-copy')
  } else check('a code block copies with one tap and confirms', false, 'no code block in the fixture answer')
  check('no page-level horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth) <= vp.width)
  await axe('rich-chat')
  check('no page errors', errors.length === 0, errors.join(' | '))
  await context.close()
}

await browser.close()
writeFileSync(join(evidence, `journeys${scheme === 'dark' ? '-dark' : ''}.json`), JSON.stringify(report, null, 2))
const total = Object.values(report.viewports).reduce((s, v) => s + v.checks.length, 0)
console.log(`\n${total - failed} passed, ${failed} failed → ${evidence}`)
process.exit(failed || blocked.length ? 1 : 0)

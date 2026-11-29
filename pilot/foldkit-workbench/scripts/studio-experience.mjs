#!/usr/bin/env node
/**
 * Experience 01 — the persistent generative design conversation, end to end in a browser.
 *
 *   ask for a composition comparison → replayed model-format answer with an inline specimen and the same
 *   surface on the Blackboard → edit locally (pointer and keyboard) → pin → open another surface → reopen →
 *   "Mach die Hierarchie stärker, aber behalte meinen Akzent." → revision beside the pinned version →
 *   stale / unsafe / truncated / stopped answers leave the surface intact → reload → switch conversations.
 *
 * Measures, in the page: first visible text, first accepted surface, completed answer (replay pacing, not a
 * model), and local input-to-paint for colour and scale. All content is synthetic; the answers are replays.
 *
 * Runs only under scripts/verify/runner.mjs (guarded, isolated): node scripts/studio-experience.mjs <url> <out>
 */
import { chromium } from 'playwright-core'
import { guardedStart } from './verify/guard.mjs'
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const { base, out, browser, blocked } = await guardedStart({ chromium, url: process.argv[2], out: process.argv[3] })
const shots = join(out, 'screenshots')
mkdirSync(shots, { recursive: true })
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')

const report = { base, startedAt: new Date().toISOString(), engine: 'Chromium (Playwright), headless; touch emulation on phones', note: 'Synthetic replay pacing (28 ms ticks, deterministic hold) — not live model latency.', runs: {}, metrics: {} }
let failed = 0

const SP = 'design.specimen'
const prompts = {
  stronger: 'Mach die Hierarchie stärker, aber behalte meinen Akzent.',
  other: 'Sollen wir für den Sitzungsspeicher PostgreSQL oder SQLite verwenden?',
  outdated: 'Teste eine veraltete Antwort auf die Probe.',
  unsafe: 'Teste eine unzulässige Farbangabe.',
  truncated: 'Teste eine abgebrochene Darstellung.',
}
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN }
const p95 = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)] : NaN }
const round = (x) => Math.round(x * 10) / 10

const session = async (name, { width, height, touch = false, scheme = 'light' }) => {
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch && width < 760,
    colorScheme: scheme, locale: 'de-CH', reducedMotion: 'no-preference',
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error' && !/Content Security Policy/.test(m.text())) errors.push(m.text()) })
  const run = { checks: [], axe: {}, overflow: {} }
  report.runs[name] = run
  const check = (label, ok, detail = '') => {
    run.checks.push({ name: label, ok: !!ok, detail })
    if (!ok) failed++
    console.log(`${ok ? 'PASS' : 'FAIL'}  [${name}] ${label}${detail ? ' — ' + detail : ''}`)
  }
  let n = 0
  const shot = (label, opts = {}) => page.screenshot({ path: join(shots, `${name}-${String(++n).padStart(2, '0')}-${label}.png`), ...opts })
  const phone = width <= 760
  const press = (locator) => (touch ? locator.tap() : locator.click())
  const settle = async () => {
    await page.waitForTimeout(150)
    await page.waitForFunction(() => !document.querySelector('.msg.live'), null, { timeout: 20000 })
    await page.waitForTimeout(300)
  }
  const view = async (which) => {
    if (!phone) return
    const tab = page.getByRole('tab', { name: which === 'board' ? /^Blackboard/ : /^Chat/ })
    if ((await tab.getAttribute('aria-selected')) !== 'true') { await press(tab); await page.waitForTimeout(300) }
  }
  const ask = async (text) => {
    await view('chat')
    const field = page.locator('.composer textarea')
    await field.fill(text)
    await field.press('Enter')
    await settle()
  }
  const axe = async (label) => {
    await page.waitForTimeout(250)
    await page.addScriptTag({ content: axeSource })
    run.axe[label] = await page.evaluate(async () => {
      // eslint-disable-next-line no-undef
      const r = await axe.run(document, { resultTypes: ['violations'] })
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, targets: v.nodes.slice(0, 3).map((x) => x.target.join(' ')) }))
    })
  }
  const overflow = async (label) => {
    run.overflow[label] = await page.evaluate(() => ({ scroll: document.scrollingElement.scrollWidth, inner: innerWidth }))
    check(`no page overflow (${label})`, run.overflow[label].scroll <= run.overflow[label].inner, JSON.stringify(run.overflow[label]))
  }
  const accentOf = (scope) => page.locator(`${scope} svg.sp-art[data-variant="sp.paper"]`).first().getAttribute('data-accent')
  /** Wait (bounded) until the first artboard in `scope` carries `attr=value`; false on timeout, never throws. */
  const until = (scope, attr, value) => page.waitForFunction(([sel, a, v]) => document.querySelector(sel)?.getAttribute(a) === v,
    [`${scope} svg.sp-art[data-variant="sp.paper"]`, attr, value], { timeout: 3000 }).then(() => true, () => false)
  const pane = '#bb-panel'
  const inline = `.inline-surface[data-surface="${SP}"]`
  return { context, page, errors, run, check, shot, phone, press, settle, view, ask, axe, overflow, accentOf, until, pane, inline }
}

/**
 * The compact comparison: two version columns, one row per variant, every artboard whole (aspect intact,
 * inside the board horizontally, at a readable size) and a sentence on what changed.
 */
const compared = async (s, olderLabel, newerLabel) => {
  const { page, check } = s
  const ok = await page.locator('#bb-panel .sp-compare').waitFor({ timeout: 3000 }).then(() => true, () => false)
  if (!ok) return false
  const geo = await page.evaluate(() => {
    const board = document.querySelector('.board').getBoundingClientRect()
    const arts = [...document.querySelectorAll('#bb-panel .sp-compare svg.sp-art')].map((a) => a.getBoundingClientRect())
    const cols = [...document.querySelectorAll('#bb-panel .spc-col .spc-open')].map((b) => b.textContent)
    const diff = document.querySelector('#bb-panel .spc-diff')?.textContent ?? ''
    return {
      n: arts.length, cols, diff,
      // Inside the board and inside the window: what the reader can actually see.
      whole: arts.every((r) => r.left >= Math.max(0, board.left) - 1 && r.right <= Math.min(innerWidth, board.right) + 1 && Math.abs(r.height / r.width - 1.25) < 0.02),
      minWidth: Math.round(Math.min(...arts.map((r) => r.width))),
      aligned: arts.length === 4 && Math.abs(arts[0].top - arts[1].top) < 1 && Math.abs(arts[2].top - arts[3].top) < 1 && Math.abs(arts[0].width - arts[1].width) < 1,
    }
  })
  check('comparison: two version columns, oldest first', geo.cols.join('|') === `${olderLabel}|${newerLabel}`, geo.cols.join('|'))
  check('comparison: each variant row holds both versions at one size, side by side', geo.n === 4 && geo.aligned, JSON.stringify(geo))
  check('comparison: no artboard is cropped and none is smaller than 160 px', geo.whole && geo.minWidth >= 160, `min ${geo.minWidth}px`)
  check('comparison: says what changed and that the human values apply to both', /Hierarchie: ruhig → stark/.test(geo.diff) && /Ihre Werte gelten für beide/.test(geo.diff), geo.diff.slice(0, 200))
  return geo.n === 4 && geo.aligned && geo.whole
}

/** Arm in-page timing for the next answer, then start it. */
const timedOpening = async (s) => {
  await s.page.evaluate(() => {
    const m = (window.__exp = { t0: 0 })
    document.addEventListener('pointerdown', () => { m.t0 = performance.now() }, { capture: true, once: true })
    const paint = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(performance.now()))))
    const observer = new MutationObserver(() => {
      const now = performance.now()
      if (!m.text && document.querySelector('.msg.assistant.live .prose')?.textContent?.trim()) { m.text = now; paint().then((t) => { m.textPaint = t }) }
      if (!m.surface && document.querySelector('#bb-panel .n-specimen')) { m.surface = now; paint().then((t) => { m.surfacePaint = t }) }
      if (!m.done && m.surface && !document.querySelector('.msg.live') && document.querySelector('.inline-surface')) {
        m.done = now; paint().then((t) => { m.donePaint = t }); observer.disconnect()
      }
    })
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true })
  })
  await s.press(s.page.locator('.starter', { hasText: 'Gestaltung vergleichen' }))
  await s.settle()
  await s.page.waitForTimeout(100)
  const m = await s.page.evaluate(() => window.__exp)
  return { firstTextMs: round(m.textPaint - m.t0), firstAcceptedSurfaceMs: round(m.surfacePaint - m.t0), completeMs: round(m.donePaint - m.t0) }
}

/** Local input → DOM → two animation frames, for swatch clicks and slider input. No model involved. */
const inputToPaint = (page) => page.evaluate(async () => {
  const svg = () => document.querySelector('#bb-panel svg.sp-art[data-variant="sp.paper"]')
  // Bounded: resolves false after 2 s so a missed change is reported, never hangs the harness.
  const waitFor = (attr, before) => new Promise((resolve) => {
    if (svg()?.getAttribute(attr) !== before) return resolve(true)
    const mo = new MutationObserver(() => { if (svg()?.getAttribute(attr) !== before) { mo.disconnect(); clearTimeout(t); resolve(true) } })
    const t = setTimeout(() => { mo.disconnect(); resolve(false) }, 2000)
    mo.observe(document.getElementById('bb-panel'), { subtree: true, attributes: true, childList: true })
  })
  const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  const colour = [], scale = []
  let missed = 0
  for (let i = 0; i < 24; i++) {
    // Always choose a swatch other than the current one, so every sample is a real change.
    const labels = [...document.querySelectorAll('#bb-panel .sp-param label.sp-choice')].filter((l) => l.querySelector('input[name$="/sp.accent"]'))
    const label = labels.find((l, j) => !l.classList.contains('on') && j % 2 === i % 2) ?? labels.find((l) => !l.classList.contains('on'))
    const before = svg().getAttribute('data-accent')
    const t0 = performance.now()
    label.click()
    if (!(await waitFor('data-accent', before))) { missed++; continue }
    const dom = performance.now() - t0
    await frames()
    colour.push({ dom, paint: performance.now() - t0 })
  }
  const range = document.querySelector('#bb-panel .sp-param input[type=range]')
  for (let i = 0; i < 24; i++) {
    // `data-scale` reflects the input itself; the headline size may be clamped by the composition's band.
    const before = svg().getAttribute('data-scale')
    const t0 = performance.now()
    range.value = String(i % 2 ? 1.3 : 1.7)
    range.dispatchEvent(new Event('input', { bubbles: true }))
    if (!(await waitFor('data-scale', before))) { missed++; continue }
    const dom = performance.now() - t0
    await frames()
    scale.push({ dom, paint: performance.now() - t0 })
  }
  return { colour, scale, missed }
})

// ===================================================================== desktop 1440 — the whole conversation
{
  const s = await session('desktop-1440', { width: 1440, height: 900 })
  const { page, check, shot, pane, inline } = s
  await page.goto(base)
  await page.locator('.starter').first().waitFor()
  check('a design starter is offered', await page.locator('.starter', { hasText: 'Gestaltung vergleichen' }).isVisible())
  const opening = await timedOpening(s)
  report.metrics.opening1440 = opening
  check('first visible text before the surface is accepted', opening.firstTextMs > 0 && opening.firstTextMs <= opening.firstAcceptedSurfaceMs, JSON.stringify(opening))

  check('the answer is labelled as a replay', await page.locator('.msg.assistant').last().locator('.origin', { hasText: 'Wiedergabe' }).isVisible())
  check('the specimen appears inside the answer', await page.locator(inline).isVisible())
  check('the same surface is open on the Blackboard', await page.locator(`${pane} .n-specimen`).isVisible())
  check('one surface, one tab', (await page.locator('.tabs [role=tab]').filter({ hasText: 'Signal und Grund' }).count()) === 1)
  check('inline and Blackboard start in agreement', (await s.accentOf(inline)) === (await s.accentOf(pane)) && (await s.accentOf(pane)) === '#D7301F')
  await shot('opened')
  await s.axe('opened')
  await s.overflow('opened')

  // local edit in the chat → Blackboard follows, no turn
  const messages = await page.locator('.msg').count()
  await page.locator(`${inline} label.sp-choice[title="Ultramarin"]`).click()
  check('an inline edit changes the Blackboard', (await s.until(pane, 'data-accent', '#2438C9')) && (await s.until(inline, 'data-accent', '#2438C9')))
  check('a local edit starts no answer', (await page.locator('.msg').count()) === messages && !(await page.locator('.msg.live').count()))
  check('the edit is marked as yours', await page.locator(`${pane} .sp-param.edited`).first().isVisible())

  // keyboard: radios move with arrows, the slider steps, composition switches
  const checked = page.locator(`${pane} .sp-param input[type=radio][name$="/sp.accent"]:checked`)
  await checked.focus()
  await page.keyboard.press('ArrowRight')
  await s.until(pane, 'data-accent', '#F2B400')
  const focusName = await page.evaluate(() => document.activeElement?.getAttribute('name') ?? '')
  check('arrow keys move the colour choice and keep focus in the group', (await s.accentOf(pane)) === '#F2B400' && focusName.endsWith('/sp.accent'), focusName)
  check('the inline preview follows keyboard edits too', (await s.accentOf(inline)) === '#F2B400')
  await page.keyboard.press('ArrowLeft')
  await s.until(pane, 'data-accent', '#2438C9')
  const sizeBefore = await page.locator(`${pane} svg.sp-art`).first().getAttribute('data-headline-size')
  await page.locator(`${pane} .sp-param input[type=range]`).focus()
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(80)
  check('the scale slider responds to the keyboard', Number(await page.locator(`${pane} svg.sp-art`).first().getAttribute('data-headline-size')) > Number(sizeBefore))
  await page.locator(`${pane} .sp-param input[type=radio][name$="/sp.layout"]:checked`).focus()
  await page.keyboard.press('ArrowRight')
  check('composition switches by keyboard', await s.until(pane, 'data-composition', 'grid'))
  const focusVisible = await page.evaluate(() => {
    const label = document.activeElement?.closest('label')
    return label ? getComputedStyle(label).outlineStyle : 'none'
  })
  check('keyboard focus is visible on the choice', focusVisible !== 'none', focusVisible)
  await shot('edited')

  // local input-to-paint, sampled
  const latency = await inputToPaint(page)
  report.metrics.inputToPaint1440 = {
    colour: { n: latency.colour.length, medianDomMs: round(median(latency.colour.map((x) => x.dom))), medianPaintMs: round(median(latency.colour.map((x) => x.paint))), p95PaintMs: round(p95(latency.colour.map((x) => x.paint))) },
    scale: { n: latency.scale.length, medianDomMs: round(median(latency.scale.map((x) => x.dom))), medianPaintMs: round(median(latency.scale.map((x) => x.paint))), p95PaintMs: round(p95(latency.scale.map((x) => x.paint))) },
  }
  check('every sampled local edit reached the artboard', latency.missed === 0 && latency.colour.length === 24 && latency.scale.length === 24, `missed ${latency.missed}`)
  check('local edits paint within two frames budget (p95 < 100 ms)', report.metrics.inputToPaint1440.colour.p95PaintMs < 100 && report.metrics.inputToPaint1440.scale.p95PaintMs < 100, JSON.stringify(report.metrics.inputToPaint1440))
  // settle on a known human state for the rest of the story: Ultramarin, Raster, own scale
  await page.locator(`${pane} label.sp-choice[title="Ultramarin"]`).click()
  await page.locator(`${pane} .sp-param input[type=range]`).fill('1.4')
  await page.waitForTimeout(80)

  // pin, continue elsewhere, scroll the source away, reopen
  await page.locator(`${pane} .pane-tools button`, { hasText: 'Anheften' }).click()
  const pinnedItem = page.locator('.rail .pinned-item', { hasText: 'Signal und Grund' })
  check('pinned surface appears under "Angeheftet"', await pinnedItem.waitFor({ timeout: 3000 }).then(() => true, () => false))
  await s.ask(prompts.other)
  check('another surface takes the focus', (await page.locator(`${pane} .pane-heading h2`).innerText()) === 'Sitzungsspeicher')
  await s.ask('Erkläre mir den Ablauf eines Turns von der Auswahl bis zur neuen Darstellung.')
  // The reader scrolls the thread past the specimen's answer.
  await page.locator('.messages').evaluate((el, sel) => {
    const surface = el.querySelector(sel)
    if (!surface) return
    el.scrollTop += surface.getBoundingClientRect().bottom - el.getBoundingClientRect().top + 24
  }, inline)
  await page.waitForTimeout(150)
  const offscreen = await page.locator(inline).evaluate((el) => { const r = el.getBoundingClientRect(); const box = el.closest('.messages').getBoundingClientRect(); return r.bottom < box.top || r.top > box.bottom })
  await shot('other-surface')
  await page.locator('.rail .pinned-item', { hasText: 'Signal und Grund' }).click()
  await page.waitForTimeout(200)
  check('the pinned surface reopens from the rail while its message is scrolled away', offscreen && (await page.locator(`${pane} .n-specimen`).isVisible()))
  check('reopened with every human value intact', (await s.accentOf(pane)) === '#2438C9' && (await page.locator(`${pane} svg.sp-art`).first().getAttribute('data-composition')) === 'grid')
  await shot('reopened')

  // the explicit follow-up
  await s.ask(prompts.stronger)
  const answer = await page.locator('.msg.assistant').last().innerText()
  check('the follow-up answer knows the human accent', /Ultramarin/.test(answer) && /Ihr Wert|Ihre Skala/.test(answer), answer.slice(0, 160))
  const tabs = await page.locator('.tabs [role=tab]').filter({ hasText: 'Signal und Grund' }).count()
  check('the revision opens beside the pinned version', tabs === 2)
  check('the new revision is stronger and keeps the accent', (await page.locator(`${pane} svg.sp-art`).first().getAttribute('data-hierarchy')) === 'strong' && (await s.accentOf(pane)) === '#2438C9')
  check('its meta line says Fassung 2', /Fassung 2/.test(await page.locator(`${pane} .pane-meta`).innerText()))
  const lastInline = page.locator('.msg.assistant').last().locator('.inline-surface')
  check('the revising answer carries the revision inline', (await lastInline.getAttribute('data-surface')) === `${SP}.v2`)
  check('the first answer still shows the pinned version inline', (await page.locator(inline).locator('svg.sp-art').first().getAttribute('data-hierarchy')) === 'calm')
  // packet: what the follow-up actually received
  const lastUser = page.locator('.msg.user').last()
  await lastUser.hover()
  await lastUser.getByRole('button', { name: 'Was die KI sieht' }).click()
  const packet = await page.locator('.sheet .packet').innerText()
  check('the packet carries the surface, its revision and value ownership', /"surface"/.test(packet) && /"revision": 1/.test(packet) && /"owner": "human"/.test(packet) && /Ultramarin/.test(packet))
  await shot('packet')
  await s.axe('packet')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(100)
  // compare beside: split with the pinned original
  const split = page.getByRole('button', { name: 'Angeheftete Darstellung daneben zeigen' })
  if ((await split.count()) && (await split.isEnabled())) await split.click()
  await page.waitForTimeout(250)
  check('pinned original and revision can be seen side by side', await compared(s, 'Fassung 1', 'Fassung 2'))
  await shot('revision-beside-pinned')
  // one edit in the comparison applies to both versions
  await page.locator('#bb-panel .sp-compare .sp-param label.sp-choice[title="Tannengrün"]').click()
  check('an edit in the comparison repaints both versions', await page.waitForFunction(() => {
    const arts = [...document.querySelectorAll('#bb-panel .sp-compare svg.sp-art')]
    return arts.length === 4 && arts.every((a) => a.getAttribute('data-accent') === '#0B6B43')
  }, null, { timeout: 3000 }).then(() => true, () => false))
  await page.locator('#bb-panel .sp-compare .sp-param label.sp-choice[title="Ultramarin"]').click()
  await s.until('#bb-panel .sp-compare', 'data-accent', '#2438C9')
  await s.axe('revision')
  await s.overflow('revision')
  if ((await split.count()) && (await split.getAttribute('aria-pressed')) === 'true') await split.click()
  // Snapshot only once the companion pane has gone: one specimen pane on the Blackboard.
  await page.waitForFunction(() => document.querySelectorAll('.board .pane .n-specimen').length === 1, null, { timeout: 3000 }).catch(() => undefined)

  // bad generation: stale, unsafe, truncated, stopped
  // Full markup of every specimen pane plus the tab strip: any applied change shows up, equal length or not.
  // What the human sees and owns: every artboard's resolved parameters, the parameter readouts, the pane's
  // Fassung line and the tab strip. Incidental markup (hover, focus) is excluded on purpose.
  const state = () => page.evaluate(() => JSON.stringify({
    tabs: [...document.querySelectorAll('.tabs [role=tab]')].map((t) => `${t.textContent}:${t.getAttribute('aria-selected')}`),
    meta: document.querySelector('#bb-panel .pane-meta')?.textContent ?? '',
    boards: [...document.querySelectorAll('.n-specimen svg.sp-art, .inline-surface svg.sp-art')].map((x) => ['variant', 'accent', 'composition', 'hierarchy', 'scale', 'headline-size'].map((a) => x.getAttribute(`data-${a}`)).join('/')),
    values: [...document.querySelectorAll('#bb-panel .sp-param .as-value')].map((x) => x.textContent),
  }))
  const before = await state()
  for (const [label, prompt] of [['stale', prompts.outdated], ['unsafe colour', prompts.unsafe], ['truncated', prompts.truncated]]) {
    await s.ask(prompt)
    const refused = await page.locator('.msg.assistant').last().locator('.refused').isVisible()
    const after = await state()
    check(`${label} answer is refused and the surface is untouched`, refused && after === before, after === before ? '' : `before ${before} after ${after}`)
  }
  await shot('refused')
  await s.view('chat')
  const field = page.locator('.composer textarea')
  await field.fill(prompts.stronger)
  await field.press('Enter')
  await page.waitForTimeout(500)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  check('a stopped answer leaves the Blackboard as it was', (await page.locator('.msg.assistant').last().locator('.stopped').isVisible()) && (await state()) === before)

  // reload
  await page.reload()
  await page.locator('.messages').waitFor()
  await page.waitForTimeout(400)
  check('after reload: both versions, the pin and the human accent are back', (await page.locator('.tabs [role=tab]').filter({ hasText: 'Signal und Grund' }).count()) === 2 && (await s.accentOf(inline)) === '#2438C9')
  await shot('reloaded')

  // conversation switching: a second design conversation has its own values
  await page.getByRole('button', { name: 'Neues Gespräch' }).click()
  await page.locator('.starter', { hasText: 'Gestaltung vergleichen' }).click()
  await s.settle()
  check('a new conversation starts from the proposal, not from the other conversation', (await s.accentOf(pane)) === '#D7301F')
  await page.locator(`${pane} label.sp-choice[title="Tannengrün"]`).click()
  // Both conversations carry the same title; new conversations are prepended, so the first one is last.
  await page.locator('.rail .conv').filter({ hasText: 'Signal und Grund' }).last().click()
  await s.until(inline, 'data-accent', '#2438C9')
  const back = await s.accentOf(inline)
  check('switching back finds the first conversation as it was left', back === '#2438C9', back)

  // reduced motion
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const motion = await page.evaluate(() => {
    const art = document.querySelector('#bb-panel svg.sp-art')
    const body = document.querySelector('.pane-body')
    return { art: art ? getComputedStyle(art).transitionDuration : 'none', body: body ? getComputedStyle(body).animationDuration : 'none' }
  })
  check('reduced motion: no transition on the specimen and no pane animation', parseFloat(motion.art) <= 0.001 && parseFloat(motion.body) <= 0.001, JSON.stringify(motion))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  check('no page errors', s.errors.length === 0, s.errors.slice(0, 3).join(' | '))
  check('axe: no violations', Object.values(s.run.axe).every((v) => v.length === 0), JSON.stringify(s.run.axe))
  await s.context.close()
}

// ===================================================================== wide desktop and dark ground
for (const [name, opts] of [['desktop-1920', { width: 1920, height: 1080 }], ['desktop-1440-dark', { width: 1440, height: 900, scheme: 'dark' }]]) {
  const s = await session(name, opts)
  const { page, check, shot, pane, inline } = s
  await page.goto(base)
  await page.locator('.starter').first().waitFor()
  report.metrics[`opening-${name}`] = await timedOpening(s)
  await page.locator(`${inline} label.sp-choice[title="Ultramarin"]`).click()
  await shot('opened-edited')
  await s.axe('opened')
  await page.locator(`${pane} .pane-tools button`, { hasText: 'Anheften' }).click()
  await s.ask(prompts.stronger)
  check('revision keeps the human accent', (await s.accentOf(pane)) === '#2438C9' && (await page.locator(`${pane} svg.sp-art`).first().getAttribute('data-hierarchy')) === 'strong')
  await shot('revision')
  await s.axe('revision')
  await s.overflow('revision')
  await page.getByRole('button', { name: 'Angeheftete Darstellung daneben zeigen' }).click()
  check('the comparison opens from the split control', await compared(s, 'Fassung 1', 'Fassung 2'))
  await shot('compare')
  await s.axe('compare')
  await s.overflow('compare')
  check('no page errors', s.errors.length === 0, s.errors.slice(0, 3).join(' | '))
  check('axe: no violations', Object.values(s.run.axe).every((v) => v.length === 0), JSON.stringify(s.run.axe))
  await s.context.close()
}

// ===================================================================== phones
for (const [name, opts] of [['phone-390', { width: 390, height: 844, touch: true }], ['phone-320', { width: 320, height: 640, touch: true }]]) {
  const s = await session(name, opts)
  const { page, check, shot, pane, inline } = s
  await page.goto(base)
  await page.locator('.starter').first().waitFor()
  await s.press(page.locator('.starter', { hasText: 'Gestaltung vergleichen' }))
  await s.settle()
  await s.view('chat')
  check('the specimen is in the answer on the phone', await page.locator(inline).isVisible())
  await page.locator(inline).scrollIntoViewIfNeeded()
  await shot('chat-inline')
  await s.overflow('chat')
  await s.press(page.locator(`${inline} label.sp-choice[title="Ultramarin"]`))
  await page.waitForTimeout(100)
  check('an inline tap edits the surface', (await s.accentOf(inline)) === '#2438C9')
  await s.press(page.locator(`${inline} .is-open`))
  await page.waitForTimeout(350)
  check('"Auf dem Blackboard öffnen" switches to the Blackboard with the same state', (await page.getByRole('tab', { name: /^Blackboard/ }).getAttribute('aria-selected')) === 'true' && (await s.accentOf(pane)) === '#2438C9')
  const target = await page.locator(`${pane} label.sp-choice`).first().boundingBox()
  check('colour targets are at least 24 px on the phone', target && target.width >= 24 && target.height >= 24, JSON.stringify(target))
  await shot('board')
  await s.overflow('board')
  await s.axe('board')
  await page.locator(`${pane} .pane-tools button`, { hasText: 'Anheften' }).tap()
  await s.ask(prompts.stronger)
  await s.view('board')
  check('the phone revision keeps the human accent', (await s.accentOf(pane)) === '#2438C9' && (await page.locator(`${pane} svg.sp-art`).first().getAttribute('data-hierarchy')) === 'strong')
  await shot('revision')
  await s.overflow('revision')
  await s.axe('revision')
  check('no page errors', s.errors.length === 0, s.errors.slice(0, 3).join(' | '))
  check('axe: no violations', Object.values(s.run.axe).every((v) => v.length === 0), JSON.stringify(s.run.axe))
  await s.context.close()
}

await browser.close()
report.blockedRequests = blocked
report.finishedAt = new Date().toISOString()
report.passed = Object.values(report.runs).flatMap((r) => r.checks).filter((c) => c.ok).length
report.failed = failed
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2))
console.log(`\n${report.passed} passed, ${report.failed} failed → ${out}`)
console.log('metrics:', JSON.stringify(report.metrics))
process.exit(failed ? 1 : 0)

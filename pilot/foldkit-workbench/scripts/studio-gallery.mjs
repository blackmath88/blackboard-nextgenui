#!/usr/bin/env node
/**
 * Visual evidence for the Blackboard studio: the same states at 390, 1024,
 * 1440 and 1920 px (light), plus dark mode at 1440, plus a reduced-motion pass.
 *
 * Usage (dev server running):  LABEL=before node scripts/studio-gallery.mjs [baseUrl]
 * Writes PNGs to docs/build/screenshots/<label>/ and, with VIDEO=1, one motion
 * recording per width to docs/build/evidence/<label>-motion/.
 *
 * Fresh browser context per width (synthetic storage only). Deterministic
 * fixtures only — no model route.
 */
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const base = process.argv[2] ?? 'http://127.0.0.1:4330/studio.html'
const label = process.env.LABEL ?? 'gallery'
const out = resolve(import.meta.dirname, '../../../docs/build/screenshots', label)
const motionDir = resolve(import.meta.dirname, '../../../docs/build/evidence', `${label}-motion`)
mkdirSync(out, { recursive: true })
const widths = (process.env.WIDTHS ?? '390,1024,1440,1920').split(',').map(Number)
const heights = { 390: 844, 1024: 768, 1440: 900, 1920: 1080 }

const browser = await chromium.launch(process.env.PW_EXECUTABLE ? { executablePath: process.env.PW_EXECUTABLE, headless: true } : { channel: process.env.PW_CHANNEL ?? 'chrome', headless: true })
const errors = []

const run = async (width, scheme) => {
  const height = heights[width] ?? 900
  const video = process.env.VIDEO === '1' && scheme === 'light'
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 1, colorScheme: scheme, locale: 'de-CH',
    ...(video ? { recordVideo: { dir: join(motionDir, String(width)), size: { width, height } } } : {}),
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(`${width}/${scheme}: ${e}`))
  const tag = `${String(width).padStart(4, '0')}${scheme === 'dark' ? '-dark' : ''}`
  const shot = (name) => page.screenshot({ path: join(out, `${tag}-${name}.png`) })
  const phone = width < 760
  const settle = async () => {
    await page.waitForTimeout(150)
    await page.waitForFunction(() => !document.querySelector('.msg.live'), null, { timeout: 20000 })
    await page.waitForTimeout(700)
  }
  const tab = async (name, wait) => {
    if (!phone) return
    const t = page.getByRole('tab', { name }).first()
    if (await t.isVisible().catch(() => false)) { await t.click(); await page.waitForTimeout(wait) }
  }
  const toBoard = () => tab(/^Blackboard/, 450)
  const toChat = () => tab(/^Chat/, 300)
  const closeRail = async () => {
    if (!phone) return
    const rail = page.locator('nav.rail')
    if (await rail.isVisible().catch(() => false)) await page.getByRole('button', { name: /Navigation/ }).first().evaluate((b) => b.click())
    await page.waitForTimeout(250)
  }
  const send = async (text) => {
    await toChat()
    await page.getByLabel('Nachricht').fill(text)
    await page.getByLabel('Nachricht').press('Enter')
  }
  // DOM click for action buttons: the before-layout can clip them at narrow widths.
  const act = (name) => page.getByRole('button', { name }).first().evaluate((b) => b.click())
  const newConversation = async () => {
    // DOM click: below 1180 px the rail is hidden or an overlay.
    await page.locator('.new-chat').first().evaluate((b) => b.click())
    await page.locator('.starter').first().waitFor()
    await closeRail()
  }

  await page.goto(base)
  await page.locator('.starter').first().waitFor()
  await page.waitForTimeout(400)
  await shot('01-empty')

  // Architecture: opening, streaming frame, selection, long conversation.
  await page.locator('.starter', { hasText: 'Architektur erkunden' }).click()
  await page.waitForTimeout(phone ? 900 : 650)
  await shot('02-streaming')
  await settle()
  await shot('03-architecture-opening')
  await toBoard()
  await shot('04-architecture-board')
  await page.getByRole('tab', { name: 'Systemlandkarte' }).click()
  await page.waitForTimeout(400)
  // Phones show the diagram as a layered outline.
  const outline = phone || await page.locator('.do-node').first().isVisible().catch(() => false)
  await (outline ? page.locator('.do-node').filter({ has: page.locator('.do-label', { hasText: /^Artefakt-Brücke$/ }) }) : page.locator('g.dnode', { hasText: 'Artefakt-Brücke' })).click()
  await page.waitForTimeout(400)
  await shot('05-diagram-selected')
  if (!phone) await act('Untersuchen')
  else { await toChat(); await act('Untersuchen') }
  await settle()
  await toBoard()
  await page.getByRole('tab', { name: 'Alternativen' }).click()
  await page.locator('.record', { hasText: 'Ereignisprotokoll mit abgeleitetem Zustand' }).click()
  await page.locator('.record', { hasText: 'Gemeinsames Dokument (CRDT)' }).click()
  await page.waitForTimeout(300)
  await shot('06-selection')
  await toChat()
  await act('Vergleichen')
  await settle()
  await send('Mach daraus einen Umsetzungsplan.')
  await settle()
  await shot('07-long-conversation')
  await page.locator('.messages').evaluate((el) => { el.scrollTop = el.scrollHeight * 0.35 })
  await page.waitForTimeout(300)
  await shot('08-long-conversation-scrolled')
  await toBoard()
  await page.waitForTimeout(300)
  await shot('09-plan-board')

  // Rich formatting through the model-format replay path.
  await newConversation()
  await send('Erkläre mir den Ablauf eines Turns von der Auswahl bis zur neuen Darstellung.')
  await settle()
  if (await page.locator('.starter').count() === 0) {
    await send('Zeig mir bitte alle Formatierungen in einer Antwort.')
    await settle()
  }
  await shot('10-turn-explainer')
  await send('Schreib mir eine Vorlage für Release-Notizen, die auch Nicht-Entwickler verstehen.')
  await settle()
  await page.locator('.messages').evaluate((el) => { el.scrollTop = el.scrollHeight })
  await page.waitForTimeout(300)
  await shot('10b-rich-formatting')

  // Budget: sliders, split view, overview.
  await newConversation()
  await page.locator('.starter', { hasText: 'Budget planen' }).click()
  await settle()
  await toBoard()
  await page.getByRole('slider', { name: 'Entwicklung' }).fill('320000')
  await page.waitForTimeout(400)
  await shot('11-budget-edited')
  await page.getByRole('button', { name: 'Anheften' }).click()
  await toChat()
  await act('Auswirkungen besprechen')
  await settle()
  await toBoard()
  if (!phone) {
    await page.getByRole('tab', { name: 'Szenarien' }).click()
    const split = page.getByRole('button', { name: 'Angeheftete Darstellung daneben zeigen' })
    if (await split.isEnabled()) {
      await split.click()
      await page.waitForTimeout(500)
      await shot('12-split-view')
      await split.click()
    }
  }
  await page.getByRole('tab', { name: 'Überblick' }).click()
  await page.waitForTimeout(400)
  await shot('13-overview')

  // Research: interactive simulator.
  await newConversation()
  await page.locator('.starter', { hasText: 'Forschung verdichten' }).click()
  await settle()
  await send('Baue mir einen interaktiven Simulator für die Einarbeitungszeit.')
  await settle()
  await toBoard()
  await page.frameLocator('iframe[data-artifact-id="art.onboarding"]').locator('#weeks').waitFor({ timeout: 5000 }).catch(() => undefined)
  await page.waitForTimeout(900)
  await shot('14-simulator')

  await context.close()
}

const only = process.env.SCHEME
for (const width of widths) if (only !== 'dark') await run(width, 'light')
if (only !== 'light') await run(1440, 'dark')
if (only !== 'light' && widths.includes(390)) await run(390, 'dark')
await browser.close()
console.log(errors.length ? `page errors:\n${errors.join('\n')}` : 'no page errors', `→ ${out}`)

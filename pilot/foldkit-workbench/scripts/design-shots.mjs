#!/usr/bin/env node
/**
 * Desktop design screenshots: concept prototypes and scripted application states.
 * Runs only inside the verification sandbox (scripts/verify/runner.mjs --harness design);
 * guardedStart refuses otherwise. Plan comes from scripts/design-shots.config.json, written
 * into the disposable export by scripts/design-run.sh (the sandbox clears the environment).
 */
import { chromium } from 'playwright-core'
import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { guardedStart } from './verify/guard.mjs'

const { base, out, browser } = await guardedStart({ chromium, url: process.argv[2], out: process.argv[3] })
mkdirSync(out, { recursive: true })
const configPath = join(import.meta.dirname, 'design-shots.config.json')
const config = existsSync(configPath) ? JSON.parse(readFileSync(configPath, 'utf8')) : {}
const sizes = config.sizes ?? [[1440, 900]]
const schemes = config.schemes ?? ['light']
const concepts = config.concepts ?? []
const states = new Set(config.states ?? ['all'])
const want = (name) => states.has('all') || states.has(name)
const origin = new URL(base).origin
const errors = []

for (const [width, height] of sizes) {
  for (const scheme of schemes) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, locale: 'de-CH', deviceScaleFactor: config.scale ?? 1 })
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(`${width}-${scheme}: ${e.message}`))
    const tag = `${width}-${scheme}`
    const shot = (name) => page.screenshot({ path: join(out, `${tag}-${name}.jpg`), type: 'jpeg', quality: config.quality ?? 82 })
    const step = async (name, fn) => { try { await fn() } catch (e) { errors.push(`${tag} ${name}: ${String(e.message).split('\n')[0]}`) } }
    const settle = async () => {
      await page.waitForTimeout(200)
      await page.waitForFunction(() => !document.querySelector('.msg.live'), null, { timeout: 25000 })
      await page.waitForTimeout(700)
    }
    const send = async (text) => { await page.getByLabel('Nachricht').fill(text); await page.getByLabel('Nachricht').press('Enter'); await settle() }
    const tab = async (name) => { await page.locator('.tab', { has: page.locator('.tab-label', { hasText: new RegExp(`^${name}$`) }) }).first().click(); await page.waitForTimeout(450) }
    const fresh = async () => { await page.goto(base); await page.evaluate(() => localStorage.clear()); await page.goto(base); await page.locator('.starter').first().waitFor() }

    for (const file of concepts) {
      await step(file, async () => { await page.goto(`${origin}/concepts/${file}`); await page.waitForTimeout(350); await shot(`concept-${file.replace('.html', '')}`) })
    }

    if (config.app !== false) {
      await step('empty', async () => { await fresh(); if (want('empty')) await shot('01-empty') })
      if (want('arch')) {
        await step('arch', async () => {
          await page.locator('.starter', { hasText: 'Architektur erkunden' }).click()
          await page.waitForTimeout(1500); await shot('02-streaming')
          await settle(); await shot('03-arch-answer')
          await tab('Alternativen'); await shot('04-alternativen')
          await page.locator('.pane.primary .record', { hasText: 'Ereignisprotokoll mit abgeleitetem Zustand' }).click()
          await page.locator('.pane.primary .record', { hasText: 'Gemeinsames Dokument (CRDT)' }).click()
          await page.waitForTimeout(350); await shot('05-selection')
          await page.getByRole('button', { name: 'Vergleichen' }).first().click(); await settle(); await shot('06-compare')
          await tab('Systemlandkarte')
          await shot('07a-diagram')
          const svgNode = page.locator('.pane.primary g.dnode', { hasText: 'Artefakt-Brücke' })
          const listNode = page.locator('.pane.primary .do-node').filter({ has: page.locator('.do-label', { hasText: /^Artefakt-Brücke$/ }) })
          await ((await svgNode.first().isVisible().catch(() => false)) ? svgNode : listNode).first().click()
          await page.waitForTimeout(400); await shot('07-diagram-selected')
          await page.keyboard.press('Escape'); await page.waitForTimeout(200)
          await send('Mach daraus einen Umsetzungsplan.'); await shot('08-plan')
          await tab('Überblick'); await shot('09-overview')
        })
      }
      if (want('budget')) {
        await step('budget', async () => {
          await fresh()
          await page.locator('.starter', { hasText: 'Budget planen' }).click(); await settle(); await shot('10-budget')
          await page.getByRole('slider', { name: 'Entwicklung' }).fill('320000'); await page.waitForTimeout(400); await shot('11-budget-edited')
        })
      }
      if (want('research')) {
        await step('research', async () => {
          await fresh()
          await page.locator('.starter', { hasText: 'Forschung verdichten' }).click(); await settle(); await shot('12-research')
          await send('Baue mir einen interaktiven Simulator für die Einarbeitungszeit.'); await page.waitForTimeout(1200); await shot('13-simulator')
        })
      }
      if (want('rich')) {
        await step('rich', async () => {
          await fresh()
          await send('Erkläre mir den Ablauf eines Turns von der Auswahl bis zur neuen Darstellung.'); await shot('14-rich')
        })
      }
    }
    await context.close()
  }
}
await browser.close()
if (errors.length) console.log(`step errors:\n${errors.join('\n')}`)
console.log(`design shots → ${out}`)

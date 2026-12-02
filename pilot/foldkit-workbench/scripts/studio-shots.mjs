#!/usr/bin/env node
/**
 * Compact before/after screenshot matrix for the studio:
 * 390 / 1024 / 1440 px × light / dark, each in a fresh synthetic browser context.
 *
 * Usage: started by scripts/verify/runner.mjs inside the sandbox (see README "Verification"):
 *   node scripts/studio-shots.mjs <ownedOrigin>/studio.html <outDir>   (vetted by scripts/verify/guard.mjs)
 *
 * Only selectors that exist in both the Session 01 and Session 01.5 builds are
 * used, so the same script produces comparable "before" and "after" sets.
 */
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { guardedStart } from './verify/guard.mjs'

// Refuses (exit 3) before any browser launch or navigation unless runner.mjs proved isolation
// and ownership of the server behind this exact origin. See scripts/verify/.
const { base, out, browser } = await guardedStart({ chromium, url: process.argv[2], out: process.argv[3] })
mkdirSync(out, { recursive: true })

const sizes = [[390, 844], [1024, 768], [1440, 900], [1920, 1080]]
for (const [width, height] of sizes) {
  for (const scheme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, locale: 'de-CH' })
    const page = await context.newPage()
    const tag = `${width}-${scheme}`
    const shot = (name) => page.screenshot({ path: join(out, `${tag}-${name}.jpg`), type: 'jpeg', quality: 72 })
    const settle = async () => {
      await page.waitForTimeout(150)
      await page.waitForFunction(() => !document.querySelector('.msg.live'), null, { timeout: 20000 })
      await page.waitForTimeout(450)
    }
    const board = async () => { if (width < 760) { await page.getByRole('tab', { name: /^Blackboard/ }).click(); await page.waitForTimeout(350) } }
    const chatView = async () => { if (width < 760) { await page.getByRole('tab', { name: 'Chat' }).click(); await page.waitForTimeout(250) } }

    await page.goto(base)
    await page.locator('.starter').first().waitFor()
    await shot('0-empty')

    // budget: reply with a table + calculator workspace
    await page.locator('.starter', { hasText: 'Budget planen' }).click()
    await settle()
    await shot('1-budget-chat')
    await board()
    await shot('2-budget-board')
    await chatView()

    // research + sandboxed artifact
    // start over from empty synthetic storage (the rail is off-canvas on narrow layouts)
    await page.evaluate(() => localStorage.clear())
    await page.goto(base)
    await page.locator('.starter', { hasText: 'Forschung verdichten' }).waitFor()
    await page.locator('.starter', { hasText: 'Forschung verdichten' }).click()
    await settle()
    await page.getByLabel('Nachricht').fill('Baue mir einen interaktiven Simulator für die Einarbeitungszeit.')
    await page.getByLabel('Nachricht').press('Enter')
    await settle()
    await page.waitForTimeout(700)
    await shot('3-research-chat')
    await board()
    await page.waitForTimeout(500)
    await shot('4-artifact-board')
    await context.close()
  }
}
await browser.close()
console.log(`shots → ${out}`)

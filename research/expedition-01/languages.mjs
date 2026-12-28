import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const browser = await chromium.launch()
const page = await browser.newPage()
const errors = []
page.setDefaultTimeout(3000)
page.on('pageerror', (e) => errors.push(e.message))
await page.route('**/*', async (route) => {
  const url = new URL(route.request().url())
  if (url.origin !== 'https://fixture.invalid') return route.abort()
  const path = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname
  try {
    await route.fulfill({
      body: await readFile(new URL('site' + path, import.meta.url)),
      contentType: path.endsWith('.css')
        ? 'text/css'
        : path.endsWith('.js')
          ? 'application/javascript'
          : 'text/html',
    })
  } catch {
    await route.fulfill({ status: 404 })
  }
})
try {
  for (const id of process.argv.slice(2)) {
    for (const w of [1440, 1280, 1024, 768, 390, 360]) {
      await page.setViewportSize({ width: w, height: w < 700 ? 800 : 940 })
      await page.goto('about:blank')
      await page.goto('https://fixture.invalid/#' + id)
      const f = page.frameLocator('iframe')
      await f.locator('body').waitFor()
      const root = page.frames()[1]
      if (await root.evaluate(() => document.documentElement.scrollWidth > innerWidth))
        errors.push('overflow ' + id + ' ' + w)
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '-' + w + '-' + id + '.png' })
      if (id === 'neutral') {
        if (await f.locator('#tabSheet').isVisible()) await f.locator('#tabSheet').click()
        assert.equal(await f.locator('#scoreA').textContent(), '80')
        assert.equal(await f.locator('#scoreB').textContent(), '60')
        await f.locator('#approve').click()
        await f.locator('#plot').press('Home')
        assert.match(await f.locator('#reading').textContent(), /Harbour Hall fits/)
        assert.match(await f.locator('#record').textContent(), /Old Mill 80/)
        await f.locator('#restore').click()
        await f.locator('#w0').press('ArrowDown')
        assert.match(await f.locator('#reading').textContent(), /tie/)
        await f.locator('#undo').click()
        await f.locator('#plot').press('End')
        if (await f.locator('#tabTalk').isVisible()) await f.locator('#tabTalk').click()
        await f.locator('[data-q="why"]').click()
        assert.match(await f.locator('#answer').textContent(), /Old Mill/)
        await f.locator('#reset').click()
        assert.equal(await f.locator('#scoreA').textContent(), '80')
      }
      console.log(id, w, 'passed')
    }
  }
  assert.deepEqual(errors, [])
} finally {
  console.log(errors)
  await browser.close()
}

import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
const req = createRequire(import.meta.url)
const { chromium } = req(process.env.PLAYWRIGHT_PATH || 'playwright')
const axe = req(process.env.AXE_PATH || 'axe-core')
const browser = await chromium.launch()
const page = await browser.newPage()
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
const issues = []
try {
  for (const id of [
    'start',
    'beside',
    'surround',
    'inline',
    'canvas',
    'document',
    'room',
    'journey',
    'conversation',
    'preferences',
    'architecture',
    'evaluation',
    'languages',
    ...process.argv.slice(2),
  ]) {
    const standalone = ['neutral', 'editorial', 'instruments'].includes(id)
    await page.goto('https://fixture.invalid/' + (standalone ? id + '/' : '#' + id))
    await page.waitForSelector(standalone ? 'body' : 'body.' + id)
    if (!(await page.evaluate(() => Boolean(window.axe)))) await page.evaluate(axe.source)
    const result = await page.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
        })
      ).violations.map((v) => [v.id, v.nodes.slice(0, 4).map((n) => n.target.join('/'))]),
    )
    if (result.length) issues.push([id, ...result])
  }
  console.log('axe-core', axe.version, JSON.stringify(issues))
  if (issues.length) process.exitCode = 1
} finally {
  await browser.close()
}

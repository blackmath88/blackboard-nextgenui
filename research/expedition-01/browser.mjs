import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const engine = process.env.BROWSER || 'chromium'
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const browser = await pw[engine].launch()
console.log(engine, browser.version())
const page = await browser.newPage()
const errors = []
page.setDefaultTimeout(4000)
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
const go = async (id) => {
  await page.goto('https://fixture.invalid/#' + id)
  await page.waitForSelector('body.' + id)
}
const click = (action) =>
  page
    .locator('[data-act="' + action + '"]')
    .first()
    .click()
const capture = process.env.SHOTS
try {
  if (capture)
    for (const w of (process.env.WIDTHS || '1440 1280 1024 768 390 360').split(' ').map(Number)) {
      await page.setViewportSize({ width: w, height: w < 700 ? 800 : 940 })
      for (const id of 'start document surround inline beside canvas room conversation journey preferences languages evaluation architecture'.split(
        ' ',
      )) {
        await go(id)
        assert.ok(
          await page.evaluate(
            () => document.querySelector('header').offsetWidth >= document.body.offsetWidth * 0.98,
          ),
          id + ' unexpectedly narrowed the global header',
        )
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
          errors.push('overflow ' + id + ' ' + w)
        await page.screenshot({ path: capture + '-' + w + '-' + id + '.png', fullPage: true })
      }
    }
  for (const w of [1440, 360]) {
    await page.setViewportSize({ width: w, height: 840 })
    await page.emulateMedia({ reducedMotion: w === 360 ? 'reduce' : 'no-preference' })
    await go('start')
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    assert.ok(
      await page
        .locator('.list b:first-of-type')
        .evaluateAll((all) => all.length === 6 && all.every((el) => el.offsetHeight < 60)),
      'mobile study names must fit in two lines',
    )
    await click('guide')
    await page.waitForSelector('body.document')
    for (const goal of ['beside', 'room', 'languages', 'evaluation']) {
      await page.locator('.guide a').click()
      await page.waitForSelector('body.' + goal)
    }
    await click('stopGuide')
    await go('conversation')
    await page.fill('#question', 'x'.repeat(240))
    await page.press('#question', 'Enter')
    assert.equal(await page.locator('.instrument').count(), 0)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), w)
    await go('beside')
    await click('reverse')
    assert.equal(await page.locator('[data-act^="apply:"]').count(), 3)
    await click('apply:12')
    await click('why')
    assert.match(await page.locator('.turns').innerText(), /Harbour Hall leads/)
    await click('accept')
    await click('hide')
    await page.reload()
    assert.match(await page.locator('.record').innerText(), /Harbour Hall/)
    await click('show')
    for (const id of ['document', 'inline', 'canvas', 'surround', 'room', 'conversation']) {
      await go(id)
      assert.ok(
        await page.evaluate(
          () => document.querySelector('header').offsetWidth >= document.body.offsetWidth * 0.98,
        ),
        id + ' unexpectedly narrowed the global header',
      )
      if (id === 'conversation') await click('compare')
      const slider = page.locator('[data-value="0"]')
      await page.fill('#question', 'An unsent thought held across manual edits')
      await slider.press('End')
      assert.equal(await page.inputValue('#question'), 'An unsent thought held across manual edits')
      await click('why')
      assert.match(await page.locator('.turns').innerText(), /Old Mill leads/)
      await slider.press('Home')
      await click('why')
      assert.match(await page.locator('.turns').innerText(), /Harbour Hall leads/)
    }
    await go('canvas')
    await click('reverse')
    await click('discard')
    await page.locator('[data-drag="0"]').press('ArrowRight')
    const pos = await page
      .locator('.plane section')
      .first()
      .evaluate((el) => el.style.left)
    await page.reload()
    assert.equal(
      await page
        .locator('.plane section')
        .first()
        .evaluate((el) => el.style.left),
      pos,
    )
    await go('surround')
    await click('pin')
    await click('topic')
    assert.equal(await page.locator('.instrument').count(), 1)
    await click('pin')
    assert.equal(await page.locator('.instrument').count(), 0)
    await click('topic')
    await go('room')
    await page.fill('#note', '<svg onload="throw 1">')
    await click('thread:1')
    await click('why')
    assert.doesNotMatch(await page.locator('.turns').innerText(), /onload/)
    await go('conversation')
    await page.uncheck('[data-field=share]')
    await click('why')
    assert.match(await page.locator('.turns').innerText(), /Context is off/)
    await go('preferences')
    await page.selectOption('[data-field=profile]', 'Detailed')
    assert.equal(await page.locator('table').count(), 1)
    await go('journey')
    await page.locator('input[type=range]').press('Home')
    assert.match(await page.locator('main').innerText(), /0 of 3/)
    await page.click('#feedback')
    await page.fill('textarea', 'sample note')
    await page.click('#review button.primary')
    await go('evaluation')
    await page.reload()
    assert.match(await page.locator('main').innerText(), /sample note/)
    const [download] = await Promise.all([page.waitForEvent('download'), click('export')])
    const exported = await readFile(await download.path(), 'utf8')
    assert.equal(JSON.parse(exported).journey.note, 'sample note')
    assert.doesNotMatch(exported, /unsent|onload/)
    await go('document')
    await click('weight:12')
    assert.match(await page.locator('[data-reason]').innerText(), /Harbour Hall/)
    await click('weight:21')
    assert.match(await page.locator('[data-reason]').innerText(), /Old Mill/)
    await click('undo')
    assert.match(await page.locator('[data-reason]').innerText(), /Harbour Hall/)
    await click('undo')
    assert.equal(await page.locator('[data-value="0"]').inputValue(), '0')
    if (w === 1440) {
      await page.evaluate(() => (document.body.style.zoom = '2'))
      for (const id of ['start', 'document', 'room', 'beside', 'surround', 'canvas', 'journey']) {
        await go(id)
        assert.ok(
          await page.evaluate(
            () => document.querySelector('header').offsetWidth >= document.body.offsetWidth * 0.98,
          ),
          id + ' unexpectedly narrowed the global header',
        )
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
          errors.push('CSS zoom overflow ' + id)
      }
      await page.evaluate(() => (document.body.style.zoom = ''))
    }
    await go('document')
    await page.evaluate(() =>
      localStorage.setItem(
        'blackboard-review-v1',
        JSON.stringify({ values: [1, 2, 3, 4, 5, 1], positions: ['<img onerror=alert(1)>'] }),
      ),
    )
    await page.reload()
    assert.equal(await page.locator('[data-value="0"]').inputValue(), '2')
    console.log('Journeys passed at', w)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  console.log(errors)
}

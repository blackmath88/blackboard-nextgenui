import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
const browser = await pw[process.env.BROWSER || 'chromium'].launch()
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
      if ((id === 'neutral' || id === 'editorial') && (w === 1440 || w === 360)) {
        // Drive the actual DOM handlers. The oracle uses integer numerators, independent of either study.
        const results = await root.evaluate((id) => {
          const $ = (s) => document.querySelector(s)
          const output = []
          for (const ratings of [
            [5, 2, 2, 5],
            [4, 2, 2, 3],
            [5, 4, 2, 1],
            [3, 3, 3, 3],
          ]) {
            ratings.forEach((n, i) => {
              if (id === 'neutral') {
                $('input[name="r' + Math.floor(i / 2) + (i % 2) + '"][value="' + n + '"]').click()
              } else {
                const el = $('select[data-k="' + ['ap', 'aq', 'bp', 'bq'][i] + '"]')
                el.value = n
                el.dispatchEvent(new Event('change', { bubbles: true }))
              }
            })
            for (let p = 0; p <= 3; p++)
              for (let q = 0; q <= 3; q++) {
                const fields = id === 'neutral' ? ['#w0', '#w1'] : ['#wp', '#wq']
                fields.forEach((key, i) => {
                  const el = $(key)
                  el.value = [p, q][i]
                  el.dispatchEvent(new Event('input', { bubbles: true }))
                })
                output.push([
                  ratings,
                  p,
                  q,
                  $(id === 'neutral' ? '#reading' : '#lede').textContent,
                  $('#approve').getAttribute('aria-disabled'),
                ])
              }
          }
          $('#reset').click()
          return output
        }, id)
        for (const [[a, b, c, d], p, q, summary, disabled] of results) {
          const left = a * p + b * q,
            right = c * p + d * q
          if (p + q === 0) {
            assert.equal(disabled, 'true')
            assert.match(summary, /no score|no answer/i)
          } else {
            assert.match(summary, left === right ? /tie/i : left > right ? /Old Mill/ : /Harbour Hall/)
            for (const sum of [left, right])
              assert.ok(summary.includes(String(Math.round((200 * sum) / (p + q)) / 10)), summary)
          }
        }
        console.log(id, w, results.length, 'integer comparisons')
      }
      if (id === 'instruments') {
        const check = async (p, q) => {
          const a = p + q ? (100 * p + 40 * q) / (p + q) : '–'
          const b = p + q ? (40 * p + 100 * q) / (p + q) : '–'
          assert.equal(await f.locator('#a').textContent(), String(a))
          assert.equal(await f.locator('#b').textContent(), String(b))
          if (p === q) assert.match(await f.locator('#result').textContent(), p ? /tie/ : /off/)
        }
        if (await f.locator('.jump').isVisible()) {
          await f.locator('.jump').click()
          assert.equal(await root.evaluate(() => document.activeElement.id), 'f0')
          if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '-' + w + '-deck.png' })
        }
        await check(2, 1)
        await f.locator('#approve').click()
        await f.locator('#f0').press('ArrowDown')
        await check(1, 1)
        await f.locator('#f1').press('ArrowUp')
        await check(1, 2)
        await f.locator('#ask').click()
        assert.match(await f.locator('#answer').textContent(), /Old Mill would lead by 20/)
        await f.locator('#undo').click()
        await check(1, 1)
        await f.locator('#reset').click()
        await check(2, 1)
        if (w === 1440 || w === 360) {
          for (let p = 0; p < 4; p++)
            for (let q = 0; q < 4; q++) {
              await root.evaluate(
                ([p, q]) =>
                  [p, q].forEach((n, i) => {
                    const el = document.getElementById('f' + i)
                    el.value = n
                    el.dispatchEvent(new Event('input', { bubbles: true }))
                  }),
                [p, q],
              )
              await check(p, q)
              if (!(p + q)) assert.ok(await f.locator('#approve').isDisabled())
            }
          await f.locator('#reset').click()
          const slider = f.locator('#f0')
          await slider.scrollIntoViewIfNeeded()
          const box = await slider.boundingBox()
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
          await page.mouse.down()
          await page.mouse.move(box.x + box.width / 2, box.y + box.height - 2)
          await check(0, 1)
          await page.keyboard.press('Escape')
          await page.mouse.up()
          await check(2, 1)
        }
        assert.match(await f.locator('#saved').textContent(), /Old Mill 80/)
      }
      if (id === 'editorial') {
        const text = (selector) => f.locator(selector).textContent()
        assert.match(await text('#lede'), /Old Mill, 80 to 60/)
        await f.locator('#approve').click()
        await f.locator('#hBal').press('Home')
        assert.match(await text('#lede'), /Harbour Hall, 100 to 40/)
        assert.match(await text('#recText'), /Old Mill leading 80 to 60/)
        await f.locator('input[value=change]').check({ force: true })
        assert.match(await text('#say'), /Harbour Hall now leads/)
        await f.locator('#undo').click()
        assert.match(await text('#lede'), /Old Mill, 80 to 60/)
        await f.locator('[aria-label="Lower price priority"]').click()
        assert.match(await text('#lede'), /tie, 70 to 70/)
        await f.locator('[aria-label="Lower price priority"]').click()
        await f.locator('[aria-label="Lower quiet priority"]').click()
        assert.match(await text('#lede'), /No answer yet/)
        assert.equal(await f.locator('#approve').getAttribute('aria-disabled'), 'true')
        await f.locator('#reset').click()
        await f.locator('#h_ap').press('Home')
        assert.match(await text('#lede'), /Harbour Hall/)
        await f.locator('#openPrint').click()
        assert.match(await text('#sheet'), /Harbour Hall/)
        if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '-' + w + '-print.png' })
        await f.locator('#closePrint').click()
        await f.locator('#withdraw').click()
        assert.match(await text('#recText'), /withdrawn/)
      }
      if (id === 'neutral') {
        if (await f.locator('#tabSheet').isVisible()) await f.locator('#tabSheet').click()
        assert.equal(await f.locator('#scoreA').textContent(), '80')
        assert.equal(await f.locator('#scoreB').textContent(), '60')
        await f.locator('[data-q="flip"]').evaluate((el) => el.click())
        assert.match(await f.locator('#answer').textContent(), /Harbour Hall ahead/)
        await f.locator('#adjust').click()
        assert.equal(await root.evaluate(() => document.activeElement.id), 'w0')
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
      await page.getByRole('button', { name: 'Review', exact: true }).click()
      await page.locator('#review textarea').fill('Local note')
      await page.locator('#review button.primary').click()
      assert.equal(root, page.frames()[1], 'saving a review must not reset the study')
      await page.goto('https://fixture.invalid/' + id + '/')
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
        errors.push('standalone overflow ' + id + ' ' + w)
      if (id === 'editorial' && w === 1440 && (!process.env.BROWSER || process.env.BROWSER === 'chromium')) {
        for (const pair of [
          [2, 1],
          [1, 1],
          [0, 0],
        ]) {
          await page.fill('#wp', String(pair[0]))
          await page.fill('#wq', String(pair[1]))
          const pdf = await page.pdf({ format: 'A4', printBackground: true })
          assert.equal(
            (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length,
            1,
            'one printable page for ' + pair.join('/'),
          )
        }
        await page.click('#reset')
        await page.selectOption('[data-k=ap]', '4')
        await page.selectOption('[data-k=bq]', '3')
        assert.match(await page.locator('#verdict').textContent(), /more than 2\/3/)
      }
      if (process.env.SHOTS && w === 360) {
        if (id === 'editorial')
          await page.locator('#verdict').evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await page.screenshot({ path: process.env.SHOTS + '-' + w + '-standalone-' + id + '.png' })
      }
      await page.locator('a[href="../#languages"]').click()
      await page.waitForSelector('body.languages')
      console.log(id, w, 'passed')
    }
  }
  assert.deepEqual(errors, [])
} finally {
  console.log(errors)
  await browser.close()
}

// Use an isolated browser context and fulfil only static files. No HTTP server.
import { createRequire } from 'node:module'
import { readFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const engine = process.env.BROWSER || 'chromium'
const browser = await require(process.env.PLAYWRIGHT_PATH || 'playwright')[engine].launch()
const axe = require(process.env.AXE_PATH || 'axe-core').source
const site = new URL('../site/', import.meta.url)
const key = 'ge03.neutral.v1'
const output = process.env.SHOTS
if (output) await mkdir(output, { recursive: true })
async function open(width, height, reducedMotion, mock) {
  const origin = mock ? 'http://127.0.0.1:8765' : 'https://study.invalid'
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion })
  const errors = []
  page.setDefaultTimeout(3500)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    const name = url.pathname.slice(1) || 'index.html'
    if (mock && url.origin === origin && name === 'answer') return mock(route)
    if (url.origin !== origin || !/^[a-z]+\.(mjs|html|css)$/.test(name)) {
      errors.push('Unexpected resource')
      return route.abort()
    }
    await route.fulfill({
      body: await readFile(new URL(name, site)),
      contentType: name.endsWith('mjs')
        ? 'text/javascript'
        : name.endsWith('css')
          ? 'text/css'
          : 'text/html',
    })
  })
  await page.goto(origin + (mock ? '/?local=1' : '/'))
  return { page, errors }
}
async function journey(width, height, reducedMotion) {
  const { page: p, errors } = await open(width, height, reducedMotion)
  const el = (id) => p.locator('#' + id)
  const click = (id) => el(id).click()
  const fill = (id, v) => el(id).fill(String(v))
  const text = (id) => el(id).innerText()
  const focus = () => p.evaluate(() => document.activeElement.id)
  const small = width < 960
  const folded = width < 1200
  const snap = async (stage) => {
    await p.evaluate(() =>
      Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))),
    )
    if (output)
      await p.screenshot({ path: output + '/' + engine + '-' + width + '-' + stage + '.png' })
    assert.deepEqual(
      await p.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll('#left,#right,#center,#log')]
          .filter((e) => e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.id || 'page'),
      ),
      [],
      stage + ' horizontal overflow',
    )
    assert.doesNotMatch(await p.locator('body').innerText(), /\b(?:undefined|null)\b/)
    assert.deepEqual(errors, [])
  }
  const scan = async () => {
    await p.evaluate(axe)
    const issues = await p.evaluate(async () => {
      const { violations } = await window.axe.run(document)
      return violations.map((v) => [v.impact, v.id, v.nodes.map((n) => n.target)])
    })
    if (issues.length) console.log('axe', width, issues)
    assert.deepEqual(
      issues.filter(([impact]) => ['serious', 'critical'].includes(impact)),
      [],
    )
  }
  await snap('setup')
  if (width === 320) await fill('pname', 'LongName'.repeat(7))
  await el('pname').press('Enter')
  await snap('ready')
  await click('chip')
  if (engine === 'webkit') await el('sendBtn').focus()
  else await el('draft').press('Tab')
  await p.keyboard.press('Enter')
  await el('w0').waitFor()
  assert.equal(await focus(), small ? 'instTitle' : 'draft')
  await snap('work')
  if (width === 1440 || width === 360) await scan()
  assert.match(await text('result'), /Old Mill/)
  assert.deepEqual(await p.locator('tbody tr td:last-child').allTextContents(), ['80', '60'])
  await fill('w0', '')
  assert(!(await p.locator('#acceptBtn:enabled').count()))
  await fill('w0', 1)
  assert.match(await text('result'), /tie/)
  await click('applyBtn')
  assert(await el('acceptBtn').isDisabled())
  await fill('w1', 2)
  await click('applyBtn')
  assert.match(await text('result'), /Harbour Hall/)
  await click('closeBtn')
  assert.equal(await focus(), 'open-m2')
  await fill('draft', 'Why? PRIVATE <img src=x onerror=alert(1)>')
  await click('sendBtn')
  assert.match(await text('log'), /Harbour Hall leads 80 to 60/)
  await fill('draft', 'keep this draft')
  await click('open-m2')
  await click('undoBtn')
  await click('undoBtn')
  await p.locator('#cross summary').click()
  await p.locator('#plot svg').waitFor()
  assert.equal(await p.locator('.pick').count(), 3)
  await snap('reversal')
  await p.locator('.pick').first().click()
  await click('discardBtn')
  await click('acceptBtn')
  assert(await el('acceptBtn').isDisabled())
  await click('closeBtn')
  if (folded) await click('leftBtn')
  await click('chat-c2')
  assert.equal(await el('draft').inputValue(), '')
  await click('chip')
  await click('sendBtn')
  assert.match(await text('log'), /accepted Old Mill.*Step-free/)
  assert.doesNotMatch(await text('log'), /PRIVATE/)
  await snap('handover')
  if (folded) await click('leftBtn')
  await click('inspect')
  await click('pubBtn')
  assert.match(await text('res'), /87.*differs/)
  await snap('revised')
  await click('wdBtn')
  assert.equal(await p.locator('table').count(), 0)
  assert.doesNotMatch(await text('right'), /price rating revised|87/)
  await p.reload()
  assert.match(await text('right'), /withdrawn/)
  await snap('withdrawn')
  await p.keyboard.press('Escape')
  if (!small && (await el('right').isVisible())) await click('closeBtn')
  if (folded) await click('leftBtn')
  await click('chat-c1')
  assert.equal(await el('draft').inputValue(), 'keep this draft')
  assert.match(await text('log'), /PRIVATE/)
  assert.equal(await p.locator('img').count(), 0)
  await click('resetBtn')
  await p.keyboard.press('Escape')
  assert.equal(await el('draft').inputValue(), 'keep this draft')
  assert.deepEqual(errors, [])
  console.log(engine, width, height, reducedMotion, 'journey passed')
  await p.close()
}
async function recovery() {
  const { page: p, errors } = await open(1280, 720, 'reduce')
  const click = (id) => p.locator('#' + id).click()
  await click('pcreate')
  await click('chip')
  await click('sendBtn')
  await click('pinBtn')
  await click('chat-c2')
  assert(await p.locator('#right').isVisible())
  await click('chat-c1')
  for (let i = 0; i < 12; i++) {
    await p.locator('#draft').fill('Why this venue? ' + i)
    await click('sendBtn')
  }
  await p.locator('#log').evaluate((e) => (e.scrollTop = 184))
  await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).chats[0].scroll === 184, key)
  await p.reload()
  assert.equal(await p.locator('#log').evaluate((e) => e.scrollTop), 184)
  await p.evaluate(() => {
    Storage.prototype.setItem = function () {
      throw Error('interruption')
    }
  })
  await click('acceptBtn')
  assert.match(await p.locator('#storeNote').innerText(), /Could not save/)
  await p.reload()
  assert.equal(
    await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).decisions.length, key),
    0,
  )
  await click('acceptBtn')
  await click('wdBtn')
  assert.doesNotMatch(
    await p.locator('body').innerText(),
    /80 to 60|exact weighted totals|80 vs|80 \/ 100/,
  )
  await p.reload()
  assert.match(await p.locator('#left').innerText(), /Old Mill.*withdrawn/)
  // The restored scroll position saves once more. Let that finish before the other tab writes.
  await p.evaluate(() => new Promise((r) => setTimeout(r, 200)))
  await p.evaluate((k) => {
    const saved = JSON.parse(localStorage.getItem(k))
    saved.chats[0].draft = 'other tab'
    localStorage.setItem(k, JSON.stringify(saved))
  }, key)
  await p.locator('#draft').fill('local conflicting edit')
  assert.match(await p.locator('#storeNote').innerText(), /another tab/)
  assert.equal(
    await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).chats[0].draft, key),
    'other tab',
  )
  await p.evaluate((k) => localStorage.setItem(k, 'invalid JSON'), key)
  await p.reload()
  assert.match(await p.locator('#storeNote').innerText(), /unreadable/)
  assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), 'invalid JSON')
  await click('resetBtn')
  await p.locator('[value=reset]').click()
  await p.locator('#pname').waitFor()
  await p.addInitScript(() => {
    Storage.prototype.getItem = function () {
      throw Error('disabled')
    }
  })
  await p.reload()
  await click('pcreate')
  assert.match(await p.locator('#storeNote').innerText(), /temporary/)
  assert.deepEqual(errors, [])
  console.log(engine, 'recovery passed')
  await p.close()
}
async function transport() {
  const bodies = []
  let release
  const { page: p, errors } = await open(1440, 900, 'reduce', async (route) => {
    const body = route.request().postDataJSON()
    bodies.push(body)
    if (body.question === 'Fail') return route.fulfill({ status: 503, json: { error: 'Failure' } })
    if (body.question === 'Wait')
      await new Promise((r) => {
        release = r
      })
    await route
      .fulfill({ json: { answer: 'Test only <img src=x> approve()', model: 'simulated adapter' } })
      .catch(() => {})
  })
  const click = (id) => p.locator('#' + id).click()
  const ask = async (q) => {
    await p.locator('#draft').fill(q)
    await click('sendBtn')
  }
  assert.match(await p.locator('#setup').innerText(), /On-device answers/)
  await p.locator('#pname').fill('PRIVATE LABEL')
  await click('pcreate')
  await click('chip')
  assert.equal(bodies.length, 0)
  await ask('Compare venues, PRIVATE WORD')
  await p.locator('#w0').waitFor()
  assert.deepEqual(Object.keys(bodies[0]).sort(), ['context', 'history', 'question'])
  assert.deepEqual(bodies[0].history, [])
  assert.doesNotMatch(bodies[0].context, /PRIVATE/)
  assert.match(await p.locator('#log').innerText(), /On-device · simulated adapter/i)
  assert.equal(await p.locator('img').count(), 0)
  assert.equal(await p.locator('#left .tag:not(.open)').count(), 0)
  const waiting = p.waitForRequest((r) => r.url().endsWith('/answer'))
  await ask('Wait')
  await waiting

  await p.locator('#w0').fill('1')
  assert.match(await p.locator('#sendErr').innerText(), /stopped/)
  release?.()
  assert.equal(await p.locator('#draft').inputValue(), 'Wait')
  await click('applyBtn')
  await ask('Fail')
  await p
    .locator('#sendErr')
    .getByText(/unavailable/)
    .waitFor()
  assert.equal(await p.locator('#draft').inputValue(), 'Fail')
  assert.equal(await p.locator('.msg.assistant').count(), 1)
  await click('chat-c2')
  await ask('What is the decision?')
  await p.locator('.msg.assistant').waitFor()
  assert.doesNotMatch(JSON.stringify(bodies.at(-1)), /PRIVATE/)
  assert.match(bodies.at(-1).context, /No winner/)
  assert.deepEqual(bodies.at(-1).history, [])
  await p.reload()
  assert.match(await p.locator('#log').innerText(), /On-device · simulated adapter/i)
  await ask('Compare venues')
  await p.locator('#wdBtn').waitFor()
  await click('wdBtn')
  const count = bodies.length
  await ask('Compare venues after withdrawal')
  assert.match(await p.locator('#sendErr').innerText(), /withdrawn/)
  await p.reload()
  assert.equal(await p.locator('#draft').inputValue(), 'Compare venues after withdrawal')
  assert.equal(bodies.length, count)
  assert.deepEqual(errors, [])
  await p.close()
  console.log(engine, 'simulated on-device request passed')
}
// What the inspector shows is what leaves the page, in every mode and across projects.
async function continuity(width, height) {
  const bodies = []
  const { page: p, errors } = await open(width, height, 'reduce', async (route) => {
    bodies.push(route.request().postDataJSON())
    await route.fulfill({ json: { answer: 'ANSWER-' + bodies.length, model: 'simulated adapter' } })
  })
  const click = (id) => p.locator('#' + id).click()
  const text = (id) => p.locator('#' + id).innerText()
  const ask = async (q) => {
    const n = await p.locator('.msg.assistant').count()
    await p.locator('#draft').fill(q)
    await click('sendBtn')
    await p.locator('.msg.assistant').nth(n).waitFor()
    return bodies.at(-1)
  }
  const notebook = async () => {
    if (width < 1200) await click('leftBtn')
  }
  assert.match(await text('setup'), /recent turns from the same chat/)
  await click('pcreate')
  assert.match(await text('memoryNote'), /No earlier turns/)
  assert.deepEqual((await ask('First question')).history, [])
  await p.locator('#draft').fill('And that one?')
  assert.match(await text('memoryNote'), /1 earlier turn from this chat/)
  await p.locator('#inputs summary').click()
  const shown = await text('inputList')
  if (output) await p.screenshot({ path: output + '/' + engine + '-' + width + '-inputs.png' })
  await p.evaluate(axe)
  const issues = await p.evaluate(async () => (await window.axe.run(document)).violations)
  assert.deepEqual(issues.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id), [])
  const sent = await ask('And that one?')
  assert.deepEqual(sent.history, [{ question: 'First question', answer: 'ANSWER-1' }])
  for (const part of [sent.context, ...Object.values(sent.history[0])]) assert.ok(shown.includes(part), part)
  assert.match(await text('log'), /used 1 earlier turn/i)

  await click('memoryBtn')
  assert.equal(await p.evaluate(() => document.activeElement.id), 'memoryBtn')
  assert.deepEqual((await ask('PRIVATE ASIDE')).history, [])
  await p.reload()
  assert.match(await text('memoryNote'), /^No history/)
  await click('memoryBtn')
  assert.doesNotMatch(JSON.stringify(await ask('Back again')), /ASIDE|ANSWER-3/)
  await p.locator('#inputs summary').click()
  await p.locator('[id^=omit-]').first().click()
  assert.doesNotMatch(JSON.stringify(await ask('Once more')), /First question/)

  await notebook()
  await click('chat-c2')
  assert.deepEqual((await ask('What did I ask?')).history, [])

  await notebook()
  await click('newProject')
  await p.locator('#pname').fill('Second project')
  await click('pcreate')
  assert.match(p.url(), /#p2$/)
  const other = await ask('What did we decide?')
  assert.deepEqual(other.history, [])
  assert.match(other.context, /No accepted decision/)
  await p.reload()
  assert.match(await text('title'), /Second project/)
  await notebook()
  await click('project-1')
  assert.match(await text('title'), /Autumn/)
  assert.match(await text('log'), /What did I ask/)
  assert.doesNotMatch(await text('log'), /What did we decide/)
  await p.goBack()
  assert.match(await text('title'), /Second project/)
  await click('resetBtn')
  await p.locator('[value=reset]').click()
  await p.locator('#pname').waitFor()
  await click('project-1')
  assert.match(await text('title'), /Autumn/)

  // A chat stored by the earlier version stays without history until the person changes it.
  await p.evaluate((k) => {
    const saved = JSON.parse(localStorage.getItem(k))
    delete saved.log
    for (const c of saved.chats) {
      delete c.memory
      for (const m of c.msgs) delete m.solo
    }
    localStorage.setItem(k, JSON.stringify(saved))
  }, key)
  await p.reload()
  assert.match(await text('memoryNote'), /started without history/)
  assert.deepEqual((await ask('Old chat')).history, [])
  assert.match(await text('memoryBtn'), /Include 2 earlier turns/)
  await click('memoryBtn')
  assert.equal((await ask('Now with history')).history.length, 2)
  assert.deepEqual(
    await p.evaluate(() => [document.documentElement, ...document.querySelectorAll('#center,#log,#inputList')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.id)),
    [],
  )
  assert.deepEqual(errors, [])
  await p.close()
  console.log(engine, width, 'conversation continuity passed')
}
try {
  for (const [width, height] of [
    [1440, 900],
    [360, 740],
    [960, 800],
    [959, 800],
    [320, 640],
    [720, 450],
  ]) {
    await journey(width, height, width === 1440 || width === 959 ? 'no-preference' : 'reduce')
  }
  console.log(engine, browser.version())
  await recovery()
  await transport()
  for (const [width, height] of [
    [1440, 900],
    [960, 800],
    [375, 740],
  ])
    await continuity(width, height)
} finally {
  await browser.close()
}

// Interaction, feedback, layout and axe checks for Instrument Studio 02.
// Serve public/ first (node serve.cjs), then run node check.cjs. CHROMIUM may point to a local executable.
const { chromium } = require('playwright'), assert = require('node:assert/strict')
const BASE = process.env.URL_STUDIO || 'http://localhost:8787/'
const LANGS = ['Basic', 'Teenage', 'Apple'], COMPS = ['Conversation', 'Comparison', 'Tasks']
const results = []
async function test(name, fn) {
  try { await fn(); results.push(['ok', name]); console.log('ok   ', name) }
  catch (e) { results.push(['FAIL', name]); console.log('FAIL ', name, '\n     ', e.message.split('\n').slice(0, 80).join('\n      ')) }
}
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
  const fresh = async (opts = {}) => {
    const ctx = await browser.newContext({ permissions: ['clipboard-write', 'clipboard-read'], bypassCSP: !!opts.axe, viewport: { width: 1440, height: 900 }, ...opts.ctx })
    if (opts.init) await ctx.addInitScript(opts.init)
    const page = await ctx.newPage(); page.setDefaultTimeout(3500)
    page.errors = []; page.on('pageerror', e => page.errors.push(e.message)); page.on('console', m => m.type() === 'error' && page.errors.push(m.text()))
    page.on('dialog', d => d.accept())
    return page
  }
  const go = (page, hash) => page.goto(BASE + '#' + hash)
  const card = id => `[data-control="tasks/${id}/card"]`

  await test('Teenage Kanban move reopens in Basic checklist', async () => {
    const page = await fresh()
    await go(page, 'Teenage/Tasks/specimen?rep=kanban&place=full')
    await page.locator(card('task-quote')).focus()
    await page.keyboard.press('ArrowRight')
    assert.match(await page.locator('[data-lane="doing"]').innerText(), /Request a quote/)
    assert.equal(await page.locator(card('task-quote')).evaluate(e => e === document.activeElement), true, 'focus follows the moved card')
    await page.locator('a', { hasText: 'Basic' }).first().click()
    await page.locator('a', { hasText: 'checklist' }).first().click()
    assert.match(page.url(), /#Basic\/Tasks\/specimen\?rep=checklist/)
    assert.equal(await page.getAttribute('[data-control="tasks/task-quote/check"]', 'aria-checked'), 'mixed')
    await page.click('[data-control="tasks/task-quote/check"]')
    await go(page, 'Apple/Tasks/specimen?rep=kanban&place=full')
    assert.match(await page.locator('[data-lane="done"]').innerText(), /Request a quote/)
    assert.deepEqual(page.errors, [])
  })

  await test('Comparison loop: weight, why, save, undo, language switch', async () => {
    const page = await fresh()
    await go(page, 'Basic/Comparison')
    const slider = page.locator('[data-control="comparison/weight"]')
    await slider.focus(); await page.keyboard.press('End')
    assert.equal(await slider.getAttribute('aria-valuenow'), '5')
    assert.match(await page.locator('#projection').innerText(), /×1 → ×5/)
    await page.fill('#composer', 'why did that change?'); await page.click('#send')
    const last = () => page.locator('#transcript li[data-role=assistant]').last().innerText()
    assert.match(await last(), /Depot.*Hall/s)
    assert.match(await last(), /79/)
    await page.click('[data-control="comparison/save"]')
    assert.match(await page.locator('#decision').innerText(), /Hall.*79.*×5/s)
    await page.locator('a', { hasText: 'Apple' }).first().click()
    assert.match(await page.locator('#decision').innerText(), /Hall/)
    await page.locator('[data-control="comparison/weight"]').first().focus(); await page.keyboard.press('Home')
    assert.match(await page.locator('#projection').innerText(), /×5 → ×1/)
    assert.match(await page.locator('#decision').innerText(), /Hall.*×5/s, 'weight edit leaves decision snapshot intact')
    await page.click('[data-control="comparison/undo"]')
    assert.equal(await page.locator('[data-control="comparison/weight"]').first().getAttribute('aria-valuenow'), '5')
    await page.fill('#composer', 'please book the hall for us'); await page.click('#send')
    assert.match(await last(), /did not guess|only understands|can't|cannot|won't/i)
    assert.deepEqual(page.errors, [])
  })

  await test('Drafts, decision source link and task IDs survive view changes', async () => {
    const page = await fresh()
    await go(page, 'Teenage/Comparison')
    await page.fill('#composer', 'Half-written thought')
    await page.locator('a', { hasText: 'Apple' }).first().click()
    assert.equal(await page.inputValue('#composer'), 'Half-written thought')
    await go(page, 'Basic/Tasks/specimen?rep=list')
    await page.selectOption('[data-control="tasks/task-train/status"]', 'done')
    await go(page, 'Teenage/Tasks/specimen?rep=list')
    assert.equal(await page.getAttribute('[data-control="tasks/task-train/status"] [aria-checked=true]', 'data-status'), 'done')
    await go(page, 'Basic/Tasks')
    await page.locator('#established a', { hasText: 'turn-02' }).first().click()
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.turn), 'turn-02')
    assert.equal(await page.inputValue('#composer'), 'Half-written thought')
  })

  await test('Keyboard: Teenage register, Apple menu and Apple lift', async () => {
    const page = await fresh()
    await go(page, 'Teenage/Tasks/specimen?rep=list')
    await page.locator('[data-control="tasks/task-quote/status"] [aria-checked=true]').focus()
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.status), 'doing')
    await go(page, 'Apple/Tasks/specimen?rep=list')
    const trigger = page.locator('[data-control="tasks/task-soundcheck/status"]')
    await trigger.focus(); await page.keyboard.press('Enter')
    assert.equal(await page.getAttribute('[role=menu]', 'aria-label'), 'Status for Confirm soundcheck')
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter')
    assert.match(await trigger.innerText(), /Doing/)
    assert.equal(await trigger.evaluate(e => e === document.activeElement), true, 'focus returns to the trigger')
    await trigger.focus(); await page.keyboard.press('Enter'); await page.keyboard.press('Escape')
    assert.equal(await page.locator('[role=menu]').count(), 0)
    await go(page, 'Apple/Tasks/specimen?rep=kanban')
    await page.locator(card('task-soundcheck')).focus()
    await page.keyboard.press('Space'); await page.keyboard.press('ArrowRight')
    assert.match(await page.locator('#announce').innerText(), /Done/)
    await page.keyboard.press('Escape')
    assert.match(await page.locator('[data-lane="doing"]').innerText(), /Confirm soundcheck/, 'Escape cancels a lift')
    await page.keyboard.press('Space'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Space')
    assert.match(await page.locator('[data-lane="done"]').innerText(), /Confirm soundcheck/)
    await page.locator(card('task-quote')).focus(); await page.keyboard.press('Space'); await page.keyboard.press('ArrowRight')
    await page.locator('#composer, #note-conversation').first().focus()
    assert.match(await page.locator('[data-lane="doing"]').innerText(), /Request a quote/, 'leaving a lifted card cancels the move')
  })

  await test('Apple sheet opens from the reply and returns focus', async () => {
    const page = await fresh()
    await go(page, 'Apple/Comparison')
    const open = page.locator('[data-control="comparison/inline-open"]').first()
    await open.click()
    await page.keyboard.press('Escape')
    assert.equal(await open.evaluate(e => e === document.activeElement), true)
    await page.setViewportSize({ width: 390, height: 844 })
    await open.click()
    assert.equal(await page.getAttribute('#sheet', 'aria-modal'), 'true')
    await page.click('#sheet-close')
    assert.equal(await open.evaluate(e => e === document.activeElement), true)
    await open.click()
    assert.equal(await page.evaluate(() => document.querySelector('.chrome').inert && document.querySelector('.notes').closest('[inert]') !== null), true, 'background inert behind phone sheet')
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, 'Apple/Tasks')
    await page.locator('[data-control="comparison/inline-open"]').first().click()
    await page.waitForFunction(() => document.getElementById('sheet'))
    assert.match(page.url(), /Apple\/Comparison\/surround/)
  })

  await test('Feedback: isolation, multiline, second observation, control refs, deep link, clipboard denial', async () => {
    const page = await fresh()
    await go(page, 'Teenage/Tasks/specimen?rep=kanban')
    await page.locator(card('task-quote')).focus()
    await page.fill('#note-component', 'Lane header too tight\nsecond line')
    await page.fill('#note-conversation', 'Chat note')
    assert.match(await page.locator('[data-note-meta=component]').innerText(), /tasks\/task-quote\/card/)
    await page.locator(card('task-quote')).focus(); await page.keyboard.press('ArrowRight')
    await page.click('[data-new-observation=component]')
    assert.equal(await page.inputValue('#note-component'), '')
    await page.fill('#note-component', 'After the move it reads better')
    await page.locator('a', { hasText: 'Apple' }).first().click()
    assert.equal(await page.inputValue('#note-component'), '', 'notes are isolated per language')
    await page.locator('a', { hasText: 'Teenage' }).first().click()
    assert.equal(await page.inputValue('#note-component'), 'After the move it reads better')
    await page.click('#copy')
    const packet = await page.evaluate(() => navigator.clipboard.readText())
    assert.match(packet, /\[Teenage\/Tasks\/kanban\/full\/specimen\/Tasks#1 @tasks\/task-quote\/card\]/)
    assert.match(packet, /> Lane header too tight\n> second line/)
    assert.match(packet, /Tasks#2/)
    assert.match(packet, /"task-quote":"todo"/)
    assert.match(packet, /"task-quote":"doing"/)
    assert.match(packet, /Conversation#1/)
    const link = packet.match(/(http\S+control=tasks%2Ftask-quote%2Fcard)/)[1]
    const page2 = await fresh(); await page2.goto(link)
    assert.equal(await page2.evaluate(() => document.activeElement?.dataset.control), 'tasks/task-quote/card')
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) } }))
    await page.click('#copy')
    assert.equal(await page.inputValue('#packet'), packet)
    await page.click('#close')
    await page.reload()
    assert.equal(await page.inputValue('#note-component'), 'After the move it reads better', 'notes persist')
    assert.deepEqual(page.errors, [])
  })

  await test('No storage: notes stay in the tab and say so', async () => {
    const page = await fresh({ init: () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked') } }) } })
    await go(page, 'Basic/Comparison')
    await page.fill('#note-conversation', 'Tab only note')
    assert.match(await page.innerText('#status'), /Tab only/)
    await page.click('#copy')
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Tab only note/)
    assert.deepEqual(page.errors, [])
  })

  await test('Legacy 01.1 notes and deep links survive the upgrade', async () => {
    const page = await fresh({ init: () => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem('blackboard.studio.01.1', JSON.stringify({ 'Teenage/Tasks/Tasks': { comment: 'Old note', weight: 2, choice: '', progress: ['Done', 'To do', 'To do'], viewport: '390×844' } })) } } })
    await go(page, 'Teenage/Tasks')
    assert.match(await page.locator('#app').getAttribute('data-route'), /Teenage\/Tasks\/surround/)
    assert.equal(await page.inputValue('#note-component'), 'Old note')
    await page.click('#copy')
    const packet = await page.evaluate(() => navigator.clipboard.readText())
    assert.match(packet, /legacy 01\.1 Teenage\/Tasks\/Tasks/)
    assert.equal(await page.evaluate(() => localStorage.getItem('blackboard.studio.01.1')) !== null, true, 'old notes kept')
  })

  await test('Index lists nine working cells and explicit unsupported combinations', async () => {
    const page = await fresh()
    await page.goto(BASE)
    assert.equal(await page.locator('[data-cell]').count(), 9)
    for (const l of LANGS) for (const c of COMPS) {
      await page.goto(BASE)
      await page.locator(`[data-cell="${l}/${c}"] a`, { hasText: 'Specimen' }).click()
      await page.waitForFunction(() => document.getElementById('app').dataset.route !== 'index')
      assert.match(await page.locator('#app').getAttribute('data-route'), new RegExp(`${l}/${c}/specimen`))
      await page.locator('a', { hasText: 'Open in surround' }).click()
      await page.waitForFunction(() => /surround/.test(document.getElementById('app').dataset.route))
      assert.match(await page.locator('#app').getAttribute('data-route'), new RegExp(`${l}/${c}/surround`))
    }
    await go(page, 'Teenage/Tasks/specimen?rep=kanban&place=inline')
    assert.match(await page.locator('.unsupported').innerText(), /Unsupported/)
    await go(page, 'Basic/Conversation/specimen?place=inline')
    assert.match(await page.locator('.unsupported').innerText(), /Unsupported/)
    assert.deepEqual(page.errors, [])
  })

  await test('Layout and axe: 9 cells × specimen and surround × 390 and 1440', async () => {
    const page = await fresh({ axe: true })
    await page.goto(BASE)
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
    const failures = []
    const audit = async label => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      if (overflow > 0) failures.push(label + ' overflows by ' + overflow)
      const v = await page.evaluate(async () => (await axe.run()).violations.map(v => v.id + ' ' + v.nodes.length + ' ' + v.nodes.slice(0, 2).map(n => n.target + (n.any[0]?.message ? ' — ' + n.any[0].message : '')).join(' ; ')))
      if (v.length) failures.push(label + ' ' + v.join(' | '))
    }
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: width < 800 ? 844 : 900 })
      await page.evaluate(() => { location.hash = '' }); await audit('index ' + width)
      for (const l of LANGS) for (const c of COMPS) for (const stage of ['specimen', 'surround']) {
        const reps = c === 'Tasks' && stage === 'specimen' ? ['list', 'checklist', 'kanban'] : ['']
        for (const rep of reps) {
          await page.evaluate(h => { location.hash = h }, `${l}/${c}/${stage}${rep ? '?rep=' + rep : ''}`)
          await page.waitForTimeout(30)
          await audit(`${l}/${c}/${stage}/${rep} ${width}`)
        }
      }
    }
    assert.deepEqual(failures, [])
    assert.deepEqual(page.errors, [])
  })

  await browser.close()
  const failed = results.filter(r => r[0] !== 'ok').length
  console.log(failed ? failed + ' failed' : 'All interactions passed')
  process.exitCode = failed ? 1 : 0
})()

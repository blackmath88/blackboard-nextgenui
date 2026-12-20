#!/usr/bin/env node
/**
 * Motion evidence without a video encoder.
 *
 * Records real rendered frames through the Chrome DevTools screencast
 * (Page.startScreencast) while scripted interactions run, keeps a frame every
 * ≥ 50 ms, and writes a self-contained flipbook (index.html) that replays the
 * frames at their recorded timing. Static screenshots cannot show transitions;
 * this can, frame-accurately.
 *
 * Usage (dev server running):  LABEL=after-premium node scripts/studio-motion.mjs [baseUrl]
 * Output: docs/build/evidence/<label>-motion/<scene>/frame-NNNN.jpg + index.html
 */
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const base = process.argv[2] ?? 'http://127.0.0.1:4330/studio.html'
const label = process.env.LABEL ?? 'motion'
const out = resolve(import.meta.dirname, '../../../docs/build/evidence', `${label}-motion`)
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })

const browser = await chromium.launch(process.env.PW_EXECUTABLE ? { executablePath: process.env.PW_EXECUTABLE, headless: true } : { channel: process.env.PW_CHANNEL ?? 'chrome', headless: true })
const scenes = []

const record = async (name, title, size, scheme, script) => {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1, colorScheme: scheme, locale: 'de-CH' })
  const page = await context.newPage()
  await page.goto(base)
  await page.locator('.starter').first().waitFor()
  const dir = join(out, name)
  mkdirSync(dir, { recursive: true })
  const frames = []
  let last = -Infinity
  let t0 = null
  const cdp = await context.newCDPSession(page)
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined)
    const ms = metadata.timestamp * 1000
    if (t0 === null) t0 = ms
    if (ms - last < 60) return
    last = ms
    const file = `frame-${String(frames.length + 1).padStart(4, '0')}.jpg`
    writeFileSync(join(dir, file), Buffer.from(data, 'base64'))
    frames.push({ file, t: Math.round(ms - t0) })
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 50, maxWidth: size.width > 1000 ? 1000 : size.width, maxHeight: 1000, everyNthFrame: 1 })
  await page.waitForTimeout(300)
  await script(page)
  await page.waitForTimeout(400)
  await cdp.send('Page.stopScreencast')
  await context.close()
  scenes.push({ name, title, frames, width: size.width })
  console.log(`${name}: ${frames.length} frames over ${frames.at(-1)?.t ?? 0} ms`)
}

const settle = async (page) => { await page.waitForTimeout(250); await page.waitForFunction(() => !document.querySelector('.msg.live'), null, { timeout: 20000 }) }

await record('01-stream-and-arrival', 'Antwort streamt, Blackboard entsteht (1440 px)', { width: 1440, height: 900 }, 'light', async (page) => {
  await page.locator('.starter', { hasText: 'Architektur erkunden' }).click()
  await settle(page)
  await page.waitForTimeout(700)
})

await record('02-selection-and-correspondence', 'Auswahl, Hover-Verknüpfung, Diagramm-Details (1440 px)', { width: 1440, height: 900 }, 'light', async (page) => {
  await page.locator('.starter', { hasText: 'Architektur erkunden' }).click()
  await settle(page)
  await page.locator('.msg.assistant .ref', { hasText: 'Ereignisprotokoll' }).first().hover()
  await page.waitForTimeout(600)
  await page.locator('.msg.assistant .ref', { hasText: 'CRDT' }).first().hover()
  await page.waitForTimeout(600)
  await page.locator('.record', { hasText: 'Gemeinsames Dokument' }).click()
  await page.waitForTimeout(500)
  await page.getByRole('tab', { name: 'Systemlandkarte' }).click()
  await page.waitForTimeout(500)
  await page.locator('g.dnode', { hasText: 'Artefakt-Brücke' }).click()
  await page.waitForTimeout(900)
})

await record('03-live-recalculation', 'Annahme ziehen: Zahlen, Balken und Hinweise rechnen lokal mit (1440 px)', { width: 1440, height: 900 }, 'light', async (page) => {
  await page.locator('.starter', { hasText: 'Budget planen' }).click()
  await settle(page)
  const slider = page.getByRole('slider', { name: 'Entwicklung' })
  for (const v of [225000, 240000, 255000, 270000, 285000, 300000, 320000]) { await slider.fill(String(v)); await page.waitForTimeout(140) }
  await page.waitForTimeout(900)
})

await record('03b-revision-transition', 'Karte verschieben, Plan neu bewerten: neue Fassung mit markierten Änderungen (1440 px)', { width: 1440, height: 900 }, 'light', async (page) => {
  await page.locator('.starter', { hasText: 'Architektur erkunden' }).click()
  await settle(page)
  await page.getByLabel('Nachricht').fill('Mach daraus einen Umsetzungsplan.')
  await page.getByLabel('Nachricht').press('Enter')
  await settle(page)
  await page.waitForTimeout(300)
  await page.getByRole('button', { name: 'Artefakt-Brücke härten nach In Arbeit' }).click()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Plan neu bewerten' }).click()
  await settle(page)
  await page.waitForTimeout(2200)
})

await record('04-phone-switch', 'Telefon: Chat und Blackboard wechseln, Auswahl-Leiste (390 px)', { width: 390, height: 844 }, 'light', async (page) => {
  await page.locator('.starter', { hasText: 'Architektur erkunden' }).click()
  await settle(page)
  await page.waitForTimeout(400)
  await page.getByRole('tab', { name: /^Blackboard/ }).click()
  await page.waitForTimeout(600)
  await page.locator('.board .record').first().click()
  await page.waitForTimeout(700)
  await page.getByRole('button', { name: 'Fragen' }).click()
  await page.waitForTimeout(700)
})

await record('05-dark-stop-retry', 'Dunkel: Anhalten mit Esc, neu generieren (1440 px)', { width: 1440, height: 900 }, 'dark', async (page) => {
  await page.locator('.starter', { hasText: 'Forschung verdichten' }).click()
  await page.waitForTimeout(1300)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(700)
  await page.getByRole('button', { name: 'Neu generieren' }).click()
  await settle(page)
  await page.waitForTimeout(800)
})

await browser.close()

const html = `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Blackboard · Bewegungsaufnahmen</title>
<style>
  body { margin: 0; font: 14px/1.5 -apple-system, BlinkMacSystemFont, system-ui, sans-serif; background: #f4f4f3; color: #1b1b1d; }
  main { max-width: 1180px; margin: 0 auto; padding: 32px 20px 64px; }
  h1 { font-size: 20px; margin: 0 0 6px; } p { color: #555; margin: 0 0 24px; }
  section { background: #fff; border-radius: 14px; padding: 16px; margin-bottom: 24px; box-shadow: 0 1px 2px rgba(0,0,0,.06); }
  h2 { font-size: 15px; margin: 0 0 10px; }
  .stage { display: flex; justify-content: center; background: #e9e9e7; border-radius: 10px; overflow: hidden; }
  img { display: block; max-width: 100%; height: auto; }
  .bar { display: flex; gap: 10px; align-items: center; margin-top: 10px; font-size: 12.5px; color: #555; }
  button { font: inherit; padding: 4px 12px; border-radius: 999px; border: 1px solid #ccc; background: #fff; cursor: pointer; }
  input[type=range] { flex: 1; }
</style></head><body><main>
<h1>Bewegungsaufnahmen</h1>
<p>Echte gerenderte Frames aus Chrome (DevTools-Screencast), im aufgezeichneten Takt abgespielt. Keine Videokodierung, keine Nachbearbeitung.</p>
<div id="scenes"></div>
</main>
<script>
const scenes = ${JSON.stringify(scenes)};
const root = document.getElementById('scenes');
for (const s of scenes) {
  const sec = document.createElement('section');
  sec.innerHTML = '<h2></h2><div class="stage"><img alt=""></div><div class="bar"><button>Abspielen</button><input type="range" min="0" value="0"><span class="t"></span></div>';
  sec.querySelector('h2').textContent = s.title + ' · ' + s.frames.length + ' Frames';
  const img = sec.querySelector('img'), btn = sec.querySelector('button'), range = sec.querySelector('input'), t = sec.querySelector('.t');
  img.alt = s.title; img.style.width = Math.min(s.width, 1100) + 'px';
  range.max = String(s.frames.length - 1);
  const show = (i) => { img.src = s.name + '/' + s.frames[i].file; range.value = String(i); t.textContent = (s.frames[i].t / 1000).toFixed(2) + ' s'; };
  let timer = null;
  const play = (i = 0) => {
    clearTimeout(timer); show(i);
    if (i + 1 < s.frames.length) timer = setTimeout(() => play(i + 1), s.frames[i + 1].t - s.frames[i].t);
    else btn.textContent = 'Nochmal';
  };
  btn.onclick = () => { btn.textContent = 'Abspielen'; play(0); };
  range.oninput = () => { clearTimeout(timer); show(Number(range.value)); };
  show(0);
  root.appendChild(sec);
}
</script></body></html>`
writeFileSync(join(out, 'index.html'), html)
console.log(`→ ${join(out, 'index.html')}`)

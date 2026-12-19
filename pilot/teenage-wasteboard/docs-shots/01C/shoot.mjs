// The open journey, shot at a viewport (and optionally recorded). Usage: node open-shoot.mjs <outdir> <width> <height> [video]
// Env: PLAYWRIGHT (module path, default 'playwright'), CHROME (browser binary, optional), AXE (path to axe.min.js).
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright')
import { readFileSync } from 'node:fs'
const [out, W, H, video] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), process.argv[5] === 'video']
const base = 'http://127.0.0.1:4342/'
const browser = await chromium.launch({ executablePath: process.env.CHROME })
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: video ? 1 : 2, ...(video ? { recordVideo: { dir: out, size: { width: W, height: H } } } : {}) })
const p = await ctx.newPage()
const errors = []
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
p.on('pageerror', (e) => errors.push(String(e)))
const tag = `${W}`
let n = 0
const shot = async (name, full = false) => { if (!video) await p.screenshot({ path: `${out}/${tag}-${String(++n).padStart(2, '0')}-${name}.png`, fullPage: full }) ; else await p.waitForTimeout(900) }
const box = () => p.getByRole('textbox', { name: 'Question' })
const ask = async (q) => {
  if (video) { await box().click(); await box().pressSequentially(q, { delay: 18 }) } else await box().fill(q)
  await box().press('Enter')
  await p.waitForTimeout(450)
}
await p.goto(base); await p.evaluate(() => localStorage.clear()); await p.reload()
await p.waitForSelector('.cv-ready')
await shot('empty')
await ask('We have three places for a neighbourhood concert. Can we talk it through?')
await shot('asks-which')
await ask('The Old Mill, Harbour Hall and the Park Stage.')
await ask('The last train matters more than price.')
await shot('comparison-emerges')
const rate = async (o, c, v) => { await p.getByRole('group', { name: new RegExp(`^${o}, ${c}:`) }).getByRole('button', { name: `${v} of 5` }).click(); if (video) await p.waitForTimeout(160) }
for (const [o, lt, pr] of [['Old Mill', 2, 5], ['Harbour Hall', 5, 2], ['Park Stage', 3, 4]]) { await rate(o, 'LAST TRAIN', lt); await rate(o, 'PRICE', pr) }
await ask('ok, that is how I see them')
await shot('rated')
await p.getByRole('slider', { name: 'Weight for LAST TRAIN' }).fill('3')
await p.waitForTimeout(500)
await shot('weight-moved-by-hand')
await ask('Why did that one move up?')
await shot('why-answer')
await p.getByRole('slider', { name: 'Weight for PRICE' }).fill('3')
await p.waitForTimeout(300)
await ask('And now why did it change?')
await shot('second-change-answer')
await ask("Let's just talk for a moment.")
await shot('instruments-recede')
await ask('Bring back the comparison.')
await shot('comparison-returns')
if (!video) await shot('full-page', true)
const axe = readFileSync(process.env.AXE, 'utf8')
await p.addScriptTag({ content: axe })
const res = await p.evaluate(async () => { const r = await window.axe.run(document, { resultTypes: ['violations'] }); return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, sample: v.nodes[0]?.target })) })
console.log(JSON.stringify({ width: W, errors, axe: res }, null, 1))
await ctx.close(); await browser.close()

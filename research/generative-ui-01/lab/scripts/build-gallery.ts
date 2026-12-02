/**
 * Static specimen gallery. Renders every specimen with the real renderer
 * (inert builder: no handlers) and serialises the virtual DOM to HTML.
 * Node only — no browser was launched to produce or check it.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { inertHtml } from 'foldkit/html'
import type { HtmlBuilder } from 'foldkit/html'

import { initialState } from '../src/compose/state.js'
import { validateSurface } from '../src/compose/validate.js'
import { toStream } from '../src/compose/stream.js'
import { factsDigest } from '../src/facts/digest.js'
import { facts } from '../src/facts/fixture.js'
import { renderSurface, type Effect } from '../src/render/render.js'
import { adversarial } from '../src/specimens/adversarial.js'
import { specimens } from '../src/specimens/library.js'

const h = inertHtml as unknown as HtmlBuilder<{ node: string; effect: Effect }>
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const voids = new Set(['input', 'hr', 'br', 'img'])

type V = { sel?: string; text?: string; data?: { attrs?: Record<string, unknown>; props?: Record<string, unknown>; class?: Record<string, boolean>; style?: Record<string, string> }; children?: V[] } | null
const html = (v: V): string => {
  if (!v) return ''
  if (v.sel === undefined) return esc(v.text ?? '')
  const d = v.data ?? {}
  const attrs: string[] = []
  const cls = Object.entries(d.class ?? {}).filter(([, on]) => on).map(([k]) => k).join(' ')
  if (cls) attrs.push(`class="${esc(cls)}"`)
  const style = Object.entries(d.style ?? {}).map(([k, val]) => `${k}:${val}`).join(';')
  if (style) attrs.push(`style="${esc(style)}"`)
  for (const [k, val] of Object.entries({ ...d.attrs, ...d.props })) {
    if (val === false || val === undefined || val === null) continue
    attrs.push(val === true ? k : `${k}="${esc(String(val))}"`)
  }
  const open = `<${v.sel}${attrs.length ? ' ' + attrs.join(' ') : ''}>`
  return voids.has(v.sel) ? open : `${open}${(v.children ?? []).map(html).join('')}</${v.sel}>`
}

const css = readFileSync(new URL('../src/lab/lab.css', import.meta.url), 'utf8')
const sections = specimens.map((s) => {
  const verdict = validateSurface(s.surface, { facts })
  if (!verdict.ok) throw new Error(`${s.id}: ${verdict.issues.map((i) => i.message).join('; ')}`)
  const surface = verdict.surface
  const body = html(renderSurface(h, surface, { facts, state: initialState(surface), emit: (node, effect) => ({ node, effect }) }) as V)
  const types = [...new Set(surface.nodes.map((n) => n.type))].join(', ')
  return `<section class="g-spec" id="${esc(s.id)}">
<header class="stage-head"><p class="note">${esc(s.family)} · ${esc(s.id)} · ${s.origin === 'scripted' ? 'geschrieben, nicht generiert' : ''}</p>
<p class="request"><span class="who">Anfrage</span><q>${esc(s.request)}</q></p><p class="brief">${esc(s.brief)}</p>
<p class="note">${surface.nodes.length} Knoten · ${esc(types)} · ${toStream(surface).length} Zeichen JSONL · Fakten <code>${esc(factsDigest)}</code></p></header>
<div class="surface"><header class="surface-head"><div><h2>${esc(surface.title)}</h2>${surface.purpose ? `<p class="purpose">${esc(surface.purpose)}</p>` : ''}</div><span class="provenance">Fassung 1</span></header>${body}</div></section>`
})
const refused = adversarial.map((a) => {
  const v = a.input === null ? null : validateSurface(a.input, { facts })
  const c = a.containment
  const how = c.by === 'validator' ? `Prüfung: <code>${c.stage}/${c.rule}</code>` : c.by === 'stream' ? 'Strom-Abschluss' : `Laufzeit: ${esc(c.note)}`
  return `<tr><td><strong>${esc(a.name)}</strong><br><span class="note">${esc(a.threat)}</span></td><td>${how}</td><td>${esc(v?.issues[0]?.message ?? (a.stream ? 'siehe Test' : ''))}</td></tr>`
})
const nav = specimens.map((s) => `<a href="#${esc(s.id)}">${esc(s.name)}</a>`).join('')
const page = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Generative UI Lab 01 · Exemplare</title><style>${css}
body{overflow:auto}.g{display:grid;grid-template-columns:220px 1fr;min-height:100vh}.g nav{position:sticky;top:0;height:100vh;overflow:auto;background:var(--rail);border-right:1px solid var(--line);padding:16px 10px;display:flex;flex-direction:column;gap:2px}
.g nav a{color:var(--fg-2);text-decoration:none;font-size:13px;padding:4px 8px;border-radius:6px}.g nav a:hover{background:var(--hover)}.g main{padding:32px 40px;background:var(--canvas)}
.g-spec{margin:0 0 72px}.g-intro{max-width:52rem;margin-bottom:48px}.g-intro h1{font:600 24px/1.3 var(--display)}
.g-refused{border-collapse:collapse;font-size:13px;max-width:72rem}.g-refused td{border-bottom:1px solid var(--line);padding:8px 16px 8px 0;vertical-align:top}</style></head>
<body><div class="g"><nav><strong style="padding:4px 8px">Exemplare</strong>${nav}<a href="#refused">Abgewiesen (${adversarial.length})</a></nav><main>
<div class="g-intro"><h1>Generative UI Lab 01 — Exemplare</h1>
<p>${specimens.length} Kompositionen aus ${new Set(specimens.flatMap((s) => (validateSurface(s.surface, { facts }) as unknown as { surface: { nodes: Array<{ type: string }> } }).surface.nodes.map((n) => n.type))).size} Bausteinen, alle über dasselbe synthetische Faktendokument <code>${esc(factsDigest)}</code>. Jede wurde von Hand geschrieben, als JSONL-Strom serialisiert und durchläuft dieselbe Prüfung wie Modellausgabe. Diese Seite ist statisch: Sie zeigt den Ausgangszustand jeder Komposition. Die Wechselwirkungen laufen in der Foldkit-Anwendung (<code>npm run build</code>, dann <code>dist/</code>).</p>
<p class="note">Erzeugt in Node mit dem Renderer der Anwendung. Es wurde kein Browser gestartet; die Darstellung ist ungeprüft im Browser.</p></div>
${sections.join('\n')}
<section id="refused"><h2 class="c-heading l1">Abgewiesen</h2><p class="brief">Synthetische Angriffe und wo sie aufgehalten werden.</p><table class="g-refused"><tbody>${refused.join('')}</tbody></table></section>
</main></div></body></html>`
writeFileSync(new URL('../../gallery/index.html', import.meta.url), page)
console.log(`gallery: ${specimens.length} specimens, ${adversarial.length} refused, ${page.length} bytes`)

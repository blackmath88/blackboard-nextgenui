/**
 * Generated HTML artifacts and their bridge.
 *
 * Boundary, stated once:
 * - The artifact renders in `<iframe sandbox="allow-scripts">` from `srcdoc`.
 *   Without `allow-same-origin` it runs in an opaque origin: no access to the
 *   host DOM, cookies, localStorage or IndexedDB; no top navigation, popups or
 *   forms.
 * - A CSP meta tag (MCP Apps' default policy) forbids every network request,
 *   nested frame, plugin and base-URI change.
 * - The host accepts a message only when `event.source` is the contentWindow of
 *   the iframe carrying that artifact id (origin is "null" and cannot be used).
 *   The payload is decoded with a schema, bounded in size, and its event name
 *   must be in the artifact's own `allowedEvents`.
 * - The host sends the artifact only the data it was generated with.
 *
 * Wire format follows MCP Apps' JSON-RPC 2.0 naming where it fits.
 */

import { Schema } from 'effect'
import type { Representation } from './spec.js'

export const ArtifactCsp =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; media-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"

export const MaxArtifactMessage = 2048

const Scalar = Schema.Union([Schema.String, Schema.Number, Schema.Boolean])

export const ArtifactRpc = Schema.Union([
  Schema.Struct({ jsonrpc: Schema.Literal('2.0'), method: Schema.Literal('ui/notifications/initialized') }),
  Schema.Struct({
    jsonrpc: Schema.Literal('2.0'),
    method: Schema.Literal('ui/notifications/size-changed'),
    params: Schema.Struct({ height: Schema.Number }),
  }),
  Schema.Struct({
    jsonrpc: Schema.Literal('2.0'),
    method: Schema.Literal('ui/event'),
    params: Schema.Struct({
      name: Schema.String.check(Schema.isMaxLength(64)),
      payload: Schema.Record(Schema.String, Scalar),
    }),
  }),
])
export type ArtifactRpc = typeof ArtifactRpc.Type

export type BridgeVerdict =
  | { readonly _tag: 'Initialized' }
  | { readonly _tag: 'Resized'; readonly height: number }
  | { readonly _tag: 'Event'; readonly name: string; readonly payload: Readonly<Record<string, string | number | boolean>> }
  | { readonly _tag: 'Rejected'; readonly reason: string }

/** Validate one untrusted message that already passed the sender check. */
export const reviewArtifactMessage = (raw: unknown, allowedEvents: ReadonlyArray<string>): BridgeVerdict => {
  let size: number
  try {
    size = JSON.stringify(raw)?.length ?? Infinity
  } catch {
    return { _tag: 'Rejected', reason: 'nicht serialisierbar' }
  }
  if (size > MaxArtifactMessage) return { _tag: 'Rejected', reason: `zu gross (${size} Zeichen)` }
  const decoded = Schema.decodeUnknownResult(ArtifactRpc)(raw)
  if (decoded._tag === 'Failure') return { _tag: 'Rejected', reason: 'ungültiges Format' }
  const message = decoded.success
  if (message.method === 'ui/notifications/initialized') return { _tag: 'Initialized' }
  if (message.method === 'ui/notifications/size-changed') {
    return Number.isFinite(message.params.height) ? { _tag: 'Resized', height: Math.round(Math.min(720, Math.max(120, message.params.height))) } : { _tag: 'Rejected', reason: 'ungültige Höhe' }
  }
  if (!allowedEvents.includes(message.params.name)) return { _tag: 'Rejected', reason: `Ereignis „${message.params.name}“ nicht erlaubt` }
  if (Object.keys(message.params.payload).length > 12) return { _tag: 'Rejected', reason: 'zu viele Felder' }
  return { _tag: 'Event', name: message.params.name, payload: message.params.payload }
}

/** The document the iframe receives. The artifact HTML is wrapped, never trusted. */
export const artifactDocument = (html: string, dark: boolean): string => `<!doctype html>
<html lang="de" data-theme="${dark ? 'dark' : 'light'}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${ArtifactCsp}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{color-scheme:light dark;--fg:#1b1b1d;--fg2:#46464b;--muted:#5f5f66;--line:#ebebe8;--line2:#dcdcd8;--accent:#0b63ce;--bg:#fff;--soft:#f2f2f0;--good:#1d7f47}
[data-theme=dark]{--fg:#ededee;--fg2:#c7c7cb;--muted:#a8a8af;--line:#2c2c2f;--line2:#3a3a3e;--accent:#78b0ff;--bg:#262628;--soft:#2e2e31;--good:#5bc786}
html,body{margin:0;background:var(--bg);color:var(--fg);font:13.5px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text","Inter",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
</style>
<script>
(() => {
  const send = (message) => parent.postMessage(message, '*');
  const listeners = [];
  window.blackboard = Object.freeze({
    emit(name, payload) { send({ jsonrpc: '2.0', method: 'ui/event', params: { name: String(name), payload: payload || {} } }); },
    onState(fn) { listeners.push(fn); },
  });
  addEventListener('message', (event) => {
    if (event.source !== parent) return;
    const m = event.data;
    if (m && m.jsonrpc === '2.0' && m.method === 'ui/notifications/host-context' && m.params && typeof m.params.state === 'object') {
      listeners.forEach((fn) => { try { fn(m.params.state); } catch (e) {} });
    }
  });
  addEventListener('load', () => {
    send({ jsonrpc: '2.0', method: 'ui/notifications/initialized' });
    const report = () => send({ jsonrpc: '2.0', method: 'ui/notifications/size-changed', params: { height: document.documentElement.scrollHeight } });
    new ResizeObserver(report).observe(document.body);
  });
})();
</script></head><body>${html}</body></html>`

// ---------------------------------------------------------------- a bespoke artifact

/** A miniature simulator the research conversation can generate. Synthetic model. */
const simulatorHtml = `
<style>
.wrap{padding:16px 18px 14px}
.controls{display:flex;gap:8px 22px;align-items:center;flex-wrap:wrap;margin-bottom:16px}
.toggle{display:inline-flex;gap:8px;align-items:center;color:var(--fg2);cursor:pointer;user-select:none}
.toggle input{appearance:none;-webkit-appearance:none;margin:0;width:30px;height:18px;border-radius:9px;background:var(--line2);position:relative;cursor:pointer;transition:background .2s}
.toggle input::after{content:'';position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .2s cubic-bezier(.22,.8,.24,1)}
.toggle input:checked{background:var(--accent)}
.toggle input:checked::after{transform:translateX(12px)}
.toggle input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.team{display:inline-flex;gap:10px;align-items:center;color:var(--fg2)}
.team output{font-weight:600;color:var(--fg);font-variant-numeric:tabular-nums;min-width:1.5em}
input[type=range]{-webkit-appearance:none;appearance:none;width:130px;height:20px;background:transparent;cursor:pointer;--p:50%}
input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(to right,var(--fg2) var(--p),var(--line2) var(--p))}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;margin-top:-6px;border-radius:50%;background:#fff;box-shadow:0 0 0 .5px rgba(0,0,0,.18),0 1px 3px rgba(0,0,0,.22)}
.result{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap}
.big{font-size:30px;font-weight:600;letter-spacing:-.025em;font-variant-numeric:tabular-nums;line-height:1.1}
.big small{font-size:14px;font-weight:500;color:var(--muted);letter-spacing:0;margin-left:4px}
.muted{color:var(--muted);font-size:13px}
canvas{width:100%;height:170px;display:block;margin-top:14px}
button{font:inherit;font-size:13px;font-weight:500;border:0;background:var(--fg);color:var(--bg);border-radius:999px;padding:6px 14px;cursor:pointer}
button:hover{opacity:.86}
#probe{color:var(--muted);font-size:11.5px;margin-top:6px}
</style>
<div class="wrap">
  <div class="controls">
    <label class="toggle"><input type="checkbox" id="buddy" checked> Buddy</label>
    <label class="toggle"><input type="checkbox" id="docs" checked> Dokumentation</label>
    <label class="team">Teamgrösse <input type="range" id="team" min="3" max="20" value="8"><output id="teamv">8</output></label>
  </div>
  <div class="result">
    <div><div class="big"><span id="weeks">8</span><small>Wochen</small></div><div class="muted">bis zur vollen Produktivität · <span id="delta"></span></div></div>
    <button id="choose">Szenario übernehmen</button>
  </div>
  <canvas id="curve" role="img" aria-label="Produktivitätskurve: gewähltes Szenario gegenüber ohne Struktur"></canvas>
  <div id="probe"></div>
</div>
<script>
const $ = (id) => document.getElementById(id);
const weeksFor = () => {
  let w = 14;
  if ($('buddy').checked) w -= 5;
  if ($('docs').checked) w -= $('buddy').checked ? 1 : 2;
  w += Math.max(0, (+$('team').value - 10) * 0.25);
  return Math.round(w * 10) / 10;
};
const draw = () => {
  const c = $('curve'), w = weeksFor(), dpr = devicePixelRatio || 1;
  const cw = c.clientWidth || 560, ch = 170;
  c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr);
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const css = getComputedStyle(document.documentElement);
  const muted = css.getPropertyValue('--muted'), line = css.getPropertyValue('--line'), accent = css.getPropertyValue('--accent'), fg = css.getPropertyValue('--fg');
  const left = 40, right = cw - 14, X = (t) => left + t / 16 * (right - left), Y = (p) => 140 - p * 112;
  g.clearRect(0, 0, cw, ch);
  g.font = '11.5px -apple-system, BlinkMacSystemFont, system-ui, sans-serif'; g.lineWidth = 1; g.textAlign = 'center';
  for (let i = 0; i <= 16; i += 4) { g.strokeStyle = line; g.beginPath(); g.moveTo(X(i), 24); g.lineTo(X(i), 140); g.stroke(); g.fillStyle = muted; g.fillText(i + ' W', X(i), 160); }
  g.textAlign = 'right'; g.fillStyle = muted; g.fillText('100 %', left - 8, Y(1) + 4); g.fillText('0 %', left - 8, Y(0) + 4); g.textAlign = 'left';
  const curve = (weeks, color, dash) => { g.setLineDash(dash); g.strokeStyle = color; g.lineWidth = dash.length ? 1.5 : 2.5; g.beginPath(); for (let t = 0; t <= 16; t += 0.25) { const p = 1 - Math.exp(-3 * t / weeks); t ? g.lineTo(X(t), Y(p)) : g.moveTo(X(t), Y(p)); } g.stroke(); g.setLineDash([]); };
  curve(14, muted, [4, 4]);
  curve(w, accent, []);
  const p = 1 - Math.exp(-3);
  g.fillStyle = accent; g.beginPath(); g.arc(X(w), Y(p), 4.5, 0, Math.PI * 2); g.fill();
  g.font = '600 12px -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
  g.fillStyle = fg; g.textAlign = 'right'; g.fillText('Ihr Szenario · ' + String(w).replace('.', ',') + ' W', X(w) - 10, Y(p) - 12);
  g.font = '11.5px -apple-system, BlinkMacSystemFont, system-ui, sans-serif';
  g.fillStyle = muted; g.beginPath(); g.arc(X(14), Y(p), 3.5, 0, Math.PI * 2); g.fill(); g.textAlign = 'right'; g.fillText('ohne Struktur · 14 W', X(14) - 8, Y(p) + 20); g.textAlign = 'left';
  g.strokeStyle = accent; g.globalAlpha = 0.3; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(X(w), Y(p) + 6); g.lineTo(X(w), 140); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  $('weeks').textContent = String(w).replace('.', ',');
  $('delta').textContent = w < 14 ? (14 - w).toFixed(0) + ' Wochen schneller als ohne Struktur' : 'so langsam wie ohne Struktur';
  $('teamv').textContent = $('team').value;
  $('team').style.setProperty('--p', ((+$('team').value - 3) / 17 * 100) + '%');
};
addEventListener('resize', () => draw());
['buddy', 'docs', 'team'].forEach((id) => $(id).addEventListener('input', draw));
blackboard.onState((state) => {
  if (typeof state.buddy === 'boolean') $('buddy').checked = state.buddy;
  if (typeof state.docs === 'boolean') $('docs').checked = state.docs;
  if (typeof state.team === 'number') $('team').value = String(state.team);
  draw();
});
$('choose').addEventListener('click', () => blackboard.emit('scenario.chosen', { weeks: weeksFor(), buddy: $('buddy').checked, docs: $('docs').checked, team: +$('team').value }));
draw();
// Isolation self-check, visible inside the artifact.
const probes = [];
try { localStorage.length; probes.push('Speicher: offen'); } catch { probes.push('Speicher: gesperrt'); }
try { parent.document.title; probes.push('Host-DOM: offen'); } catch { probes.push('Host-DOM: gesperrt'); }
fetch('https://example.org/').then(() => { probes.push('Netzwerk: offen'); show(); }, () => { probes.push('Netzwerk: gesperrt'); show(); });
const show = () => { const sealed = probes.every((x) => x.endsWith('gesperrt')); $('probe').textContent = sealed ? 'Isoliert geprüft: kein Zugriff auf Speicher, Seite oder Netzwerk' : 'Isolation unvollständig: ' + probes.join(' · '); $('probe').dataset.detail = probes.join(' · '); blackboard.emit('sandbox.probe', { storage: probes.join(',').includes('Speicher: gesperrt'), dom: probes.join(',').includes('Host-DOM: gesperrt'), network: probes.join(',').includes('Netzwerk: gesperrt') }); };
</script>`

export const onboardingSimulator: Representation = {
  id: 'research.simulator',
  title: 'Simulator',
  purpose: 'Wie Buddy, Dokumentation und Teamgrösse die Einarbeitung verkürzen — vereinfachtes Modell',
  root: {
    type: 'section',
    children: [
      { type: 'artifact', id: 'art.onboarding', title: 'Einarbeitungs-Simulator', html: simulatorHtml, allowedEvents: ['scenario.chosen', 'sandbox.probe'], height: 300 },
      { type: 'text', markdown: 'Spielen Sie Varianten durch. **Szenario übernehmen** merkt Ihre Wahl vor. Mit **Im Gespräch aufgreifen** besprechen Sie sie anschliessend.' },
    ],
  },
}

/** Post the last accepted state into an artifact. Data only, never authority. */
export const postArtifactState = (artifactId: string, state: Readonly<Record<string, string | number | boolean>>, doc: Document = document): boolean => {
  const frame = doc.querySelector<HTMLIFrameElement>(`iframe[data-artifact-id="${CSS.escape(artifactId)}"]`)
  if (!frame?.contentWindow) return false
  frame.contentWindow.postMessage({ jsonrpc: '2.0', method: 'ui/notifications/host-context', params: { state } }, '*')
  return true
}

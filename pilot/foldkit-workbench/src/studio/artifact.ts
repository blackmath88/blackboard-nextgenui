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
:root{color-scheme:light;--fg:#1d1d1f;--fg2:#424245;--muted:#6e6e73;--line:#e5e5ea;--line2:#d2d2d7;--accent:#0a63d6;--accent-soft:rgba(10,99,214,.09);--bg:#fff;--soft:#f5f5f7;--good:#1f8a4c}
[data-theme=dark]{color-scheme:dark;--fg:#f2f2f7;--fg2:#d1d1d6;--muted:#a1a1a6;--line:#38383a;--line2:#48484a;--accent:#4c9aff;--accent-soft:rgba(76,154,255,.14);--bg:#242426;--soft:#2f2f32;--good:#4cc27a}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 -apple-system,BlinkMacSystemFont,"SF Pro Text","Inter","Helvetica Neue",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
button,input,select{font:inherit;color:inherit}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:6px}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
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
.wrap{padding:16px 18px 14px;display:grid;gap:14px}
.controls{display:flex;gap:8px 10px;align-items:center;flex-wrap:wrap}
.check{display:inline-flex;gap:8px;align-items:center;min-height:36px;padding:0 12px 0 10px;border:1px solid var(--line);border-radius:999px;color:var(--fg2);cursor:pointer;user-select:none;transition:background .15s,border-color .15s}
.check:has(input:checked){background:var(--accent-soft);border-color:transparent;color:var(--fg)}
.check input{accent-color:var(--accent);width:15px;height:15px;margin:0}
.team{display:inline-flex;gap:10px;align-items:center;min-height:36px;color:var(--fg2);flex:1 1 220px}
.team input{flex:1;min-width:90px;accent-color:var(--accent)}
.team output{min-width:2ch;text-align:right;font-weight:600;color:var(--fg);font-variant-numeric:tabular-nums}
.result{display:flex;gap:12px 18px;align-items:flex-end;justify-content:space-between;flex-wrap:wrap}
.big{font-size:34px;line-height:1.05;font-weight:600;letter-spacing:-.025em;font-variant-numeric:tabular-nums}
.big small{font-size:14px;font-weight:500;letter-spacing:0;color:var(--muted);margin-left:6px}
.muted{color:var(--muted);font-size:13px;margin-top:3px}
canvas{width:100%;height:170px;display:block}
.choose{border:0;background:var(--fg);color:var(--bg);border-radius:999px;padding:8px 16px;font-weight:500;cursor:pointer;min-height:36px;transition:opacity .15s}
.choose:hover{opacity:.85}
#probe{color:var(--muted);font-size:11.5px;line-height:1.45;border-top:1px solid var(--line);padding-top:10px}
</style>
<div class="wrap">
  <div class="controls">
    <label class="check"><input type="checkbox" id="buddy" checked> Buddy</label>
    <label class="check"><input type="checkbox" id="docs" checked> Dokumentation</label>
    <label class="team">Teamgrösse <input type="range" id="team" min="3" max="20" value="8"><output id="teamv">8</output></label>
  </div>
  <div class="result">
    <div><div class="big"><span id="weeks">8</span><small>Wochen</small></div><div class="muted">bis zur vollen Produktivität · <span id="delta"></span></div></div>
    <button class="choose" id="choose">Szenario übernehmen</button>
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
  const c = $('curve'), g = c.getContext('2d'), w = weeksFor();
  const W = Math.max(240, c.clientWidth), H = 170, dpr = Math.min(3, window.devicePixelRatio || 1);
  if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const css = getComputedStyle(document.documentElement);
  const muted = css.getPropertyValue('--muted'), line = css.getPropertyValue('--line'), accent = css.getPropertyValue('--accent'), fg = css.getPropertyValue('--fg');
  const left = 42, right = W - 14, base = H - 28, top = 26;
  const X = (t) => left + t / 16 * (right - left), Y = (p) => base - p * (base - top);
  g.clearRect(0, 0, W, H);
  g.font = '11.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif'; g.lineWidth = 1; g.textBaseline = 'middle';
  g.textAlign = 'center';
  for (let i = 0; i <= 16; i += 4) { g.strokeStyle = line; g.beginPath(); g.moveTo(X(i), top); g.lineTo(X(i), base); g.stroke(); g.fillStyle = muted; g.fillText(i + ' W', X(i), base + 15); }
  g.strokeStyle = line; g.beginPath(); g.moveTo(left, Y(1)); g.lineTo(right, Y(1)); g.moveTo(left, Y(0)); g.lineTo(right, Y(0)); g.stroke();
  g.textAlign = 'right'; g.fillStyle = muted; g.fillText('100 %', left - 7, Y(1)); g.fillText('0 %', left - 7, Y(0));
  const curve = (weeks, color, dash) => { g.setLineDash(dash); g.strokeStyle = color; g.lineWidth = dash.length ? 1.5 : 2.5; g.lineJoin = 'round'; g.beginPath(); for (let t = 0; t <= 16; t += 0.25) { const p = 1 - Math.exp(-3 * t / weeks); t ? g.lineTo(X(t), Y(p)) : g.moveTo(X(t), Y(p)); } g.stroke(); g.setLineDash([]); };
  curve(14, muted, [4, 4]);
  curve(w, accent, []);
  const p = 1 - Math.exp(-3);
  g.strokeStyle = accent; g.globalAlpha = 0.3; g.lineWidth = 1; g.beginPath(); g.moveTo(X(w), Y(p) + 6); g.lineTo(X(w), base); g.stroke(); g.globalAlpha = 1;
  g.fillStyle = accent; g.beginPath(); g.arc(X(w), Y(p), 4.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = muted; g.beginPath(); g.arc(X(14), Y(p), 3.5, 0, Math.PI * 2); g.fill();
  g.textAlign = 'right'; g.fillText('ohne Struktur · 14 W', right, 11);
  g.font = '600 12px -apple-system, BlinkMacSystemFont, "Inter", sans-serif'; g.fillStyle = fg; g.textAlign = X(w) > right - 60 ? 'right' : 'left';
  g.fillText(String(w).replace('.', ',') + ' W', X(w) + (g.textAlign === 'left' ? 9 : -9), Y(p) + 16);
  $('weeks').textContent = String(w).replace('.', ',');
  $('delta').textContent = w < 14 ? (14 - w).toFixed(0) + ' Wochen schneller als ohne Struktur' : 'so langsam wie ohne Struktur';
  $('teamv').textContent = $('team').value;
};
['buddy', 'docs', 'team'].forEach((id) => $(id).addEventListener('input', draw));
new ResizeObserver(draw).observe($('curve'));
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
const show = () => { $('probe').textContent = 'Sandbox · ' + probes.join(' · '); blackboard.emit('sandbox.probe', { storage: probes.join(',').includes('Speicher: gesperrt'), dom: probes.join(',').includes('Host-DOM: gesperrt'), network: probes.join(',').includes('Netzwerk: gesperrt') }); };
</script>`

export const onboardingSimulator: Representation = {
  id: 'research.simulator',
  title: 'Simulator',
  purpose: 'Interaktives HTML-Artefakt · isoliert · synthetisches Modell',
  root: {
    type: 'section',
    children: [
      { type: 'artifact', id: 'art.onboarding', title: 'Einarbeitungs-Simulator', html: simulatorHtml, allowedEvents: ['scenario.chosen', 'sandbox.probe'], height: 380 },
      { type: 'callout', tone: 'neutral', markdown: 'Das Artefakt läuft ohne Zugriff auf Speicher, Netzwerk oder diese Seite. Nur die Ereignisse *scenario.chosen* und *sandbox.probe* werden angenommen und geprüft.' },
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

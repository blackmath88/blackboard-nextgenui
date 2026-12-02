/**
 * Registered custom-surface markup. Host code, reviewed like code, referenced
 * by id from compositions. It runs only inside an opaque-origin iframe
 * (sandbox="allow-scripts", no allow-same-origin) with a CSP that forbids all
 * network access, and it can talk to the host only by postMessage events that
 * the host checks against the artifact's registered contract.
 */

const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'"

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export const artifactDocument = (artifact: string, input: Readonly<Record<string, unknown>>): string | null => {
  if (artifact !== 'tension-map') return null
  const findings = Array.isArray(input['findings']) ? input['findings'].filter((x): x is string => typeof x === 'string').slice(0, 12) : []
  // Input travels as escaped data in a JSON script block, never as markup.
  const data = esc(JSON.stringify({ findings }))
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}">
<style>
html,body{margin:0;height:100%;font:13px/1.4 -apple-system,BlinkMacSystemFont,'Inter',system-ui,sans-serif;color:#1b1b1d;background:#fbfbfa}
.board{position:relative;height:100%;background:linear-gradient(#ebebe8,#ebebe8) 50% 0/1px 100% no-repeat,linear-gradient(#ebebe8,#ebebe8) 0 50%/100% 1px no-repeat}
.pole{position:absolute;color:#6e6e74;font-size:12px}.l{left:12px;top:50%}.r{right:12px;top:50%}.t{top:8px;left:50%;transform:translateX(-50%)}.b{bottom:8px;left:50%;transform:translateX(-50%)}
.chip{position:absolute;padding:4px 8px;border:1px solid #dcdcd8;background:#fff;border-radius:6px;cursor:grab;user-select:none;white-space:nowrap}
.chip.on{border-color:#0b63ce;color:#0a58b8}
</style></head><body><div class="board" id="b"><span class="pole l">wird gewünscht</span><span class="pole r">wird genutzt</span><span class="pole t">gut belegt</span><span class="pole b">schwach belegt</span></div>
<script type="application/json" id="in">${data}</script>
<script>
var input = JSON.parse(document.getElementById('in').textContent);
var b = document.getElementById('b');
function send(event, data){ parent.postMessage({ channel: 'blackboard.artifact', event: event, data: data }, '*'); }
input.findings.forEach(function(id, i){
  var c = document.createElement('div'); c.className = 'chip'; c.textContent = id;
  c.style.left = (12 + (i % 3) * 30) + '%'; c.style.top = (18 + Math.floor(i / 3) * 22) + '%';
  c.onpointerdown = function(e){ c.setPointerCapture(e.pointerId); c.classList.add('on');
    c.onpointermove = function(m){ var r = b.getBoundingClientRect(); c.style.left = (m.clientX - r.left - 20) + 'px'; c.style.top = (m.clientY - r.top - 10) + 'px'; };
    c.onpointerup = function(u){ c.onpointermove = null; var r = b.getBoundingClientRect();
      send('moved', { x: Math.round(((u.clientX - r.left) / r.width) * 100), y: Math.round(((u.clientY - r.top) / r.height) * 100) });
      send('picked', { finding: id }); };
  };
  b.appendChild(c);
});
</script></body></html>`
}

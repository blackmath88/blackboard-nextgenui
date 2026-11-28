/** Exact test-driver overlay on the disposable copy; product files remain byte-identical. */
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const path='/work/pilot/app/dev/browser-check.js'
let s=readFileSync(path,'utf8')
const before=createHash('sha256').update(s).digest('hex')
const replace=(from,to)=>{if(!s.includes(from))throw Error('Legacy driver no longer matches expected overlay: '+from.slice(0,80));s=s.replace(from,to)}
replace("const APP =", "const guard = require('/work/pilot/foldkit-workbench/scripts/verify/legacy-guard.cjs');\nconst APP =")
replace('  let target;','  await guard.waitOwned(port, \'chrome\');\n  let target;')
replace('  const ws = new WebSocket(target.webSocketDebuggerUrl);', '  guard.cdp(target.webSocketDebuggerUrl, ENV.cdp);\n  const ws = new WebSocket(target.webSocketDebuggerUrl);')
replace("    const j = JSON.parse(m.data);", `    const j = JSON.parse(m.data);
    if(j.method==='Fetch.requestPaused')require('/work/pilot/foldkit-workbench/scripts/verify/legacy-browser.cjs').paused(j.params,send,new globalThis.URL(URL).origin);`)
replace("  await send('Emulation.setFocusEmulationEnabled'", "  await require('/work/pilot/foldkit-workbench/scripts/verify/legacy-browser.cjs').install(send);\n  await send('Emulation.setFocusEmulationEnabled'")
replace("async goto(url) { await send('Page.navigate'", "async goto(url) { guard.verifyURL(url); await send('Page.navigate'")
writeFileSync(path,s)
export const overlay={path,before,after:createHash('sha256').update(s).digest('hex'),changes:'ownership-gated CDP; guarded browser requests; test-only same-origin CSP'}

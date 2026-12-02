/** Exact test-driver overlay on the disposable copy; product files remain byte-identical. */
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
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

// Git metadata is deliberately absent. Only these exact test clauses have portable variants.
export const portableFixtures = (mode) => {
 const version=mode.replace('-portable','')
 const paths={
  'v0.9':['demo/fixtures/v0.8'],
  'v0.10':['demo/fixtures/v0.9'],
  'v0.11':['../cli-pilot-v1/schemas/state.schema.json','demo/fixtures/v0.10'],
  'v0.12':['demo/fixtures/v0.11'],
 }[version]
 if(!paths)throw Error('Unsupported portable fixture variant')
 const helper=createRequire(import.meta.url)('./legacy-fixture.cjs')
 const baseline=helper.capture(paths) // before any test or generator mutation
 const testPath='/work/pilot/app/dev/verify-'+version+'.sh'
 let body=readFileSync(testPath,'utf8');const before=createHash('sha256').update(body).digest('hex'),clauses=[]
 for(const p of paths){
  const old=`git diff --quiet ${['v0.11','v0.12'].includes(version)?'HEAD ':''}-- ${p}`
  if(body.split(old).length!==2)throw Error('Portable clause must occur exactly once: '+old)
  const replacement=`/usr/bin/node /work/pilot/foldkit-workbench/scripts/verify/legacy-fixture.cjs ${p}`
  body=body.replace(old,replacement);clauses.push({original:old,replacement})
 }
 writeFileSync(testPath,body)
 overlay.portability={testPath,before,after:createHash('sha256').update(body).digest('hex'),clauses,baseline,scope:'complete file set, SHA256 and owner-executable bits; no Git index semantics'}
}

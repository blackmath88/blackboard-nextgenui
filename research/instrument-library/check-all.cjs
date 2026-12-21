// Runs every check: pure logic, the HTML 02 regression (check.cjs), HTML 03 journeys and the catalogue sweep.
// Usage: node serve.cjs & ; node check-all.cjs [chromium|firefox|webkit]
const {spawnSync}=require('node:child_process'),pw=require('playwright'),assert=require('node:assert/strict')
const engine=process.argv[2]||'chromium',URL_STUDIO=process.env.URL_STUDIO||'http://localhost:8787/'
;(async()=>{
 require('./tests/logic.cjs')()
 if(engine==='chromium'&&!process.env.SKIP_02){const r=spawnSync(process.execPath,['check.cjs'],{stdio:'inherit',env:process.env});if(r.status)process.exit(r.status)}
 const browser=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.CHROMIUM||undefined}:{executablePath:process.env[engine.toUpperCase()]||undefined})
 const errors=[]
 try{await require('./tests/studio.cjs')({browser,URL_STUDIO,errors,engine})
  await require('./tests/sweep.cjs')({browser,URL_STUDIO,errors,axeOn:engine==='chromium'||!!process.env.AXE})
  assert.deepEqual(errors,[],'console and CSP errors');console.log('All HTML 03 checks passed on '+engine)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})

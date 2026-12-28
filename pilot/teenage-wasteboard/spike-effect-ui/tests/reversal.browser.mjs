// Run after npm run check, using a separately installed Playwright.
import {createRequire} from 'node:module'
import {stripTypeScriptTypes} from 'node:module'
import {readFile,readdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright')
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:1440,height:960}})
const errors=[]
page.setDefaultTimeout(4500)
page.on('pageerror',e=>errors.push(e.message))
let delay=false
await page.route('**/*',async route=>{
 const url=new URL(route.request().url())
 if(url.origin!=='https://fixture.invalid')return route.abort()
 const path=url.pathname==='/'?'/index.html':url.pathname
 if(path==='/kernel.js')return route.fulfill({contentType:'application/javascript',body:stripTypeScriptTypes(await readFile(new URL('../src/reversal/engine.ts',import.meta.url),'utf8'))})
 if(delay&&path.includes('/worker-'))await new Promise(resolve=>setTimeout(resolve,400))
 try{await route.fulfill({body:await readFile(new URL('../dist'+path,import.meta.url)),contentType:path.endsWith('.css')?'text/css':path.endsWith('.js')?'application/javascript':'text/html'})}catch{await route.abort().catch(()=>{})}
})
const ask=async text=>{
 const q=page.getByLabel('Question',{exact:true})
 await q.fill(text);await q.press('Enter')
 await page.waitForFunction(()=>document.querySelector('[aria-label="Question"]')?.placeholder!=='Waiting…')
}
const click=name=>page.getByRole('button',{name,exact:true}).click()
const search=()=>click('Find reversal')
try{
 await page.goto('https://fixture.invalid/')
 await ask('Help me choose between the Old Mill and Harbour Hall based on price and noise.')
 await page.locator('.cmp').waitFor()
 for(const [name,a,b] of [['Mill',5,2],['Hall',2,5]]){
  for(const [criterion,n] of [['PRICE',a],['NOISE',b]]){
    await page.locator('td[aria-label*="'+name+', '+criterion+'"]').getByLabel(n+' of 5').click()
  }
 }
 const price=page.getByLabel('Weight for PRICE')
 await price.press('ArrowRight')
 await ask('What would change the result?')
 await page.getByText(/To see the smallest/).waitFor()
 await search()
 await page.getByText(/3 closest changes/).waitFor()
 if(process.env.SHOT)await page.screenshot({path:process.env.SHOT})
 await click('Discard preview')
 delay=true
 await search();await click('Cancel search')
 await page.waitForTimeout(500)
 assert.equal(await page.locator('.reversal [role=status]').count(),0)
 await search();await price.press('ArrowRight')
 await page.getByText(/preview is stale/).waitFor()
 await price.press('ArrowLeft')
 delay=false
 await search();await page.getByText(/3 closest changes/).waitFor()
 await click('Apply price ×1 · noise ×2')
 await page.reload()
 await page.waitForSelector('.cmp')
 assert.equal(await price.inputValue(),'1')
 assert.equal(await page.getByLabel('Weight for NOISE').inputValue(),'2')
 const asset=(await readdir(new URL('../dist/assets/',import.meta.url))).find(name=>/^worker-.*js$/.test(name))
 assert.ok(asset)
 const runs=await page.evaluate(async asset=>{
  const {nearestReversal}=await import('/kernel.js')
  const scenario=n=>({revision:1,criteria:Array.from({length:n},(_,i)=>({id:String(i),a:4,b:2,w:2}))})
  const runs=[]
  for(const n of [8,10])for(let i=0;i<10;i++){
   const snapshot=scenario(n)
   for(const kind of (i%2?['direct','worker']:['worker','direct'])){
    await new Promise(requestAnimationFrame)
    const start=performance.now()
    let ticks=0
    const interval=setInterval(()=>ticks++,1)
    const result=kind==='direct'?nearestReversal(snapshot):await new Promise((resolve,reject)=>{
     const worker=new Worker('/assets/'+asset,{type:'module'})
     worker.onmessage=({data})=>{worker.terminate();resolve(data)}
     worker.onerror=reject
     worker.postMessage(snapshot)
    })
    clearInterval(interval)
    if(result.checked!==4**n-1||result.status!=='none')throw Error('workload mismatch')
    runs.push({n,kind,ms:+(performance.now()-start).toFixed(1),ticks})
   }
  }
  return runs
 },asset)
 console.log(browser.version(),JSON.stringify(runs))
 for (const n of [8,10])for(const kind of ["worker","direct"]){const rows=runs.filter(r=>r.n===n&&r.kind===kind).sort((a,b)=>a.ms-b.ms);console.log(n,kind,(rows[4].ms+rows[5].ms)/2,rows[9].ms,rows.map(r=>r.ticks))}
 assert.ok(runs.some(r=>r.kind==='worker'&&r.ticks>0))
 assert.deepEqual(errors,[])
 console.log('Three closest changes, discard, delayed cancellation and stale rejection, apply and reload passed.')
}catch(e){console.log(errors,(await page.locator('body').innerText()).slice(-1700));throw e}finally{await browser.close()}

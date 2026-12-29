// Explicitly sends five synthetic turns to the Mac. No provider account.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright')
const browser=await chromium.launch()
try {
  const page=await browser.newPage({viewport:{width:1440,height:930}})
  const turns=[]
  page.on('request', r=>{if(r.method()==='POST') turns.push(r.postDataJSON())})
  await page.goto('http://127.0.0.1:43863/?local=1')
  await page.fill('#pname','Chamber concert')
  await page.click('#pcreate')
  for(const [index,name] of ['Old Mill','Harbour Hall'].entries()){
    if(index){
      await page.fill('#w0','1')
      await page.fill('#w1','2')
      await page.click('#applyBtn')
    }
    await page.fill('#draft','Which venue leads for our chamber concert? Give just the winning name.')
    assert.equal(turns.length,index)
    await page.click('#sendBtn')
    const msg=page.locator('.msg.assistant').nth(index)
    await msg.waitFor({timeout:50000})
    const text=await msg.innerText()
    console.log(turns[index],text)
    assert.match(text,/Apple SystemLanguageModel.default/i)
    assert.ok(text.includes(name), 'Read the actual model wording before accepting')
    assert.ok(turns[index].context.includes('Leader '+name+'.'))
    if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/live-'+index+'.png'})
  }
  // The words only make sense with the earlier turns and the recorded change.
  for(const [index,question,expected] of [
    [2,'What is the quiet rating of that one?',/5/],
    [3,'What price rating did the previous option have?',/Old Mill.*5|5.*Old Mill/s],
    [4,'Why did we change our mind?',/priorit|quiet/i],
  ]){
    await page.fill('#draft',question)
    await page.click('#sendBtn')
    const msg=page.locator('.msg.assistant').nth(index)
    await msg.waitFor({timeout:50000})
    const text=await msg.locator('p').first().innerText()
    console.log({question,turns:turns[index].history.length,text})
    assert.equal(turns[index].history.length,index)
    assert.match(text,expected)
  }
  await page.reload()
  await page.locator('.msg.assistant').nth(4).waitFor()
  assert.equal(turns.length,5)
} finally {await browser.close()}

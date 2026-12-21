// Catalogue-driven layout and accessibility sweep. Routes come from Catalogue.routes(); if a supported
// specimen is missing from the page, discovery fails. Runs at 390 and 1440 px with axe and a console check.
const assert=require('node:assert/strict'),fs=require('node:fs')
module.exports=async({browser,URL_STUDIO,errors,widths=[390,1440],axeOn=true})=>{
const axe=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')
const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await page.goto(URL_STUDIO+'#index');if(axeOn)await page.evaluate(axe)
const {specimens,pages,expected}=await page.evaluate(()=>{const L=['Basic','Teenage','Apple'],tok=id=>id[0].toUpperCase()+id.slice(1)
 const specimens=Catalogue.routes().flatMap(r=>L.map(l=>({hash:[l,tok(r.inst),r.rep,r.placement,r.domain].join('/'),inst:r.inst,lang:l})))
 const pages=['index','atlas','patterns','coverage','lab/manual','lab/auto','lab/governed',...['concert','hermes'].flatMap(d=>['quiet','inline','surround','focus'].map(m=>'compositions/'+d+'/'+m)),...Catalogue.FAMILIES.map(f=>'atlas/'+f.id),...Catalogue.PATTERNS.map(p=>'patterns/'+p.n),...Catalogue.INSTRUMENTS.map(i=>'library/'+i.id)]
 return {specimens,pages,expected:Catalogue.INSTRUMENTS.reduce((a,i)=>a+i.reps.reduce((b,r)=>b+r.placements.length,0)*i.domains.length,0)*3}})
assert.equal(specimens.length,expected,'route discovery covers every supported specimen');console.log('· sweep: '+specimens.length+' specimen views + '+pages.length+' pages per width')
let n=0
for(const w of widths){await page.setViewportSize({width:w,height:w<500?844:900})
 for(const r of [...pages.map(hash=>({hash})),...specimens]){
  await page.evaluate(h=>{ui.route=parseRoute('#'+h);if(ui.route.rep)ui.rep[ui.route.inst||ui.route.tool.toLowerCase()]=ui.route.rep;if(ui.route.page==='compositions'){ui.comp.d=ui.route.d;ui.comp.mode=ui.route.mode}render()},r.hash);n++
  if(r.inst){const dup=await page.evaluate(()=>{const ids=[...document.querySelectorAll('#app .frame [data-cid]')].map(e=>e.dataset.cid);return ids.filter((x,i)=>ids.indexOf(x)!==i)});assert.deepEqual(dup,[],'duplicate control IDs in '+r.hash)}
  if(r.inst)assert.equal(await page.locator('#app .frame [data-instrument="'+r.inst+'"]').count()+(await page.locator('#app .unsupported').count()),1,'specimen renders '+r.hash)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow at '+w+' '+r.hash)
  if(axeOn){const v=await page.evaluate(async()=>(await axe.run({exclude:[['svg[aria-hidden=true] text']]},{resultTypes:['violations']})).violations.map(v=>[v.id,v.nodes.length,v.nodes[0].target]))
   assert.deepEqual(v,[],w+' '+r.hash+' '+JSON.stringify(v))}}}
// axe cannot resolve backgrounds behind SVG text, so chart labels are checked directly against their container.
const low=await page.evaluate(()=>{const rgb=c=>c.match(/[\d.]+/g).slice(0,3).map(Number),lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)}
 const out=[];for(const l of ['Basic','Teenage','Apple'])for(const hash of [l+'/Trend/line/full/concert',l+'/Schedule/timeline/full/hermes',l+'/Pairs/scatter/full/hermes',l+'/Stakeholders/graph/full/concert']){ui.route=parseRoute('#'+hash);render()
  for(const t of document.querySelectorAll('#app svg.chart text')){let el=t.closest('.t-glass,.b-screen,.a-screen,.b-frame,.a-frame,.frame');let bg=getComputedStyle(el).backgroundColor;if(bg==='rgba(0, 0, 0, 0)')bg=getComputedStyle(el.parentElement).backgroundColor
   const cs=getComputedStyle(t),fill=rgb(cs.fill),op=+cs.opacity,b=rgb(bg),mix=fill.map((v,i)=>v*op+b[i]*(1-op)),L1=lum(mix),L2=lum(b),ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05)
   if(ratio<4.5)out.push(hash+' “'+t.textContent+'” '+ratio.toFixed(2))}}return out})
assert.deepEqual(low,[],'chart text contrast')
console.log('· sweep: '+n+' views passed'+(axeOn?' with axe':''))
await page.close()}

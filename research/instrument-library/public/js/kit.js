// Kit · DOM helper, controls and per-language primitives.
// Basic follows effect/ui/kit anatomy. Teenage and Apple keep the same props and events with their own parts.
// Gestures stay local; a control calls back once on commit. No framework.
'use strict'
const SVGNS='http://www.w3.org/2000/svg'
function h(tag,props,...kids){
 const el=document.createElement(tag)
 for(const k in props||{}){const v=props[k];if(v==null||v===false)continue
  if(k==='class')el.className=v
  else if(k==='style')for(const s in v)el.style.setProperty(s,v[s])
  else if(k==='value')el.value=v
  else if(k.startsWith('on'))el.addEventListener(k.slice(2),v)
  else el.setAttribute(k,v===true?'':v)}
 for(const c of kids.flat(9)){if(c==null||c===false)continue;el.append(c.nodeType?c:document.createTextNode(String(c)))}
 return el
}
function s(tag,props,...kids){const el=document.createElementNS(SVGNS,tag)
 for(const k in props||{}){const v=props[k];if(v==null||v===false)continue;if(k.startsWith('on'))el.addEventListener(k.slice(2),v);else el.setAttribute(k,v)}
 for(const c of kids.flat(9)){if(c==null||c===false)continue;el.append(c.nodeType?c:document.createTextNode(String(c)))}return el}
const pad=n=>String(n).padStart(2,'0')
const money=n=>n==null?'Unknown':n.toLocaleString('en-GB')
const lc=l=>l.toLowerCase()
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches

const kit={
 button(text,onPress,variant='primary',o={}){return h('button',{type:'button',class:'basic-button '+variant,'data-cid':o.cid,disabled:o.disabled,'aria-label':o.label,'aria-pressed':o.pressed,onclick:onPress},text)},
 input(label,value,onUpdate,placeholder,o={}){return h('label',{class:'basic-field'},h('span',{class:o.hideLabel?'sr':''},label),
  h('input',{class:'basic-input',value,placeholder,'data-cid':o.cid,autocomplete:'off',type:o.type||'text',oninput:e=>onUpdate(e.target.value),onkeydown:o.onEnter&&(e=>{if(e.key==='Enter'){e.preventDefault();o.onEnter(e.target.value)}})}))},
 checkbox({label,checked,onToggle,cid,extra,mixed}){return h('label',{class:'basic-choice'},
  h('button',{type:'button',role:'checkbox',class:'basic-check','aria-checked':mixed?'mixed':String(checked),'data-cid':cid,onclick:e=>{e.preventDefault();onToggle(!checked)}},h('span')),h('span',{},label),extra)},
 tabs(label,items,value,onSelect,panel,cid){
  return h('div',{class:'basic-tabs'},
   h('div',{role:'tablist','aria-label':label},items.map((x,i)=>h('button',{type:'button',role:'tab',id:cid+'-'+x.value,'aria-selected':String(x.value===value),'aria-controls':cid+'-panel',tabindex:x.value===value?'0':'-1','data-cid':cid+'.'+x.value,onclick:()=>onSelect(x.value,cid+'.'+x.value),
    onkeydown:e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];const j=d?(i+d+items.length)%items.length:e.key==='Home'?0:e.key==='End'?items.length-1:-1;if(j<0)return;e.preventDefault();onSelect(items[j].value,cid+'.'+items[j].value)}},x.label))),
   h('div',{role:'tabpanel',id:cid+'-panel','aria-labelledby':cid+'-'+value},panel))}
}
// Single-choice group with roving focus. Arrow keys commit, like a native radio group.
function radios(label,options,value,onPick,{cid,cls,content}={}){
 return h('div',{role:'radiogroup','aria-label':label,class:cls},options.map((o,i)=>h('button',{type:'button',role:'radio','aria-checked':String(o.value===value),tabindex:o.value===value||(value==null&&i===0)?'0':'-1','data-cid':cid+'.'+o.value,'aria-label':o.aria,
  onclick:()=>onPick(o.value,cid+'.'+o.value),
  onkeydown:e=>{const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!d)return;e.preventDefault();const n=options[(i+d+options.length)%options.length];onPick(n.value,cid+'.'+n.value)}},content?content(o):o.label)))
}
// Custom slider for the Teenage fader and the Apple glide slider. Previews locally, commits once on release or per key.
function slider({cid,label,value,min,max,step=1,vertical,glide,cls,ticks,format=v=>'×'+v,onPreview=()=>{},onCommit}){
 const frac=v=>(v-min)/(max-min),snap=v=>Math.max(min,Math.min(max,Math.round(v/step)*step))
 const el=h('div',{class:'slider '+cls,role:'slider',tabindex:'0','aria-label':label,'aria-valuemin':min,'aria-valuemax':max,'aria-valuenow':value,'aria-valuetext':format(value),'aria-orientation':vertical?'vertical':'horizontal','data-cid':cid},
  h('span',{class:'slider-track'},h('span',{class:'slider-fill'}),ticks&&h('span',{class:'slider-ticks','aria-hidden':'true'},ticks.map(t=>h('i',{style:{'--at':frac(t.v)}},t.label)))),h('span',{class:'slider-thumb'}))
 el.style.setProperty('--pos',frac(value))
 let live=value,drag=false
 const set=(v,f)=>{el.style.setProperty('--pos',f??frac(v));if(v!==live){live=v;el.setAttribute('aria-valuenow',v);el.setAttribute('aria-valuetext',format(v));onPreview(v)}}
 const at=e=>{const r=el.querySelector('.slider-track').getBoundingClientRect(),t=Math.max(0,Math.min(1,vertical?1-(e.clientY-r.top)/r.height:(e.clientX-r.left)/r.width));return [snap(min+t*(max-min)),t]}
 el.addEventListener('pointerdown',e=>{drag=true;el.setPointerCapture(e.pointerId);el.focus();el.classList.add('dragging');const [v,t]=at(e);set(v,glide?t:null);e.preventDefault()})
 el.addEventListener('pointermove',e=>{if(!drag)return;const [v,t]=at(e);set(v,glide?t:null)})
 const end=()=>{if(!drag)return;drag=false;el.classList.remove('dragging');set(live);onCommit(live,cid)}
 el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end)
 el.addEventListener('keydown',e=>{const big=Math.max(step,(max-min)/5),d={ArrowUp:step,ArrowRight:step,PageUp:big,ArrowDown:-step,ArrowLeft:-step,PageDown:-big}[e.key];let v=d?live+d:e.key==='Home'?min:e.key==='End'?max:null
  if(v==null)return;e.preventDefault();v=snap(v);if(v!==live){set(v);onCommit(v,cid)}})
 return el
}

// ---- language primitives ----
// One call, three bodies. Each instrument composes these, so a new family gets distinct controls in every language.
const P={
 // An instrument shell. `sections` are nodes or {screen:node} for display areas (Teenage puts them under glass).
 frame(lang,{title,meta,cid,cls=''},sections){const secs=sections.filter(Boolean)
  if(lang==='Teenage')return h('div',{class:'t-instrument '+cls,'data-cid':cid},h('div',{class:'t-plate head'},h('span',{class:'legend'},title),meta&&h('span',{class:'legend dim'},meta)),
   secs.map(x=>x.screen?h('div',{class:'t-plate t-screenplate'},h('div',{class:'t-glass t-screen'},x.screen)):h('div',{class:'t-plate'},x)))
  if(lang==='Apple')return h('div',{class:'a-frame '+cls,'data-cid':cid},h('div',{class:'a-frame-head'},h('p',{class:'a-h'},title),meta&&h('span',{class:'a-meta'},meta)),secs.map(x=>x.screen?h('div',{class:'a-screen'},x.screen):x))
  return h('div',{class:'b-frame '+cls,'data-cid':cid},h('div',{class:'b-frame-head'},h('p',{class:'b-h'},title),meta&&h('span',{class:'b-meta'},meta)),secs.map(x=>x.screen?h('div',{class:'b-screen'},x.screen):x))},
 // Many options on a Teenage plate become a jog: two keys step through the list and an LCD shows the choice.
 seg(lang,label,options,value,onPick,cid){
  if(lang==='Teenage'&&options.length>4){const i=options.findIndex(o=>o.value===value),cur=options[i]
   const step=d=>{const n=options[i<0?(d>0?0:options.length-1):(i+d+options.length)%options.length];onPick(n.value,cid+(d>0?'.next':'.prev'))}
   return h('div',{class:'t-jog',role:'group','aria-label':label},h('button',{type:'button',class:'t-mini','data-cid':cid+'.prev','aria-label':'Previous '+label.toLowerCase(),onclick:()=>step(-1)},'◀'),
    h('span',{class:'t-lcd jog-lcd','aria-live':'polite'},cur?(cur.aria||cur.label):'— '+options.length+' items'),h('button',{type:'button',class:'t-mini','data-cid':cid+'.next','aria-label':'Next '+label.toLowerCase(),onclick:()=>step(1)},'▶'))}
  return radios(label,options,value,onPick,{cid,cls:{Basic:'b-seg',Teenage:'t-register',Apple:'a-segmented'+(options.length>3?' wrap':'')}[lang]})},
 // Selectable rows; `content` renders the row body. Teenage rows sit on plates, Apple rows form an inset group.
 rows(lang,label,options,value,onPick,cid,content){return radios(label,options,value,onPick,{cid,content,cls:{Basic:'b-rows',Teenage:'t-rows',Apple:'a-group a-rows'}[lang]})},
 button(lang,text,onPress,o={}){
  if(lang==='Teenage')return h('button',{type:'button',class:'t-key'+(o.primary?' commit':'')+(o.small?' small':''),'data-cid':o.cid,disabled:o.disabled,'aria-label':o.label||text,onclick:onPress},h('span',{class:'cap'}),h('span',{class:'legend'},text))
  if(lang==='Apple')return h('button',{type:'button',class:o.primary?'a-fill':'a-plain','data-cid':o.cid,disabled:o.disabled,'aria-label':o.label,onclick:onPress},text)
  return kit.button(text,onPress,o.primary?'primary':'secondary',{cid:o.cid,disabled:o.disabled,label:o.label})},
 slider(lang,o){
  if(lang==='Basic'){const id='r-'+o.cid.replace(/\W/g,'-'),fmt=o.format||(v=>v)
   const input=h('input',{type:'range',class:'basic-range',id,min:o.min,max:o.max,step:o.step||1,value:o.value,'data-cid':o.cid,'aria-valuetext':fmt(o.value),
    oninput:e=>{e.target.setAttribute('aria-valuetext',fmt(+e.target.value));(o.onPreview||(()=>{}))(+e.target.value)},onchange:e=>o.onCommit(+e.target.value,o.cid)})
   return h('div',{class:'b-weight'},h('label',{class:'b-row',for:id},h('span',{},o.label),h('output',{'data-live':o.live||null},fmt(o.value))),input,o.scale&&h('span',{class:'b-row b-scale','aria-hidden':'true'},h('span',{},o.scale[0]),h('span',{},o.scale[1])))}
  if(lang==='Teenage')return h('div',{class:'t-fader-row'},h('span',{class:'legend'},o.short||o.label),slider({...o,cls:'t-hfader',ticks:o.ticks}),h('span',{class:'t-lcd','data-live':o.live||null},(o.format||(v=>v))(o.value)))
  return h('div',{class:'a-weight'},h('div',{class:'a-row'},h('span',{},o.label),h('b',{'data-live':o.live||null},(o.format||(v=>v))(o.value))),slider({...o,glide:true,cls:'a-slider',ticks:o.ticks}))},
 toggle(lang,{label,checked,onToggle,cid}){
  if(lang==='Teenage')return h('label',{class:'t-togglerow'},h('button',{type:'button',role:'switch',class:'t-toggle','aria-checked':String(checked),'data-cid':cid,onclick:()=>onToggle(!checked)},h('span',{class:'cap'})),h('span',{class:'legend'},label))
  if(lang==='Apple')return h('label',{class:'a-switchrow'},h('span',{},label),h('button',{type:'button',role:'switch',class:'a-switch','aria-checked':String(checked),'data-cid':cid,onclick:()=>onToggle(!checked)},h('span')))
  return h('label',{class:'basic-choice'},h('button',{type:'button',role:'switch',class:'basic-switch','aria-checked':String(checked),'data-cid':cid,onclick:()=>onToggle(!checked)},h('span')),label)},
 readout(lang,value,label,o={}){
  if(lang==='Teenage')return h('div',{class:'t-readout'},h('span',{class:'legend'},label),h('span',{class:'t-lcd big'+(o.warn?' warn':'')},value))
  if(lang==='Apple')return h('div',{class:'a-readout'+(o.warn?' warn':'')},h('b',{},value),h('span',{},label))
  return h('div',{class:'b-readout'+(o.warn?' warn':'')},h('b',{},value),h('span',{},label))},
 tag(lang,tone,text){return h('span',{class:'tag tag-'+tone},h('i',{class:'pip '+tone,'aria-hidden':'true'}),text)},
 // Label/value pairs. An unknown value is shown as unknown, never as zero.
 kv(lang,rows){return h('dl',{class:{Basic:'b-kv',Teenage:'t-kv',Apple:'a-kv'}[lang]},rows.map(r=>[h('dt',{},r.k),h('dd',{class:r.v==null?'unknown':''},r.v==null?'Unknown · not in any source':r.v,r.note&&h('small',{},r.note))]))},
 note(lang,text,tone='info'){return h('p',{class:'inote inote-'+tone,role:tone==='warn'?'note':null},text)},
 source(text){return h('p',{class:'isource'},h('span',{class:'k'},'Source'),' '+text)},
 table(lang,{caption,cols,rows,sel,onPick,cid,rowLabel}){return h('div',{class:'tscroll',tabindex:'0',role:'region','aria-label':caption+' · '+lang},h('table',{class:{Basic:'b-table',Teenage:'t-table',Apple:'a-table'}[lang]},h('caption',{class:'sr'},caption),
  h('thead',{},h('tr',{},cols.map((c,i)=>h('th',{scope:'col',class:c.num?'num':''},c.label)))),
  h('tbody',{},rows.map(r=>h('tr',{class:r.id===sel?'selected':''},cols.map((c,i)=>{const v=c.get(r),cell=v==null?h('span',{class:'unknown'},'Unknown'):v
   if(i===0&&onPick)return h('th',{scope:'row'},h('button',{type:'button',class:'cellpick','aria-pressed':String(r.id===sel),'data-cid':cid+'.'+r.id,'aria-label':(rowLabel?rowLabel(r):String(v))+(r.id===sel?', selected':''),onclick:()=>onPick(r.id,cid+'.'+r.id)},cell))
   return i===0?h('th',{scope:'row'},cell):h('td',{class:c.num?'num':''},cell)}))))))}
}

// Keeps chart text at a constant on-screen size whatever width the chart is given.
const chartFit=typeof ResizeObserver!=='undefined'?new ResizeObserver(es=>{for(const e of es)fitChart(e.target)}):null
function fitChart(svg){const vb=svg.viewBox&&svg.viewBox.baseVal,w=svg.getBoundingClientRect().width;if(vb&&w)svg.style.setProperty('--u',(vb.width/w).toFixed(4))}
function fitCharts(root){for(const svg of root.querySelectorAll('svg.chart')){fitChart(svg);if(chartFit)chartFit.observe(svg)}}

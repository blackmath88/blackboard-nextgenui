// Instruments · contracts rendered in three languages. Views are plain functions of host state.
// HTML 02 Comparison and Tasks are ported unchanged in behaviour; Tasks now serves both domains.
'use strict'
const WEIGHT={min:1,max:5,onPreview:w=>previewWeight(w),onCommit:(v,cid)=>send(M.SetWeight(v),cid)}
const done=m=>m.tasks.filter(t=>t.status==='done').length
const statusOpts=STATUSES.map(s=>({value:s.id,label:s.label}))
function previewWeight(w){
 for(const el of document.querySelectorAll('[data-live-weight]'))el.textContent=el.dataset.liveWeight.replace('#',w)
 for(const v of rank(w)){
  for(const el of document.querySelectorAll('[data-live-score="'+v.id+'"]'))el.textContent=v.score
  for(const el of document.querySelectorAll('[data-live-bar="'+v.id+'"]'))el.style.setProperty('--v',v.score/100)}
}
const live=(id,s)=>({'data-live-score':id})
const bar=(cls,v)=>h('span',{class:cls,'data-live-bar':v.id,style:{'--v':v.score/100}},h('i'))
function moveFocus(t,dir){const i=Fixture.statuses.findIndex(s=>s.id===t.status)+dir;return i<=0||i>=Fixture.statuses.length-1?'tasks.card.'+t.id:'tasks.move.'+t.id+'.'+(dir>0?'next':'prev')}
function laneStep(t,dir){const s=Fixture.statuses,i=s.findIndex(x=>x.id===t.status)+dir;return s[i]}
function dragCard(t){return {draggable:'true',ondragstart:e=>{e.dataTransfer.setData('text/plain',t.id);e.dataTransfer.effectAllowed='move'}}}
function dropLane(s,d){return {ondragover:e=>{e.preventDefault();e.currentTarget.classList.add('over')},ondragleave:e=>e.currentTarget.classList.remove('over'),ondrop:e=>{e.preventDefault();const id=e.dataTransfer.getData('text/plain');send(M.MoveTask(d,id,s.id),'tasks.card.'+id)}}}
function savedText(){const c=C().choice;return c?c.name+' ('+c.score+') at ×'+c.weight:null}
function sourceLink(cls,text){const c=C().choice;return c&&h('button',{type:'button',class:cls,'data-cid':'comparison.source','aria-label':(text||'from turn '+c.sourceTurn.slice(1))+' · show source in conversation',onclick:()=>showTurn(c.sourceTurn)},text||'from turn '+c.sourceTurn.slice(1))}
function drift(){const c=C().choice;if(!c)return null;const l=leader(C().weight);return (l.id!==c.venueId||C().weight!==c.weight)?'Working result '+l.name+' ('+l.score+') at ×'+C().weight+' · saved '+c.name+' ('+c.score+') at ×'+c.weight:null}
function draftRow(lang,d){const m=W(d)

 if(lang==='Basic')return h('div',{class:'b-draft'},kit.input('New task',m.draft,v=>{update1(d,M.SetDraft(d,v))},'Name a task',{cid:'tasks.draft',onEnter:()=>send(M.AddTask(d),'tasks.draft')}),kit.button('Add',()=>send(M.AddTask(d),'tasks.draft'),'secondary',{cid:'tasks.add'}))
 if(lang==='Teenage')return h('div',{class:'t-draft'},h('label',{class:'t-well'},h('span',{class:'legend'},'New task'),h('input',{value:m.draft,placeholder:'NAME A TASK','data-cid':'tasks.draft',autocomplete:'off',oninput:e=>{update1(d,M.SetDraft(d,e.target.value))},onkeydown:e=>{if(e.key==='Enter')send(M.AddTask(d),'tasks.draft')}})),h('button',{type:'button',class:'t-key','data-cid':'tasks.add',onclick:()=>send(M.AddTask(d),'tasks.draft')},h('span',{class:'cap'}),h('span',{class:'legend'},'Add')))
 return h('div',{class:'a-draft'},h('label',{},h('span',{class:'sr'},'New task'),h('input',{value:m.draft,placeholder:'New task','data-cid':'tasks.draft',autocomplete:'off',oninput:e=>{update1(d,M.SetDraft(d,e.target.value))},onkeydown:e=>{if(e.key==='Enter')send(M.AddTask(d),'tasks.draft')}})),h('button',{type:'button',class:'a-add','data-cid':'tasks.add','aria-label':'Add task',onclick:()=>send(M.AddTask(d),'tasks.draft')},'+'))
}

// ---------- Comparison ----------
function comparison(lang,rep,placement,ctx={}){
 if(lang==='Teenage')return tComparison(rep,placement,ctx)
 if(lang==='Apple')return aComparison(rep,placement,ctx)
 return bComparison(rep,placement,ctx)
}
function venueOpts(rows){return rows.map(v=>({value:v.id,label:v.name,v,aria:v.name+', score '+v.score}))}
function bComparison(rep,placement,ctx){
 const w=C().weight,rows=rank(w),sel=rows.find(r=>r.id===C().selected)||rows[0]
 if(placement==='inline')return h('div',{class:'b-inline','data-cid':'comparison.inline'},
  h('p',{},h('strong',{},rows[0].name),' leads with ',h('b',live(rows[0].id),rows[0].score),' at ',h('span',{'data-live-weight':'×#'},'×'+w),'.'),
  h('div',{class:'b-mini','aria-hidden':'true'},rows.map(v=>h('span',{},v.name,bar('b-track',v)))),
  ctx.open&&kit.button('Open comparison',ctx.open,'secondary',{cid:'comparison.open'}))
 const range=h('input',{type:'range',class:'basic-range',min:1,max:5,step:1,value:w,'data-cid':'comparison.weight',oninput:e=>previewWeight(+e.target.value),onchange:e=>send(M.SetWeight(+e.target.value),'comparison.weight')})
 const weight=h('label',{class:'b-weight'},h('span',{class:'b-row'},h('span',{},'Last train · importance'),h('output',{'data-live-weight':'×#'},'×'+w)),range,h('span',{class:'b-row b-scale','aria-hidden':'true'},h('span',{},'Equal to price'),h('span',{},'5× price')))
 const body=rep==='matrix'?h('table',{class:'b-table'},h('caption',{class:'sr'},'Venue matrix at ×'+w),h('thead',{},h('tr',{},['Venue','Price','Last train','Score'].map(t=>h('th',{scope:'col'},t)))),
   h('tbody',{},rows.map(v=>h('tr',{class:v.id===sel.id?'selected':''},h('th',{scope:'row'},h('button',{type:'button',class:'b-pick','aria-pressed':String(v.id===sel.id),'data-cid':'comparison.select.'+v.id,'aria-label':'Select '+v.name,onclick:()=>send(M.Select(v.id),'comparison.select.'+v.id)},h('span',{class:'dot'}),v.name)),h('td',{},v.price),h('td',{},v.train),h('td',{},h('b',live(v.id),v.score))))))
  :radios('Venues ranked by score',venueOpts(rows),sel.id,(id,c)=>send(M.Select(id),c),{cid:'comparison.select',cls:'b-scores',content:o=>[h('span',{class:'dot'}),h('span',{class:'name'},o.v.name),bar('b-track',o.v),h('b',live(o.v.id),o.v.score)]})
 return h('div',{class:'b-compare '+placement,'data-cid':'comparison.'+rep},weight,body,
  placement==='full'&&h('p',{class:'b-help'},'Score out of 100 · round((price + weight × train) ÷ (1 + weight))'),
  drift()&&placement==='full'&&h('p',{class:'b-drift'},drift()),
  h('div',{class:'b-foot'},h('p',{class:'b-saved'},savedText()?['Saved · '+savedText()+' · ',sourceLink('b-link')]:'No decision saved'),
   h('div',{class:'b-actions'},placement==='full'&&kit.button('Undo',()=>send(M.UndoWeight(),'comparison.undo'),'secondary',{cid:'comparison.undo',disabled:!C().weightHistory.length}),kit.button('Save '+sel.name,()=>send(M.Save(),'comparison.save'),'primary',{cid:'comparison.save'}))))
}
function tLcd(text,cls){return h('span',{class:'t-lcd '+(cls||'')},text)}
function tComparison(rep,placement,ctx){
 const w=C().weight,rows=rank(w),sel=rows.find(r=>r.id===C().selected)||rows[0]
 if(placement==='inline')return h('div',{class:'t-inline','data-cid':'comparison.inline'},h('span',{class:'legend'},'Lead'),h('span',{class:'t-lcd'},rows[0].name.toUpperCase()+' ',h('b',live(rows[0].id),rows[0].score)),h('span',{class:'t-lcd small','data-live-weight':'×#'},'×'+w),
  ctx.open&&h('button',{type:'button',class:'t-key small','data-cid':'comparison.open',onclick:ctx.open},h('span',{class:'cap'}),h('span',{class:'legend'},'Open')))
 const fader=h('div',{class:'t-module fader-bay'},h('span',{class:'legend'},'Train'),slider({...WEIGHT,cid:'comparison.weight',label:'Last train importance',value:w,vertical:true,cls:'t-fader',ticks:[1,2,3,4,5].map(v=>({v,label:v}))}),h('span',{class:'t-lcd big','data-live-weight':'×#'},'×'+w))
 const glass=rep==='matrix'
  ?h('div',{class:'t-glass matrix'},h('table',{},h('caption',{class:'sr'},'Venue matrix at ×'+w),h('thead',{},h('tr',{},['Venue','Price','Train','Score'].map(t=>h('th',{scope:'col'},t)))),h('tbody',{},rows.map(v=>h('tr',{class:v.id===sel.id?'lit':''},h('th',{scope:'row'},v.name),h('td',{},v.price),h('td',{},v.train),h('td',{},h('b',live(v.id),v.score)))))))
  :h('div',{class:'t-glass'},rows.map(v=>h('div',{class:'t-glass-row'+(v.id===sel.id?' lit':'')},h('span',{class:'name'},v.name),bar('t-bar',v),h('b',live(v.id),v.score))))
 const keys=h('div',{class:'t-keys'},radios('Select venue',venueOpts(Fixture.venues.map(v=>rows.find(r=>r.id===v.id))),sel.id,(id,c)=>send(M.Select(id),c),{cid:'comparison.select',cls:'t-keyrow',content:o=>[h('span',{class:'cap'},h('i',{class:'pip'})),h('span',{class:'legend'},o.v.name)]}),
  h('span',{class:'t-keyrow'},placement==='full'&&h('button',{type:'button',class:'t-key','data-cid':'comparison.undo',disabled:!C().weightHistory.length,onclick:()=>send(M.UndoWeight(),'comparison.undo')},h('span',{class:'cap'}),h('span',{class:'legend'},'Undo')),
   h('button',{type:'button',class:'t-key commit','data-cid':'comparison.save','aria-label':'Save '+sel.name,onclick:()=>send(M.Save(),'comparison.save')},h('span',{class:'cap'}),h('span',{class:'legend'},'Save'))))
 return h('div',{class:'t-instrument t-compare '+placement,'data-cid':'comparison.'+rep},
  h('div',{class:'t-plate head'},h('span',{class:'legend'},'Price + last train × weight'),h('span',{class:'legend dim'},'Score / 100')),
  h('div',{class:'t-plate t-body'},fader,glass),
  h('div',{class:'t-plate'},keys),
  h('div',{class:'t-plate t-saved'},h('span',{class:'legend'},'Saved'),C().choice?[tLcd(C().choice.name.toUpperCase()+' '+C().choice.score+' ×'+C().choice.weight),sourceLink('t-link','T'+C().choice.sourceTurn.slice(1))]:h('span',{class:'legend dim'},'Nothing saved'),
   drift()&&placement==='full'&&h('span',{class:'t-drift'},h('i',{class:'pip ochre'}),'Working result differs')))
}
function aComparison(rep,placement,ctx){
 const w=C().weight,rows=rank(w),sel=rows.find(r=>r.id===C().selected)||rows[0]
 const summary=(onPress,expanded)=>h('button',{type:'button',class:'a-summary','data-cid':'comparison.expand','aria-expanded':String(!!expanded),onclick:onPress},h('span',{},rows[0].name+' leads · '),h('b',live(rows[0].id),rows[0].score),h('span',{class:'chev','aria-hidden':'true'},'›'))
 if(placement==='inline'){
  if(ctx.open)return h('span',{class:'a-inline'},summary(ctx.open,ctx.expanded))
  return h('div',{class:'a-inline'+(ui.expanded?' open':'')},h('p',{},'With the last train at ',h('span',{'data-live-weight':'×#'},'×'+w),', ',summary(()=>{ui.expanded=!ui.expanded;ui.entering=ui.expanded;render('comparison.expand')},ui.expanded),' ahead of '+rows[1].name+'.'),
   ui.expanded&&h('div',{class:'a-expand'+(ui.entering?' enter':'')},aComparison(rep,'compact',ctx)))
 }
 const weight=h('div',{class:'a-weight'},h('div',{class:'a-row'},h('span',{},'Last train matters'),h('b',{'data-live-weight':'#×'},w+'×')),
  slider({...WEIGHT,cid:'comparison.weight',label:'Last train importance',value:w,glide:true,cls:'a-slider',ticks:[{v:1,label:'Same'},{v:5,label:'5×'}]}))
 const list=rep==='matrix'
  ?h('table',{class:'a-table'},h('caption',{class:'sr'},'Venue matrix at ×'+w),h('thead',{},h('tr',{},['','Price','Train','Score'].map((t,i)=>h('th',{scope:'col'},i?t:h('span',{class:'sr'},'Venue'))))),h('tbody',{},rows.map(v=>h('tr',{class:v.id===sel.id?'selected':''},h('th',{scope:'row'},h('button',{type:'button',class:'a-pick','aria-pressed':String(v.id===sel.id),'data-cid':'comparison.select.'+v.id,'aria-label':'Select '+v.name,onclick:()=>send(M.Select(v.id),'comparison.select.'+v.id)},h('span',{class:'check'}),v.name)),h('td',{},v.price),h('td',{},v.train),h('td',{},h('b',live(v.id),v.score))))))
  :radios('Venues ranked by score',venueOpts(rows),sel.id,(id,c)=>send(M.Select(id),c),{cid:'comparison.select',cls:'a-group',content:o=>[h('span',{class:'check'}),h('span',{class:'a-name'},o.v.name,h('small',{},'Price '+o.v.price+' · Train '+o.v.train)),h('b',live(o.v.id),o.v.score),bar('a-bar',o.v)]})
 return h('div',{class:'a-compare '+placement,'data-cid':'comparison.'+rep},
  placement==='full'&&h('div',{class:'a-title'},h('p',{class:'a-h'},'Venues'),h('p',{},'Ranked by price and last train')),
  weight,list,
  h('p',{class:'a-saved'},C().choice?['Saved ',h('b',{},C().choice.name),' · '+C().choice.score+' at '+C().choice.weight+'× · ',sourceLink('a-link')]:'Nothing saved yet'),
  drift()&&placement==='full'&&h('p',{class:'a-drift'},drift()),
  h('div',{class:'a-bar-tools'},placement==='full'&&h('button',{type:'button',class:'a-plain','data-cid':'comparison.undo',disabled:!C().weightHistory.length,onclick:()=>send(M.UndoWeight(),'comparison.undo')},'Undo'),
   h('button',{type:'button',class:'a-fill','data-cid':'comparison.save',onclick:()=>send(M.Save(),'comparison.save')},'Save '+sel.name)))
}

// ---------- Tasks ----------
function tasks(lang,rep,placement,ctx={}){const d=ctx.domain||'concert',m=W(d)
 const view=({Basic:{status:bStatus,checklist:bChecklist,kanban:bKanban},Teenage:{status:tStatus,checklist:tChecklist,kanban:tKanban},Apple:{status:aStatus,checklist:aChecklist,kanban:aKanban}})[lang][rep]
 const list=placement==='inline'?m.tasks.slice(0,3):m.tasks
 const root=view(list,placement,m,d)
 root.dataset.cid='tasks.'+rep
 if(placement==='full')root.append(draftRow(lang,d))
 if(placement==='inline'&&ctx.open){const more=m.tasks.length-3
  root.append(lang==='Teenage'?h('button',{type:'button',class:'t-key small','data-cid':'tasks.open',onclick:ctx.open},h('span',{class:'cap'}),h('span',{class:'legend'},more>0?'+'+more:'Open')):
   lang==='Apple'?h('button',{type:'button',class:'a-plain','data-cid':'tasks.open',onclick:ctx.open},'Show all '+m.tasks.length+' ›'):kit.button('Open tasks',ctx.open,'secondary',{cid:'tasks.open'}))}
 return root
}
function bHead(m){return h('div',{class:'b-taskhead'},h('span',{},done(m)+' of '+m.tasks.length+' done'),h('span',{class:'b-progress','aria-hidden':'true',style:{'--v':done(m)/m.tasks.length}},h('i')))}
function bStatus(list,placement,m,d){return h('div',{class:'b-tasks '+placement},bHead(m),list.map(t=>h('label',{class:'b-task'},h('span',{},t.title),
 h('select',{class:'basic-input basic-select','data-cid':'tasks.status.'+t.id,onchange:e=>send(M.MoveTask(d,t.id,e.target.value),'tasks.status.'+t.id)},Fixture.statuses.map(s=>h('option',{value:s.id,selected:s.id===t.status},s.label))))))}
function bChecklist(list,placement,m,d){return h('div',{class:'b-tasks '+placement},bHead(m),list.map(t=>h('div',{class:'b-check-row'},kit.checkbox({label:t.title,checked:t.status==='done',cid:'tasks.check.'+t.id,onToggle:c=>send(M.CheckTask(d,t.id,c),'tasks.check.'+t.id),extra:t.status==='doing'&&h('span',{class:'b-tag'},'Doing')}))))}
function bKanban(list,placement,m,d){return h('div',{class:'b-kanban '+placement},Fixture.statuses.map(s=>{const items=list.filter(t=>t.status===s.id)
 return h('div',{role:'group',class:'b-lane','aria-label':s.label+', '+items.length+' tasks',...dropLane(s,d)},h('p',{class:'lane-title'},s.label,h('span',{},items.length)),
  h('ul',{},items.map(t=>{const p=laneStep(t,-1),n=laneStep(t,1)
   return h('li',{class:'b-card','data-cid':'tasks.card.'+t.id,tabindex:'-1',...dragCard(t)},h('span',{},t.title),h('span',{class:'b-moves'},
    kit.button('←',()=>send(M.MoveTask(d,t.id,p.id),moveFocus(t,-1)),'quiet',{cid:'tasks.move.'+t.id+'.prev',disabled:!p,label:p?'Move '+t.title+' to '+p.label:'Already first'}),
    kit.button('→',()=>send(M.MoveTask(d,t.id,n.id),moveFocus(t,1)),'quiet',{cid:'tasks.move.'+t.id+'.next',disabled:!n,label:n?'Move '+t.title+' to '+n.label:'Already last'})))})),
  !items.length&&h('p',{class:'b-empty'},'No tasks'))}))}
function tMeter(m){const n=m.tasks.length,d=done(m);return h('div',{class:'t-plate head'},h('span',{class:'legend'},'Tasks · register'),h('span',{class:'t-meter','aria-hidden':'true'},m.tasks.map((_,i)=>h('i',{class:i<d?'on':''}))),tLcd(d+'-'+n),h('span',{class:'sr'},d+' of '+n+' done'))}
function pip(s){return h('i',{class:'pip '+s})}
function tStatus(list,placement,m,d){return h('div',{class:'t-instrument t-tasks '+placement},tMeter(m),h('div',{class:'t-sub'},list.map((t,i)=>h('div',{class:'t-plate t-task'},h('span',{class:'idx'},pad(i+1)),h('span',{class:'title'},t.title),
 radios('Status of '+t.title,statusOpts,t.status,(v,c)=>send(M.MoveTask(d,t.id,v),c),{cid:'tasks.status.'+t.id,cls:'t-register',content:o=>[pip(o.value),h('span',{},o.label)]})))))}
function tChecklist(list,placement,m,d){return h('div',{class:'t-instrument t-tasks '+placement},tMeter(m),h('div',{class:'t-sub'},list.map((t,i)=>h('div',{class:'t-plate t-task'},h('span',{class:'idx'},pad(i+1)),
 h('button',{type:'button',role:'checkbox',class:'t-toggle','aria-checked':String(t.status==='done'),'aria-label':t.title,'data-cid':'tasks.check.'+t.id,onclick:()=>send(M.CheckTask(d,t.id,t.status!=='done'),'tasks.check.'+t.id)},h('span',{class:'cap'})),
 h('span',{class:'title'},t.title),t.status==='doing'&&h('span',{class:'legend ochre'},pip('doing'),'Doing')))))}
function tKanban(list,placement,m,d){return h('div',{class:'t-instrument t-kanban '+placement},tMeter(m),h('div',{class:'t-bays'},Fixture.statuses.map(s=>{const items=list.filter(t=>t.status===s.id)
 return h('div',{role:'group',class:'t-bay','aria-label':s.label+', '+items.length+' tasks',...dropLane(s,d)},h('div',{class:'t-plate head'},pip(s.id),h('span',{class:'legend'},s.label),tLcd(pad(items.length),'small')),
  h('ul',{},items.map(t=>{const p=laneStep(t,-1),n=laneStep(t,1)
   return h('li',{class:'t-plate t-card','data-cid':'tasks.card.'+t.id,tabindex:'-1',...dragCard(t)},h('span',{class:'title'},t.title),h('span',{class:'t-moves'},
    h('button',{type:'button',class:'t-mini','data-cid':'tasks.move.'+t.id+'.prev',disabled:!p,'aria-label':p?'Move '+t.title+' to '+p.label:'Already first',onclick:()=>send(M.MoveTask(d,t.id,p.id),moveFocus(t,-1))},'◀'),
    h('button',{type:'button',class:'t-mini','data-cid':'tasks.move.'+t.id+'.next',disabled:!n,'aria-label':n?'Move '+t.title+' to '+n.label:'Already last',onclick:()=>send(M.MoveTask(d,t.id,n.id),moveFocus(t,1))},'▶')))})),
  h('div',{class:'t-plate t-fill','aria-hidden':'true'},!items.length&&h('span',{class:'legend dim'},'Empty')))})))}
function aHead(m){const d=done(m),n=m.tasks.length;return h('div',{class:'a-taskhead'},h('p',{class:'a-h'},'Tasks'),h('span',{},d+' of '+n+' done'),h('span',{class:'a-progress','aria-hidden':'true',style:{'--v':d/n}},h('i')))}
function aStatus(list,placement,m,d){return h('div',{class:'a-tasks '+placement},aHead(m),h('div',{class:'a-group'},list.map(t=>h('div',{class:'a-task'},h('span',{class:'a-name'},t.title),
 radios('Status of '+t.title,statusOpts,t.status,(v,c)=>send(M.MoveTask(d,t.id,v),c),{cid:'tasks.status.'+t.id,cls:'a-segmented'})))))}
function aChecklist(list,placement,m,d){return h('div',{class:'a-tasks '+placement},aHead(m),h('div',{class:'a-group'},list.map(t=>h('button',{type:'button',role:'checkbox',class:'a-task a-checkrow','aria-checked':String(t.status==='done'),'data-cid':'tasks.check.'+t.id,onclick:()=>send(M.CheckTask(d,t.id,t.status!=='done'),'tasks.check.'+t.id)},
 h('span',{class:'check'}),h('span',{class:'a-name'},t.title,t.status==='doing'&&h('small',{},'In progress'))))))}
function aKanban(list,placement,m,d){return h('div',{class:'a-tasks a-kanban '+placement},aHead(m),h('div',{class:'a-lanes'},Fixture.statuses.map(s=>{const items=list.filter(t=>t.status===s.id)
 return h('div',{role:'group',class:'a-lane','aria-label':s.label+', '+items.length+' tasks',...dropLane(s,d)},h('p',{class:'lane-title'},s.label,h('span',{},items.length)),
  h('ul',{},items.map(t=>h('li',{class:'a-card','data-cid':'tasks.card.'+t.id,tabindex:'-1',...dragCard(t)},h('span',{},t.title),aMoveMenu(t,d)))),
  !items.length&&h('p',{class:'a-empty'},'Nothing here'))})))}
function aMoveMenu(t,d){
 const open=ui.menu===t.id,trigger='tasks.menu.'+t.id
 const close=f=>{ui.menu=null;render(f||trigger)}
 return h('span',{class:'a-menuwrap'},h('button',{type:'button',class:'a-more','aria-haspopup':'menu','aria-expanded':String(open),'aria-label':'Move '+t.title,'data-cid':trigger,onclick:()=>{ui.menu=open?null:t.id;render(open?trigger:'tasks.menu.'+t.id+'.'+t.status)}},'•••'),
  open&&h('div',{class:'a-menu',role:'menu','aria-label':'Move '+t.title+' to',onkeydown:e=>{const items=[...e.currentTarget.querySelectorAll('[role=menuitemradio]')],i=items.indexOf(document.activeElement)
   if(e.key==='Escape'){e.preventDefault();close()}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();items[(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus()}else if(e.key==='Tab')close()}},
   Fixture.statuses.map(s=>h('button',{type:'button',role:'menuitemradio','aria-checked':String(s.id===t.status),'data-cid':'tasks.menu.'+t.id+'.'+s.id,onclick:()=>{ui.menu=null;send(M.MoveTask(d,t.id,s.id),'tasks.menu.'+t.id)}},s.label))))
}

// ---------- Comparison · reading columns (pattern 6) ----------
const NARRATIVE={'venue.depot':'Cheapest to hire and the largest room. The station is an 18-minute walk, so the last train is the risk.','venue.river':'In the middle on price and transport. The station is 9 minutes away.','venue.hall':'The most expensive hire. The station is 4 minutes from the door.'}
function columnsView(lang,placement){const m=C(),rows=Fixture.venues.map(v=>rank(m.weight).find(r=>r.id===v.id)),sel=m.selected
 const open=!!ui.disclose['weights.'+lang]
 return P.frame(lang,{title:'Venues side by side',meta:'Read first, score second',cid:'comparison.columns',cls:'columns '+placement},[
  h('div',{class:'cols'},rows.map(v=>h('div',{role:'group',class:'col'+(v.id===sel?' selected':''),'aria-label':v.name},h('p',{class:'col-name'},v.name),h('p',{class:'col-text'},NARRATIVE[v.id]),
   P.kv(lang,[{k:'Capacity',v:v.capacity+' people'},{k:'Walk to station',v:v.walk+' min'},{k:'Score at ×'+m.weight,v:String(v.score)}]),
   P.button(lang,v.id===sel?'Selected':'Select '+v.name,()=>send(M.Select(v.id),'comparison.select.'+v.id),{cid:'comparison.select.'+v.id,small:true,label:(v.id===sel?'Selected: ':'Select ')+v.name})))),
  h('div',{class:'disclose'},h('button',{type:'button',class:'disclose-btn','aria-expanded':String(open),'data-cid':'comparison.weights',onclick:()=>{ui.disclose['weights.'+lang]=!open;render('comparison.weights')}},open?'Hide the weighting':'Show the weighting'),
   open&&h('div',{class:'disclose-body'},P.slider(lang,{...WEIGHT,cid:'comparison.weight',label:'Last train · importance',short:'Train',value:m.weight,format:v=>'×'+v,live:'×#',scale:['Equal to price','5× price'],ticks:[1,2,3,4,5].map(v=>({v,label:v}))})))])}

// ---------- shared helpers for the new families ----------
const short=iso=>{const d=new Date(iso+'T12:00:00Z');return d.getUTCDate()+' '+MONTHS[d.getUTCMonth()]}
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const days=(a,b)=>Math.round((new Date(b+'T12:00:00Z')-new Date(a+'T12:00:00Z'))/864e5)
const pick=(c,inst)=>(id,cid)=>send(M.Pick(c.d,inst,id),cid)
const follow=(c,inst,cid)=>c.follow&&c.follow(inst,cid)
const statusTone={todo:'todo',doing:'doing',done:'done',blocked:'blocked',current:'doing','Confirmed':'done','Quote pending':'blocked','Quote requested':'doing'}
const STATUS_TEXT={todo:'To do',doing:'In progress',done:'Done',blocked:'Blocked',current:'Current'}
function linkBtn(c,text,inst,cid,before){return h('button',{type:'button',class:'ilink','data-cid':cid,onclick:()=>{if(before)before();follow(c,inst,cid)}},text,h('span',{'aria-hidden':'true'},' →'))}

// ---------- Summary (patterns 2, 3, 4) ----------
function signals(c){const m=c.m
 if(c.d==='concert'){const k=budgetLines(m),known=k.filter(x=>x.amount!=null).reduce((a,x)=>a+x.amount,0),dn=done(m),l=leader(m.weight)
  return {lead:m.choice?m.choice.name+' is saved. '+dn+' of '+m.tasks.length+' tasks are done.':'No venue is saved yet. '+l.name+' leads at ×'+m.weight+'.',
   readouts:[{v:String(days(TODAY,'2027-03-27')),l:'days to the concert'},{v:m.choice?m.choice.name:'None',l:m.choice?'saved venue':'venue saved',warn:!m.choice},{v:dn+'/'+m.tasks.length,l:'tasks done'},{v:money(known),l:'known costs, 1 unknown',warn:true}],
   attention:[{t:'Northside PA has not sent a price.',inst:'budget'},{t:'The last train time is unresolved.',inst:'evidence'},!m.choice&&{t:'No venue decision is saved.',inst:'comparison'}].filter(Boolean),
   basis:['Venue rate cards, Dec 2026','City Transit timetable, 1 Dec 2026','Task board, this session'],
   brief:['The concert is on 27 March 2027, '+days(TODAY,'2027-03-27')+' days from now. '+(m.choice?m.choice.name+' is saved as the venue ('+m.choice.score+' at ×'+m.choice.weight+').':'No venue is saved yet; '+l.name+' leads at ×'+m.weight+'.'),
    dn+' of '+m.tasks.length+' tasks are done. Known costs come to '+money(known)+'. The PA price is unknown, so the total is not final.','The last train time stays unresolved until City Transit publishes the March weekend timetable.']}}
 const p=plan(m.delay),open=m.decisions.filter(x=>x.status==='open').length
 return {lead:'One work package is blocked. Go-live '+fmtDate(p.goLive)+(m.delay?' in the scenario':'')+' against a 31 May deadline.',
  readouts:[{v:'Impl.',l:'phase 3 of 4'},{v:fmtDate(p.goLive),l:'go-live · '+(m.delay?'scenario +'+m.delay+' w':'baseline'),warn:p.overrunWeeks>0},{v:'1',l:'blocked work package',warn:true},{v:String(open),l:'open decision'+(open===1?'':'s'),warn:open>0}],
  attention:[{t:'WP2 Data migration is blocked: the impact assessment is not signed off.',inst:'outline',pick:['outline','wp.2']},{t:'The migration estimate is disputed: 6 or 14 weeks.',inst:'evidence'},{t:'The phase report needed for release does not exist.',inst:'steps'}],
  basis:['Handover file, Mara Lind','Vendor offer V-03','IT Operations estimate O-07','Steering minutes S-11'],
  brief:['Riverside’s citizen portal is in Implementation, the third of four phases. Go-live is planned for '+fmtDate(p.goLive)+(m.delay?' if migration slips '+m.delay+' weeks':'')+'; the deadline is 31 May.',
   'Data migration is blocked until data protection signs off the impact assessment. Its duration is disputed: the vendor says 6 weeks, IT Operations says 14, and they measure different scopes.','One decision is recorded (two-phase rollout). Choosing the migration estimate is open and belongs to you.']}}
function iSummary(c){const {lang}=c,g=signals(c)
 if(c.placement==='inline')return h('div',{class:'inline-lead lang-'+lc(lang)},h('p',{},g.lead),P.readout(lang,g.readouts[1].v,g.readouts[1].l,{warn:g.readouts[1].warn}),c.open&&P.button(lang,'Open summary',c.open,{cid:'summary.open',small:true}))
 if(c.rep==='brief')return P.frame(lang,{title:'Brief',meta:'Same facts, written to forward',cid:'summary.brief'},[h('div',{class:'brief'},g.brief.map(t=>h('p',{},t))),P.note(lang,'A brief hides the levers. Open the instruments to change anything.')])
 const key='basis.'+c.d+lang,open=!!ui.disclose[key]
 return P.frame(lang,{title:'Where we stand',meta:c.d==='hermes'?'Riverside portal':'Concert, 27 March',cid:'summary.signals'},[
  h('div',{class:'readouts'},g.readouts.map(r=>P.readout(lang,r.v,r.l,{warn:r.warn}))),
  h('div',{class:'attention'},h('p',{class:'sub'},'Needs attention'),h('ul',{},g.attention.map(a=>{const pre=a.pick?()=>update1(c.d,M.Pick(c.d,a.pick[0],a.pick[1])):null
   return h('li',{},h('span',{},a.t),' ',linkBtn(c,'Open '+Catalogue.instrument(a.inst).name.toLowerCase(),a.inst,'summary.go.'+a.inst,pre))}))),
  c.placement==='full'&&h('div',{class:'disclose'},h('button',{type:'button',class:'disclose-btn','aria-expanded':String(open),'data-cid':'summary.basis',onclick:()=>{ui.disclose[key]=!open;render('summary.basis')}},open?'Hide the basis':'Show the basis'),open&&h('ul',{class:'disclose-body basis'},g.basis.map(b=>h('li',{},b))))])}

// ---------- Fact sheet · Entity ----------
function iFactsheet(c){const {lang,m}=c,id=c.m.sel.factsheet
 if(c.d==='concert'){const v=rank(m.weight).find(x=>x.id===(Fixture.venues.some(x=>x.id===id)?id:'venue.hall'))
  const rows=[{k:'Capacity',v:v.capacity+' people'},{k:'Hire',v:money(v.hire)},{k:'Walk to station',v:v.walk+' min'},{k:'Price rating',v:v.price+' / 100'},{k:'Last train rating',v:v.train+' / 100'},{k:'Score at ×'+m.weight,v:String(v.score),note:m.choice&&m.choice.venueId===v.id?'Saved decision':null},{k:'Step-free access',v:null}]
  if(c.placement==='inline')return h('div',{class:'inline-lead lang-'+lc(lang)},h('p',{},h('b',{},v.name),' · '+v.capacity+' people · '+v.walk+' min to the station'),P.source('Venue rate cards, Dec 2026'))
  return P.frame(lang,{title:v.name,meta:'Venue',cid:'factsheet.card'},[P.seg(lang,'Venue',Fixture.venues.map(x=>({value:x.id,label:x.name})),v.id,pick(c,'factsheet'),'factsheet.pick'),P.kv(lang,c.placement==='compact'?rows.slice(0,4).concat(rows.slice(-1)):rows),P.source('Venue rate cards, Dec 2026 · walk times from City Transit')])}
 const w=HermesData.wps.find(x=>x.id===id)||HermesData.wps[1],ph=HermesData.phases.find(p=>p.id===w.parent)
 const rows=[{k:'Phase',v:ph.title},{k:'Owner',v:w.owner},{k:'Status',v:P.tag(lang,statusTone[w.status],STATUS_TEXT[w.status])},{k:'Depends on',v:w.dependsOn.length?w.dependsOn.map(x=>HermesData.wps.find(y=>y.id===x).title).join(', '):'Nothing'},
  {k:'Duration',v:w.disputed?'Disputed: 6 or 14 weeks':w.weeks==null?null:w.weeks+' weeks',note:w.disputed?'See evidence':null},w.blocker&&{k:'Blocked by',v:w.blocker}].filter(Boolean)
 if(c.placement==='inline')return h('div',{class:'inline-lead lang-'+lc(lang)},h('p',{},h('b',{},w.id.toUpperCase().replace('.',' ')+' '+w.title),' · '+STATUS_TEXT[w.status]+' · '+w.owner),P.source('Project record, handover file'))
 return P.frame(lang,{title:w.title,meta:w.id.toUpperCase().replace('.',''),cid:'factsheet.card'},[P.seg(lang,'Work package',HermesData.wps.map(x=>({value:x.id,label:x.id.toUpperCase().replace('.',''),aria:x.title})),w.id,pick(c,'factsheet'),'factsheet.pick'),P.kv(lang,rows),P.source('Project record, handover file from Mara Lind')])}

// ---------- Ledger · Collection (patterns 10, 13, 17) ----------
function ledgerRows(c){if(c.d==='concert')return budgetLines(c.m).map(l=>({id:l.id,name:l.name,kind:l.kind,status:l.status,amount:l.amount,source:l.source}))
 return HermesData.wps.map(w=>({id:w.id,name:w.title,kind:w.owner,status:STATUS_TEXT[w.status],raw:w.status,amount:w.disputed?null:w.weeks,source:'Project record'}))}
function iLedger(c){const {lang}=c,f=c.m.filters.ledger,all=ledgerRows(c),q=f.q.trim().toLowerCase()
 const statuses=c.d==='concert'?[['all','All'],['Confirmed','Confirmed'],['open','Open']]:[['all','All'],['open','Open'],['blocked','Blocked'],['done','Done']]
 const match=r=>(!q||(r.name+' '+r.kind).toLowerCase().includes(q))&&(!f.unknownOnly||r.amount==null)&&(f.status==='all'||(c.d==='concert'?(f.status==='open'?r.status!=='Confirmed':r.status===f.status):(f.status==='open'?r.raw!=='done':r.raw===f.status)))
 const rows=all.filter(match),known=rows.filter(r=>r.amount!=null),sel=rows.find(r=>r.id===c.m.sel.ledger)
 const search=lang==='Basic'?kit.input('Search',f.q,v=>send(M.Filter(c.d,'ledger',{q:v}),'ledger.search'),c.d==='concert'?'Supplier or kind':'Work package or owner',{cid:'ledger.search'})
  :h('label',{class:lang==='Teenage'?'t-well':'a-search'},h('span',{class:lang==='Teenage'?'legend':'sr'},'Search'),h('input',{value:f.q,placeholder:lang==='Teenage'?'FIND':'Search','data-cid':'ledger.search',autocomplete:'off',oninput:e=>send(M.Filter(c.d,'ledger',{q:e.target.value}),'ledger.search')}))
 const unit=c.d==='concert'?'Cost':'Weeks'
 return P.frame(lang,{title:c.d==='concert'?'Suppliers':'Work packages',meta:rows.length+' of '+all.length,cid:'ledger.table'},[
  h('div',{class:'filters'},search,P.seg(lang,'Status',statuses.map(([value,label])=>({value,label})),f.status,(v,cid)=>send(M.Filter(c.d,'ledger',{status:v}),cid),'ledger.status'),P.toggle(lang,{label:'Unknown only',checked:f.unknownOnly,onToggle:v=>send(M.Filter(c.d,'ledger',{unknownOnly:v}),'ledger.unknown'),cid:'ledger.unknown'})),
  rows.length?P.table(lang,{caption:'Filtered list',cid:'ledger.row',sel:c.m.sel.ledger,onPick:(id,cid)=>send(M.Pick(c.d,'ledger',c.m.sel.ledger===id?null:id),cid),rowLabel:r=>r.name,
   cols:[{label:c.d==='concert'?'Supplier':'Work package',get:r=>r.name},{label:c.d==='concert'?'Kind':'Owner',get:r=>r.kind},{label:'Status',get:r=>r.status},{label:unit,num:true,get:r=>r.amount==null?null:c.d==='concert'?money(r.amount):String(r.amount)}],rows}):P.note(lang,'No rows match these filters.'),
  h('p',{class:'summary-line'},rows.length+' shown · '+(rows.length-known.length)+' unknown'+(c.d==='concert'?' · known total '+money(known.reduce((a,r)=>a+r.amount,0)):'')),
  sel&&h('div',{class:'drill'},P.kv(lang,[{k:'Status',v:sel.status},{k:unit,v:sel.amount==null?null:String(sel.amount)},{k:'Source',v:sel.source}]),c.d==='hermes'&&linkBtn(c,'Open the fact sheet','factsheet','ledger.factsheet',()=>update1(c.d,M.Pick(c.d,'factsheet',sel.id))))])}

// ---------- Outline · Hierarchy ----------
function outlineNodes(m){const out=[],kids=p=>[...HermesData.wps.filter(w=>w.parent===p),...HermesData.deliverables.filter(x=>x.parent===p)]
 const walk=(n,level,parent)=>{const k=kids(n.id);out.push({id:n.id,title:n.title,status:n.status,level,parent,has:k.length>0});if(k.length&&m.expanded[n.id])k.forEach(x=>walk(x,level+1,n.id))}
 HermesData.phases.forEach(p=>walk(p,1,null));return out}
function iOutline(c){const {lang,m}=c
 if(c.d!=='hermes')return P.note(lang,Catalogue.UNSUPPORTED_DOMAIN_NOTE)
 const nodes=outlineNodes(m),sel=m.sel.outline,focusId=nodes.some(n=>n.id===sel)?sel:nodes[0].id
 const go=(id)=>send(M.Pick('hermes','outline',id),'outline.node.'+id)
 const key=(e,n,i)=>{const k=e.key;let t=null
  if(k==='ArrowDown')t=nodes[i+1];else if(k==='ArrowUp')t=nodes[i-1];else if(k==='Home')t=nodes[0];else if(k==='End')t=nodes[nodes.length-1]
  else if(k==='ArrowRight'){if(n.has&&!m.expanded[n.id]){e.preventDefault();return send(M.Toggle('hermes',n.id),'outline.node.'+n.id)}t=nodes[i+1]&&nodes[i+1].parent===n.id?nodes[i+1]:null}
  else if(k==='ArrowLeft'){if(n.has&&m.expanded[n.id]){e.preventDefault();return send(M.Toggle('hermes',n.id),'outline.node.'+n.id)}t=nodes.find(x=>x.id===n.parent)}
  else if(k==='Enter'||k===' '){e.preventDefault();return go(n.id)}
  if(t){e.preventDefault();ui.outlineFocus=t.id;go(t.id)}}
 const s=HermesData.wps.find(w=>w.id===sel)||HermesData.deliverables.find(d=>d.id===sel)||HermesData.phases.find(p=>p.id===sel)
 return P.frame(lang,{title:'Project outline',meta:'4 phases · 6 work packages',cid:'outline.tree'},[
  h('ul',{role:'tree','aria-label':'Project outline',class:'tree'},nodes.map((n,i)=>h('li',{role:'treeitem','aria-level':n.level,'aria-expanded':n.has?String(!!m.expanded[n.id]):null,'aria-selected':String(n.id===sel),tabindex:n.id===focusId?'0':'-1','data-cid':'outline.node.'+n.id,class:'tree-item lv'+n.level+(n.id===sel?' selected':''),style:{'--lv':n.level},
   onclick:e=>{if(e.target.closest('.twist'))return;go(n.id)},onkeydown:e=>key(e,n,i)},
   n.has?h('span',{class:'twist','aria-hidden':'true',onclick:()=>send(M.Toggle('hermes',n.id),'outline.node.'+n.id)},m.expanded[n.id]?'▾':'▸'):h('span',{class:'twist leaf','aria-hidden':'true'}),
   h('i',{class:'pip '+(statusTone[n.status]||'todo'),'aria-hidden':'true'}),h('span',{class:'tree-title'},n.title),h('span',{class:'sr'},', '+(STATUS_TEXT[n.status]||n.status))))),
  s&&P.kv(lang,[{k:'Selected',v:s.title},{k:'Status',v:P.tag(lang,statusTone[s.status]||'todo',STATUS_TEXT[s.status]||s.status)},s.owner&&{k:'Owner',v:s.owner},s.blocker&&{k:'Blocked by',v:s.blocker}].filter(Boolean)),
  c.placement==='full'&&P.note(lang,'Arrow keys move, Right opens a branch, Left closes it, Enter selects.')])}

// ---------- Stage plan · Anatomy ----------
function iStageplan(c){const {lang,m}=c;if(c.d!=='concert')return P.note(lang,Catalogue.UNSUPPORTED_DOMAIN_NOTE)
 const parts=ConcertData.stage,sel=m.sel.stageplan,p=parts.find(x=>x.id===sel)||parts[0]
 const svg=s('svg',{viewBox:'0 0 100 100',class:'chart plan','aria-hidden':'true',preserveAspectRatio:'xMidYMid meet'},s('rect',{x:1,y:1,width:98,height:98,class:'ch-frame',rx:1.5}),
  parts.map(x=>s('g',{class:'part'+(x.id===sel?' sel':''),onclick:()=>send(M.Pick('concert','stageplan',x.id),'stageplan.pick.'+x.id)},s('rect',{x:x.x,y:x.y,width:x.w,height:x.h,rx:1}),s('text',{x:x.x+x.w/2,y:x.y+x.h/2+1.5,'text-anchor':'middle'},x.label))))
 return P.frame(lang,{title:'Stage plan',meta:'Hall · 7 parts',cid:'stageplan.plan'},[{screen:svg},
  h('div',{class:'split'},P.rows(lang,'Parts',parts.map(x=>({value:x.id,label:x.label})),sel,pick(c,'stageplan'),'stageplan.pick',o=>[h('span',{class:'row-title'},o.label)]),
   P.kv(lang,[{k:'Part',v:p.label},{k:'Notes',v:p.note}]))])}

// ---------- Budget · Composition ----------
function iBudget(c){const {lang,m}=c;if(c.d!=='concert')return P.note(lang,Catalogue.UNSUPPORTED_DOMAIN_NOTE)
 const lines=budgetLines(m),known=lines.filter(l=>l.amount!=null),total=known.reduce((a,l)=>a+l.amount,0),unknown=lines.filter(l=>l.amount==null),sel=m.sel.budget
 const bar=h('div',{class:'stack',role:'img','aria-label':'Known costs '+money(total)+' split across '+known.length+' lines. '+unknown.length+' unknown line outside the total.'},
  known.map(l=>h('span',{class:'seg'+(l.id===sel?' sel':''),style:{'--w':l.amount/total},title:l.name},h('span',{class:'seg-label'},l.amount/total>.16?l.kind:''))),
  unknown.map(l=>h('span',{class:'seg unknown'+(l.id===sel?' sel':'')},'?')))
 if(c.placement==='inline')return h('div',{class:'inline-lead lang-'+lc(lang)},h('p',{},'Known costs '+money(total)+'. '+unknown.length+' price unknown, so the total is not final.'),bar)
 return P.frame(lang,{title:'Budget',meta:'Known '+money(total)+' + '+unknown.length+' unknown',cid:'budget.shares'},[{screen:bar},
  P.rows(lang,'Budget lines',lines.map(l=>({value:l.id,label:l.name,l})),sel,(id,cid)=>send(M.Pick('concert','budget',sel===id?null:id),cid),'budget.line',o=>[h('span',{class:'row-title'},o.l.name),h('span',{class:'row-num'+(o.l.amount==null?' unknown':'')},o.l.amount==null?'Unknown':money(o.l.amount)),h('span',{class:'row-meta'},o.l.amount==null?'not in total':Math.round(o.l.amount/total*100)+'%')]),
  P.note(lang,'Shares are of known costs only. The PA quote is pending, so it is shown as unknown rather than zero.')])}

// ---------- Stakeholders · Network ----------
function iStakeholders(c){const {lang,m}=c,D=c.d==='concert'?ConcertData:HermesData,A=D.actors,sel=m.sel.stakeholders,n=A.length
 const pos=Object.fromEntries(A.map((a,i)=>[a.id,{x:50+38*Math.cos(2*Math.PI*i/n-Math.PI/2),y:50+38*Math.sin(2*Math.PI*i/n-Math.PI/2)}]))
 const rel=D.relations,mine=rel.filter(r=>r[0]===sel||r[2]===sel),nm=id=>A.find(a=>a.id===id).name
 const list=P.rows(lang,'People and groups',A.map(a=>({value:a.id,label:a.name,a})),sel,pick(c,'stakeholders'),'stakeholders.pick',o=>[h('span',{class:'row-title'},o.a.name),h('span',{class:'row-meta'},o.a.role)])
 const sentences=h('ul',{class:'relations'},(c.rep==='list'?rel:mine).map(r=>h('li',{class:mine.includes(r)?'on':''},h('b',{},nm(r[0])),' '+r[1]+' ',h('b',{},nm(r[2])))))
 if(c.rep==='list')return P.frame(lang,{title:'Who works with whom',meta:rel.length+' relationships',cid:'stakeholders.list'},[h('div',{class:'split'},list,sentences)])
 const svg=s('svg',{viewBox:'0 0 100 100',class:'chart net','aria-hidden':'true'},rel.map(r=>s('line',{x1:pos[r[0]].x,y1:pos[r[0]].y,x2:pos[r[2]].x,y2:pos[r[2]].y,class:'edge'+(mine.includes(r)?' on':'')})),
  A.map(a=>s('g',{class:'node'+(a.id===sel?' sel':mine.some(r=>r.includes(a.id))?' near':''),onclick:()=>send(M.Pick(c.d,'stakeholders',a.id),'stakeholders.pick.'+a.id)},s('circle',{cx:pos[a.id].x,cy:pos[a.id].y,r:4.2}),s('text',{x:pos[a.id].x,y:pos[a.id].y+(pos[a.id].y>50?9:-6.5),'text-anchor':'middle'},a.name))))
 return P.frame(lang,{title:'Connections',meta:nm(sel)+' · '+mine.length+' links',cid:'stakeholders.graph'},[{screen:svg},h('div',{class:'split'},list,sentences)])}

// ---------- Dependencies ----------
function depItems(c){if(c.d==='concert')return ConcertData.deps.map(d=>({...d,status:d.id==='dec.venue'?(c.m.choice?'done':'todo'):(c.m.tasks.find(t=>t.id===d.id)||{}).status||'todo'}))
 return HermesData.wps.map(w=>({id:w.id,title:w.title,dependsOn:w.dependsOn,status:w.status}))}
function iDependencies(c){const {lang,m}=c,items=depItems(c),sel=m.sel.dependencies,by=id=>items.find(i=>i.id===id)
 const depth={},dep=i=>depth[i.id]??(depth[i.id]=i.dependsOn.length?1+Math.max(...i.dependsOn.map(x=>dep(by(x)))):0);items.forEach(dep)
 const it=by(sel)||items[0],ancestors=new Set(),walkUp=i=>i.dependsOn.forEach(x=>{ancestors.add(x);walkUp(by(x))}),descendants=new Set(),walkDown=id=>items.filter(i=>i.dependsOn.includes(id)).forEach(i=>{descendants.add(i.id);walkDown(i.id)});walkUp(it);walkDown(it.id)
 const waits=it.dependsOn.map(by),blocks=items.filter(i=>i.dependsOn.includes(it.id)),stages=Math.max(...Object.values(depth))+1
 const rel=i=>i.id===it.id?'sel':ancestors.has(i.id)?'pre':descendants.has(i.id)?'post':'far'
 const flow=h('div',{class:'flow','aria-hidden':'true'},Array.from({length:stages},(_,k)=>h('div',{class:'flow-stage'},h('span',{class:'flow-k'},'Stage '+(k+1)),items.filter(i=>depth[i.id]===k).map(i=>h('div',{class:'flow-node st-'+i.status+' '+rel(i),onclick:()=>send(M.Pick(c.d,'dependencies',i.id),'dependencies.pick.'+i.id)},h('i',{class:'pip '+(statusTone[i.status]||'todo')}),h('span',{},i.title))))))
 return P.frame(lang,{title:'What must happen first',meta:stages+' stages',cid:'dependencies.chain'},[{screen:flow},
  h('p',{class:'summary-line'},'Selected: '+it.title+'. Highlighted before it: what it waits for. After it: what it holds up.'),
  h('div',{class:'split'},P.rows(lang,'Items',items.map(i=>({value:i.id,label:i.title,i})),it.id,pick(c,'dependencies'),'dependencies.pick',o=>[h('i',{class:'pip '+(statusTone[o.i.status]||'todo'),'aria-hidden':'true'}),h('span',{class:'row-title'},o.i.title),h('span',{class:'row-meta'},STATUS_TEXT[o.i.status])]),
   P.kv(lang,[{k:'Waits for',v:waits.length?waits.map(x=>x.title+' ('+STATUS_TEXT[x.status].toLowerCase()+')').join(', '):'Nothing'},{k:'Blocks',v:blocks.length?blocks.map(x=>x.title).join(', '):'Nothing'},it.status==='blocked'&&{k:'Blocked by',v:HermesData.wps.find(w=>w.id===it.id).blocker}].filter(Boolean)))])}

// ---------- Floor map · Spatial ----------
function iFloormap(c){const {lang,m}=c;if(c.d!=='concert')return P.note(lang,Catalogue.UNSUPPORTED_DOMAIN_NOTE)
 const pl=ConcertData.places,sel=m.sel.floormap,p=pl.find(x=>x.id===sel)||pl[0],hall=pl[0]
 const svg=s('svg',{viewBox:'0 0 100 90',class:'chart map','aria-hidden':'true'},
  s('path',{d:'M0 40 H100 M36 0 V90 M0 78 H100 M64 40 V90',class:'street'}),s('rect',{x:62,y:18,width:24,height:14,class:'block station'}),s('text',{x:74,y:13,'text-anchor':'middle',class:'blk'},'Station'),
  s('rect',{x:16,y:46,width:16,height:14,class:'block venue'}),s('text',{x:24,y:68,'text-anchor':'middle',class:'blk'},'Hall'),
  s('line',{x1:hall.x,y1:hall.y,x2:p.x,y2:p.y,class:'route'}),
  pl.map(x=>s('g',{class:'node'+(x.id===sel?' sel':''),onclick:()=>send(M.Pick('concert','floormap',x.id),'floormap.pick.'+x.id)},s('circle',{cx:x.x,cy:x.y,r:2.8}),s('text',{x:x.x,y:x.y-4.5,'text-anchor':'middle'},x.label.split(',')[0]))))
 return P.frame(lang,{title:'Around the Hall',meta:'Fictional layout',cid:'floormap.map'},[{screen:svg},
  h('div',{class:'split'},P.rows(lang,'Places',pl.map(x=>({value:x.id,label:x.label,x})),p.id,pick(c,'floormap'),'floormap.pick',o=>[h('span',{class:'row-title'},o.x.label),h('span',{class:'row-num'},o.x.walk?o.x.walk+' min':'here')]),
   P.kv(lang,[{k:'Place',v:p.label},{k:'Walk from the entrance',v:p.walk?p.walk+' minutes':'You are here'}]))])}

// ---------- Paired observations · Correlation ----------
function iPairs(c){const {lang,m}=c,D=(c.d==='concert'?ConcertData:HermesData).pairs,rows=D.rows,sel=m.sel.pairs,r=pearson(rows)
 const mx=Math.max(...rows.map(x=>x.x))*1.15,my=Math.max(...rows.map(x=>x.y))*1.15,X=v=>12+v/mx*82,Y=v=>88-v/my*80
 const claim=h('p',{class:'summary-line'},'r = '+r.toFixed(2)+' · n = '+rows.length+'. An association in these '+rows.length+' cases only. It does not show a cause.')
 if(c.rep==='table')return P.frame(lang,{title:'Paired observations',meta:'n = '+rows.length,cid:'pairs.table'},[P.table(lang,{caption:D.x+' and '+D.y,cid:'pairs.row',sel,onPick:pick(c,'pairs'),rowLabel:x=>x.label,cols:[{label:'Case',get:x=>x.label},{label:D.x,num:true,get:x=>String(x.x)},{label:D.y,num:true,get:x=>String(x.y)}],rows}),claim])
 const svg=s('svg',{viewBox:'0 0 100 100',class:'chart scatter','aria-hidden':'true'},s('line',{x1:12,y1:88,x2:96,y2:88,class:'ch-axis'}),s('line',{x1:12,y1:88,x2:12,y2:6,class:'ch-axis'}),
  s('text',{x:54,y:98,'text-anchor':'middle',class:'ch-label'},D.x),s('text',{x:3,y:47,'text-anchor':'middle',class:'ch-label',transform:'rotate(-90 3 47)'},D.y),
  rows.map(x=>s('g',{class:'dot'+(x.id===sel?' sel':''),onclick:()=>send(M.Pick(c.d,'pairs',x.id),'pairs.pick.'+x.id)},s('circle',{cx:X(x.x),cy:Y(x.y),r:x.id===sel?3:2.2}),x.id===sel&&s('text',{x:X(x.x),y:Y(x.y)-4.5,'text-anchor':'middle'},x.label))))
 return P.frame(lang,{title:'Do they vary together?',meta:'n = '+rows.length,cid:'pairs.scatter'},[{screen:svg},claim,
  P.seg(lang,'Case',rows.map(x=>({value:x.id,label:x.label.split(',')[0],aria:x.label+': '+x.x+' and '+x.y})),sel,pick(c,'pairs'),'pairs.pick')])}

// ---------- Schedule · Sequence ----------
function schedItems(c){const m=c.m
 if(c.d==='concert')return ConcertData.schedule.map(x=>({...x,status:x.task?(m.tasks.find(t=>t.id===x.task)||{}).status:x.kind==='milestone'?'todo':'todo'}))
 const p=plan(m.delay),b=plan(0)
 return p.milestones.map(x=>({id:x.id,title:x.title,date:x.date,base:m.delay?b.milestones.find(y=>y.id===x.id).date:null,kind:x.id==='m.5'?'milestone':'milestone',status:x.done?'done':'todo'}))}
function iSchedule(c){const {lang,m}=c,items=schedItems(c),dated=items.filter(x=>x.date).sort((a,b)=>a.date.localeCompare(b.date)),undated=items.filter(x=>!x.date),sel=m.sel.schedule
 const scen=c.d==='hermes'&&m.delay?' · scenario +'+m.delay+' w':''
 const undatedNote=undated.length?h('p',{class:'undated'},h('b',{},'Undated · '),undated.map(x=>x.title).join(', ')+'. No date is recorded, so none is shown.'):null
 const label=x=>fmtDate(x.date)+(x.time?' '+x.time:'')
 const choose=pick(c,'schedule')
 if(c.rep==='agenda'){const months=[...new Set(dated.map(x=>x.date.slice(0,7)))]
  return P.frame(lang,{title:'Agenda',meta:dated.length+' dated'+scen,cid:'schedule.agenda'},[h('div',{class:'agenda'},months.map(mo=>h('div',{role:'group','aria-label':MONTHS[+mo.slice(5)-1]+' '+mo.slice(0,4)},h('p',{class:'sub'},MONTHS[+mo.slice(5)-1]+' '+mo.slice(0,4)),
   P.rows(lang,'Items in '+MONTHS[+mo.slice(5)-1],dated.filter(x=>x.date.startsWith(mo)).map(x=>({value:x.id,label:x.title,x})),sel,choose,'schedule.pick',o=>[h('span',{class:'row-num'},label(o.x)),h('span',{class:'row-title'},o.x.title),o.x.base&&o.x.base!==o.x.date?h('span',{class:'row-meta'},'was '+fmtDate(o.x.base)):h('span',{class:'row-meta'},STATUS_TEXT[o.x.status]||'')])))),undatedNote])}
 if(c.rep==='milestones'){const ms=dated.filter(x=>x.kind!=='task')
  if(c.placement==='inline')return h('div',{class:'inline-lead lang-'+lc(lang)},h('ol',{class:'ms-inline'},ms.map(x=>h('li',{class:x.status==='done'?'done':''},h('b',{},fmtDate(x.date)),' '+x.title))))
  return P.frame(lang,{title:'Milestones',meta:ms.length+' dated'+scen,cid:'schedule.milestones'},[h('ol',{class:'milestones'},ms.map((x,i)=>h('li',{class:(x.status==='done'?'done ':'')+(x.id===sel?'selected':'')},
   h('button',{type:'button',class:'ms-btn','data-cid':'schedule.pick.'+x.id,'aria-pressed':String(x.id===sel),onclick:()=>choose(x.id,'schedule.pick.'+x.id)},h('span',{class:'ms-dot','aria-hidden':'true'}),h('span',{class:'ms-date'},label(x)),h('span',{class:'ms-title'},x.title),x.base&&x.base!==x.date&&h('span',{class:'ms-was'},'baseline '+fmtDate(x.base)))))),undatedNote])}
 if(c.rep==='calendar'){const months=[...new Set(dated.map(x=>x.date.slice(0,7)))],k='cal.'+c.d,cur=months.includes(ui.disclose[k])?ui.disclose[k]:(dated.find(x=>x.id===sel)||dated[0]).date.slice(0,7)
  const [yy,mm]=cur.split('-').map(Number),first=new Date(Date.UTC(yy,mm-1,1)),lead=(first.getUTCDay()+6)%7,len=new Date(Date.UTC(yy,mm,0)).getUTCDate(),i=months.indexOf(cur)
  const step=dir=>{ui.disclose[k]=months[i+dir];render('schedule.month.'+(dir>0?'next':'prev'))}
  return P.frame(lang,{title:MONTHS[mm-1]+' '+yy,meta:'Calendar'+scen,cid:'schedule.calendar'},[h('div',{class:'cal-nav'},P.button(lang,'Previous month',()=>step(-1),{cid:'schedule.month.prev',disabled:i<=0,small:true}),h('span',{class:'cal-count'},dated.filter(x=>x.date.startsWith(cur)).length+' items'),P.button(lang,'Next month',()=>step(1),{cid:'schedule.month.next',disabled:i>=months.length-1,small:true})),
   h('div',{class:'cal',role:'grid','aria-label':MONTHS[mm-1]+' '+yy},h('div',{role:'row',class:'cal-row head'},['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>h('span',{role:'columnheader'},d))),
    Array.from({length:Math.ceil((lead+len)/7)},(_,w)=>h('div',{role:'row',class:'cal-row'},Array.from({length:7},(_,d)=>{const day=w*7+d-lead+1;if(day<1||day>len)return h('span',{role:'gridcell',class:'cal-day empty'})
     const iso=cur+'-'+pad(day),here=dated.filter(x=>x.date===iso);return h('span',{role:'gridcell',class:'cal-day'+(here.length?' has':'')+(iso===TODAY?' today':'')},h('span',{class:'cal-n'},day),here.map(x=>h('button',{type:'button',class:'cal-item'+(x.id===sel?' sel':''),'data-cid':'schedule.pick.'+x.id,onclick:()=>choose(x.id,'schedule.pick.'+x.id)},x.title)))})))),undatedNote])}
 // timeline
 const VW=c.placement==='full'?180:100,all=dated.flatMap(x=>[x.date,x.base].filter(Boolean)).concat(c.d==='hermes'?[HermesData.deadline]:[]),t0=all.reduce((a,b)=>a<b?a:b),t1=all.reduce((a,b)=>a>b?a:b),span=Math.max(1,days(t0,t1)),X=d=>6+days(t0,d)/span*(VW-12)
 const months=[];for(let d=new Date(t0.slice(0,7)+'-01T12:00:00Z');d<=new Date(t1+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1))months.push(d.toISOString().slice(0,10))
 const svg=s('svg',{viewBox:'0 0 '+VW+' '+(18+dated.length*9),class:'chart timeline','aria-hidden':'true'},months.filter(mo=>mo>=t0||mo.slice(0,7)===t0.slice(0,7)).map(mo=>[s('line',{x1:X(mo<t0?t0:mo),y1:8,x2:X(mo<t0?t0:mo),y2:14+dated.length*9,class:'ch-grid'}),s('text',{x:X(mo<t0?t0:mo)+.8,y:6,class:'ch-label'},MONTHS[+mo.slice(5,7)-1])]),
  c.d==='hermes'&&[s('line',{x1:X(HermesData.deadline),y1:8,x2:X(HermesData.deadline),y2:14+dated.length*9,class:'deadline'}),s('text',{x:X(HermesData.deadline)-.8,y:12,'text-anchor':'end',class:'ch-label warn'},'Deadline')],
  dated.map((x,i)=>{const y=16+i*9;return s('g',{class:'item st-'+x.status+(x.id===sel?' sel':''),onclick:()=>choose(x.id,'schedule.pick.'+x.id)},x.base&&x.base!==x.date&&[s('line',{x1:X(x.base),y1:y,x2:X(x.date),y2:y,class:'shift'}),s('circle',{cx:X(x.base),cy:y,r:1.6,class:'ghost'})],
   x.kind==='milestone'?s('path',{d:'M'+X(x.date)+' '+(y-2.4)+' l2.4 2.4 l-2.4 2.4 l-2.4 -2.4z'}):s('circle',{cx:X(x.date),cy:y,r:1.8}),s('text',{x:X(x.date)>VW*.6?X(x.date)-3.5:X(x.date)+3.5,y:y+1.2,'text-anchor':X(x.date)>VW*.6?'end':'start'},x.title))}))
 return P.frame(lang,{title:'Timeline',meta:fmtDate(t0)+' – '+fmtDate(t1)+scen,cid:'schedule.timeline'},[{screen:svg},
  P.seg(lang,'Item',dated.map(x=>({value:x.id,label:label(x),aria:x.title+', '+label(x)})),sel,choose,'schedule.pick'),undatedNote])}

// ---------- Process steps ----------
function iSteps(c){const {lang,m}=c;if(c.d!=='hermes')return P.note(lang,Catalogue.UNSUPPORTED_DOMAIN_NOTE)
 const steps=HermesData.steps,cur=steps.find(x=>!x.done),sel=m.sel.steps,st=steps.find(x=>x.id===sel)||cur,rec=m.decisions.find(d=>d.id==='d.2').status==='recorded'
 const met=r=>r.startsWith('Decision')?rec:r==='Check both sources'?!!ui.sourcesChecked:r==='Step 3'?false:false
 return P.frame(lang,{title:'Handover',meta:'Step '+(steps.indexOf(cur)+1)+' of '+steps.length,cid:'steps.stepper'},[
  P.rows(lang,'Steps',steps.map((x,i)=>({value:x.id,label:x.title,x,i})),st.id,pick(c,'steps'),'steps.pick',o=>[h('span',{class:'step-n'+(o.x.done?' done':o.x===cur?' current':'')},o.x.done?'✓':o.i+1),h('span',{class:'row-title'},o.x.title),h('span',{class:'row-meta'},o.x.done?'Done':o.x===cur?'Current':'Later')]),
  h('div',{class:'reqs'},h('p',{class:'sub'},st.requires.length?'Needs':'Nothing required'),h('ul',{},st.requires.map(r=>h('li',{class:met(r)?'met':'missing'},h('i',{class:'pip '+(met(r)?'done':'blocked'),'aria-hidden':'true'}),r+(met(r)?' · done':' · missing')))),
   st.id==='s.3'&&h('div',{class:'req-links'},linkBtn(c,'Inspect the evidence','evidence','steps.evidence'),linkBtn(c,'Open the decision','decisions','steps.decision')),
   st.id==='s.5'&&P.note(lang,'No phase report exists yet. The study does not draft one.','warn'))])}

// ---------- Trend · Evolution ----------
function iTrend(c){const {lang,m}=c,D=(c.d==='concert'?ConcertData:HermesData).trend,pts=D.points,sel=m.sel.trend
 if(c.rep==='history')return P.frame(lang,{title:'History',meta:pts.length+' dated values',cid:'trend.history'},[h('ol',{class:'history'},pts.slice().reverse().map(p=>h('li',{class:p.id===sel?'selected':''},
  h('button',{type:'button',class:'hist-btn','data-cid':'trend.pick.'+p.id,'aria-pressed':String(p.id===sel),onclick:()=>send(M.Pick(c.d,'trend',p.id),'trend.pick.'+p.id)},h('span',{class:'hist-date'},fmtDate(p.date)),h('span',{class:'hist-val'+(p.value==null?' unknown':'')},p.value==null?'Unknown':String(p.value)),
   p.prior!=null&&h('span',{class:'hist-prior'},'was '+p.prior),h('span',{class:'hist-note'},p.event||p.note||''))))),P.note(lang,'Corrections keep their prior value. Missing values stay missing.')])
 const vals=pts.filter(p=>p.value!=null).map(p=>p.value).concat(pts.filter(p=>p.prior!=null).map(p=>p.prior)),max=Math.max(...vals)*1.15,t0=pts[0].date,span=days(t0,pts[pts.length-1].date)||1
 const X=d=>10+days(t0,d)/span*84,Y=v=>86-v/max*72
 const segs=[];let curSeg=[];for(const p of pts){if(p.value==null){if(curSeg.length)segs.push(curSeg);curSeg=[]}else curSeg.push(p)}if(curSeg.length)segs.push(curSeg)
 const svg=s('svg',{viewBox:'0 0 100 100',class:'chart trend','aria-hidden':'true'},s('line',{x1:10,y1:86,x2:96,y2:86,class:'ch-axis'}),
  segs.map(sg=>s('polyline',{points:sg.map(p=>X(p.date)+','+Y(p.value)).join(' '),class:'ch-line'})),
  pts.filter(p=>p.prior!=null).map(p=>[s('line',{x1:X(p.date),y1:Y(p.prior),x2:X(p.date),y2:Y(p.value),class:'prior-link'}),s('circle',{cx:X(p.date),cy:Y(p.prior),r:1.8,class:'ghost'})]),
  pts.map((p,i)=>s('g',{class:'dot'+(p.id===sel?' sel':'')+(p.value==null?' gap':''),onclick:()=>send(M.Pick(c.d,'trend',p.id),'trend.pick.'+p.id)},p.value==null?[s('line',{x1:X(p.date),y1:20,x2:X(p.date),y2:86,class:'gapline'}),s('text',{x:X(p.date),y:17,'text-anchor':'middle'},'?')]:s('circle',{cx:X(p.date),cy:Y(p.value),r:p.id===sel?2.8:2}),
   (c.placement==='full'||i%2===0||i===pts.length-1)&&s('text',{x:X(p.date),y:95,'text-anchor':'middle',class:'ch-label'},short(p.date)),p.event&&s('text',{x:X(p.date),y:Y(p.value)-5,'text-anchor':'middle',class:'ch-event'},p.event))))
 const p=pts.find(x=>x.id===sel)||pts[pts.length-1]
 return P.frame(lang,{title:D.label,meta:fmtDate(t0)+' – '+fmtDate(pts[pts.length-1].date),cid:'trend.line'},[{screen:svg},
  P.seg(lang,'Date',pts.map(x=>({value:x.id,label:short(x.date),aria:fmtDate(x.date)+': '+(x.value==null?'unknown':x.value)})),p.id,pick(c,'trend'),'trend.pick'),
  P.kv(lang,[{k:fmtDate(p.date),v:p.value==null?null:String(p.value)},p.prior!=null&&{k:'Prior value',v:String(p.prior)},(p.note||p.event)&&{k:'Note',v:p.note||p.event}].filter(Boolean))])}

// ---------- Scenario · Simulation ----------
function iScenario(c){const {lang,m}=c;if(c.d!=='hermes')return P.note(lang,Catalogue.UNSUPPORTED_DOMAIN_NOTE)
 const VW=c.placement==='full'?170:100,b=plan(0),p=plan(m.delay),W=HermesData.wps.filter(w=>w.weeks!=null),maxWk=Math.max(26,p.wps['wp.6'].end+1),X=wk=>(VW*.27)+wk/maxWk*(VW*.71),dl=days(HermesData.week0,HermesData.deadline)/7
 const svg=s('svg',{viewBox:'0 0 '+VW+' '+(10+W.length*11),class:'chart gantt','aria-hidden':'true'},
  s('line',{x1:X(dl),y1:2,x2:X(dl),y2:8+W.length*11,class:'deadline'}),s('text',{x:X(dl)-1,y:6,'text-anchor':'end',class:'ch-label warn'},'31 May'),
  W.map((w,i)=>{const y=6+i*11,bb=b.wps[w.id],sp=p.wps[w.id];return s('g',{class:'row'},s('text',{x:0,y:y+5,class:'ch-label'},w.title.length>16?w.title.slice(0,15)+'…':w.title),
   s('rect',{x:X(bb.start),y:y+1,width:X(bb.end)-X(bb.start),height:6,class:'base',rx:.8}),s('rect',{x:X(sp.start),y:y+2.2,width:X(sp.end)-X(sp.start),height:3.6,class:'scen'+(sp.end!==bb.end?' moved':''),rx:.6}))}))
 const fmt=v=>'+'+v+' weeks'
 return P.frame(lang,{title:'Migration delay',meta:m.delay?'Scenario · baseline unchanged':'Baseline',cid:'scenario.delay'},[
  P.slider(lang,{cid:'scenario.weeks',label:'Extra weeks for data migration',short:'Delay',value:m.delay,min:0,max:12,step:1,format:fmt,scale:['Baseline','+12 weeks'],ticks:[0,4,8,12].map(v=>({v,label:'+'+v})),onCommit:(v,cid)=>send(M.SetDelay(v),cid)}),
  {screen:svg},h('div',{class:'readouts'},P.readout(lang,fmtDate(b.goLive),'baseline go-live'),P.readout(lang,fmtDate(p.goLive),'scenario go-live',{warn:p.overrunWeeks>0}),P.readout(lang,p.overrunWeeks?p.overrunWeeks+' w':'0','past the deadline',{warn:p.overrunWeeks>0})),
  h('div',{class:'row-actions'},P.button(lang,'Reset to baseline',()=>send(M.SetDelay(0),'scenario.reset'),{cid:'scenario.reset',disabled:!m.delay}),P.button(lang,'Show 14-week estimate',()=>send(M.SetDelay(8),'scenario.fourteen'),{cid:'scenario.fourteen',disabled:m.delay===8})),
  P.note(lang,'A scenario is an assumption you own. The baseline plan never changes and nothing is committed.')])}

// ---------- Weight sweep · Sensitivity ----------
function iSweep(c){const {lang,m}=c;if(c.d!=='concert')return P.note(lang,Catalogue.UNSUPPORTED_DOMAIN_NOTE)
 const lo=0.5,hi=5,steps=90,bands=[];for(let i=0;i<steps;i++){const w=lo+(hi-lo)*(i+.5)/steps,l=leaderAt(w);if(bands.length&&bands[bands.length-1].id===l.id)bands[bands.length-1].to=i+1;else bands.push({id:l.id,name:l.name,from:i,to:i+1})}
 const tips=bands.slice(1).map(b=>{let a=lo+(hi-lo)*(b.from-1)/steps,z=lo+(hi-lo)*b.from/steps;const L=leaderAt(a).id;for(let k=0;k<30;k++){const mid=(a+z)/2;if(leaderAt(mid).id===L)a=mid;else z=mid}return +z.toFixed(2)}),X=w=>4+(w-lo)/(hi-lo)*92
 if(c.placement==='inline')return h('div',{class:'inline-lead lang-'+lc(lang)},h('p',{},'Depot leads below ×'+tips[0]+', River only between ×'+tips[0]+' and ×'+tips[1]+', and Hall from ×'+tips[1]+'. You are at ×'+m.weight+'.'))
 const svg=s('svg',{viewBox:'0 -2 100 36',class:'chart sweep','aria-hidden':'true'},bands.map(b=>s('g',{class:'band v-'+b.id.split('.')[1]},s('rect',{x:4+92*b.from/steps,y:6,width:92*(b.to-b.from)/steps,height:12}),(b.to-b.from)/steps>.08&&s('text',{x:4+92*(b.from+b.to)/2/steps,y:14,'text-anchor':'middle'},b.name))),
  tips.map((t,i)=>[s('line',{x1:X(t),y1:i%2?6:3,x2:X(t),y2:i%2?24:18,class:'tip'}),s('text',{x:X(t)+(i%2?1:-1),y:i%2?29:2.5,'text-anchor':i%2?'start':'end',class:'ch-label'},'×'+t)]),
  s('path',{d:'M'+X(m.weight)+' 21 l-2 4 h4z',class:'now'}),s('text',{x:X(m.weight),y:32,'text-anchor':'middle',class:'ch-label now-label'},'now ×'+m.weight))
 return P.frame(lang,{title:'What would reverse the result?',meta:'Leader across weights',cid:'sweep.strip'},[{screen:svg},
  h('p',{class:'summary-line'},'The leader changes at ×'+tips[0]+' and ×'+tips[1]+'. Above ×'+tips[1]+' Hall stays ahead up to ×5.'),
  P.slider(lang,{...WEIGHT,cid:'sweep.weight',label:'Last train · importance',short:'Train',value:m.weight,format:v=>'×'+v,live:'×#',ticks:[1,2,3,4,5].map(v=>({v,label:v}))})])}

// ---------- Decisions ----------
function iDecisions(c){const {lang,m}=c
 if(c.d==='concert'){const ch=m.choice,l=leader(m.weight),sel=rank(m.weight).find(r=>r.id===m.selected)
  const body=ch?[P.kv(lang,[{k:'Decision',v:'Venue: '+ch.name},{k:'Snapshot',v:ch.score+' at ×'+ch.weight},{k:'Source',v:h('span',{},'Turn '+ch.sourceTurn.slice(1)+' ',sourceLink('ilink'))},{k:'Recorded',v:'By you, revision r'+ch.rev}]),drift()&&P.note(lang,drift(),'warn')]
   :[P.note(lang,'Nothing is decided yet. Only you can save a decision; the assistant cannot.')]
  if(c.placement==='inline')return h('div',{class:'inline-lead lang-'+lc(lang)},h('p',{},ch?'Decided: '+ch.name+' ('+ch.score+' at ×'+ch.weight+'), from turn '+ch.sourceTurn.slice(1)+'.':'No decision recorded yet.'))
  return P.frame(lang,{title:'Decision record',meta:ch?'Recorded':'Open',cid:'decisions.record'},[...body,h('div',{class:'row-actions'},P.button(lang,'Save '+sel.name,()=>send(M.Save(),'decisions.save'),{cid:'decisions.save',primary:true,label:'Save '+sel.name+' as the venue decision'}),c.follow&&P.button(lang,'Open comparison',()=>follow(c,'comparison','decisions.compare'),{cid:'decisions.compare'}))])}
 const ds=m.decisions,open=ds.find(d=>d.status==='open'),pickv=ui.disclose['dec.'+lang]
 if(c.placement==='inline')return h('div',{class:'inline-lead lang-'+lc(lang)},h('p',{},ds.filter(d=>d.status==='recorded').length+' recorded, '+ds.filter(d=>d.status==='open').length+' open.'))
 return P.frame(lang,{title:'Decisions',meta:ds.filter(d=>d.status==='open').length+' open',cid:'decisions.record'},[
  ...ds.filter(d=>d.status==='recorded').map(d=>h('div',{class:'decision'},P.tag(lang,'done','Recorded'),h('p',{class:'dec-title'},d.title+(d.chosen?': '+d.chosen:'')),h('p',{class:'dec-meta'},d.by+' · '+d.when+' · '+(d.sourceTurn?'turn '+d.sourceTurn.slice(1):d.source)))),
  open&&h('div',{class:'decision open'},P.tag(lang,'doing','Open'),h('p',{class:'dec-title'},open.title),P.seg(lang,'Option',open.options.map(o=>({value:o,label:o})),pickv||null,(v,cid)=>{ui.disclose['dec.'+lang]=v;render(cid)},'decisions.option'),
   h('div',{class:'row-actions'},P.button(lang,'Record decision',()=>send(M.Decide(open.id,pickv),'decisions.commit'),{cid:'decisions.commit',primary:true,disabled:!pickv})),P.note(lang,'Recording is your action. The assistant can explain the options but cannot record one.'))])}

// ---------- Evidence · Argumentation ----------
function iEvidence(c){const {lang,m}=c,D=c.d==='concert'?ConcertData:HermesData,f=ui.disclose['ev.'+c.d+lang]||'all',claims=D.claims.filter(x=>f==='all'||x.stance===f),sel=m.sel.evidence,cl=D.claims.find(x=>x.id===sel)||D.claims[0]
 const stanceTone={for:'done',against:'blocked',context:'todo',gap:'doing'},stanceText={for:'Supports',against:'Conflicts',context:'Context',gap:'Gap'}
 return P.frame(lang,{title:'Evidence',meta:'Unresolved',cid:'evidence.inspector'},[P.note(lang,D.claimStatus,'warn'),
  P.seg(lang,'Show',[{value:'all',label:'All'},{value:'for',label:'Supports'},{value:'against',label:'Conflicts'},{value:'context',label:'Context'}],f,(v,cid)=>{ui.disclose['ev.'+c.d+lang]=v;render(cid)},'evidence.filter'),
  h('div',{class:'split'},P.rows(lang,'Claims',claims.map(x=>({value:x.id,label:x.text,x})),cl.id,(id,cid)=>{ui.sourcesChecked=true;pick(c,'evidence')(id,cid)},'evidence.pick',o=>[P.tag(lang,stanceTone[o.x.stance],stanceText[o.x.stance]),h('span',{class:'row-title'},o.x.text)]),
   P.kv(lang,[{k:'Claim',v:cl.text},{k:'Source',v:cl.strength==='missing'?null:cl.source},{k:'Basis',v:cl.basis},{k:'Strength',v:cl.strength==='missing'?null:cl.strength}]))])}

// ---------- Registry ----------
const VIEWS={summary:iSummary,factsheet:iFactsheet,ledger:iLedger,outline:iOutline,stageplan:iStageplan,budget:iBudget,stakeholders:iStakeholders,dependencies:iDependencies,floormap:iFloormap,pairs:iPairs,schedule:iSchedule,steps:iSteps,trend:iTrend,scenario:iScenario,sweep:iSweep,decisions:iDecisions,evidence:iEvidence}
// One entry point for every specimen. The returned element carries its identity for feedback references.
function instrument({inst,rep,lang,placement,domain,ctx={}}){
 const def=Catalogue.instrument(inst),d=def.domains.includes(domain)?domain:def.domains[0],c={...ctx,lang,rep,placement,d,domain:d,m:W(d)}
 let el
 if(inst==='comparison')el=rep==='columns'?columnsView(lang,placement):comparison(lang,rep,placement,c)
 else if(inst==='tasks')el=tasks(lang,rep,placement,c)
 else if(inst==='conversation')el=conversation(lang,placement,c)
 else el=VIEWS[inst](c)
 el.dataset.instrument=inst;el.dataset.rep=rep;el.dataset.lang=lang;el.dataset.domain=d
 return el
}

// Shared fixture and pure domain transitions for every specimen.
// No DOM here. Each function maps to a later Effect UI schema or update handler (see EFFECT-UI.md).
'use strict'
const Fixture=Object.freeze({
 scenario:'concert-01',
 question:'Which venue should we pick if getting home by train matters?',
 venues:Object.freeze([
  {id:'venue.depot',name:'Depot',price:96,train:42},
  {id:'venue.river',name:'River',price:70,train:64},
  {id:'venue.hall',name:'Hall',price:42,train:86}]),
 weight:Object.freeze({min:1,max:5,initial:1}),
 statuses:Object.freeze([{id:'todo',label:'To do'},{id:'doing',label:'Doing'},{id:'done',label:'Done'}]),
 tasks:Object.freeze([
  {id:'task.quote',title:'Request a quote',status:'todo'},
  {id:'task.train',title:'Check the return train',status:'todo'},
  {id:'task.soundcheck',title:'Confirm soundcheck',status:'todo'},
  {id:'task.pa',title:'Book the PA',status:'todo'},
  {id:'task.poster',title:'Draft the poster',status:'todo'}])
})

// round((price + weight × train) / (1 + weight)), unchanged from HTML 01.
function score(venue,w){return Math.round((venue.price+venue.train*w)/(1+w))}
function rank(w){return Fixture.venues.map(v=>({id:v.id,name:v.name,price:v.price,train:v.train,score:score(v,w)})).sort((a,b)=>b.score-a.score)}
function leader(w){return rank(w)[0]}
function venue(id){return Fixture.venues.find(v=>v.id===id)}
function statusLabel(id){return (Fixture.statuses.find(s=>s.id===id)||{label:id}).label}
function clampWeight(w){return Math.min(Fixture.weight.max,Math.max(Fixture.weight.min,Math.round(w)))}

// Initial host model. Session only: a reload resets it.
function initialModel(){
 const top=leader(Fixture.weight.initial)
 return {
  weight:Fixture.weight.initial, weightHistory:[], rev:0, seenRev:0, events:[],
  choice:null, selected:top.id,
  tasks:Fixture.tasks.map(t=>({...t,before:null})), draft:'', nextTask:1,
  turns:[{id:'t01',role:'user',text:Fixture.question},
         {id:'t02',role:'assistant',text:top.name+' ('+top.score+') leads with equal weights. Increase the importance of the last train to see when the choice changes.',attach:'Comparison'}]
 }
}

// Pure transitions. Each returns a new model; the view never mutates it.
const Domain={
 setWeight(m,value){
  const w=clampWeight(value); if(w===m.weight)return m
  const a=leader(m.weight),b=leader(w)
  return record({...m,weight:w,weightHistory:[...m.weightHistory,m.weight],selected:b.id},{kind:'weight',before:m.weight,after:w,
   text:'Last train ×'+m.weight+' → ×'+w+'. Leader '+a.name+' ('+a.score+') → '+b.name+' ('+b.score+'). The train rating now counts '+w+'× as much as price.'})
 },
 undoWeight(m){
  if(!m.weightHistory.length)return m
  const w=m.weightHistory[m.weightHistory.length-1],a=leader(m.weight),b=leader(w)
  return record({...m,weight:w,weightHistory:m.weightHistory.slice(0,-1),selected:b.id},{kind:'weight',before:m.weight,after:w,
   text:'Undid last train ×'+m.weight+' → back to ×'+w+'. Leader '+a.name+' ('+a.score+') → '+b.name+' ('+b.score+'). The saved decision is unchanged.'})
 },
 select(m,id){return venue(id)?{...m,selected:id}:m},
 save(m){
  const v=rank(m.weight).find(r=>r.id===m.selected)||leader(m.weight)
  const source=[...m.turns].reverse().find(t=>t.role==='assistant')
  const choice={venueId:v.id,name:v.name,score:v.score,weight:m.weight,sourceTurn:source.id,rev:m.rev+1}
  return record({...m,choice},{kind:'save',text:'You saved '+v.name+' ('+v.score+') at ×'+m.weight+'. Later weight edits leave this decision intact.'})
 },
 moveTask(m,id,to){
  const t=m.tasks.find(x=>x.id===id); if(!t||t.status===to||!Fixture.statuses.some(s=>s.id===to))return m
  return record({...m,tasks:m.tasks.map(x=>x.id===id?{...x,status:to,before:x.status}:x)},
   {kind:'task',task:id,before:t.status,after:to,text:t.title+' moved from '+statusLabel(t.status)+' to '+statusLabel(to)+'.'})
 },
 // A checkbox only knows done or not done. Unchecking restores the status it had before Done.
 checkTask(m,id,done){
  const t=m.tasks.find(x=>x.id===id); if(!t)return m
  return Domain.moveTask(m,id,done?'done':(t.before&&t.before!=='done'?t.before:'todo'))
 },
 setDraft(m,value){return {...m,draft:value}},
 addTask(m){
  const title=m.draft.trim(); if(!title)return m
  const id='task.new-'+m.nextTask
  return record({...m,draft:'',nextTask:m.nextTask+1,tasks:[...m.tasks,{id,title,status:'todo',before:null}]},{kind:'task',task:id,before:null,after:'todo',text:'Added “'+title+'” to To do.'})
 },
 // Guided local replies. Unrecognised input never advances a hidden script.
 ask(m,raw){
  const text=raw.trim(); if(!text)return m
  const n=m.turns.length, user={id:turnId(n+1),role:'user',text}, q=text.toLowerCase()
  const pending=m.events.filter(e=>e.rev>m.seenRev)
  let reply,attach=null
  if(/\bsave|\bdecide for me|\bpick it\b/.test(q))reply='I can’t save a decision for you. Use Save on the comparison when you are ready. The current leader is '+label(leader(m.weight))+'.'
  else if(/\bwhy\b|what changed|explain/.test(q)){const edits=pending.filter(e=>e.kind!=='save'),e=m.events.filter(e=>e.kind!=='save').pop()
   reply=edits.length?explain(edits):e?'Nothing new since my last answer. Most recently: '+e.text:'Nothing has changed on the board yet. '+label(leader(m.weight))+' leads at ×'+m.weight+'.'}
  else if(/task|plan|todo|to do|work|next step|kanban|checklist/.test(q)){const done=m.tasks.filter(t=>t.status==='done').length
   reply=(done?done+' of '+m.tasks.length+' tasks are done. ':'Here are '+m.tasks.length+' tasks')+(done?'':' for '+(m.choice?m.choice.name:'the venue shortlist')+'. Change their status as you go.');attach='Tasks'}
  else if(/venue|compar|leader|which|rank|weight|train|price|hall|depot|river/.test(q)){const l=leader(m.weight)
   reply='Current leader is '+label(l)+' at ×'+m.weight+'.'+(m.choice?' Your saved decision is '+m.choice.name+' ('+m.choice.score+') at ×'+m.choice.weight+'.':'');attach='Comparison'}
  else reply='This local study only answers questions about the venues, the tasks or what changed. Nothing was sent and nothing advanced.'
  return {...m,seenRev:m.rev,turns:[...m.turns,user,{id:turnId(n+2),role:'assistant',text:reply,attach,saw:pending.map(e=>e.rev)}]}
 }
}
// Net change since the last reply: one sentence for the weight, then the task moves.
function explain(edits){
 const w=edits.filter(e=>e.kind==='weight'),t=edits.filter(e=>e.kind==='task'),out=[]
 if(w.length===1)out.push(w[0].text)
 else if(w.length){const a=w[0].before,b=w[w.length-1].after,la=leader(a),lb=leader(b)
  out.push(a===b?'You moved the last train weight and returned it to ×'+b+'. '+label(lb)+' still leads.':'Last train ×'+a+' → ×'+b+' over '+w.length+' edits. Leader '+label(la)+' → '+label(lb)+'. The train rating now counts '+b+'× as much as price.')}
 if(t.length)out.push(t.slice(-3).map(e=>e.text).join(' ')+(t.length>3?' ('+(t.length-3)+' earlier task changes.)':''))
 return out.join(' ')
}
function label(r){return r.name+' ('+r.score+')'}
function turnId(n){return 't'+String(n).padStart(2,'0')}
function record(m,e){const rev=m.rev+1;return {...m,rev,events:[...m.events,{...e,rev,origin:'user-edit'}]}}

if(typeof module!=='undefined')module.exports={Fixture,rank,leader,score,Domain,initialModel}

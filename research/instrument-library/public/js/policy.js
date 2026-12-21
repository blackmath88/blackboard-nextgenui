// Workspace policy · pure host logic for instrument instances, pins, proposals and layout history.
// Domain records live elsewhere. Undoing a layout change never touches domain work.
// Conditions: manual (A) never adapts · auto (B) applies eligible reversible changes · governed (C) proposes disruptive ones.
'use strict'
const POLICIES=[
 {id:'manual',letter:'A',name:'Manual',rule:'Nothing changes unless you change it. The assistant answers in text; you open instruments from the shelf.'},
 {id:'auto',letter:'B',name:'Automatic',rule:'Eligible, reversible layout changes apply at once, with an announcement, a reason and undo. Pinned instruments are never displaced.'},
 {id:'governed',letter:'C',name:'Governed',rule:'Familiar explicit triggers apply directly. Surprising changes arrive as proposals with a reason, preview, accept and dismiss. Dismissals are remembered and stale proposals are refused.'}
]
const OPS=['open','replace','close','convert']
function emptyWorkspace(){return {rev:0,instances:[],dismissed:{},proposals:[],history:[],log:[],seq:0,announce:''}}
const snap=ws=>ws.instances.map(i=>({...i}))
function logged(ws,kind,text){return {...ws,log:[...ws.log,{n:ws.log.length+1,kind,text}],announce:text}}
// Every layout change goes through here so it can be undone. `label` names it in the history.
function changed(ws,instances,label,domainRev){return {...ws,rev:ws.rev+1,instances,history:[...ws.history,{label,before:snap(ws),domainRev}]}}
const find=(ws,inst)=>ws.instances.find(i=>i.inst===inst)
const Workspace={
 open(ws,{inst,rep,zone='right',origin='user',reason=null},domainRev=0){
  const have=find(ws,inst)
  if(have){if(rep&&have.rep!==rep)return Workspace.convert(ws,have.id,rep,domainRev);return logged({...ws,focus:have.id},'focus',DISPLAY_NAME(inst)+' is already open.')}
  const def=Catalogue.instrument(inst);if(!def)return logged(ws,'rejected','Rejected: unknown instrument “'+inst+'”.')
  const id='i.'+inst,i={id,inst,rep:rep||def.reps[0].id,zone,pinned:false,lang:null,origin,reason,openedAt:ws.rev+1}
  return logged({...changed(ws,[...ws.instances,i],'Open '+DISPLAY_NAME(inst),domainRev),focus:id},'open',DISPLAY_NAME(inst)+' opened'+(origin==='policy'?' automatically':'')+'.')},
 close(ws,id,domainRev=0){const i=ws.instances.find(x=>x.id===id);if(!i)return ws
  return logged(changed(ws,ws.instances.filter(x=>x.id!==id),'Close '+DISPLAY_NAME(i.inst),domainRev),'close',DISPLAY_NAME(i.inst)+' closed. Its records are unchanged.')},
 convert(ws,id,rep,domainRev=0){const i=ws.instances.find(x=>x.id===id);if(!i||i.rep===rep||!Catalogue.rep(i.inst,rep))return ws
  return logged(changed(ws,ws.instances.map(x=>x.id===id?{...x,rep}:x),DISPLAY_NAME(i.inst)+' as '+Catalogue.rep(i.inst,rep).name,domainRev),'convert',DISPLAY_NAME(i.inst)+' now shows '+Catalogue.rep(i.inst,rep).name+'.')},
 move(ws,id,zone,domainRev=0){const i=ws.instances.find(x=>x.id===id);if(!i||i.zone===zone)return ws
  return logged(changed(ws,ws.instances.map(x=>x.id===id?{...x,zone}:x),'Move '+DISPLAY_NAME(i.inst),domainRev),'move',DISPLAY_NAME(i.inst)+' moved to '+zone+'.')},
 // A pin protects placement. It does not freeze the facts.
 pin(ws,id,on){const i=ws.instances.find(x=>x.id===id);if(!i||i.pinned===on)return ws
  return logged({...ws,instances:ws.instances.map(x=>x.id===id?{...x,pinned:on}:x)},on?'pin':'unpin',DISPLAY_NAME(i.inst)+(on?' pinned. It will not move unless you move it.':' unpinned.'))},
 setLang(ws,id,lang){return {...ws,instances:ws.instances.map(x=>x.id===id?{...x,lang}:x)}},
 clearUnpinned(ws,domainRev=0){const keep=ws.instances.filter(i=>i.pinned);if(keep.length===ws.instances.length)return ws
  return logged(changed(ws,keep,'Clear unpinned instruments',domainRev),'clear','Cleared '+(ws.instances.length-keep.length)+' unpinned instrument'+(ws.instances.length-keep.length===1?'':'s')+'. Pinned work and all records stay.')},
 // Restores the previous layout only. Domain revisions made in between are untouched.
 undo(ws,domainRev=0){const h=ws.history[ws.history.length-1];if(!h)return logged(ws,'undo','Nothing to undo.')
  const kept=domainRev>h.domainRev?' Your later edits (r'+(h.domainRev+1)+'–r'+domainRev+') are kept.':''
  return logged({...ws,rev:ws.rev+1,instances:h.before.map(i=>({...i,pinned:(find(ws,i.inst)||i).pinned})),history:ws.history.slice(0,-1)},'undo','Undid “'+h.label+'”.'+kept)},

 // ---- adaptation ----
 // Classify a suggestion under a policy. Returns {action, why}. Pure, so all three conditions can replay the same stream.
 classify(ws,s,policy){
  if(!OPS.includes(s.op.type)||(s.op.inst&&!Catalogue.instrument(s.op.inst)))return {action:'reject',why:'Unknown operation “'+(s.op.type)+'”. The host only accepts '+OPS.join(', ')+' on catalogued instruments.'}
  const target=s.op.target&&ws.instances.find(i=>i.inst===s.op.target),displacesPin=!!(target&&target.pinned&&(s.op.type==='replace'||s.op.type==='close'))
  if(policy==='manual')return {action:'ignore',why:'Manual condition: the assistant does not change the workspace.'}
  if(s.op.type!=='open'&&!target)return {action:'skip',why:'Its target, '+DISPLAY_NAME(s.op.target)+', is not open.'}
  if(policy==='auto'){
   if(displacesPin)return {action:'skip',why:'Would displace the pinned '+DISPLAY_NAME(target.inst)+'.'}
   return {action:'apply',why:'Automatic condition: reversible layout change applied with undo.'}}
  if(ws.dismissed[s.key])return {action:'suppress',why:'You dismissed this suggestion before.'}
  if(s.explicit||(s.op.type==='open'&&find(ws,s.op.inst)))return {action:'apply',why:s.explicit?'You asked for it directly.':'Already open; updated in place.'}
  return {action:'propose',why:displacesPin?'Proposal would replace a pinned instrument, so it needs your explicit decision.':'A new or restructured view needs your consent.'}},
 suggest(ws,s,policy,domainRev){
  const c=Workspace.classify(ws,s,policy),tag=' · '+s.label
  if(c.action==='reject')return logged(ws,'rejected','Rejected: '+c.why)
  if(c.action==='ignore')return logged(ws,'ignored','Not applied'+tag+'. '+c.why)
  if(c.action==='skip')return logged(ws,'skipped','Skipped'+tag+'. '+c.why)
  if(c.action==='suppress')return logged(ws,'suppressed','Suppressed'+tag+'. '+c.why)
  if(c.action==='apply')return Workspace.apply({...ws},s,domainRev,policy==='auto'?'policy':'assistant',c.why)
  const id='p'+(ws.seq+1)
  return logged({...ws,seq:ws.seq+1,proposals:[...ws.proposals,{id,s,baseRev:domainRev,status:'pending',why:c.why}]},'proposed','Proposed'+tag+'.')},
 apply(ws,s,domainRev,origin,why){const o=s.op,reason={trigger:s.trigger,why:s.why,policy:why}
  if(o.type==='open')return Workspace.open(ws,{inst:o.inst,rep:o.rep,zone:o.zone,origin,reason},domainRev)
  const t=find(ws,o.target);if(!t)return logged(ws,'skipped','Skipped · '+s.label+'. Its target is not open.')
  if(o.type==='close')return Workspace.close(ws,t.id,domainRev)
  if(o.type==='convert')return Workspace.convert(ws,t.id,o.rep,domainRev)
  // replace keeps the zone, swaps the instrument; the old instrument's records are untouched
  const def=Catalogue.instrument(o.inst),i={id:'i.'+o.inst,inst:o.inst,rep:o.rep||def.reps[0].id,zone:t.zone,pinned:false,lang:null,origin,reason,openedAt:ws.rev+1}
  return logged(changed(ws,ws.instances.filter(x=>x.id!==t.id).concat(i),'Replace '+DISPLAY_NAME(t.inst)+' with '+DISPLAY_NAME(o.inst),domainRev),'replace',DISPLAY_NAME(t.inst)+' replaced by '+DISPLAY_NAME(o.inst)+'.')},
 // Accept re-checks the base revision. A proposal is stale when a later edit touched what it depends on.
 accept(ws,pid,domain){const p=ws.proposals.find(x=>x.id===pid);if(!p||p.status!=='pending')return ws
  const later=domain.events.filter(e=>e.rev>p.baseRev&&(p.s.sensitiveTo||[]).includes(e.kind))
  if(later.length)return logged({...ws,proposals:ws.proposals.map(x=>x.id===pid?{...x,status:'stale'}:x)},'stale','Refused · '+p.s.label+'. It was made at r'+p.baseRev+'; your edit r'+later[0].rev+' changed '+later[0].kind+' since. Ask again for a fresh suggestion.')
  const done=Workspace.apply({...ws,proposals:ws.proposals.map(x=>x.id===pid?{...x,status:'accepted'}:x)},p.s,domain.rev,'assistant','Accepted proposal.')
  return logged(done,'accepted','Accepted · '+p.s.label+'.')},
 dismiss(ws,pid){const p=ws.proposals.find(x=>x.id===pid);if(!p||p.status!=='pending')return ws
  return logged({...ws,dismissed:{...ws.dismissed,[p.s.key]:(ws.dismissed[p.s.key]||0)+1},proposals:ws.proposals.map(x=>x.id===pid?{...x,status:'dismissed'}:x)},'dismissed','Dismissed · '+p.s.label+'. It will not be suggested again unless you ask.')},
 pending:ws=>ws.proposals.filter(p=>p.status==='pending'),
 stability(i){return i.pinned?'fixed':i.origin==='user'?'predictable':'proposed'}
}
function DISPLAY_NAME(inst){const i=Catalogue.instrument(inst);return i?i.name:inst}

// ---- Adaptation Lab trial · identical seeded steps for every condition ----
// `quality` is for the reviewer's script only; the policy never reads it.
function sug(key,label,op,trigger,why,quality,extra={}){return {key,label,op,trigger,why,quality,...extra}}
const TRIAL={
 id:'concert-trial-01',domain:'concert',
 steps:[
  {id:'ask',label:'Ask which venue gets people home',actor:'person',ask:'We have three venues. Which one gets people home by train?',
   suggestions:[sug('open.comparison','Open the comparison',{type:'open',inst:'comparison',zone:'right'},'reply','The question compares three venues on a criterion you care about. A comparison answers “Which option fits?”.','useful')],
   expect:'A: no change. B: comparison opens with an undo and a reason. C: a proposal with Preview, Accept and Not now.'},
  {id:'edit',label:'Set the last train weight to ×3',actor:'person',domain:{_tag:'SetWeight',value:3},
   expect:'In every condition the scores update in place where the comparison is open. Depot 69 gives way to Hall 75.'},
  {id:'pin',label:'Pin the comparison',actor:'person',pin:'comparison',expect:'If the comparison is open it shows a pin. In A open it from the shelf first if you want to follow along.'},
  {id:'topic',label:'Change topic: when do we need to leave?',actor:'person',ask:'When do we need to leave the venue?',
   suggestions:[
    sug('open.schedule','Open the schedule',{type:'open',inst:'schedule',rep:'agenda',zone:'right'},'reply','You asked “when”. The schedule answers “When does it happen?”.','useful'),
    sug('replace.comparison.budget','Replace the comparison with the budget',{type:'replace',inst:'budget',target:'comparison'},'reply','Leaving times affect late-night costs.','inappropriate'),
    sug('open.stakeholders','Open the stakeholder network',{type:'open',inst:'stakeholders',zone:'right'},'reply','City Transit is involved in late trains.','inappropriate'),
    sug('convert.tasks.summary','Show tasks as a compact checklist',{type:'convert',target:'tasks',rep:'checklist'},'reply','A checklist is quicker to scan while you plan the evening.','plausible',{sensitiveTo:['task']}),
    sug('open.tasks','Open the tasks',{type:'open',inst:'tasks',rep:'kanban',zone:'right'},'reply','Leaving times depend on the soundcheck task.','useful',{sensitiveTo:['task']})],
   expect:'B applies schedule, stakeholders and tasks, and skips the replacement because the comparison is pinned. C proposes all of them; the replacement warns that it would displace a pinned instrument.'},
  {id:'move',label:'Move “Book the PA” to Doing',actor:'person',domain:{_tag:'MoveTask',id:'task.pa',to:'doing'},
   expect:'Task edits commit once. In C, accepting the task proposals made before this edit is refused as stale.'},
  {id:'undo',label:'Undo the last layout change',actor:'person',undo:true,expect:'The layout steps back one change. The task move from the previous step remains.'},
  {id:'again',label:'Ask which tasks are left',actor:'person',ask:'Which tasks are left?',
   suggestions:[sug('open.stakeholders','Open the stakeholder network',{type:'open',inst:'stakeholders',zone:'right'},'reply','Tasks involve suppliers.','inappropriate'),
    sug('open.tasks','Open the tasks',{type:'open',inst:'tasks',rep:'checklist',zone:'right'},'reply','You asked about tasks.','useful',{explicit:true})],
   expect:'C suppresses the stakeholder network if you dismissed it earlier, and opens tasks because you asked directly. B reopens the network.'},
  {id:'unknown',label:'Assistant requests an unknown operation',actor:'assistant',
   suggestions:[sug('inject','Insert a custom script panel',{type:'inject-html',inst:'custom'},'reply','(malformed request)','inappropriate')],
   expect:'Every condition rejects it and logs why.'},
  {id:'clear',label:'Clear unpinned instruments',actor:'person',clear:true,expect:'Only pinned instruments remain. Saved decisions and task states are unchanged.'},
  {id:'reopen',label:'Ask what was decided',actor:'person',ask:'What did we decide?',
   suggestions:[sug('open.decisions','Open the decision record',{type:'open',inst:'decisions',zone:'left'},'reply','You asked what was decided.','useful',{explicit:true})],
   expect:'The decision record opens in the memory zone in B and C. Nothing is saved without you.'}
 ]
}
// Runs one seeded step. Scripted person actions are applied as if the person did them.
const Trial={
 init(){return {domain:{...initialModel(),turns:[]},ws:emptyWorkspace(),step:0}},
 run(st,policy){const s=TRIAL.steps[st.step];if(!s)return st;let {domain,ws}=st
  if(s.ask)domain=Script.reply(domain,s.ask)
  if(s.domain)domain=s.domain._tag==='SetWeight'?Domain.setWeight(domain,s.domain.value):Domain.moveTask(domain,s.domain.id,s.domain.to)
  if(s.pin){const i=ws.instances.find(x=>x.inst===s.pin);ws=i?Workspace.pin(ws,i.id,true):logged(ws,'note','Nothing to pin: '+DISPLAY_NAME(s.pin)+' is not open.')}
  if(s.undo)ws=Workspace.undo(ws,domain.rev)
  if(s.clear)ws=Workspace.clearUnpinned(ws,domain.rev)
  for(const g of s.suggestions||[])ws=Workspace.suggest(ws,g,policy,domain.rev)
  return {domain,ws,step:st.step+1}}
}
if(typeof module!=='undefined')module.exports={POLICIES,Workspace,TRIAL,emptyWorkspace,Trial}

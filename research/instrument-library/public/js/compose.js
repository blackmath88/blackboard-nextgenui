// Compositions and the Adaptation Lab. Workspace decisions (instances, pins, proposals, layout history) are host
// state in policy.js. Compositions use the governed condition; the Lab replays one seeded trial under all three.
'use strict'
const MODES=[{id:'quiet',name:'Quiet'},{id:'inline',name:'Inline'},{id:'surround',name:'Surround'},{id:'focus',name:'Focus'}]
ui.comp={d:'concert',mode:'surround',lang:'Basic',focus:null,prevMode:'surround',why:{},preview:{},sheetMin:false,guide:false}
const wsC={concert:emptyWorkspace(),hermes:emptyWorkspace()}
const KEYWORDS={comparison:/compar|ranking|matrix/,tasks:/task|kanban|checklist/,budget:/budget/,stageplan:/stage plan|stage/,floormap:/map/,schedule:/schedule|timeline|calendar|agenda|milestone/,sweep:/sweep|tipping/,evidence:/evidence|sources?/,trend:/trend|history/,ledger:/ledger|list|table/,stakeholders:/stakeholder|network/,dependencies:/depend/,decisions:/decision/,factsheet:/fact sheet/,outline:/outline|hierarch/,scenario:/scenario/,steps:/steps|handover/,summary:/summary/,pairs:/correlat|pairs/}
const ZONE={summary:'left',decisions:'left'}
// Turns a scripted offer into a suggestion. Explicit when the person named the view ("show the schedule").
function suggestionFor(t,d){const def=Catalogue.instrument(t.offer),q=(t.question||'').toLowerCase()
 return {key:'open.'+t.offer,label:'Open '+def.name.toLowerCase(),op:{type:'open',inst:t.offer,zone:ZONE[t.offer]||'right'},trigger:{turn:t.id,question:t.question,intent:t.intent},
  why:(t.question?'You asked “'+t.question+'”. ':'')+'The '+def.name.toLowerCase()+' answers “'+def.question+'”',explicit:/\b(show|open|see|display|bring)\b/.test(q)&&KEYWORDS[t.offer]&&KEYWORDS[t.offer].test(q),sensitiveTo:t.offer==='tasks'?['task']:[]}}
function afterAsk(d){if(ui.route.page!=='compositions')return;const t=W(d).turns[W(d).turns.length-1];if(!t.offer)return
 wsC[d]=Workspace.suggest(wsC[d],suggestionFor(t,d),'governed',W(d).rev);if(wsC[d].announce)announce(wsC[d].announce)}
// Seed the opening offer of each scenario so a fresh composition starts with a proposal, not an instrument.
for(const d of ['concert','hermes']){const t=W(d).turns[1];wsC[d]=Workspace.suggest(wsC[d],suggestionFor(t,d),'governed',0);wsC[d]={...wsC[d],log:[],announce:''}}
function compOpen(d,inst,rep){wsC[d]=Workspace.open(wsC[d],{inst,rep,origin:'user',zone:ZONE[inst]||'right',reason:{why:'You opened it.'}},W(d).rev)}
function compAct(d,fn,focus){wsC[d]=fn(wsC[d]);if(wsC[d].announce)announce(wsC[d].announce);render(focus)}
function compFollow(d){return (inst,cid)=>{const have=wsC[d].instances.find(i=>i.inst===inst);if(!have)compOpen(d,inst);render('inst.head.'+inst);if(wsC[d].announce)announce(wsC[d].announce)}}
function lastTrigger(d){const t=[...W(d).turns].reverse().find(x=>x.role==='assistant');return t?t.id+' '+(t.intent||'seed'):null}
function withWorld(d,m,fn){const saved=world;world={...world,[d]:m};try{return fn()}finally{world=saved}}

// ---------- instance chrome ----------
function instanceCard(d,i,idx,placement){const lang=i.lang||ui.comp.lang,def=Catalogue.instrument(i.inst),why=!!ui.comp.why[i.id],st=Workspace.stability(i)
 const head=h('div',{class:'ic-head'},h('i',{class:'pip st-'+st,'aria-hidden':'true'}),
  h('h3',{class:'ic-title',tabindex:'-1','data-cid':'inst.head.'+i.inst},def.name),h('span',{class:'ic-num'},'#'+pad(idx+1)),
  h('span',{class:'ic-tools'},
   h('button',{type:'button',class:'ic-btn','aria-expanded':String(why),'data-cid':'inst.why.'+i.inst,onclick:()=>{ui.comp.why[i.id]=!why;render('inst.why.'+i.inst)}},'Why?'),
   h('button',{type:'button',class:'ic-btn'+(i.pinned?' on':''),'aria-pressed':String(i.pinned),'data-cid':'inst.pin.'+i.inst,onclick:()=>compAct(d,ws=>Workspace.pin(ws,i.id,!i.pinned),'inst.pin.'+i.inst)},i.pinned?'Pinned':'Pin'),
   h('label',{class:'ic-select'},h('span',{class:'sr'},def.name+' language'),h('select',{'data-cid':'inst.lang.'+i.inst,onchange:e=>compAct(d,ws=>Workspace.setLang(ws,i.id,e.target.value||null),'inst.lang.'+i.inst)},h('option',{value:'',selected:!i.lang},'Page language'),LANGS.map(l=>h('option',{value:l,selected:i.lang===l},l)))),
   def.reps.length>1&&h('label',{class:'ic-select'},h('span',{class:'sr'},def.name+' representation'),h('select',{'data-cid':'inst.rep.'+i.inst,onchange:e=>compAct(d,ws=>Workspace.convert(ws,i.id,e.target.value,W(d).rev),'inst.rep.'+i.inst)},def.reps.map(r=>h('option',{value:r.id,selected:r.id===i.rep},r.name)))),
   ui.comp.mode!=='focus'&&h('button',{type:'button',class:'ic-btn','data-cid':'inst.focus.'+i.inst,'aria-label':'Focus '+def.name,onclick:()=>{ui.comp.prevMode=ui.comp.mode;ui.comp.focus=i.id;ui.comp.returnTo='inst.focus.'+i.inst;ui.comp.returnScroll=scrollY;setMode(d,'focus','focus.return')}},'Focus'),
   h('button',{type:'button',class:'ic-btn','data-cid':'inst.close.'+i.inst,'aria-label':'Close '+def.name,onclick:()=>compAct(d,ws=>Workspace.close(ws,i.id,W(d).rev),'workspace.undo')},'Close')))
 const r=i.reason||{},trig=r.trigger
 const whyBox=why&&h('div',{class:'ic-why',role:'note'},h('p',{},r.why||'You opened this instrument.'),trig&&h('p',{class:'small'},'Trigger: turn '+trig.turn.slice(1)+(trig.question?' · “'+trig.question+'”':'')),
  h('p',{class:'small'},'Stability: '+st+(i.pinned?' · it will not move unless you move it':'')+(r.policy?' · '+r.policy:'')),h('p',{class:'small dim'},'Opened by '+({user:'you',assistant:'your acceptance of a suggestion',policy:'the automatic policy'}[i.origin]||i.origin)+'.'))
 const ok=Catalogue.rep(i.inst,i.rep).placements.includes(placement)?placement:Catalogue.rep(i.inst,i.rep).placements.includes('full')?'full':'compact'
 return h('section',{class:'ic lang-'+lc(lang)+(i.pinned?' pinned':'')+(wsC[d].focus===i.id&&ui.entering?' enter':''),'aria-label':def.name,'data-instrument':i.inst},head,whyBox,
  h('div',{class:'ic-body'},instrument({inst:i.inst,rep:i.rep,lang,placement:ok,domain:d,ctx:{follow:compFollow(d)}})))}

// ---------- suggestions in the conversation ----------
function offerView(d,lang){return t=>{if(!t.offer)return null;const ws=wsC[d],p=ws.proposals.find(x=>x.s.trigger&&x.s.trigger.turn===t.id),inst=ws.instances.find(i=>i.reason&&i.reason.trigger&&i.reason.trigger.turn===t.id),def=Catalogue.instrument(t.offer)
 const quiet=ui.comp.mode==='quiet'
 if(inst&&ui.comp.mode==='inline')return h('div',{class:'inline-inst'},instanceCard(d,inst,ws.instances.indexOf(inst),'compact'))
 if(inst||ws.instances.some(i=>i.inst===t.offer)&&(!p||p.status==='accepted')){const live=ws.instances.find(i=>i.inst===t.offer)
  return live?h('button',{type:'button',class:'offer-chip on','data-cid':'offer.go.'+t.id,onclick:()=>{if(ui.comp.mode==='quiet'||ui.comp.mode==='focus')setMode(d,'surround','inst.head.'+t.offer);else render('inst.head.'+t.offer)}},def.name+(inst&&inst.origin==='assistant'&&!p?' · opened because you asked':' · on the board'),h('span',{'aria-hidden':'true'},' →'))
   :h('span',{class:'chip old'},def.name+' · closed since')}
 if(!p){const sup=ws.log.find(l=>l.kind==='suppressed'&&l.text.includes(def.name.toLowerCase()));return sup?h('span',{class:'chip old'},'Suggestion withheld: you dismissed '+def.name.toLowerCase()+' before'):h('span',{class:'chip old'},def.name+' offered')}
 if(p.status==='dismissed')return h('span',{class:'chip old'},'Not now · '+def.name.toLowerCase()+' dismissed')
 if(p.status==='stale')return h('p',{class:'offer-stale',role:'status'},'Refused: this suggestion was made before your later edit. Ask again for a fresh one.')
 const prev=!!ui.comp.preview[p.id]
 return h('div',{class:'offer'+(quiet?' quiet':''),'data-cid':'offer.'+p.id},
  h('p',{class:'offer-line'},h('span',{class:'offer-k'},'Suggested view'),' ',h('b',{},def.name),' · ',p.s.why+'.'),
  h('div',{class:'offer-actions'},h('button',{type:'button',class:'offer-btn','aria-expanded':String(prev),'data-cid':'offer.preview.'+p.id,onclick:()=>{ui.comp.preview[p.id]=!prev;render('offer.preview.'+p.id)}},prev?'Hide preview':'Preview'),
   h('button',{type:'button',class:'offer-btn primary','data-cid':'offer.accept.'+p.id,onclick:()=>{wsC[d]=Workspace.accept(wsC[d],p.id,W(d));announce(wsC[d].announce);if(ui.comp.mode==='quiet')ui.comp.mode='inline';ui.entering=true;const ok=wsC[d].instances.some(i=>i.inst===t.offer);render(ok?'inst.head.'+t.offer:'offer.'+p.id)}},'Open'),
   h('button',{type:'button',class:'offer-btn','data-cid':'offer.dismiss.'+p.id,onclick:()=>compAct(d,ws=>Workspace.dismiss(ws,p.id),'conversation.composer')},'Not now')),
  prev&&h('div',{class:'offer-preview',inert:'','aria-hidden':'true'},instrument({inst:t.offer,rep:Catalogue.instrument(t.offer).reps[0].id,lang:ui.comp.lang,placement:'compact',domain:d})))}}

// ---------- memory ----------
function memory(d,lang){const m=W(d),ws=wsC[d],pinned=ws.instances.filter(i=>i.pinned),recent=m.events.slice(-4).reverse()
 const decisions=d==='concert'?(m.choice?[h('li',{},h('b',{},m.choice.name),' · '+m.choice.score+' at ×'+m.choice.weight+' ',sourceLink('est-link'))]:[h('li',{class:'dim'},'No venue saved yet')])
  :m.decisions.map(x=>h('li',{},P.tag(lang,x.status==='recorded'?'done':'doing',x.status==='recorded'?'Recorded':'Open'),' '+x.title+(x.chosen?': '+x.chosen:''),x.sourceTurn&&[' ',h('button',{type:'button',class:'est-link','data-cid':'memory.turn.'+x.id,onclick:()=>showTurn(x.sourceTurn)},'turn '+x.sourceTurn.slice(1))]))
 const left=ws.instances.filter(i=>i.zone==='left'&&ui.comp.mode==='surround')
 return h('aside',{class:'memory mem-'+lc(lang),'aria-label':'Project memory'},h('h2',{},'Project memory'),
  h('section',{},h('h3',{},'Decisions'),h('ul',{},decisions)),
  h('section',{},h('h3',{},'Tasks'),h('p',{},done(m)+' of '+m.tasks.length+' done'),h('ul',{},m.tasks.filter(t=>t.status!=='todo').map(t=>h('li',{},pip(t.status),t.title+' · '+statusLabel(t.status))))),
  d==='hermes'&&h('section',{},h('h3',{},'Scenario'),h('p',{},m.delay?'Migration +'+m.delay+' weeks · go-live '+fmtDate(plan(m.delay).goLive):'Baseline · go-live '+fmtDate(plan(0).goLive))),
  pinned.length?h('section',{},h('h3',{},'Pinned'),h('ul',{},pinned.map(i=>h('li',{},h('button',{type:'button',class:'est-link','data-cid':'memory.pin.'+i.inst,onclick:()=>{if(ui.comp.mode!=='surround')setMode(d,'surround','inst.head.'+i.inst);else render('inst.head.'+i.inst)}},Catalogue.instrument(i.inst).name))))):null,
  recent.length?h('section',{},h('h3',{},'Journal'),h('ol',{class:'journal'},recent.map(e=>h('li',{},h('span',{class:'rev'},'r'+e.rev),e.text)))):null,
  left.map(i=>instanceCard(d,i,ws.instances.indexOf(i),'compact')))}

// ---------- compositions page ----------
function setMode(d,mode,focus){ui.comp.mode=mode;ui.route={page:'compositions',d,mode};history.replaceState(null,'','#'+routeHash(ui.route));render(focus)}
const JOURNEYS={
 concert:['Start with the plain reply, then open the suggested comparison.','Drag the train weight from ×1 to ×3: Depot 69 gives way to Hall 75.','Ask “Why did that change?”, save Hall and follow “from turn” back to the source.','Pin the comparison. Ask “When do we need to leave?” and decide on the suggestions.','Open Tasks, set it to Teenage and Kanban, and move a task. Switch it to Basic and Checklist.','Use Undo layout: the task move stays. Clear unpinned: the comparison and decision stay.'],
 hermes:['Read the summary and open the blocked work package in the outline.','Ask “Compare the estimates” and inspect both sources: the conflict stays unresolved.','Ask “What if migration slips?” and set +8 weeks: dates move in every schedule view.','Dismiss an unhelpful suggestion, accept a useful one, then follow a decision back to its turn.','Switch to Concert and back: neither scenario changes the other.']}
function compositionsPage(r){const d=r.d,mode=r.mode,lang=ui.comp.lang,ws=wsC[d],m=W(d),right=ws.instances.filter(i=>i.zone!=='left'||mode!=='surround')
 const shelf=h('label',{class:'shelf'},h('span',{class:'sr'},'Add an instrument'),h('select',{'data-cid':'workspace.shelf',onchange:e=>{if(!e.target.value)return;const inst=e.target.value;compOpen(d,inst);ui.entering=true;if(mode==='quiet')ui.comp.mode='surround';render('inst.head.'+inst)}},
  h('option',{value:''},'Add instrument…'),Catalogue.INSTRUMENTS.filter(i=>i.id!=='conversation'&&i.domains.includes(d)&&!ws.instances.some(x=>x.inst===i.id)).map(i=>h('option',{value:i.id},i.name))))
 const bar=h('div',{class:'comp-bar'},
  h('nav',{class:'switch','aria-label':'Scenario'},h('span',{class:'switch-label'},'Scenario'),h('span',{class:'switch-items'},DOMAINS.map(x=>h('a',{href:'#compositions/'+x+'/'+mode,'aria-current':x===d?'page':null,'data-cid':'comp.d.'+x},x==='concert'?'Concert':'HERMES handover')))),
  h('nav',{class:'switch','aria-label':'Mode'},h('span',{class:'switch-label'},'Mode'),h('span',{class:'switch-items'},MODES.map(x=>h('a',{href:'#compositions/'+d+'/'+x.id,'aria-current':x.id===mode?'page':null,'data-cid':'comp.mode.'+x.id,onclick:()=>{if(x.id==='focus'&&!ui.comp.focus&&ws.instances[0])ui.comp.focus=ws.instances[ws.instances.length-1].id}},x.name)))),
  switcherState('Language',LANGS,lang,l=>{ui.comp.lang=l;render('comp.lang.'+l)},'comp.lang'),
  h('div',{class:'ws-tools'},shelf,h('button',{type:'button',class:'basic-button secondary small','data-cid':'workspace.undo',disabled:!ws.history.length,onclick:()=>compAct(d,w=>Workspace.undo(w,W(d).rev),'workspace.undo')},'Undo layout'+(ws.history.length?' ('+ws.history.length+')':'')),
   h('button',{type:'button',class:'basic-button secondary small','data-cid':'workspace.clear',disabled:!ws.instances.some(i=>!i.pinned),onclick:()=>compAct(d,w=>Workspace.clearUnpinned(w,W(d).rev),'workspace.clear')},'Clear unpinned')))
 const guide=h('details',{class:'journey',open:ui.comp.guide?'':null,ontoggle:e=>{ui.comp.guide=e.target.open}},h('summary',{'data-cid':'comp.guide'},(d==='concert'?'Concert':'HERMES')+' journey'),h('ol',{},JOURNEYS[d].map(s=>h('li',{},s))),h('p',{class:'small dim'},'Replies are scripted from a visible keyword table. Suggestions follow the governed policy: explicit requests open directly, others wait for you.'))
 const conv=thread(lang,d,mode==='focus'?'compact':'full',{attach:offerView(d,lang),scrollKey:mode,suggest:d==='hermes'?['Why did that change?','What is blocked?','Compare the estimates']:['Why did that change?','When do we need to leave?','Show the tasks']})
 let body
 if(mode==='quiet')body=h('div',{class:'comp-quiet'},ws.instances.length?h('p',{class:'quiet-note'},ws.instances.length+' instrument'+(ws.instances.length===1?' is':'s are')+' kept in the workspace. ',h('a',{href:'#compositions/'+d+'/surround','data-cid':'quiet.show'},'Show them')):null,conv)
 else if(mode==='inline')body=h('div',{class:'comp-inline'},h('div',{class:'mem-strip'},h('span',{},d==='concert'?(m.choice?'Decided: '+m.choice.name:'No decision yet'):m.decisions.filter(x=>x.status==='recorded').length+' decisions recorded'),' · ',h('span',{},done(m)+'/'+m.tasks.length+' tasks done'),ws.instances.filter(i=>i.pinned).length?' · '+ws.instances.filter(i=>i.pinned).length+' pinned':''),conv,
  right.filter(i=>!(i.reason&&i.reason.trigger)).map(i=>h('div',{class:'inline-inst'},instanceCard(d,i,ws.instances.indexOf(i),'compact'))))
 else if(mode==='focus'){const f=ws.instances.find(i=>i.id===ui.comp.focus)||ws.instances[ws.instances.length-1]
  body=f?h('div',{class:'comp-focus'},h('div',{class:'focus-side'},h('button',{type:'button',class:'basic-button secondary','data-cid':'focus.return',onclick:()=>{const back=ui.comp.returnTo,y=ui.comp.returnScroll;setMode(d,ui.comp.prevMode||'surround',back||'conversation.composer');if(y!=null)scrollTo(0,y)}},'← Return to the conversation'),conv),
   h('div',{class:'focus-main'},instanceCard(d,f,ws.instances.indexOf(f),'full'))):h('div',{class:'comp-quiet'},h('p',{class:'quiet-note'},'Nothing to focus on yet. Open an instrument first.'),conv)}
 else{const phoneSheet=lang==='Apple'&&innerWidth<=900&&right.length
  body=h('div',{class:'comp-surround lang-'+lc(lang)+(right.length?' has-right':'')},memory(d,lang),conv,
   right.length?h('div',{class:'zone-right'+(phoneSheet?' sheet'+(ui.comp.sheetMin?' min':''):''),role:phoneSheet?'region':null,'aria-label':'Instruments'},phoneSheet&&h('button',{type:'button',class:'sheet-handle','aria-expanded':String(!ui.comp.sheetMin),'data-cid':'sheet.toggle',onclick:()=>{ui.comp.sheetMin=!ui.comp.sheetMin;render('sheet.toggle')}},ui.comp.sheetMin?right.length+' instrument'+(right.length===1?'':'s')+' ▴':'Done ▾'),
    (!phoneSheet||!ui.comp.sheetMin)&&right.map(i=>instanceCard(d,i,ws.instances.indexOf(i),'full'))):h('div',{class:'zone-right empty-zone'},h('p',{},'The right side stays empty until an instrument helps. Accept a suggestion or add one from the shelf.')))}
 return h('main',{class:'page comp mode-'+mode+' lang-'+lc(lang),'data-policy':'governed'},
  pageHead('Compositions',d==='concert'?'A neighbourhood concert, planned in conversation. Instruments appear by suggestion or by your request and stay under your control.':'A fictional project handover. Find what is blocked, weigh conflicting estimates and test a delay against a fixed baseline.',null),
  bar,guide,body)}

// ---------- Adaptation Lab ----------
const TRIALS_KEY='blackboard.studio.trials'
ui.lab={runs:null,lang:'Basic',preview:{}}
function labReset(){ui.lab.runs=Object.fromEntries(POLICIES.map(p=>[p.id,Trial.init()]))}
labReset()
function labTrigger(){const st=ui.lab.runs[ui.route.policy||'governed'];return 'step '+st.step+(TRIAL.steps[st.step-1]?' · '+TRIAL.steps[st.step-1].id:'')}
let trialNotes={};try{trialNotes=JSON.parse(localStorage.getItem(TRIALS_KEY)||'{}')||{}}catch{trialNotes={}}
function saveTrial(){try{localStorage.setItem(TRIALS_KEY,JSON.stringify(trialNotes))}catch{}}
function labStep(){for(const p of POLICIES)ui.lab.runs[p.id]=Trial.run(ui.lab.runs[p.id],p.id);const s=TRIAL.steps[ui.lab.runs.governed.step-1];announce('Step '+ui.lab.runs.governed.step+': '+s.label+'.');render('lab.step')}
function labAct(policy,fn,focus){const st=ui.lab.runs[policy];ui.lab.runs[policy]={...st,ws:fn(st.ws,st.domain)};announce(ui.lab.runs[policy].ws.announce);render(focus)}
function schematic(policy,st){const ws=st.ws,pend=Workspace.pending(ws).length
 return h('a',{href:'#lab/'+policy,class:'schem'+(ui.route.policy===policy?' on':''),'data-cid':'lab.schem.'+policy,'aria-current':ui.route.policy===policy?'page':null},
  h('span',{class:'schem-k'},POLICIES.find(p=>p.id===policy).letter+' · '+POLICIES.find(p=>p.id===policy).name),
  h('span',{class:'schem-box','aria-hidden':'true'},h('span',{class:'schem-l'},ws.instances.filter(i=>i.zone==='left').map(i=>h('i',{class:i.pinned?'pin':''},Catalogue.instrument(i.inst).name))),h('span',{class:'schem-c'}),h('span',{class:'schem-r'},ws.instances.filter(i=>i.zone!=='left').map(i=>h('i',{class:i.pinned?'pin':''},Catalogue.instrument(i.inst).name)))),
  h('span',{class:'schem-meta'},ws.instances.length+' open · '+pend+' pending · '+ws.log.length+' log'))}
function labPage(r){const policy=r.policy,pol=POLICIES.find(p=>p.id===policy),st=ui.lab.runs[policy],ws=st.ws,lang=ui.lab.lang,next=TRIAL.steps[st.step],notes=trialNotes[policy]||(trialNotes[policy]={caught:'',recover:'',completed:'',words:''})
 const preview=i=>h('div',{class:'lab-inst lang-'+lc(i.lang||lang)},h('div',{class:'ic-head'},h('i',{class:'pip st-'+Workspace.stability(i),'aria-hidden':'true'}),h('h3',{class:'ic-title'},Catalogue.instrument(i.inst).name),
   h('span',{class:'ic-tools'},h('button',{type:'button',class:'ic-btn'+(i.pinned?' on':''),'aria-pressed':String(i.pinned),'data-cid':'lab.pin.'+i.inst,onclick:()=>labAct(policy,w=>Workspace.pin(w,i.id,!i.pinned),'lab.pin.'+i.inst)},i.pinned?'Pinned':'Pin'),
    h('button',{type:'button',class:'ic-btn','data-cid':'lab.close.'+i.inst,'aria-label':'Close '+Catalogue.instrument(i.inst).name,onclick:()=>labAct(policy,(w,dm)=>Workspace.close(w,i.id,dm.rev),'lab.undo')},'Close'))),
  i.reason&&i.reason.why&&h('p',{class:'lab-why'},h('b',{},'Why this view? '),i.reason.why+'.'+(i.origin==='policy'?' Applied automatically.':'')),
  h('div',{class:'lab-body',inert:'','aria-hidden':'true'},withWorld('concert',st.domain,()=>instrument({inst:i.inst,rep:i.rep,lang:i.lang||lang,placement:'compact',domain:'concert'}))))
 const proposals=Workspace.pending(ws)
 return h('main',{class:'page lab','data-policy':policy},
  pageHead('Adaptation Lab','One seeded trial, three conditions, identical data. Step through it, act on what each condition does, and compare. This replay tests mechanics only: it cannot tell us whether people trust or prefer a condition.',null),
  h('div',{class:'lab-conds'},POLICIES.map(p=>schematic(p.id,ui.lab.runs[p.id]))),
  h('div',{class:'lab-grid'},
   h('section',{class:'lab-script','aria-labelledby':'lab-script-h'},h('h2',{id:'lab-script-h'},'Trial script'),h('ol',{},TRIAL.steps.map((s,i)=>h('li',{class:i<st.step?'done':i===st.step?'current':''},h('span',{class:'step-label'},s.label),i===st.step&&h('p',{class:'small'},'Expect: '+s.expect)))),
    h('div',{class:'row-actions'},h('button',{type:'button',class:'basic-button primary','data-cid':'lab.step',disabled:!next,onclick:labStep},next?'Run step '+(st.step+1):'Trial complete'),
     h('button',{type:'button',class:'basic-button secondary','data-cid':'lab.reset',onclick:()=>{labReset();announce('Trial reset to identical starting conditions. Your notes are kept.');render('lab.reset')}},'Reset trial')),
    h('p',{class:'small dim'},'Steps run in every condition at once. Accept, dismiss, pin, close and undo act on the condition you are viewing.')),
   h('section',{class:'lab-main','aria-labelledby':'lab-main-h'},h('div',{class:'lab-cond-head'},h('h2',{id:'lab-main-h'},pol.letter+' · '+pol.name),h('p',{},pol.rule)),
    h('div',{class:'lab-transcript','aria-label':'Transcript'},st.domain.turns.length?st.domain.turns.slice(-4).map(t=>h('p',{class:'lt '+t.role},h('b',{},t.role==='user'?'You: ':'Blackboard: '),t.text)):h('p',{class:'dim'},'Run step 1 to begin. The workspace starts empty in every condition.')),
    proposals.length?h('div',{class:'lab-proposals'},h('h3',{},'Proposals'),proposals.map(p=>h('div',{class:'offer','data-cid':'lab.offer.'+p.id},h('p',{class:'offer-line'},h('span',{class:'offer-k'},'Proposed'),' ',h('b',{},p.s.label),' · '+p.s.why+'. ',h('span',{class:'small dim'},'('+p.why+')')),
     h('div',{class:'offer-actions'},h('button',{type:'button',class:'offer-btn','aria-expanded':String(!!ui.lab.preview[p.id]),'data-cid':'lab.preview.'+p.id,onclick:()=>{ui.lab.preview[p.id]=!ui.lab.preview[p.id];render('lab.preview.'+p.id)}},ui.lab.preview[p.id]?'Hide preview':'Preview'),
      h('button',{type:'button',class:'offer-btn primary','data-cid':'lab.accept.'+p.id,onclick:()=>labAct(policy,(w,dm)=>Workspace.accept(w,p.id,dm),'lab.undo')},'Accept'),
      h('button',{type:'button',class:'offer-btn','data-cid':'lab.dismiss.'+p.id,onclick:()=>labAct(policy,w=>Workspace.dismiss(w,p.id),'lab.step')},'Dismiss')),
     ui.lab.preview[p.id]&&h('p',{class:'small'},previewText(p,ws))))):null,
    h('div',{class:'lab-ws'},h('div',{class:'lab-ws-head'},h('h3',{},'Workspace'),h('div',{class:'row-actions'},switcherState('Language',LANGS,lang,l=>{ui.lab.lang=l;render('lab.lang.'+l)},'lab.lang'),
      h('button',{type:'button',class:'basic-button secondary small','data-cid':'lab.undo',disabled:!ws.history.length,onclick:()=>labAct(policy,(w,dm)=>Workspace.undo(w,dm.rev),'lab.undo')},'Undo layout'+(ws.history.length?' ('+ws.history.length+')':'')))),
     ws.instances.length?h('div',{class:'lab-zones'},['left','right'].map(z=>h('div',{class:'lab-zone','aria-label':z==='left'?'Memory zone':'Instrument zone'},h('p',{class:'zone-k'},z==='left'?'Memory':'Instruments'),ws.instances.filter(i=>(i.zone==='left')===(z==='left')).map(preview)))):h('p',{class:'dim'},'No instruments open.'),
     policy==='manual'&&h('label',{class:'shelf'},h('span',{},'Open from the shelf '),h('select',{'data-cid':'lab.shelf',onchange:e=>{const v=e.target.value;if(v)labAct(policy,(w,dm)=>Workspace.open(w,{inst:v,origin:'user',reason:{why:'You opened it from the shelf'}},dm.rev),'lab.shelf')}},h('option',{value:''},'Choose…'),['comparison','schedule','tasks','decisions','budget'].map(i=>h('option',{value:i},Catalogue.instrument(i).name)))))),
   h('section',{class:'lab-side','aria-labelledby':'lab-log-h'},h('h2',{id:'lab-log-h'},'Trial log'),h('ol',{class:'lab-log'},ws.log.slice().reverse().map(l=>h('li',{class:'log-'+l.kind},h('span',{class:'log-k'},l.kind),l.text))),
    h('h2',{},'Observations'),h('p',{class:'small dim'},'Trial observations stay separate from design feedback, in this browser only. Reset clears the trial, never these notes.'),
    h('div',{class:'obs'},kit.input('Incorrect suggestions caught',notes.caught,v=>{notes.caught=v;saveTrial()},'count',{cid:'obs.caught'}),kit.input('Time to recover the prior view (s)',notes.recover,v=>{notes.recover=v;saveTrial()},'seconds',{cid:'obs.recover'}),
     kit.input('Completed the task?',notes.completed,v=>{notes.completed=v;saveTrial()},'yes / no / partly',{cid:'obs.completed'}),
     h('label',{class:'basic-field'},h('span',{},'How the layout changed, in the participant’s words'),h('textarea',{rows:'3','data-cid':'obs.words',value:notes.words,oninput:e=>{notes.words=e.target.value;saveTrial()}})),
     kit.button('Copy trial log',()=>copyTrial(policy),'secondary',{cid:'lab.copylog'})),
    h('details',{class:'hypo'},h('summary',{},'Hypotheses under test (#44)'),h('ul',{},h('li',{},'Visible, explained and reversible change supports calibrated trust.'),h('li',{},'Anchoring the centre and adapting the periphery protects spatial memory.'),h('li',{},'Proposals for disruptive changes catch wrong suggestions that automatic application lets through.')),h('p',{class:'small dim'},'Hypotheses, not findings. Counterbalance condition order in human sessions.')))))}
function previewText(p,ws){const o=p.s.op,t=o.target&&ws.instances.find(i=>i.inst===o.target)
 return o.type==='open'?'Adds '+Catalogue.instrument(o.inst).name+' to the '+(o.zone||'right')+' zone. Nothing else moves.':o.type==='replace'?'Removes '+Catalogue.instrument(o.target).name+(t&&t.pinned?' (pinned)':'')+' and puts '+Catalogue.instrument(o.inst).name+' in its place. Records are unchanged.':o.type==='convert'?'Shows '+Catalogue.instrument(o.target).name+' as '+Catalogue.rep(o.target,o.rep).name+'.':'Closes '+Catalogue.instrument(o.target).name+'.'}
async function copyTrial(policy){const st=ui.lab.runs[policy],n=trialNotes[policy]||{}
 const body=['Blackboard Instrument Studio · Adaptation Lab · '+TRIAL.id+' · condition '+policy,'Scripted replay; observations are the reviewer’s own.','Step '+st.step+' of '+TRIAL.steps.length,...st.ws.log.map(l=>l.n+'. ['+l.kind+'] '+l.text),'Observations: '+JSON.stringify(n)].join('\n')
 try{await navigator.clipboard.writeText(body);announce('Trial log copied.')}catch{$('#packet').value=body;$('#manual').showModal();$('#packet').select()}}

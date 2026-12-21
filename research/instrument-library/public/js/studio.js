// Studio · host state, messages, router and the destinations (Library, Atlas, Patterns, Coverage, specimens).
// Compositions and the Adaptation Lab live in compose.js. Domain rules live in concert.js and hermes.js.
'use strict'
const LANGS=['Basic','Teenage','Apple'],PLACEMENTS=['inline','compact','full'],DOMAINS=['concert','hermes']
const NAMES={inline:'Inline',compact:'Compact',full:'Full',concert:'Concert',hermes:'HERMES handover'}
const DEST=[{id:'library',name:'Library',hash:'index'},{id:'atlas',name:'Atlas',hash:'atlas'},{id:'patterns',name:'Patterns',hash:'patterns'},{id:'compositions',name:'Compositions',hash:'compositions'},{id:'lab',name:'Adaptation Lab',hash:'lab'},{id:'coverage',name:'Coverage',hash:'coverage'}]
const LEGACY_TOOLS=['Conversation','Comparison','Tasks']
const tok=id=>id[0].toUpperCase()+id.slice(1)
const KIT_NOTE={
 Neutral:'Basic controls with quieter emphasis and detail on demand. The host keeps the same IDs, values and actions.',
 Basic:'Button, Input, Checkbox, Switch and Tabs follow effect/ui/kit anatomy and the Basics tokens. Range and select stay native until the kit exposes Slider and Select.',
 Teenage:'Faders, register keys, round toggles and key caps. Each keeps its gesture local and emits the same message as Basic on release.',
 Apple:'Glide sliders, segmented controls, inset groups and move menus. Same messages as Basic; presentation and input behaviour differ.'}

// ---------- host state ----------
let world={concert:initialModel(),hermes:hermesInitial()}
const W=d=>world[d],C=()=>world.concert
const M={
 SetWeight:value=>({_tag:'SetWeight',domain:'concert',value}),UndoWeight:()=>({_tag:'UndoWeight',domain:'concert'}),Select:id=>({_tag:'Select',domain:'concert',id}),Save:()=>({_tag:'Save',domain:'concert'}),
 MoveTask:(domain,id,to)=>({_tag:'MoveTask',domain,id,to}),CheckTask:(domain,id,done)=>({_tag:'CheckTask',domain,id,done}),SetDraft:(domain,value)=>({_tag:'SetDraft',domain,value}),AddTask:domain=>({_tag:'AddTask',domain}),
 Pick:(domain,inst,id)=>({_tag:'Pick',domain,inst,id}),Filter:(domain,inst,f)=>({_tag:'Filter',domain,inst,f}),Toggle:(domain,id)=>({_tag:'Toggle',domain,id}),
 SetDelay:value=>({_tag:'SetDelay',domain:'hermes',value}),Decide:(id,option)=>({_tag:'Decide',domain:'hermes',id,option}),Ask:(domain,text)=>({_tag:'Ask',domain,text})}
function update(w,msg){const d=msg.domain,m=w[d],D=d==='hermes'?Hermes:Domain;let n=m
 switch(msg._tag){
  case 'SetWeight':n=Domain.setWeight(m,msg.value);break
  case 'UndoWeight':n=Domain.undoWeight(m);break
  case 'Select':n=Domain.select(m,msg.id);break
  case 'Save':n=Domain.save(m);break
  case 'MoveTask':n=D.moveTask(m,msg.id,msg.to);break
  case 'CheckTask':n=D.checkTask(m,msg.id,msg.done);break
  case 'SetDraft':n=D.setDraft(m,msg.value);break
  case 'AddTask':n=D.addTask(m);break
  case 'Pick':n=D.pick(m,msg.inst,msg.id);break
  case 'Filter':n=D.filter(m,msg.inst,msg.f);break
  case 'Toggle':n=Hermes.toggle(m,msg.id);break
  case 'SetDelay':n=Hermes.setDelay(m,msg.value);break
  case 'Decide':n=Hermes.decide(m,msg.id,msg.option);break
  case 'Ask':n=Script.reply(m,msg.text);break}
 return n===m?w:{...w,[d]:n}}
// Commits a message, announces a committed change once, lets the composition react, then renders.
function send(msg,focus){const before=W(msg.domain).rev;world=update(world,msg);const now=W(msg.domain)
 if(now.rev!==before)announce(now.events[now.events.length-1].text)
 if(msg._tag==='Ask'&&typeof afterAsk==='function')afterAsk(msg.domain)
 render(focus)}
function update1(d,msg){world=update(world,msg)}
function announce(text){$('#announce').textContent=text}
// Presentation state. Never part of a domain record or the next reply.
const ui={route:{page:'library'},rep:{conversation:'thread',comparison:'ranking',tasks:'status'},composer:{concert:'',hermes:''},menu:null,expanded:false,disclose:{},flash:null,turns:{},
 lang:'Basic',domain:'concert',lib:{q:'',cluster:'all'},bare:false,entering:false}

// ---------- routes ----------
function parseRoute(hash){
 const p=decodeURIComponent(hash.replace(/^#/,'')).split('/').filter(Boolean),[a,b,c,d,e]=p
 if(!p.length||a==='index'||a==='library')return b&&Catalogue.instrument(b)?{page:'instrument',inst:b}:{page:'library'}
 if(a==='atlas')return b&&Catalogue.family(b)?{page:'family',family:b}:{page:'atlas'}
 if(a==='patterns')return b&&Catalogue.pattern(b)?{page:'pattern',n:+b}:{page:'patterns'}
 if(a==='compositions')return {page:'compositions',d:DOMAINS.includes(b)?b:'concert',mode:['quiet','inline','surround','focus'].includes(c)?c:'surround'}
 if(a==='lab')return {page:'lab',policy:POLICIES.some(x=>x.id===b)?b:'governed'}
 if(a==='coverage')return {page:'coverage'}
 const inst=b&&Catalogue.instrument(b.toLowerCase())
 if(!inst||!studyLanguages(inst.id).includes(a))return {page:'library'}
 if(c===undefined&&LEGACY_TOOLS.includes(b))return {page:'surround',lang:a,tool:b}
 const rep=inst.reps.some(r=>r.id===c)?c:(ui.rep[inst.id]||inst.reps[0].id)
 return {page:'specimen',lang:a,inst:inst.id,rep,placement:PLACEMENTS.includes(d)?d:'full',domain:inst.domains.includes(e)?e:inst.domains[0]}
}
function routeHash(r){switch(r.page){
 case 'library':return 'index';case 'instrument':return 'library/'+r.inst;case 'atlas':return 'atlas';case 'family':return 'atlas/'+r.family
 case 'patterns':return 'patterns';case 'pattern':return 'patterns/'+r.n;case 'compositions':return 'compositions/'+r.d+'/'+r.mode;case 'lab':return 'lab/'+r.policy;case 'coverage':return 'coverage'
 case 'surround':return r.lang+'/'+r.tool
 default:{const def=Catalogue.instrument(r.inst);return [r.lang,tok(r.inst),r.rep,r.placement].concat(def.domains.length>1&&r.domain!==def.domains[0]?[r.domain]:[]).join('/')}}}
const href=r=>'#'+routeHash(r)
function go(r,focus){ui.route=r;if(r.rep)ui.rep[r.inst||r.tool.toLowerCase()]=r.rep;history.replaceState(null,'','#'+routeHash(r));render(focus)}
function specimenRoute(inst,lang,o={}){const def=Catalogue.instrument(inst),rep=o.rep||ui.rep[inst]||def.reps[0].id,r=def.reps.find(x=>x.id===rep)||def.reps[0]
 return {page:'specimen',lang,inst,rep:r.id,placement:o.placement&&r.placements.includes(o.placement)?o.placement:r.placements.includes('full')?'full':r.placements[0],domain:o.domain&&def.domains.includes(o.domain)?o.domain:def.domains[0]}}

// ---------- shared view helpers ----------
function switcher(label,items,cls){return h('nav',{class:'switch '+(cls||''),'aria-label':label},h('span',{class:'switch-label'},label),h('span',{class:'switch-items'},items.map(x=>h('a',{href:href(x.route),'aria-current':x.current?'page':null,class:x.no?'no':'','data-cid':x.cid},x.label,x.no&&h('span',{class:'sr'},' (not supported)')))))}
function chips(list,cls){return h('ul',{class:'chips '+(cls||'')},list.map(x=>h('li',{},x.href?h('a',{href:x.href},x.label):x.label)))}
function famChips(ids){return chips(ids.map(id=>({label:Catalogue.family(id).name,href:'#atlas/'+id})),'fam')}
function patChips(ns){return chips(ns.map(n=>({label:n+' '+Catalogue.pattern(n).name,href:'#patterns/'+n})),'pat')}
function nodeChips(ids){return chips(ids.map(id=>({label:id})),'node')}
function langPref(){return h('div',{class:'pref'},switcherState('Language',LANGS,ui.lang,l=>{ui.lang=l;render('pref.lang.'+l)},'pref.lang'))}
function switcherState(label,values,cur,onPick,cid,names){return h('div',{class:'switch',role:'group','aria-label':label},h('span',{class:'switch-label'},label),h('span',{class:'switch-items'},values.map(v=>h('button',{type:'button','aria-pressed':String(v===cur),'data-cid':cid+'.'+v,onclick:()=>onPick(v)},(names&&names[v])||v))))}
function lede(text){return h('p',{class:'lede'},text)}
function pageHead(title,text,extra){return h('header',{class:'page-head'},h('div',{},h('h1',{},title),text&&lede(text)),extra)}
function thumb(inst,lang,o={}){const def=Catalogue.instrument(inst),rep=o.rep||def.reps.find(r=>r.placements.includes('compact')).id,dom=o.domain&&def.domains.includes(o.domain)?o.domain:def.domains[0]
 return h('div',{class:'thumb lang-'+lc(lang),inert:'','aria-hidden':'true'},studyInstrument({inst,rep,lang,placement:'compact',domain:dom}))}
// Follows an instrument link from inside a specimen: opens that instrument's specimen in the same language.
const specimenFollow=(lang,domain)=>(inst)=>{const r=specimenRoute(inst,studyLanguages(inst).includes(lang)?lang:"Basic",{domain});history.pushState(null,'',href(r));applyRoute()}
function showTurn(id){const r=ui.route
 if(r.page==='compositions'){ui.flash=id;render('conversation.turn.'+id);scrollToTurn(id);return}
 ui.flash=id;go({page:'surround',lang:r.lang||ui.lang,tool:r.page==='surround'?r.tool:'Conversation'},'conversation.turn.'+id);scrollToTurn(id)}
function scrollToTurn(id){const el=document.querySelector('[data-cid="conversation.turn.'+id+'"]');if(el)el.scrollIntoView({block:'center',behavior:reduced()?'auto':'smooth'})}

// ---------- Conversation thread ----------
// One thread view for specimens, the preserved HTML 02 surround and compositions. `o.attach(turn)` decides how offers look.
function sendComposer(d,value,focus='conversation.composer'){const v=(value??ui.composer[d]).trim();if(!v)return;ui.composer[d]='';send(M.Ask(d,v),focus)}
function thread(lang,d,placement,o={}){const m=W(d)
 const turns=placement==='compact'?m.turns.slice(-4):m.turns
 const pending=m.events.filter(e=>e.rev>m.seenRev),last=pending[pending.length-1]
 const list=h('ol',{class:'thread','data-scroll':'thread-'+d+lang+placement+(o.scrollKey||''),'aria-label':'Conversation'},turns.map(t=>h('li',{class:'turn '+t.role+(ui.flash===t.id?' flash':''),tabindex:'-1','data-cid':'conversation.turn.'+t.id,'aria-label':(t.role==='user'?'You':'Blackboard')+', turn '+t.id.slice(1)},
  lang==='Teenage'&&h('span',{class:'idx','aria-hidden':'true'},t.id.slice(1)),
  t.role==='assistant'&&h('strong',{class:'who'},'Blackboard'),
  h('p',{},t.text),t.role==='assistant'&&(o.attach?o.attach(t):t.offer&&h('span',{class:'chip old'},Script.display[t.offer]+' offered')),
  t.role==='assistant'&&t.saw&&t.saw.length?h('small',{class:'saw'},'Used board event'+(t.saw.length>1?'s ':' ')+t.saw.map(r=>'r'+r).join(', ')):null)))
 const context=h('p',{class:'context','data-cid':'conversation.context'},last?[h('span',{class:'k'},'Next reply sees'),' '+last.text+(pending.length>1?' (+'+(pending.length-1)+' earlier)':'')]:h('span',{class:'k'},'Board unchanged since the last reply'))
 const qs=o.suggest||(d==='hermes'?['Why did that change?','What is blocked?','Compare the estimates']:['Why did that change?',o.instrument==='Tasks'?'Which venue leads now?':'Plan the work'])
 const suggest=h('div',{class:'suggest'},qs.map((q,i)=>h('button',{type:'button','data-cid':'conversation.suggest.'+(i===0?'why':i===1?'next':'more'),onclick:()=>send(M.Ask(d,q),'conversation.suggest.'+(i===0?'why':i===1?'next':'more'))},q)))
 const input=h('input',{class:'composer-input',value:ui.composer[d],placeholder:d==='hermes'?'Ask about the handover':'Ask about the venues or the tasks','data-cid':'conversation.composer','aria-label':'Message',autocomplete:'off',oninput:e=>{ui.composer[d]=e.target.value},onkeydown:e=>{if(e.key==='Enter'){e.preventDefault();sendComposer(d,e.target.value)}}})
 const sendBtn=h('button',{type:'button',class:'send','data-cid':'conversation.send','aria-label':'Send',onclick:()=>sendComposer(d)},lang==='Basic'?'Send':'↑')
 const composer=h('div',{class:'composer'},input,lang==='Teenage'&&h('span',{class:'legend dim board'},h('i',{class:'pip doing'}),'Board context'),sendBtn)
 const title=d==='hermes'?'Riverside handover':'Concert planning'
 return h('section',{class:'conv conv-'+lc(lang)+' '+placement,'data-part':'Conversation','data-cid':'conversation.thread','aria-label':o.label||'Conversation'},
  lang==='Teenage'&&h('div',{class:'conv-head'},h('span',{class:'t-dm'},'READY'),h('span',{},title),h('span',{class:'legend dim'},m.turns.length+' turns')),
  lang==='Basic'&&h('div',{class:'conv-head'},h('h2',{},'Conversation'),h('small',{},'Guided local reply · no model')),
  list,h('div',{class:'dock'},o.above,context,suggest,composer),
  lang!=='Basic'&&h('small',{class:'fine'},'Scripted local replies. No model, nothing sent.'))
}
function conversation(lang,placement,c){return thread(lang,c.d||'concert',placement,{label:'Conversation · '+lang,attach:t=>t.offer&&h('span',{class:'chip old'},Script.display[t.offer]+' offered')})}

// ---------- Library ----------
function libraryPage(){const L=ui.lib,q=L.q.trim().toLowerCase(),dom=ui.domain
 const list=Catalogue.INSTRUMENTS.filter(i=>(L.cluster==='all'||i.families.some(f=>Catalogue.family(f).cluster===L.cluster)||(L.cluster==='all'))&&(!q||(i.name+' '+i.question+' '+i.families.join(' ')).toLowerCase().includes(q)))
 const filters=h('div',{class:'lib-filters'},
  h('label',{class:'lib-search'},h('span',{class:'sr'},'Filter instruments'),h('input',{type:'search',value:L.q,placeholder:'Filter by name, question or family','data-cid':'library.search',oninput:e=>{L.q=e.target.value;render('library.search')}})),
  switcherState('Family',['all',...Catalogue.CLUSTERS.map(c=>c.id)],L.cluster,v=>{L.cluster=v;render('library.cluster.'+v)},'library.cluster',{all:'All',...Object.fromEntries(Catalogue.CLUSTERS.map(c=>[c.id,c.name]))}),
  switcherState('Fixture',DOMAINS,dom,v=>{ui.domain=v;render('library.domain.'+v)},'library.domain',{concert:'Concert',hermes:'HERMES'}))
 const head=h('div',{class:'lib-row lib-colheads','aria-hidden':'true'},h('div',{}),studyOrder.map(l=>h('div',{class:'colhead'},h('b',{},l),h('small',{},languageNote(l)))))
 const rows=list.map(i=>{const supported=i.domains.includes(dom)
  return h('section',{class:'lib-row','aria-label':i.name,'data-instrument':i.id},
   h('div',{class:'lib-meta'},h('h2',{},h('a',{href:'#library/'+i.id,'data-cid':'library.open.'+i.id},i.name)),h('p',{},i.question),
    i.families.length?famChips(i.families):h('p',{class:'dim small'},'Container, not a family'),
    h('p',{class:'small dim'},i.reps.map(r=>r.name).join(' · ')+(supported?'':' · no '+NAMES[dom]+' records'))),
   studyOrder.map(l=>!studyLanguages(i.id).includes(l)?h('span',{class:'unbuilt'},'Outside first study'):h('div',{class:'lib-cell','data-lang':l},thumb(i.id,l,{domain:dom}),
    h('a',{class:'cell-link',href:href(specimenRoute(i.id,l,{domain:dom})),'data-cid':'library.specimen.'+i.id+'.'+l,'aria-label':l+' '+i.name+' specimen'},l),
    LEGACY_TOOLS.includes(tok(i.id))&&h('a',{class:'cell-surround',href:'#'+l+'/'+tok(i.id),'data-cid':'index.surround.'+l+'.'+tok(i.id),'aria-label':l+' '+i.name+' surround'},'Surround →'))))})
 return h('main',{class:'page lib'},pageHead('Library','Basic is the kit reference. Neutral is the first custom study for Conversation, Comparison, Tasks and Evidence. Change a weight or move a task anywhere and it holds everywhere. Open a row to compare the languages at full size.',
  h('dl',{class:'ix-state'},h('dt',{},'Weight'),h('dd',{},'×'+C().weight),h('dt',{},'Saved'),h('dd',{},savedText()||'—'),h('dt',{},'Tasks'),h('dd',{},done(C())+' of '+C().tasks.length+' done'),h('dt',{},'Scenario'),h('dd',{},W('hermes').delay?'+'+W('hermes').delay+' weeks':'Baseline'))),
  filters,h('div',{class:'lib-grid'},head,rows.length?rows:h('p',{class:'empty-note'},'No instrument matches this filter.')))}

// ---------- Instrument page · three languages side by side ----------
function instrumentPage(r){const def=Catalogue.instrument(r.inst),rep=ui.rep[def.id]||def.reps[0].id,R=def.reps.find(x=>x.id===rep)||def.reps[0]
 const pl=ui.disclose['pl.'+def.id]&&R.placements.includes(ui.disclose['pl.'+def.id])?ui.disclose['pl.'+def.id]:R.placements.includes('compact')?'compact':R.placements[0]
 const dom=def.domains.includes(ui.domain)?ui.domain:def.domains[0]
 return h('main',{class:'page inst-page','data-instrument':def.id},
  h('nav',{class:'crumbs','aria-label':'Breadcrumb'},h('a',{href:'#index'},'Library'),' / ',def.name),
  pageHead(def.name,def.question,h('p',{class:'small dim'},def.families.length?'Family: '+def.families.map(f=>Catalogue.family(f).name).join(', '):'Host container')),
  h('div',{class:'switches'},def.reps.length>1&&switcherState('Representation',def.reps.map(x=>x.id),R.id,v=>{ui.rep[def.id]=v;render('inst.rep.'+v)},'inst.rep',Object.fromEntries(def.reps.map(x=>[x.id,x.name]))),
   switcherState('Placement',R.placements,pl,v=>{ui.disclose['pl.'+def.id]=v;render('inst.pl.'+v)},'inst.pl',NAMES),
   def.domains.length>1&&switcherState('Fixture',def.domains,dom,v=>{ui.domain=v;render('inst.dom.'+v)},'inst.dom',{concert:'Concert',hermes:'HERMES'})),
  h('div',{class:'triple'+(studyLanguages(def.id).length===4?' study-four':'')},studyLanguages(def.id).map(l=>h('section',{class:'triple-col','aria-label':l,'data-lang':l},h('div',{class:'triple-head'},h('h2',{},l),h('a',{href:href(specimenRoute(def.id,l,{rep:R.id,placement:pl,domain:dom})),'data-cid':'inst.alone.'+l},'Open alone →')),
   h('div',{class:'frame frame-'+pl+' lang-'+lc(l)},placementHost(def.id,R.id,l,pl,dom,{follow:specimenFollow(l,dom)}))))),
  contract(def))}
function contract(def){const row=(k,v)=>v&&(Array.isArray(v)?v.length:true)?[h('dt',{},k),h('dd',{},Array.isArray(v)?v.join(', '):v)]:null
 return h('section',{class:'contract','aria-label':'Contract'},h('h2',{},'Contract'),h('dl',{},row('Use when',def.useWhen),row('Avoid when',def.avoidWhen),row('Requires',def.requires),row('Encoding',def.encoding),row('Preserves',def.preserve),row('Stays local',def.local),row('Requests',def.requests),row('Default stability',def.stability),row('Form',def.form),row('Why',def.why),row('Fixtures',def.domains.map(d=>NAMES[d]))),
  def.patterns.length?[h('h3',{},'Patterns'),patChips(def.patterns)]:null,def.nodes.length?[h('h3',{},'Lab node types'),nodeChips(def.nodes)]:[h('h3',{},'Lab node types'),h('p',{class:'dim small'},'None. This form has no dedicated node in schema.ts.')])}

// ---------- Specimen page ----------
function placementHost(inst,rep,lang,placement,domain,ctx={}){const note=Catalogue.PLACEMENT_NOTES[(inst==='conversation'?'conversation':rep)+'/'+placement]
 if(note||!Catalogue.supports(inst,rep,placement))return null
 const body=studyInstrument({inst,rep,lang,placement,domain,ctx})
 if(placement!=='inline'||inst==='conversation')return body
 const q=domain==='hermes'?HermesData.question:Fixture.question
 return h('div',{class:'inline-host'},h('p',{class:'q'},q),h('div',{class:'a'},h('strong',{},'Blackboard'),h('p',{},'Here is the '+Catalogue.instrument(inst).name.toLowerCase()+' as it stands.'),body))}
function specimenPage(r){
 const def=Catalogue.instrument(r.inst),R=def.reps.find(x=>x.id===r.rep),{lang,placement,domain}=r,tool=tok(def.id)
 const no=!R.placements.includes(placement)&&(Catalogue.PLACEMENT_NOTES[(def.id==='conversation'?'conversation':R.id)+'/'+placement]||'This placement is not designed for '+R.name+'.')
 const body=no?null:placementHost(def.id,R.id,lang,placement,domain,{follow:specimenFollow(lang,domain)})
 const frame=no?h('div',{class:'unsupported',role:'note'},h('b',{},R.name+' · '+NAMES[placement]+' is not supported'),h('p',{},no),h('p',{},'Try ',def.reps.filter(x=>x.placements.includes(placement)).map(x=>h('a',{href:href({...r,rep:x.id})},x.name+' '+NAMES[placement])),R.placements.map(p=>[' or ',h('a',{href:href({...r,placement:p})},R.name+' '+NAMES[p])])))
  :h('div',{class:'frame frame-'+placement+' lang-'+lc(lang),'data-part':tool},body)
 const cids=no?[]:[...new Set([...body.querySelectorAll('[data-cid]')].map(e=>e.dataset.cid.replace(/(task|ht)\.[\w-]+/,'‹task›').replace(/venue\.\w+/,'‹venue›').replace(/\bt\d\d\b/,'‹turn›').replace(/(wp|del|ph|m|s|p|cl|est|wk|act|part|place|sch|sup|mig|ev|d)\.[\w-]+$/,'‹id›')))]
 const m=W(domain)
 return h('main',{class:'page spec'+(ui.bare?' bare':''),'data-instrument':def.id},
  h('nav',{class:'crumbs','aria-label':'Breadcrumb'},h('a',{href:'#index','data-cid':'spec.library'},'Library'),' / ',h('a',{href:'#library/'+def.id},def.name),' / ',lang),
  h('div',{class:'spec-head'},h('div',{},h('h1',{},lang+' · '+def.name),h('p',{},languageNote(lang))),
   h('div',{class:'spec-actions'},h('button',{type:'button',class:'basic-button secondary','aria-pressed':String(ui.bare),'data-cid':'spec.bare',onclick:()=>{ui.bare=!ui.bare;ui.bareScroll=scrollY;render('spec.bare');if(!ui.bare)scrollTo(0,ui.bareScroll||0)}},ui.bare?'Show catalogue':'Inspect alone'),
    lang==='Neutral'&&domain==='hermes'?h('a',{class:'basic-button secondary as-link',href:'#library/'+r.inst},'Compare languages'):LEGACY_TOOLS.includes(tool)?h('a',{class:'basic-button primary as-link',href:'#'+lang+'/'+tool,'data-cid':'spec.surround'},'Open surround composition →')
     :h('a',{class:'basic-button primary as-link',href:'#compositions/'+domain+'/surround','data-cid':'spec.compose','onclick':()=>{ui.comp.lang=lang;ui.comp.d=domain;compOpen(domain,def.id,R.id)}},'Use in a composition →'))),
  !ui.bare&&h('div',{class:'switches'},
   switcher('Language',studyLanguages(def.id).map(l=>({label:l,route:{...r,lang:l},current:l===lang,cid:'spec.lang.'+l}))),
   def.reps.length>1&&switcher('Representation',def.reps.map(x=>({label:x.name,route:{...r,rep:x.id},current:x.id===R.id,no:!x.placements.includes(placement),cid:'spec.rep.'+x.id}))),
   switcher('Placement',PLACEMENTS.map(p=>({label:NAMES[p],route:{...r,placement:p},current:p===placement,no:!R.placements.includes(p),cid:'spec.place.'+p}))),
   def.domains.length>1&&switcher('Fixture',def.domains.map(x=>({label:x==='concert'?'Concert':'HERMES',route:{...r,domain:x},current:x===domain,cid:'spec.dom.'+x})))),
  h('div',{class:'spec-body'},frame,
   !ui.bare&&h('aside',{class:'spec-aside'},h('h2',{},'Shared state'),domain==='concert'?h('dl',{},h('dt',{},'Last train'),h('dd',{},'×'+m.weight),h('dt',{},'Leader'),h('dd',{},leader(m.weight).name+' ('+leader(m.weight).score+')'),h('dt',{},'Saved'),h('dd',{},savedText()||'—'),h('dt',{},'Tasks'),h('dd',{},STATUSES.map(s=>s.label+' '+m.tasks.filter(t=>t.status===s.id).length).join(' · ')),h('dt',{},'Revision'),h('dd',{},'r'+m.rev))
     :h('dl',{},h('dt',{},'Scenario'),h('dd',{},m.delay?'+'+m.delay+' weeks':'Baseline'),h('dt',{},'Go-live'),h('dd',{},fmtDate(plan(m.delay).goLive)),h('dt',{},'Decisions'),h('dd',{},m.decisions.filter(x=>x.status==='recorded').length+' recorded'),h('dt',{},'Revision'),h('dd',{},'r'+m.rev)),
    h('h2',{},'Contract'),h('p',{},def.why),h('p',{class:'small'},h('a',{href:'#library/'+def.id},'Compare languages →')),
    h('h2',{},'Effect UI mapping'),h('p',{},KIT_NOTE[lang]),
    cids.length?[h('h2',{},'Control IDs'),h('ul',{class:'cids'},cids.map(c=>h('li',{},h('code',{},c))))]:null)))}

// ---------- Atlas ----------
function atlasPage(){return h('main',{class:'page atlas'},pageHead('Atlas','Eighteen families of knowledge, sorted by the question a person is asking. Each one opens a working form. Families are a hypothesis from MORPHOLOGY.md, not a settled taxonomy.',langPref()),
 Catalogue.CLUSTERS.map(cl=>h('section',{class:'cluster','aria-labelledby':'cl-'+cl.id},h('h2',{id:'cl-'+cl.id},cl.name),h('div',{class:'fam-grid'},Catalogue.FAMILIES.filter(f=>f.cluster===cl.id).map(f=>{const inst=Catalogue.instrumentsFor(f.id)[0]
  return h('article',{class:'fam-card','data-family':f.id,'aria-labelledby':'f-'+f.id},h('div',{class:'fam-text'},h('p',{class:'fam-q'},f.question),h('h3',{id:'f-'+f.id},h('a',{href:'#atlas/'+f.id,'data-cid':'atlas.open.'+f.id},f.name)),h('p',{class:'small'},f.truth),h('p',{class:'small dim'},'Gap in #44: '+f.gap)),
   thumb(inst.id,ui.lang,{rep:famRep(f.id,inst)}))})))),
 sourceNote())}
function famRep(fid,inst){const map={collection:null,state:'kanban',sequence:'timeline',comparison:'ranking',network:'graph',correlation:'scatter',evolution:'line',entity:null}
 const want=map[fid];return want&&inst.reps.some(r=>r.id===want)?want:inst.reps.find(r=>r.placements.includes('compact')).id}
function familyPage(r){const f=Catalogue.family(r.family),insts=Catalogue.instrumentsFor(f.id),pats=Catalogue.patternsFor(f.id),inst=insts[0],rep=famRep(f.id,inst),dom=inst.domains.includes(ui.domain)?ui.domain:inst.domains[0]
 return h('main',{class:'page fam-page','data-family':f.id},h('nav',{class:'crumbs','aria-label':'Breadcrumb'},h('a',{href:'#atlas'},'Atlas'),' / ',f.name),
  pageHead(f.name,f.question,langPref()),
  h('div',{class:'fam-layout'},h('div',{class:'frame frame-full lang-'+lc(ui.lang),'data-part':'Section'},placementHost(inst.id,rep,ui.lang,'full',dom,{follow:specimenFollow(ui.lang,dom)})),
   h('aside',{class:'fam-aside'},h('dl',{},h('dt',{},'Must be true'),h('dd',{},f.truth),h('dt',{},'Examples'),h('dd',{},f.examples),h('dt',{},'Use when'),h('dd',{},inst.useWhen),h('dt',{},'Avoid when'),h('dd',{},inst.avoidWhen),h('dt',{},'Status in #44'),h('dd',{},f.gap),h('dt',{},'Form'),h('dd',{},inst.form)),
    h('h2',{},'Instruments'),h('ul',{class:'plain'},insts.map(i=>h('li',{},h('a',{href:'#library/'+i.id},i.name),' · '+i.reps.map(x=>x.name).join(', ')))),
    h('h2',{},'Patterns'),pats.length?patChips(pats.map(p=>p.n)):h('p',{class:'dim small'},'No documented pattern. This HTML form is a proposal.'),
    h('h2',{},'Primitives'),inst.nodes.length?nodeChips(inst.nodes):h('p',{class:'dim small'},'No lab node carries this form yet.'))),sourceNote())}
function sourceNote(){return h('p',{class:'source-note'},'Sources: ',h('code',{},Catalogue.SOURCES.morphology),', ',h('code',{},Catalogue.SOURCES.patterns),', ',h('code',{},Catalogue.SOURCES.schema),', and the gap table in issue #44. Read-only; never fetched at runtime.')}

// ---------- Patterns ----------
function patternsPage(){const forms=Catalogue.PATTERNS.filter(p=>p.kind==='form'),rules=Catalogue.PATTERNS.filter(p=>p.kind==='behaviour')
 const card=p=>h('article',{class:'pat-card','data-pattern':p.n,'aria-labelledby':'p-'+p.n},h('div',{class:'pat-text'},h('span',{class:'pat-n'},pad(p.n)),h('h3',{id:'p-'+p.n},h('a',{href:'#patterns/'+p.n,'data-cid':'patterns.open.'+p.n},p.name)),h('p',{class:'small'},h('b',{},'Use: '),p.use),h('p',{class:'small dim'},h('b',{},'Avoid: '),p.avoid),p.nodes.length?nodeChips(p.nodes):null),
  p.example?thumb(p.example.split('/')[0],ui.lang,{rep:p.example.split('/')[1]}):h('div',{class:'thumb demo-thumb lang-'+lc(ui.lang),inert:'','aria-hidden':'true'},patternDemo(p.n,ui.lang,true)))
 return h('main',{class:'page patterns'},pageHead('Patterns','Twenty-four numbered entries from the lab catalogue. Patterns 2–19 are forms. Patterns 1 and 20–24 are behaviour rules: they govern how any form appears, changes and asks.',langPref()),
  h('section',{'aria-labelledby':'forms'},h('h2',{id:'forms'},'Forms · 2–19'),h('div',{class:'pat-grid'},forms.map(card))),
  h('section',{'aria-labelledby':'rules'},h('h2',{id:'rules'},'Behaviour rules · 1, 20–24'),h('div',{class:'pat-grid'},rules.map(card))),sourceNote())}
function patternPage(r){const p=Catalogue.pattern(r.n),[inst,rep]=(p.example||'').split('/')
 const live=p.example?h('div',{class:'frame frame-full lang-'+lc(ui.lang)},placementHost(inst,rep,ui.lang,'full',Catalogue.instrument(inst).domains[0],{follow:specimenFollow(ui.lang,Catalogue.instrument(inst).domains[0])})):h('div',{class:'frame frame-full lang-'+lc(ui.lang)},patternDemo(p.n,ui.lang,false))
 return h('main',{class:'page pat-page','data-pattern':p.n},h('nav',{class:'crumbs','aria-label':'Breadcrumb'},h('a',{href:'#patterns'},'Patterns'),' / ',p.n+' '+p.name),
  pageHead(pad(p.n)+' · '+p.name,p.kind==='behaviour'?'A behaviour rule, not a form. The demo shows the rule working.':'A form. The example below is live and shares the session.',langPref()),
  h('div',{class:'fam-layout'},live,h('aside',{class:'fam-aside'},h('dl',{},h('dt',{},'Use when'),h('dd',{},p.use),h('dt',{},'Avoid when'),h('dd',{},p.avoid),h('dt',{},'State'),h('dd',{},p.state),h('dt',{},'Kind'),h('dd',{},p.kind==='behaviour'?'Behaviour rule':'Form')),
   p.families.length?[h('h2',{},'Families'),famChips(p.families)]:[h('h2',{},'Families'),h('p',{class:'small dim'},'Cross-family rule.')],
   p.nodes.length?[h('h2',{},'Lab node types'),nodeChips(p.nodes)]:null,
   p.example&&[h('h2',{},'Instrument'),h('p',{class:'small'},h('a',{href:'#library/'+inst},Catalogue.instrument(inst).name+' · '+Catalogue.rep(inst,rep).name))],
   h('h2',{},'Limitations'),h('p',{class:'small'},LIMITS[p.n]||'Judge readability and appropriateness with people; automated checks only cover mechanics.'))),sourceNote())}
const LIMITS={2:'A single figure implies precision; pair it with its source.',5:'Weights are judgements; the matrix makes them visible but not correct.',6:'Columns get narrow above three options.',8:'Layered layout stops working beyond about 25 nodes.',9:'Only for estimates; fixed commitments invite fiction.',12:'Needs real sources; the inspector never invents one.',18:'This HTML uses a one-dimensional strip; the lab field is two-dimensional.',19:'Custom surfaces cost accessibility; every drawn part here has a text list.'}
// Small working demos of the behaviour rules. They use a scratch copy of the concert model, never the session.
function patternDemo(n,lang,mini){const D=ui.demo||(ui.demo={q:'How many people does each venue hold?',rev:1,weight:1,human:false,asked:[],stream:0,honest:''}),cls='demo lang-'+lc(lang)
 if(n===1){const out=Script.reply(initialModel(),D.q).turns.slice(-1)[0]
  return h('div',{class:cls},h('p',{class:'demo-q'},D.q),h('p',{class:'demo-a'},out.text),h('p',{class:'demo-verdict'},out.offer?'This question offers a surface: '+Script.display[out.offer]+'.':'Prose only. The workspace stays empty.'),
   !mini&&h('div',{class:'demo-try'},kit.input('Try another question',D.q,v=>{D.q=v},'Ask anything',{cid:'demo.q',onEnter:()=>render('demo.q')}),kit.button('Classify',()=>render('demo.q'),'secondary',{cid:'demo.go'})))}
 if(n===20){const w=C().weight,l=leader(w)
  return h('div',{class:cls},h('p',{class:'demo-a'},'The answer carries a preview: ',h('b',{},l.name+' leads · '+l.score),' (comparison · r'+C().rev+').'),h('p',{class:'small dim'},'The workspace owns the same object. Move the weight anywhere in the Studio and this preview follows.'),
   !mini&&instrument({inst:'comparison',rep:'ranking',lang,placement:'compact',domain:'concert'}))}
 if(n===21)return h('div',{class:cls},h('p',{class:'demo-a'},'Comparison revision '+D.rev+' · your weight ×'+D.weight+(D.human?' (you set this)':'')),
  !mini&&h('div',{class:'row-actions'},kit.button('Set weight ×3',()=>{D.weight=3;D.human=true;render('demo.w')},'secondary',{cid:'demo.w'}),kit.button('Refine (evolve)',()=>{D.rev++;render('demo.evolve')},'secondary',{cid:'demo.evolve'}),kit.button('Recompose (replace)',()=>{D.rev++;D.weight=1;D.human=false;render('demo.replace')},'secondary',{cid:'demo.replace'})),
  h('p',{class:'small dim'},'Evolving keeps the human-touched weight. Replacing would lose it, which is why the host reconciles by name and kind.'))
 if(n===22)return h('div',{class:cls},h('p',{class:'demo-a'},'Selected: River'),!mini&&h('div',{class:'row-actions'},h('button',{type:'button',class:'ask-btn','data-cid':'demo.ask',onclick:()=>{D.asked.push('What speaks against River?');render('demo.ask')}},'Ask · What speaks against River?'),kit.button('Save River',()=>{D.honest='Saving is an action. It is styled as one and needs your confirmation.';render('demo.save')},'primary',{cid:'demo.save'})),
  h('ol',{class:'demo-thread'},D.asked.map(a=>h('li',{},h('span',{class:'from'},'from the surface · '),a))),D.honest&&h('p',{class:'small'},D.honest),h('p',{class:'small dim'},'Asking adds a visible turn. Doing looks different.'))
 if(n===23)return h('div',{class:cls},h('p',{class:'demo-a'},'A label may not promise an effect the control does not have.'),!mini&&h('div',{class:'row-actions'},kit.button('Record decision',()=>{D.honest='The host draws the confirmation: “Record Hall as the venue?” Nothing is recorded until you confirm.';render('demo.rec')},'primary',{cid:'demo.rec'}),
   kit.button('“Save” on a filter',()=>{D.honest='Refused by the validator: a filter cannot carry a Save label (spoof.label-promises-effect).';render('demo.spoof')},'secondary',{cid:'demo.spoof'})),D.honest&&h('p',{class:'demo-verdict',role:'status'},D.honest))
 if(n===24){const k=D.stream,rows=['Depot','River','Hall']
  return h('div',{class:cls},h('div',{class:'skeleton'+(k<3?' pending':''),inert:k<3?'':null},rows.map((r,i)=>h('div',{class:'sk-row'},i<k?[h('span',{},r),h('b',{},rank(C().weight).find(v=>v.name===r).score)]:[h('span',{class:'sk-bar'}),h('span',{class:'sk-bar short'})]))),
   h('p',{class:'small dim'},k<3?'Arriving: inert until the surface validates.':'Complete. Now it can be used.'),!mini&&kit.button(k<3?'Stream the surface':'Stream again',()=>{D.stream=0;render('demo.stream');const tick=()=>{D.stream++;render('demo.stream');if(D.stream<3)setTimeout(tick,reduced()?0:450)};setTimeout(tick,reduced()?0:450)},'secondary',{cid:'demo.stream'}))}
 return h('div',{class:cls})}

// ---------- Coverage ----------
const PILOT={comparison:'Comparison module',tasks:'Tasks module',schedule:'Timeline module',evidence:'Evidence module',decisions:'Decisions module',summary:'Summary module',conversation:'Conversation module'}
function coveragePage(){const yes=(t,hr)=>h('span',{class:'cov yes'},hr?h('a',{href:hr},t):t),no=t=>h('span',{class:'cov no'},t),part=(t,hr)=>h('span',{class:'cov part'},hr?h('a',{href:hr},t):t)
 const rows=Catalogue.FAMILIES.map(f=>{const insts=Catalogue.instrumentsFor(f.id),pats=Catalogue.patternsFor(f.id),nodes=[...new Set(insts.flatMap(i=>i.nodes))],routes=Catalogue.routes().filter(r=>insts.some(i=>i.id===r.inst)).length
  return h('tr',{'data-family':f.id},h('th',{scope:'row'},h('a',{href:'#atlas/'+f.id},f.name),h('small',{},f.question)),
   h('td',{},yes('MORPHOLOGY')),
   h('td',{},pats.length?yes(pats.map(p=>p.n).join(', '),'#patterns/'+pats[0].n):no('none in catalogue'),h('small',{},'#44: '+f.gap+(pats.length&&f.gap!=='covered'?' · mapped here':''))),
   h('td',{},nodes.length?(insts.every(i=>/composed|new form|custom/.test(i.form))?part(nodes.join(', ')+' · composed'):yes(nodes.join(', '))):no('no node')),
   h('td',{},yes(insts.map(i=>i.name).join(', '),'#library/'+insts[0].id),h('small',{},routes*3+' views')),
   h('td',{},yes('B · T · A','#library/'+insts[0].id)),
   h('td',{},[...new Set(insts.flatMap(i=>i.domains))].map(d=>d==='concert'?'Concert':'HERMES').join(', ')),
   h('td',{},yes('sweep + journeys')),
   h('td',{},insts.some(i=>PILOT[i.id])?part(insts.filter(i=>PILOT[i.id]).map(i=>PILOT[i.id]).join(', ')+' on unmerged PR #40 · parity not verified'):no('not started')),
   h('td',{},no('scripted only')))})
 const usedNodes=new Set(Catalogue.INSTRUMENTS.flatMap(i=>i.nodes))
 return h('main',{class:'page coverage'},pageHead('Coverage','Each column is independent evidence. A green cell links to where you can check it. Nothing here infers native parity from an HTML screenshot, and nothing claims model selection: replies are scripted.'),
  h('div',{class:'table-wrap',tabindex:'0',role:'region','aria-label':'Family coverage matrix'},h('table',{class:'cov-table'},h('caption',{},'Families × evidence · '+Catalogue.routes().length+' supported specimen routes × 3 languages'),
   h('thead',{},h('tr',{},['Family','Theory','Pattern','Lab primitive','Working HTML','Languages','Fixtures','Automated tests','Native Effect UI','Model selection'].map(t=>h('th',{scope:'col'},t)))),h('tbody',{},rows))),
  h('h2',{},'Patterns'),h('div',{class:'table-wrap',tabindex:'0',role:'region','aria-label':'Pattern coverage'},h('table',{class:'cov-table'},h('thead',{},h('tr',{},['#','Pattern','Kind','Working example'].map(t=>h('th',{scope:'col'},t)))),
   h('tbody',{},Catalogue.PATTERNS.map(p=>h('tr',{},h('td',{},pad(p.n)),h('th',{scope:'row'},h('a',{href:'#patterns/'+p.n},p.name)),h('td',{},p.kind==='behaviour'?'Behaviour rule':'Form'),h('td',{},p.example?yes(Catalogue.instrument(p.example.split('/')[0]).name+' · '+Catalogue.rep(...p.example.split('/')).name,'#patterns/'+p.n):yes('Live demo','#patterns/'+p.n))))))),
  h('h2',{},'Lab node types'),h('p',{class:'lede'},usedNodes.size+' of 33 node types are exercised by an HTML specimen. The rest are listed so the gap stays visible.'),
  h('ul',{class:'node-list'},Catalogue.NODES.map(n=>h('li',{class:usedNodes.has(n.id)?'used':'unused'},h('code',{},n.id),h('span',{},n.group+' · '+n.encoding),h('span',{class:'sr'},usedNodes.has(n.id)?' used':' not used')))),
  h('h2',{},'Gaps that remain'),h('ul',{class:'plain gaps'},h('li',{},'No native Effect UI port in this mission. Pilot modules exist on an unmerged branch; parity is not verified here.'),h('li',{},'No model selects any form. All replies and offers come from a visible keyword table.'),h('li',{},'Evolution, Hierarchy, Composition and State use composed or new forms; schema.ts has no dedicated node for them.'),h('li',{},'Human review of readability, trust and usefulness has not happened yet.')))}

// ---------- preserved HTML 02 surround ----------
function established(lang){const m=C(),c=m.choice,d=done(m),recent=m.events.slice(-3).reverse()
 return h('aside',{class:'est est-'+lc(lang),'aria-label':'Established'},h('h2',{},'Established'),
  h('section',{},h('h3',{},'Decision'),c?h('p',{},h('b',{},c.name),' · '+c.score+' at ×'+c.weight,h('br'),sourceLink('est-link')):h('p',{class:'dim'},'Nothing saved yet')),
  h('section',{},h('h3',{},'Tasks'),h('p',{},d+' of '+m.tasks.length+' done'),h('ul',{},m.tasks.filter(t=>t.status!=='todo').map(t=>h('li',{},pip(t.status),t.title+' · '+statusLabel(t.status))))),
  recent.length?h('section',{},h('h3',{},'Board journal'),h('ol',{class:'journal'},recent.map(e=>h('li',{},h('span',{class:'rev'},'r'+e.rev),e.text)))):null)}
function legacyAttach(lang,tool,openTool){return t=>{const m=C(),last=[...m.turns].reverse().find(x=>x.attach===t.attach)
 if(!t.attach||!['Comparison','Tasks'].includes(t.attach))return t.attach&&h('span',{class:'chip old'},t.attach+' · offered')
 if(last!==t)return h('span',{class:'chip old'},t.attach+' · earlier')
 const from=lang==='Apple'&&t.attach==='Comparison'?'comparison.expand':lang==='Basic'?(t.attach==='Comparison'?'comparison.open':'tasks.open'):'conversation.attach.'+t.id
 const open=()=>openTool(t.attach,from)
 if(lang==='Neutral')return h('button',{type:'button',class:'n-open','data-cid':from,onclick:open},tool===t.attach?'Go to '+t.attach.toLowerCase()+' →':'Open '+t.attach.toLowerCase()+' →')
 if(lang==='Apple'&&t.attach==='Comparison')return h('div',{class:'attach'},comparison('Apple','ranking','inline',{open,expanded:tool==='Comparison'}))
 if(lang==='Basic')return h('div',{class:'attach'},t.attach==='Comparison'?comparison('Basic','ranking','inline',{open}):tasks('Basic','checklist','inline',{open,domain:'concert'}))
 return h('button',{type:'button',class:lang==='Teenage'?'t-chip':'a-chip','data-cid':'conversation.attach.'+t.id,'aria-expanded':String(tool===t.attach),onclick:open},
  lang==='Teenage'?[h('i',{class:'sq'}),h('span',{},t.attach),h('span',{class:'legend dim'},tool===t.attach?'On the board · right':'Open on the board')]:[t.attach+' · '+done(m)+' of '+m.tasks.length+' done',h('span',{class:'chev','aria-hidden':'true'},'›')])}}
function surroundPage(r){
 const {lang}=r,tool=r.tool==='Conversation'?null:r.tool,key=tool&&tool.toLowerCase(),rep=tool&&ui.rep[key],REPS2={Comparison:['ranking','matrix'],Tasks:['status','checklist','kanban']},NM={ranking:'Ranking',matrix:'Matrix',status:'Status list',checklist:'Checklist',kanban:'Kanban'}
 const openTool=(t,from)=>{ui.returnTo=from||null;ui.entering=true;ui.returnScroll=scrollY;go({page:'surround',lang,tool:t},'instrument.heading')}
 const closeTool=()=>{const back=ui.returnTo;ui.returnTo=null;ui.route={page:'surround',lang,tool:'Conversation'};history.replaceState(null,'','#'+routeHash(ui.route));render(back||'conversation.composer');if(lang==='Apple'&&ui.returnScroll!=null&&innerWidth<=900)scrollTo(0,ui.returnScroll)}
 const repTabs=tool&&(['Basic','Neutral'].includes(lang)?kit.tabs(tool+' representation',REPS2[tool].map(x=>({value:x,label:NM[x]})),rep,(x,c)=>{ui.rep[key]=x;render(c)},null,'rep')
  :radios(tool+' representation',REPS2[tool].map(x=>({value:x,label:NM[x]})),rep,(x,c)=>{ui.rep[key]=x;render(c)},{cid:'rep',cls:lang==='Teenage'?'t-register rep':'a-segmented rep'}))
 const safeRep=tool&&(REPS2[tool].includes(rep)?rep:REPS2[tool][0])
 const body=tool&&(lang==='Neutral'?studyInstrument({inst:key,rep:safeRep,lang,placement:'full',domain:'concert'}):tool==='Comparison'?comparison(lang,safeRep,'full',{}):tasks(lang,safeRep,'full',{domain:'concert'}))
 if(body){body.dataset.instrument=key;body.dataset.rep=safeRep;body.dataset.lang=lang}
 let inst
 if(lang==='Basic'||lang==='Neutral')inst=h('section',{class:'inst inst-basic','data-part':tool||'Workspace','aria-label':'Instrument'},
  tool?[h('div',{class:'b-row inst-head'},h('h2',{tabindex:'-1','data-cid':'instrument.heading'},'Instrument'),kit.button('Close',closeTool,'quiet',{cid:'instrument.close',label:'Close '+tool})),
   kit.tabs('Instrument',['Comparison','Tasks'].map(x=>({value:x,label:x})),tool,x=>openTool(x),h('div',{},repTabs,body),'inst')]
  :h('div',{class:'empty'},h('h2',{tabindex:'-1','data-cid':'instrument.heading'},'No instrument open'),h('p',{},'Plain chat can stay plain. Open an instrument when it helps.'),h('div',{class:'b-actions'},kit.button('Open comparison',()=>openTool('Comparison'),'secondary',{cid:'instrument.open.Comparison'}),kit.button('Open tasks',()=>openTool('Tasks'),'secondary',{cid:'instrument.open.Tasks'}))))
 else if(lang==='Teenage')inst=h('section',{class:'inst inst-teenage','data-part':tool||'Workspace','aria-label':'Instrument'},
  tool?[h('div',{class:'t-plate head'},h('h2',{class:'legend',tabindex:'-1','data-cid':'instrument.heading'},tool),repTabs,h('button',{type:'button',class:'t-mini','data-cid':'instrument.close','aria-label':'Close '+tool,onclick:closeTool},'✕')),body]
  :h('div',{class:'t-plate empty'},h('h2',{class:'legend',tabindex:'-1','data-cid':'instrument.heading'},'No instrument'),h('div',{class:'t-keyrow'},['Comparison','Tasks'].map(x=>h('button',{type:'button',class:'t-key','data-cid':'instrument.open.'+x,onclick:()=>openTool(x)},h('span',{class:'cap'}),h('span',{class:'legend'},x))))))
 else inst=tool&&h('section',{class:'inst inst-apple sheet'+(ui.entering?' enter':''),'data-part':tool,role:'region','aria-label':tool+' sheet',onkeydown:e=>{if(e.key==='Escape'&&!ui.menu){e.preventDefault();closeTool()}}},
  h('div',{class:'sheet-head'},h('span',{class:'grab','aria-hidden':'true'}),h('h2',{tabindex:'-1','data-cid':'instrument.heading'},tool),h('button',{type:'button',class:'a-close','data-cid':'instrument.close','aria-label':'Done, close '+tool,onclick:closeTool},'Done')),repTabs,body)
 return h('main',{class:'surround lang-'+lc(lang)+(tool?' has-tool':'')},h('h1',{class:'sr'},lang+' surround composition'),
  h('div',{class:'sur-bar'},h('a',{href:'#index','data-cid':'surround.library'},'← Library'),
   switcher('Language',studyOrder.map(l=>({label:l,route:{...r,lang:l},current:l===lang,cid:'surround.lang.'+l}))),
   tool&&h('a',{href:href(specimenRoute(key,lang,{rep:safeRep})),'data-cid':'surround.specimen'},'Specimen →'),
   h('a',{href:'#compositions/concert/surround','data-cid':'surround.compositions'},'Compositions →'),lang==='Neutral'?readingButton():h('span',{class:'legacy-tag'},'HTML 02 surround · preserved')),
  h('div',{class:'sur-grid'},established(lang),lang==='Neutral'?neutralThread(tool,openTool):thread(lang,'concert','full',{attach:legacyAttach(lang,tool,openTool),instrument:tool}),inst||h('div',{class:'inst-space','aria-hidden':'true'})))}

// ---------- page context for feedback ----------
function pageContext(){const r=ui.route,base=routeHash(r)
 const one=(part,label,component)=>[{part,label,placeholder:'What should change here?',component}]
 switch(r.page){
  case 'library':return {section:'library',page:'library',slotBase:'index',parts:[{part:'Library',label:'Library feedback',placeholder:'What should change in the library?',component:'library'}]}
  case 'instrument':return {section:'library',page:'instrument',slotBase:base,instrument:r.inst,representation:ui.rep[r.inst],scenario:ui.domain,parts:one('Instrument','Instrument comparison feedback',r.inst+'.languages')}
  case 'atlas':return {section:'atlas',page:'atlas',slotBase:base,language:ui.lang,parts:one('Section','Atlas feedback','atlas')}
  case 'family':return {section:'atlas',page:'family',slotBase:base,family:r.family,language:ui.lang,instrument:Catalogue.instrumentsFor(r.family)[0].id,parts:one('Section','Family feedback','family.'+r.family)}
  case 'patterns':return {section:'patterns',page:'patterns',slotBase:base,language:ui.lang,parts:one('Section','Patterns feedback','patterns')}
  case 'pattern':return {section:'patterns',page:'pattern',slotBase:base,pattern:r.n,language:ui.lang,parts:one('Section','Pattern feedback','pattern.'+r.n)}
  case 'coverage':return {section:'coverage',page:'coverage',slotBase:base,parts:one('Section','Coverage feedback','coverage')}
  case 'compositions':return {section:'compositions',page:'compositions',slotBase:base,scenario:r.d,placement:r.mode,language:ui.comp.lang,policy:'governed',trigger:lastTrigger(r.d),
   parts:[{part:'Conversation',label:'Conversation feedback',placeholder:'What should change in the conversation?',component:'conversation.thread'},{part:'Workspace',label:'Workspace feedback',placeholder:'Which instrument or layout detail should change?',component:'workspace.'+r.mode}]}
  case 'lab':return {section:'lab',page:'lab',slotBase:base,scenario:'concert',policy:r.policy,trigger:labTrigger(),parts:[{part:'Workspace',label:'Design feedback on this condition',placeholder:'What did the layout do well or badly?',component:'lab.'+r.policy}]}
  case 'surround':{const second=r.tool==='Conversation'?'Workspace':r.tool
   return {section:'compositions',page:'surround',slotBase:base,tool:r.tool,language:r.lang,scenario:'concert',placement:'surround',representation:r.tool!=='Conversation'?ui.rep[r.tool.toLowerCase()]:null,
    parts:[{part:'Conversation',label:'Conversation feedback',placeholder:'What should change in the conversation?',component:'conversation.thread'},{part:second,label:second+' feedback',placeholder:'Which detail should we adjust?',component:second==='Workspace'?'surround.workspace':r.tool.toLowerCase()+'.'+ui.rep[r.tool.toLowerCase()]}]}}
  default:{const tool=tok(r.inst),second=r.inst==='conversation'?'Specimen':tool
   return {section:'library',page:'specimen',slotBase:base,tool,instrument:r.inst,representation:r.rep,language:r.lang,placement:r.placement,scenario:r.domain,
    parts:[{part:'Conversation',label:'Conversation feedback',placeholder:'What should change in the conversation?',component:'conversation.thread'},{part:second,label:(second==='Specimen'?'Thread specimen':Catalogue.instrument(r.inst).name)+' feedback',placeholder:'Which detail should we adjust?',component:r.inst+'.'+r.rep}]}}}}
function stateSnapshot(d){const c=C(),hm=W('hermes')
 return {weight:c.weight,leader:leader(c.weight).id,choice:c.choice?c.choice.venueId+' ×'+c.choice.weight+' from '+c.choice.sourceTurn:null,tasks:Object.fromEntries(c.tasks.map(t=>[t.id,t.status])),boardRev:c.rev,
  hermes:d==='hermes'||ui.route.d==='hermes'?{delay:hm.delay,decisions:Object.fromEntries(hm.decisions.map(x=>[x.id,x.chosen||x.status])),tasks:Object.fromEntries(hm.tasks.map(t=>[t.id,t.status])),rev:hm.rev}:undefined}}

// ---------- rendering ----------
function render(focus){
 const app=$('#app'),active=document.activeElement
 const keep=focus||(app.contains(active)&&active.dataset&&active.dataset.cid)||null
 const nth=keep&&!focus?[...app.querySelectorAll('[data-cid="'+CSS.escape(keep)+'"]')].filter(e=>!e.closest('[inert]')).indexOf(active):0
 const scrolls={};app.querySelectorAll('[data-scroll]').forEach(el=>scrolls[el.dataset.scroll]=el.scrollTop)
 const counts={concert:W('concert').turns.length,hermes:W('hermes').turns.length},grew=d=>counts[d]!==ui.turns[d];const g={concert:grew('concert'),hermes:grew('hermes')};ui.turns=counts
 const r=ui.route,page={library:libraryPage,instrument:instrumentPage,atlas:atlasPage,family:familyPage,patterns:patternsPage,pattern:patternPage,coverage:coveragePage,compositions:compositionsPage,lab:labPage,surround:surroundPage,specimen:specimenPage}[r.page]
 document.title=titleOf(r)+' · Instrument Studio'
 document.body.classList.toggle('reading',!!ui.reading&&r.lang==='Neutral'&&r.page==='surround')
 app.replaceChildren(page(r))
 fitCharts(app)
 app.querySelectorAll('[data-scroll]').forEach(el=>{const k=el.dataset.scroll,d=k.includes('hermes')?'hermes':'concert';el.scrollTop=g[d]||!(k in scrolls)?el.scrollHeight:scrolls[k]})
 if(keep){const all=[...app.querySelectorAll('[data-cid="'+CSS.escape(keep)+'"]')].filter(e=>!e.closest('[inert]')),el=all[Math.max(0,nth)]||all[0];if(el){el.focus({preventScroll:!focus});if(focus&&!isVisible(el))el.scrollIntoView({block:'nearest'})}}
 ui.flash=null;ui.entering=false
 const dest=r.page==='instrument'||r.page==='specimen'?'library':r.page==='family'?'atlas':r.page==='pattern'?'patterns':r.page==='surround'?'compositions':r.page
 for(const a of document.querySelectorAll('.nav a[data-dest]'))a.setAttribute('aria-current',a.dataset.dest===dest?'page':'false')
 const key=pageContext().slotBase;if(key!==fb.key){fb.key=key;renderReview()}else refreshTargets()}
function titleOf(r){return {library:'Library',instrument:r.inst&&Catalogue.instrument(r.inst).name,atlas:'Atlas',family:r.family&&Catalogue.family(r.family).name,patterns:'Patterns',pattern:'Pattern '+r.n,coverage:'Coverage',compositions:'Compositions',lab:'Adaptation Lab',surround:r.lang+' surround · '+r.tool,specimen:r.lang+' '+(r.inst&&Catalogue.instrument(r.inst).name)}[r.page]}
function isVisible(el){const b=el.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight}
function applyRoute(){const r=parseRoute(location.hash);ui.route=r;if(r.rep)ui.rep[r.inst||r.tool.toLowerCase()]=r.rep;if(r.page==='compositions'){ui.comp.d=r.d;ui.comp.mode=r.mode}ui.menu=null;render();scrollTo(0,0);const h1=$('#app h1');if(h1){h1.tabIndex=-1;h1.focus({preventScroll:true})}}

// ---------- boot ----------
function boot(){
 $('#copy').onclick=copy
 $('#close').onclick=()=>{$('#manual').close();$('#copy').focus()}
 $('#clear').onclick=()=>{if(confirm('Remove all Studio observations from this browser? Copy them first.')){store.items=[];save();renderReview()}}
 $('#notes-jump').onclick=()=>{const t=$('#review textarea');document.querySelector('.review-wrap').scrollIntoView({block:'start',behavior:reduced()?'auto':'smooth'});if(t)t.focus({preventScroll:true})}
 window.addEventListener('hashchange',applyRoute)
 document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href^="#"]');if(!a||fb.pick||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return
  if(a.getAttribute('href')==='#app')return
  e.preventDefault();history.pushState(null,'',a.getAttribute('href'));applyRoute()})
 window.addEventListener('popstate',applyRoute)
 document.addEventListener('pointerdown',e=>{if(ui.menu&&!e.target.closest('.a-menuwrap')){ui.menu=null;render()}})
 let wide=innerWidth>900;window.addEventListener('resize',()=>{const w=innerWidth>900;if(w!==wide){wide=w;render()}})
 ui.route=parseRoute(location.hash);if(ui.route.rep)ui.rep[ui.route.inst||ui.route.tool.toLowerCase()]=ui.route.rep;if(ui.route.page==='compositions'){ui.comp.d=ui.route.d;ui.comp.mode=ui.route.mode}
 render()}

// Domain B · fictional HERMES-style project handover. Data and pure transitions only; no DOM.
// Riverside is a fictional municipality. People, offers and estimates are invented. The method vocabulary
// follows HERMES phases loosely; this is not an implementation of the method.
'use strict'
const HermesData=Object.freeze({
 project:'Riverside citizen portal · handover to the new project lead',
 week0:'2027-01-04',deadline:'2027-05-31',
 phases:[{id:'ph.init',title:'Initiation',status:'done'},{id:'ph.concept',title:'Concept',status:'done'},{id:'ph.impl',title:'Implementation',status:'current'},{id:'ph.deploy',title:'Deployment',status:'todo'}],
 wps:[
  {id:'wp.1',title:'Requirements baseline',parent:'ph.concept',status:'done',owner:'Mara Lind',dependsOn:[],weeks:null,start:null},
  {id:'wp.2',title:'Data migration',parent:'ph.impl',status:'blocked',owner:'IT Operations',dependsOn:[],weeks:6,start:3,blocker:'Data protection impact assessment not signed off',disputed:true},
  {id:'wp.3',title:'Identity integration',parent:'ph.impl',status:'doing',owner:'Portalworks (vendor)',dependsOn:[],weeks:5,start:0},
  {id:'wp.4',title:'Pilot with two departments',parent:'ph.impl',status:'todo',owner:'Records office',dependsOn:['wp.2','wp.3'],weeks:4},
  {id:'wp.5',title:'Staff training',parent:'ph.deploy',status:'todo',owner:'HR learning team',dependsOn:['wp.4'],weeks:3},
  {id:'wp.6',title:'Go-live readiness',parent:'ph.deploy',status:'todo',owner:'You',dependsOn:['wp.4','wp.5'],weeks:2}],
 deliverables:[
  {id:'del.1a',title:'Requirements catalogue',parent:'wp.1',status:'done'},
  {id:'del.2a',title:'Data mapping',parent:'wp.2',status:'done'},
  {id:'del.2b',title:'Migration scripts',parent:'wp.2',status:'doing'},
  {id:'del.2c',title:'Impact assessment sign-off',parent:'wp.2',status:'blocked'},
  {id:'del.3a',title:'Single sign-on connector',parent:'wp.3',status:'doing'},
  {id:'del.4a',title:'Pilot plan',parent:'wp.4',status:'todo'}],
 claims:[
  {id:'cl.6w',text:'Data migration takes 6 weeks',source:'Vendor offer V-03, 12 Oct 2026',basis:'40,000 records, assumes clean source data',strength:'moderate',stance:'for'},
  {id:'cl.14w',text:'Data migration takes 14 weeks',source:'IT Operations estimate O-07, 28 Nov 2026',basis:'Includes data cleansing and two dry runs',strength:'moderate',stance:'against'},
  {id:'cl.q02',text:'18% of source records are incomplete',source:'Data quality audit Q-02, 5 Dec 2026',basis:'Sample of 2,000 records',strength:'strong',stance:'context'},
  {id:'cl.cost',text:'Cleansing cost',source:'No source',basis:'Not stated in any document',strength:'missing',stance:'gap'}],
 claimStatus:'Unresolved: the two estimates measure different scopes. The audit supports the need for cleansing, not a duration. No document states the cleansing cost.',
 milestones:[
  {id:'m.1',title:'Concept approved',fixed:'2026-11-20',done:true},
  {id:'m.2',title:'Migration complete',from:'wp.2',at:'end'},
  {id:'m.3',title:'Pilot starts',from:'wp.4',at:'start'},
  {id:'m.4',title:'Training complete',from:'wp.5',at:'end'},
  {id:'m.5',title:'Go-live',from:'wp.6',at:'end'},
  {id:'m.6',title:'Archive decommissioning',fixed:null}],
 actors:[{id:'p.weber',name:'Ana Weber',role:'Sponsor'},{id:'p.lind',name:'Mara Lind',role:'Outgoing lead'},{id:'p.you',name:'You',role:'Incoming lead'},
  {id:'p.ops',name:'Jon Pires',role:'IT Operations'},{id:'p.vendor',name:'Portalworks',role:'Vendor'},{id:'p.dpo',name:'Lea Brandt',role:'Data protection'},{id:'p.records',name:'Records office',role:'Pilot department'}],
 relations:[['p.weber','approves phases for','p.you'],['p.lind','hands over to','p.you'],['p.dpo','signs off migration for','p.ops'],['p.vendor','estimated 6 weeks for','p.weber'],['p.ops','estimated 14 weeks for','p.weber'],['p.records','pilots with','p.vendor']],
 steps:[
  {id:'s.1',title:'Read the project brief',requires:[],done:true},
  {id:'s.2',title:'Review open work packages',requires:[],done:true},
  {id:'s.3',title:'Resolve conflicting evidence',requires:['Decision on the migration estimate','Check both sources']},
  {id:'s.4',title:'Confirm milestones with the sponsor',requires:['Step 3']},
  {id:'s.5',title:'Request phase release',requires:['Phase report (missing)']}],
 tasks:[{id:'ht.dpo',title:'Ask data protection for a sign-off date',status:'todo'},{id:'ht.compare',title:'Compare the migration estimates',status:'doing'},
  {id:'ht.report',title:'Draft the phase report',status:'todo'},{id:'ht.vendor',title:'Meet the vendor',status:'done'}],
 trend:{label:'Migration estimate (weeks)',points:[{id:'est.1',date:'2026-09-01',value:4,note:'First guess, outgoing lead'},{id:'est.2',date:'2026-10-12',value:6,event:'Vendor offer V-03'},{id:'est.3',date:'2026-11-28',value:14,event:'IT Operations O-07'}]},
 pairs:{x:'Estimated weeks',y:'Actual weeks',rows:[{id:'mig.a',label:'Hillford',x:5,y:9},{id:'mig.b',label:'Ashby',x:6,y:11},{id:'mig.c',label:'Northmoor',x:8,y:12},{id:'mig.d',label:'Kelso',x:4,y:7},{id:'mig.e',label:'Brayton',x:10,y:15},{id:'mig.f',label:'Linden',x:6,y:6}]},
 decisions:[{id:'d.1',title:'Roll out in two phases',status:'recorded',by:'Ana Weber (sponsor)',when:'2026-11-20',source:'Steering minutes S-11'},
  {id:'d.2',title:'Plan the migration with 6 or 14 weeks',status:'open',options:['6 weeks (vendor)','14 weeks (IT Operations)'],source:'Evidence cl.6w and cl.14w'}],
 question:'I am taking over the Riverside portal project. Where do we stand?'
})
function addDays(iso,d){const t=new Date(iso+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+d);return t.toISOString().slice(0,10)}
// Forward pass over the work-package chain. `delay` weeks are added to the disputed migration only.
function plan(delay){const W=HermesData.wps,res={}
 const end=id=>{if(res[id])return res[id].end;const w=W.find(x=>x.id===id);if(!w||w.weeks==null)return 0
  const start=Math.max(w.start||0,...w.dependsOn.map(end));const len=w.weeks+(w.id==='wp.2'?delay:0);res[id]={start,end:start+len};return start+len}
 for(const w of W)end(w.id)
 const date=wk=>addDays(HermesData.week0,wk*7)
 const ms=HermesData.milestones.map(m=>({...m,date:m.from?date(res[m.from][m.at]):m.fixed}))
 return {wps:res,milestones:ms,date,goLive:date(res['wp.6'].end),overrunWeeks:Math.max(0,Math.ceil((new Date(date(res['wp.6'].end))-new Date(HermesData.deadline))/6048e5))}}
function hermesInitial(){
 return {domain:'hermes',rev:0,seenRev:0,events:[],delay:0,
  tasks:HermesData.tasks.map(t=>({...t,before:null})),draft:'',nextTask:1,
  decisions:HermesData.decisions.map(d=>({...d})),
  expanded:{'ph.impl':true},
  sel:{factsheet:'wp.2',outline:'wp.2',evidence:'cl.14w',stakeholders:'p.you',dependencies:'wp.2',schedule:null,pairs:null,trend:'est.3',steps:'s.3',ledger:null},
  filters:{ledger:{q:'',status:'all',unknownOnly:false}},
  turns:[{id:'t01',role:'user',text:HermesData.question},{id:'t02',role:'assistant',text:'The project is in Implementation. One work package is blocked: Data migration waits for a data protection sign-off, and its duration is disputed (6 or 14 weeks). Go-live is planned for 10 May against a 31 May deadline.',attach:'Summary',offer:'summary'}]}
}
const Hermes={
 moveTask:(m,id,to)=>TaskOps.move(m,id,to),checkTask:(m,id,done)=>TaskOps.check(m,id,done),
 setDraft(m,value){return {...m,draft:value}},addTask:m=>TaskOps.add(m,'ht'),
 pick(m,inst,id){return {...m,sel:{...m.sel,[inst]:id}}},
 filter(m,inst,f){return {...m,filters:{...m.filters,[inst]:{...m.filters[inst],...f}}}},
 toggle(m,id){return {...m,expanded:{...m.expanded,[id]:!m.expanded[id]}}},
 // A scenario is an assumption the person owns. It never changes the baseline.
 setDelay(m,weeks){const d=Math.max(0,Math.min(12,Math.round(weeks)));if(d===m.delay)return m;const a=plan(m.delay),b=plan(d)
  return record({...m,delay:d},{kind:'scenario',before:m.delay,after:d,text:'Scenario: migration +'+m.delay+' → +'+d+' weeks. Go-live '+fmtDate(a.goLive)+' → '+fmtDate(b.goLive)+(b.overrunWeeks?', '+b.overrunWeeks+' weeks after the 31 May deadline.':', within the deadline.')+' The baseline is unchanged.'})},
 // Only a person records a decision. The simulated assistant can never call this.
 decide(m,id,option){const d=m.decisions.find(x=>x.id===id);if(!d||d.status!=='open'||!d.options.includes(option))return m
  const source=[...m.turns].reverse().find(t=>t.role==='assistant')
  return record({...m,decisions:m.decisions.map(x=>x.id===id?{...x,status:'recorded',chosen:option,by:'You',when:'this session',sourceTurn:source.id,rev:m.rev+1}:x)},{kind:'decision',text:'You recorded “'+d.title+'”: '+option+'.'})},
 ask(m,raw){return Script.reply(m,raw)}
}
function fmtDate(iso){if(!iso)return 'undated';const d=new Date(iso+'T12:00:00Z');return d.getUTCDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()]+(d.getUTCFullYear()!==2027?' '+d.getUTCFullYear():'')}
if(typeof module!=='undefined')module.exports={HermesData,plan,hermesInitial,Hermes,fmtDate,addDays}

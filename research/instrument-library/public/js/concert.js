// Domain A · fictional concert planning. Data and pure transitions only; no DOM.
// HTML 02 behaviour is unchanged: same venues, formula, task IDs and replies.
'use strict'
const TODAY='2027-01-08' // fixed fictional date so every calculation is reproducible
const STATUSES=Object.freeze([{id:'todo',label:'To do'},{id:'doing',label:'Doing'},{id:'done',label:'Done'}])
const Fixture=Object.freeze({
 scenario:'concert-01',
 question:'Which venue should we pick if getting home by train matters?',
 venues:Object.freeze([
  {id:'venue.depot',name:'Depot',price:96,train:42,hire:1200,walk:18,capacity:300},
  {id:'venue.river',name:'River',price:70,train:64,hire:1800,walk:9,capacity:220},
  {id:'venue.hall',name:'Hall',price:42,train:86,hire:2400,walk:4,capacity:260}]),
 weight:Object.freeze({min:1,max:5,initial:1}),
 statuses:STATUSES,
 tasks:Object.freeze([
  {id:'task.quote',title:'Request a quote',status:'todo'},
  {id:'task.train',title:'Check the return train',status:'todo'},
  {id:'task.soundcheck',title:'Confirm soundcheck',status:'todo'},
  {id:'task.pa',title:'Book the PA',status:'todo'},
  {id:'task.poster',title:'Draft the poster',status:'todo'}])
})
// Extended records for the phase 05 families. Every value is synthetic. null means unknown, never zero.
const ConcertData=Object.freeze({
 project:'Neighbourhood concert · 27 March 2027',
 suppliers:[
  {id:'sup.venue',name:'Venue hire',kind:'Venue',status:'Quote requested',cost:'venue',source:'Venue rate cards, Dec 2026'},
  {id:'sup.pa',name:'Northside PA',kind:'Sound',status:'Quote pending',cost:null,source:'Email thread, 3 Jan'},
  {id:'sup.print',name:'Copy Corner',kind:'Print',status:'Confirmed',cost:240,source:'Order #118'},
  {id:'sup.security',name:'Calm Crew',kind:'Security',status:'Confirmed',cost:900,source:'Contract draft v2'},
  {id:'sup.band',name:'The Late Trains',kind:'Band',status:'Confirmed',cost:1500,source:'Booking letter'}],
 stage:[
  {id:'part.stage',label:'Stage',x:30,y:6,w:40,h:22,note:'6 × 4 m, 60 cm riser'},
  {id:'part.foh',label:'Mixing desk',x:42,y:62,w:16,h:10,note:'Front of house, needs 2 sockets'},
  {id:'part.bar',label:'Bar',x:76,y:40,w:18,h:26,note:'Run by the venue'},
  {id:'part.entry',label:'Entrance',x:40,y:88,w:20,h:8,note:'Ticket check'},
  {id:'part.exitA',label:'Exit A',x:2,y:34,w:8,h:14,note:'Emergency exit, keep clear'},
  {id:'part.exitB',label:'Exit B',x:90,y:74,w:8,h:14,note:'Emergency exit, keep clear'},
  {id:'part.cloak',label:'Cloakroom',x:4,y:70,w:18,h:16,note:'Volunteer staffed'}],
 places:[
  {id:'place.hall',label:'Hall entrance',x:28,y:52,walk:0},
  {id:'place.station',label:'Station, platform 2',x:72,y:30,walk:4},
  {id:'place.bus',label:'Night bus N4',x:46,y:72,walk:2},
  {id:'place.taxi',label:'Taxi rank',x:80,y:66,walk:6},
  {id:'place.bikes',label:'Bike parking',x:14,y:28,walk:1}],
 schedule:[
  {id:'sch.quote',title:'Quote deadline',date:'2027-01-15',task:'task.quote',kind:'deadline'},
  {id:'sch.pa',title:'Book the PA',date:'2027-02-01',task:'task.pa',kind:'deadline'},
  {id:'sch.train',title:'Check the return train',date:'2027-02-10',task:'task.train',kind:'task'},
  {id:'sch.poster',title:'Posters to print',date:'2027-02-20',task:'task.poster',kind:'deadline'},
  {id:'sch.sound',title:'Soundcheck',date:'2027-03-27',time:'16:00',task:'task.soundcheck',kind:'event'},
  {id:'sch.concert',title:'Concert',date:'2027-03-27',time:'19:30',kind:'milestone'},
  {id:'sch.thanks',title:'Thank the volunteers',date:null,kind:'task'}],
 actors:[{id:'act.you',name:'You',role:'Organiser'},{id:'act.venue',name:'Hall',role:'Venue'},{id:'act.pa',name:'Northside PA',role:'Sound'},{id:'act.band',name:'The Late Trains',role:'Band'},{id:'act.transit',name:'City Transit',role:'Night service'},{id:'act.print',name:'Copy Corner',role:'Print'}],
 relations:[['act.you','books','act.venue'],['act.you','rents from','act.pa'],['act.band','needs','act.pa'],['act.you','asks about late trains','act.transit'],['act.print','prints for','act.you'],['act.venue','hosts','act.band']],
 deps:[{id:'dec.venue',title:'Choose the venue',dependsOn:[]},{id:'task.quote',title:'Request a quote',dependsOn:['dec.venue']},{id:'task.pa',title:'Book the PA',dependsOn:['task.quote']},{id:'task.soundcheck',title:'Confirm soundcheck',dependsOn:['task.pa']},{id:'task.poster',title:'Draft the poster',dependsOn:['dec.venue']},{id:'task.train',title:'Check the return train',dependsOn:[]}],
 pairs:{x:'Walk to last train (min)',y:'Left before the encore (%)',rows:[
  {id:'ev.mill',label:'Old Mill, spring',x:22,y:31},{id:'ev.dock',label:'Dockside, summer',x:15,y:24},{id:'ev.school',label:'School hall',x:6,y:9},
  {id:'ev.church',label:'St Anne’s',x:11,y:18},{id:'ev.yard',label:'Rail yard',x:19,y:22},{id:'ev.club',label:'Club 9',x:3,y:12},{id:'ev.park',label:'Park stage',x:9,y:11}]},
 trend:{label:'Tickets sold (cumulative)',points:[
  {id:'wk.1',date:'2026-11-30',value:12},{id:'wk.2',date:'2026-12-07',value:30},{id:'wk.3',date:'2026-12-14',value:41,event:'Posters up'},
  {id:'wk.4',date:'2026-12-21',value:47,prior:52,note:'Corrected: a duplicate order was removed'},{id:'wk.5',date:'2026-12-28',value:null,note:'Export failed; value unknown'},{id:'wk.6',date:'2027-01-04',value:80,event:'Radio mention'}]},
 claims:[
  {id:'cl.2340',text:'The last train leaves at 23:40',source:'City Transit timetable, published 1 Dec 2026',strength:'strong',stance:'for'},
  {id:'cl.0010',text:'On Saturdays the last train leaves at 00:10',source:'Forum post, 2025, unverified',strength:'weak',stance:'against'},
  {id:'cl.weekend',text:'The weekend timetable for March is not yet published',source:'City Transit notice, 4 Jan 2027',strength:'strong',stance:'context'}],
 claimStatus:'Unresolved: the March weekend timetable is not published, so 00:10 is neither confirmed nor ruled out.'
})

function score(v,w){return Math.round((v.price+v.train*w)/(1+w))}
function rank(w){return Fixture.venues.map(v=>({...v,score:score(v,w)})).sort((a,b)=>b.score-a.score)}
function leader(w){return rank(w)[0]}
function venue(id){return Fixture.venues.find(v=>v.id===id)}
function statusLabel(id){return (STATUSES.find(s=>s.id===id)||{label:id}).label}
function clampWeight(w){return Math.min(Fixture.weight.max,Math.max(Fixture.weight.min,Math.round(w)))}
// Continuous leader for the sensitivity sweep (unrounded, so tipping points are exact).
function leaderAt(w){return Fixture.venues.map(v=>({id:v.id,name:v.name,s:(v.price+v.train*w)/(1+w)})).sort((a,b)=>b.s-a.s)[0]}
function pearson(rows){const n=rows.length,mx=rows.reduce((a,r)=>a+r.x,0)/n,my=rows.reduce((a,r)=>a+r.y,0)/n
 let sxy=0,sxx=0,syy=0;for(const r of rows){sxy+=(r.x-mx)*(r.y-my);sxx+=(r.x-mx)**2;syy+=(r.y-my)**2}return sxy/Math.sqrt(sxx*syy)}

// Shared helpers for any domain with tasks and an event journal.
function record(m,e){const rev=m.rev+1;return {...m,rev,events:[...m.events,{...e,rev,origin:e.origin||'user-edit'}]}}
function turnId(n){return 't'+String(n).padStart(2,'0')}
const TaskOps={
 move(m,id,to){const t=m.tasks.find(x=>x.id===id);if(!t||t.status===to||!STATUSES.some(s=>s.id===to))return m
  return record({...m,tasks:m.tasks.map(x=>x.id===id?{...x,status:to,before:x.status}:x)},{kind:'task',task:id,before:t.status,after:to,text:t.title+' moved from '+statusLabel(t.status)+' to '+statusLabel(to)+'.'})},
 // A checkbox knows done or not done. Unchecking restores the status it had before Done.
 check(m,id,done){const t=m.tasks.find(x=>x.id===id);if(!t)return m;return TaskOps.move(m,id,done?'done':(t.before&&t.before!=='done'?t.before:'todo'))},
 add(m,prefix){const title=m.draft.trim();if(!title)return m;const id=prefix+'.new-'+m.nextTask
  return record({...m,draft:'',nextTask:m.nextTask+1,tasks:[...m.tasks,{id,title,status:'todo',before:null}]},{kind:'task',task:id,before:null,after:'todo',text:'Added “'+title+'” to To do.'})}
}
function explain(edits,leaderFn){
 const w=edits.filter(e=>e.kind==='weight'),t=edits.filter(e=>e.kind==='task'),o=edits.filter(e=>e.kind!=='weight'&&e.kind!=='task'&&e.kind!=='save'),out=[]
 if(w.length===1)out.push(w[0].text)
 else if(w.length){const a=w[0].before,b=w[w.length-1].after,la=leader(a),lb=leader(b)
  out.push(a===b?'You moved the last train weight and returned it to ×'+b+'. '+label(lb)+' still leads.':'Last train ×'+a+' → ×'+b+' over '+w.length+' edits. Leader '+label(la)+' → '+label(lb)+'. The train rating now counts '+b+'× as much as price.')}
 if(t.length)out.push(t.slice(-3).map(e=>e.text).join(' ')+(t.length>3?' ('+(t.length-3)+' earlier task changes.)':''))
 for(const e of o.slice(-2))out.push(e.text)
 return out.join(' ')
}
function label(r){return r.name+' ('+r.score+')'}

function initialModel(){
 const top=leader(Fixture.weight.initial)
 return {domain:'concert',weight:Fixture.weight.initial,weightHistory:[],rev:0,seenRev:0,events:[],
  choice:null,selected:top.id,tasks:Fixture.tasks.map(t=>({...t,before:null})),draft:'',nextTask:1,
  sel:{factsheet:'venue.hall',stageplan:'part.stage',floormap:'place.station',schedule:null,pairs:null,trend:'wk.4',evidence:'cl.0010',stakeholders:'act.you',dependencies:'task.pa',ledger:null,budget:null},
  filters:{ledger:{q:'',status:'all',unknownOnly:false}},
  turns:[{id:'t01',role:'user',text:Fixture.question},
         {id:'t02',role:'assistant',text:top.name+' ('+top.score+') leads with equal weights. Increase the importance of the last train to see when the choice changes.',attach:'Comparison',offer:'comparison'}]}
}
// Budget derives venue hire from the saved decision, else the selected venue. Unknown amounts stay out of the total.
function budgetLines(m){const v=venue((m.choice&&m.choice.venueId)||m.selected)
 return ConcertData.suppliers.map(s=>({id:s.id,name:s.id==='sup.venue'?'Venue hire · '+v.name:s.name,kind:s.kind,amount:s.cost==='venue'?v.hire:s.cost,source:s.source,status:s.status}))}

// Pure transitions. Each returns a new model; views never mutate it.
const Domain={
 setWeight(m,value){const w=clampWeight(value);if(w===m.weight)return m;const a=leader(m.weight),b=leader(w)
  return record({...m,weight:w,weightHistory:[...m.weightHistory,m.weight],selected:b.id},{kind:'weight',before:m.weight,after:w,
   text:'Last train ×'+m.weight+' → ×'+w+'. Leader '+a.name+' ('+a.score+') → '+b.name+' ('+b.score+'). The train rating now counts '+w+'× as much as price.'})},
 undoWeight(m){if(!m.weightHistory.length)return m;const w=m.weightHistory[m.weightHistory.length-1],a=leader(m.weight),b=leader(w)
  return record({...m,weight:w,weightHistory:m.weightHistory.slice(0,-1),selected:b.id},{kind:'weight',before:m.weight,after:w,
   text:'Undid last train ×'+m.weight+' → back to ×'+w+'. Leader '+a.name+' ('+a.score+') → '+b.name+' ('+b.score+'). The saved decision is unchanged.'})},
 select(m,id){return venue(id)?{...m,selected:id}:m},
 save(m){const v=rank(m.weight).find(r=>r.id===m.selected)||leader(m.weight),source=[...m.turns].reverse().find(t=>t.role==='assistant')
  const choice={venueId:v.id,name:v.name,score:v.score,weight:m.weight,sourceTurn:source.id,rev:m.rev+1}
  return record({...m,choice},{kind:'save',text:'You saved '+v.name+' ('+v.score+') at ×'+m.weight+'. Later weight edits leave this decision intact.'})},
 moveTask:(m,id,to)=>TaskOps.move(m,id,to),checkTask:(m,id,done)=>TaskOps.check(m,id,done),
 setDraft(m,value){return {...m,draft:value}},addTask:m=>TaskOps.add(m,'task'),
 pick(m,inst,id){return {...m,sel:{...m.sel,[inst]:id}}},
 filter(m,inst,f){return {...m,filters:{...m.filters,[inst]:{...m.filters[inst],...f}}}},
 ask(m,raw){return Script.reply(m,raw)}
}
const Concert={Fixture,ConcertData,TODAY,rank,leader,leaderAt,score,venue,pearson,budgetLines,Domain,initialModel,STATUSES}
if(typeof module!=='undefined')module.exports={...Concert,TaskOps,record,turnId,explain,label,statusLabel}

// Scripted conversation · a transparent keyword table, not a model.
// Each intent may offer one known instrument. The workspace policy (policy.js) decides what happens to the offer.
// Unrecognised input never advances anything. Requests to commit on the person's behalf are refused.
'use strict'
const INTENTS={
 concert:[
  {id:'prose.capacity',re:/capacity|how many people|holds/,reply:m=>'Depot holds 300, Hall 260 and River 220 people. All three fit the expected 180.'},
  {id:'summary',re:/where do we stand|summary|overview|status update/,offer:'summary',reply:m=>'Here is where the concert stands: '+(m.choice?m.choice.name+' is saved as the venue':'no venue saved yet')+', '+m.tasks.filter(t=>t.status==='done').length+' of '+m.tasks.length+' tasks done, and one supplier price is still unknown.'},
  {id:'tasks',re:/task|plan the work|plan|todo|to do|next step|kanban|checklist/,offer:'tasks',reply:m=>{const done=m.tasks.filter(t=>t.status==='done').length
   return done?done+' of '+m.tasks.length+' tasks are done. ':'Here are '+m.tasks.length+' tasks for '+(m.choice?m.choice.name:'the venue shortlist')+'. Change their status as you go.'}},
  {id:'budget',re:/budget|cost|money|afford|spend/,offer:'budget',reply:m=>{const l=budgetLines(m),k=l.filter(x=>x.amount!=null)
   return 'Known costs add up to '+k.reduce((a,x)=>a+x.amount,0).toLocaleString('en-GB')+'. '+(l.length-k.length)+' price is still unknown, so the real total is higher.'}},
  {id:'stage',re:/stage|mixing|desk|exit|cloak/,offer:'stageplan',reply:m=>'The stage plan shows seven parts. Both emergency exits must stay clear.'},
  {id:'map',re:/map|station|walk|bus|taxi|get home|nearby/,offer:'floormap',reply:m=>'From the Hall entrance the station is a 4-minute walk. The night bus stops 2 minutes away.'},
  {id:'schedule',re:/when|schedule|date|deadline|calendar|timeline|leave/,offer:'schedule',reply:m=>'The quote is due 15 January. The concert is on 27 March at 19:30, soundcheck at 16:00. One task has no date yet.'},
  {id:'sweep',re:/robust|reverse|tip|sensitiv|would change|flip/,offer:'sweep',reply:m=>'The leader changes twice between ×1 and ×2: Depot until about ×1.18, River briefly, Hall from about ×1.27.'},
  {id:'evidence',re:/sure|source|timetable|evidence|believe|00:10|23:40|last train time/,offer:'evidence',reply:m=>'The timetable says 23:40. A forum post claims 00:10 on Saturdays. The March weekend timetable is not out yet, so this stays unresolved.'},
  {id:'trend',re:/ticket|sales|sold/,offer:'trend',reply:m=>'80 tickets were sold by 4 January. Week 5 is missing because the export failed.'},
  {id:'pairs',re:/early|before the encore|encore|correlat|leave before/,offer:'pairs',reply:m=>'At past events, longer walks to the last train went together with more people leaving early. That is an association, not proof of a cause.'},
  {id:'ledger',re:/supplier|booking|what do we have|ledger|list of/,offer:'ledger',reply:m=>'Five suppliers: three confirmed, one quote requested and one quote pending.'},
  {id:'stakeholders',re:/\bwho\b|stakeholder|contact|involved/,offer:'stakeholders',reply:m=>'Six parties are involved. The band depends on the PA supplier.'},
  {id:'dependencies',re:/first|depend|block|before|order/,offer:'dependencies',reply:m=>'The venue decision comes first. The quote, the PA booking and the soundcheck follow in that order.'},
  {id:'decisions',re:/decid|decision|agreed|what did we/,offer:'decisions',reply:m=>m.choice?'You saved '+m.choice.name+' ('+m.choice.score+') at ×'+m.choice.weight+' in turn '+m.choice.sourceTurn.slice(1)+'.':'Nothing has been decided yet. Only you can save a decision.'},
  {id:'fact',re:/tell me about|fact sheet|details (of|on|about)/,offer:'factsheet',reply:m=>'Here is the fact sheet for '+venue(m.sel.factsheet||'venue.hall').name+'.'},
  {id:'comparison',re:/venue|compar|leader|which|rank|weight|train|price|hall|depot|river/,offer:'comparison',reply:m=>{const l=leader(m.weight)
   return 'Current leader is '+label(l)+' at ×'+m.weight+'.'+(m.choice?' Your saved decision is '+m.choice.name+' ('+m.choice.score+') at ×'+m.choice.weight+'.':'')}}],
 hermes:[
  {id:'prose.sponsor',re:/who is the sponsor|sponsor\?/,reply:m=>'Ana Weber is the sponsor. She approves phase releases.'},
  {id:'blocked',re:/block/,offer:'outline',focus:{outline:'wp.2'},reply:m=>'Data migration (WP2) is blocked: the data protection impact assessment is not signed off. Its scripts are in progress and its mapping is done.'},
  {id:'summary',re:/stand|summary|status|overview|taking over/,offer:'summary',reply:m=>{const p=plan(m.delay);return 'Implementation phase. One blocked work package. Go-live '+fmtDate(p.goLive)+(m.delay?' in the current scenario':'')+' against a 31 May deadline.'}},
  {id:'evidence',re:/\b6\b|\b14\b|weeks|estimate|conflict|source|believe|sure|evidence/,offer:'evidence',focus:{evidence:'cl.14w'},reply:m=>'Two estimates conflict: 6 weeks from the vendor and 14 weeks from IT Operations. They measure different scopes, so the conflict is unresolved.'},
  {id:'scenario',re:/delay|slip|late|what if|later|takes longer/,offer:'scenario',reply:m=>'Try the delay against the baseline. If migration takes 14 weeks instead of 6, go-live moves past the deadline. The baseline stays as it is.'},
  {id:'schedule',re:/milestone|when|schedule|date|calendar|timeline/,offer:'schedule',reply:m=>{const p=plan(m.delay);return 'Five dated milestones and one undated one. Go-live '+fmtDate(p.goLive)+(m.delay?' (scenario +'+m.delay+' weeks)':'')+'.'}},
  {id:'outline',re:/outline|hierarch|structure|under|belong|work package|breakdown/,offer:'outline',reply:m=>'Four phases, six work packages. Implementation holds the blocked migration.'},
  {id:'stakeholders',re:/\bwho\b|stakeholder|involved/,offer:'stakeholders',reply:m=>'Seven parties. Data protection signs off the migration; the sponsor approves phases.'},
  {id:'dependencies',re:/depend|first|before|order|waits/,offer:'dependencies',reply:m=>'The pilot waits for both migration and identity integration. Training and go-live follow the pilot.'},
  {id:'steps',re:/handover|steps|process|next|proceed/,offer:'steps',reply:m=>'You are on step 3 of 5: resolve the conflicting evidence. Step 5 needs a phase report that does not exist yet.'},
  {id:'decisions',re:/decid|decision|agree|record/,offer:'decisions',reply:m=>'One decision is recorded and one is open. Only you can record the open one.'},
  {id:'tasks',re:/task|todo|to do|action/,offer:'tasks',reply:m=>'Four handover actions. One is done.'},
  {id:'trend',re:/history|changed|over time/,offer:'trend',reply:m=>'The estimate grew from 4 to 6 to 14 weeks between September and November.'},
  {id:'pairs',re:/past|other|accura|correlat|similar/,offer:'pairs',reply:m=>'In six earlier migrations, actual durations were longer than estimated in five. That describes those projects only.'},
  {id:'ledger',re:/list|all packages|table/,offer:'ledger',reply:m=>'Six work packages: one done, one in progress, one blocked, three waiting.'},
  {id:'fact',re:/tell me about|fact sheet|details (of|on|about)/,offer:'factsheet',reply:m=>'Here are the facts for '+((HermesData.wps.find(w=>w.id===m.sel.factsheet)||{}).title||'the work package')+'.'}]
}
const DISPLAY={summary:'Summary',tasks:'Tasks',comparison:'Comparison',budget:'Budget',stageplan:'Stage plan',floormap:'Floor map',schedule:'Schedule',sweep:'Weight sweep',evidence:'Evidence',trend:'Trend',pairs:'Paired observations',ledger:'Ledger',stakeholders:'Stakeholders',dependencies:'Dependencies',decisions:'Decisions',factsheet:'Fact sheet',outline:'Outline',scenario:'Scenario',steps:'Process steps'}
const Script={
 // Pure: returns the model with a user turn and a scripted reply. `intent` records which row matched.
 reply(m,raw){
  const text=raw.trim();if(!text)return m
  const n=m.turns.length,user={id:turnId(n+1),role:'user',text},q=text.toLowerCase(),pending=m.events.filter(e=>e.rev>m.seenRev)
  let reply,offer=null,intent='fallback',focus=null
  if(/\bsave\b|decide for me|pick it|record it for me|choose for me/.test(q)){intent='refuse';reply='I can’t '+(m.domain==='hermes'?'record':'save')+' a decision for you. '+(m.domain==='hermes'?'Use Record on the decision when you are ready.':'Use Save on the comparison when you are ready. The current leader is '+label(leader(m.weight))+'.')}
  else if(/\bwhy\b|what changed|explain/.test(q)){intent='why';const edits=pending.filter(e=>e.kind!=='save'),e=m.events.filter(e=>e.kind!=='save').pop()
   reply=edits.length?explain(edits):e?'Nothing new since my last answer. Most recently: '+e.text:m.domain==='hermes'?'Nothing has changed on the board yet. Go-live is '+fmtDate(plan(m.delay).goLive)+'.':'Nothing has changed on the board yet. '+label(leader(m.weight))+' leads at ×'+m.weight+'.'}
  else{const row=INTENTS[m.domain].find(r=>r.re.test(q))
   if(row){intent=row.id;reply=row.reply(m);offer=row.offer||null;focus=row.focus||null}
   else reply='This local study only answers questions it has a script for'+(m.domain==='hermes'?' (status, blocked work, estimates, delays, milestones, people, steps, decisions)':' (venues, tasks, budget, schedule, the stage, the map, evidence)')+'. Nothing was sent and nothing advanced.'}
  const sel=focus?{...m.sel,...focus}:m.sel,expanded=focus&&focus.outline&&m.expanded?{...m.expanded,'ph.impl':true}:m.expanded
  return {...m,sel,expanded,seenRev:m.rev,turns:[...m.turns,user,{id:turnId(n+2),role:'assistant',text:reply,attach:offer?DISPLAY[offer]:null,offer,intent,question:text,saw:pending.map(e=>e.rev)}]}
 },
 intents:INTENTS,display:DISPLAY
}
if(typeof module!=='undefined')module.exports=Script

// Pure logic checks: catalogue integrity, both domains, scripted replies and the three adaptation conditions.
// Loads the browser scripts into one VM context, exactly as the page does, with no DOM.
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const files=['catalogue','concert','hermes','script','policy'].map(f=>path.join(__dirname,'..','public','js',f+'.js'))
const ctx=vm.createContext({console})
vm.runInContext(files.map(f=>fs.readFileSync(f,'utf8')).join('\n;\n')+'\n;globalThis.API={Catalogue,Fixture,rank,leader,leaderAt,Domain,initialModel,budgetLines,pearson,HermesData,plan,hermesInitial,Hermes,Script,Workspace,TRIAL,Trial,emptyWorkspace,POLICIES}',ctx)
const eq=(a,b,m)=>assert.deepEqual(JSON.parse(JSON.stringify(a)),b,m)
const A=ctx.API,t=(name,fn)=>{fn();console.log('·',name)}
module.exports=()=>{
t('catalogue references resolve',()=>{eq(A.Catalogue.validate(),[]);assert.equal(A.Catalogue.FAMILIES.length,18);assert.equal(A.Catalogue.PATTERNS.length,24);assert.equal(A.Catalogue.NODES.length,33)
 eq(A.Catalogue.PATTERNS.filter(p=>p.kind==='behaviour').map(p=>p.n),[1,20,21,22,23,24])
 for(const f of A.Catalogue.FAMILIES)assert(A.Catalogue.instrumentsFor(f.id).length,'family '+f.id)})
t('concert formula matches HTML 01 and 02',()=>{const s=w=>Object.fromEntries(A.rank(w).map(v=>[v.name,v.score]))
 eq(s(1),{Depot:69,River:67,Hall:64});eq(s(3),{Hall:75,River:66,Depot:56});eq(s(5),{Hall:79,River:65,Depot:51})})
t('sensitivity tipping points are exact',()=>{assert.equal(A.leaderAt(1.17).name,'Depot');assert.equal(A.leaderAt(1.22).name,'River');assert.equal(A.leaderAt(1.3).name,'Hall')})
t('unknown budget amounts stay out of the total',()=>{const l=A.budgetLines(A.initialModel());assert.equal(l.filter(x=>x.amount==null).length,1);assert.equal(l.find(x=>x.id==='sup.pa').amount,null)})
t('HERMES baseline and scenario',()=>{const b=A.plan(0),d=A.plan(8);assert.equal(b.goLive,'2027-05-10');assert.equal(b.overrunWeeks,0);assert.equal(d.goLive,'2027-07-05');assert.equal(d.overrunWeeks,5)
 let m=A.hermesInitial();m=A.Hermes.setDelay(m,8);assert.equal(A.plan(0).goLive,'2027-05-10','baseline never changes');assert.equal(m.events.at(-1).kind,'scenario')
 assert.equal(A.plan(0).milestones.find(x=>x.id==='m.6').date,null,'undated stays undated')})
t('only a person records a HERMES decision, once',()=>{let m=A.hermesInitial();m=A.Hermes.decide(m,'d.2','14 weeks (IT Operations)');assert.equal(m.decisions[1].status,'recorded')
 const again=A.Hermes.decide(m,'d.2','6 weeks (vendor)');assert.equal(again,m)
 const asked=A.Script.reply(A.hermesInitial(),'record it for me');assert.equal(asked.decisions[1].status,'open');assert.match(asked.turns.at(-1).text,/can’t record/)})
t('unrecognised input changes nothing but the transcript',()=>{const m=A.initialModel(),n=A.Script.reply(m,'what is the meaning of life');assert.equal(n.rev,m.rev);assert.equal(n.turns.at(-1).offer,null);assert.match(n.turns.at(-1).text,/nothing advanced/)})
t('the trial question is about venues, not people',()=>{const m=A.Script.reply(A.initialModel(),A.TRIAL.steps[0].ask);assert.equal(m.turns.at(-1).intent,'comparison')})
t('prose stays prose',()=>{assert.equal(A.Script.reply(A.initialModel(),'How many people does each venue hold?').turns.at(-1).offer,null)})
t('domains stay isolated',()=>{const c=A.initialModel(),h=A.hermesInitial();const h2=A.Hermes.moveTask(h,'ht.dpo','doing');assert.equal(c.tasks.find(x=>x.id==='task.quote').status,'todo');assert(!h2.tasks.some(x=>x.id.startsWith('task.')))})
const runAll=p=>{let st=A.Trial.init();for(const _ of A.TRIAL.steps)st=A.Trial.run(st,p);return st}
const upTo=(p,id,act)=>{let st=A.Trial.init();while(A.TRIAL.steps[st.step]&&A.TRIAL.steps[st.step-1]?.id!==id){st=A.Trial.run(st,p)}return st}
t('A manual: the assistant never changes the layout',()=>{const st=runAll('manual');assert.equal(st.ws.instances.length,0);assert.equal(st.ws.proposals.length,0)
 assert(st.ws.log.some(l=>l.kind==='rejected'),'unknown op rejected')})
t('B automatic: applies eligible changes, never displaces a pin',()=>{const st=upTo('auto','topic');const names=st.ws.instances.map(i=>i.inst)
 eq(names,['comparison','schedule','stakeholders','tasks']);assert(st.ws.instances.find(i=>i.inst==='comparison').pinned)
 assert(st.ws.log.some(l=>l.kind==='skipped'&&/pinned/.test(l.text)))})
t('B undo restores layout and keeps the later task edit',()=>{const st=upTo('auto','undo');assert.equal(st.domain.tasks.find(x=>x.id==='task.pa').status,'doing');assert.match(st.ws.log.at(-1).text,/kept/)})
t('C governed: proposals, stale refusal, remembered dismissal',()=>{let st=A.Trial.run(A.Trial.init(),'governed');st={...st,ws:A.Workspace.accept(st.ws,'p1',st.domain)}
 assert(st.ws.instances.some(i=>i.inst==='comparison'),'accepted proposal opens');for(let i=0;i<3;i++)st=A.Trial.run(st,'governed')
 assert.match(st.ws.proposals.find(p=>p.s.key==='replace.comparison.budget').why,/pinned/);assert.equal(A.Workspace.pending(st.ws).length,4)
 const stake=st.ws.proposals.find(p=>p.s.key==='open.stakeholders');st={...st,ws:A.Workspace.dismiss(st.ws,stake.id)}
 const tasks=st.ws.proposals.find(p=>p.s.key==='open.tasks');st=A.Trial.run(st,'governed') // move task
 const ws=A.Workspace.accept(st.ws,tasks.id,st.domain);assert.equal(ws.proposals.find(p=>p.id===tasks.id).status,'stale')
 const sched=st.ws.proposals.find(p=>p.s.key==='open.schedule');const ws2=A.Workspace.accept(st.ws,sched.id,st.domain);assert(ws2.instances.some(i=>i.inst==='schedule'),'non-sensitive proposal still accepted')
 st={...st,ws:ws2};st=A.Trial.run(st,'governed');st=A.Trial.run(st,'governed') // undo, again
 assert(st.ws.log.some(l=>l.kind==='suppressed'&&/stakeholder/i.test(l.text)));assert(st.ws.instances.some(i=>i.inst==='tasks'),'explicit request applies')})
t('clear keeps pinned work and records',()=>{const st=upTo('auto','clear');eq(st.ws.instances.map(i=>i.inst),['comparison']);assert.equal(st.domain.weight,3)})
}
if(require.main===module)module.exports()

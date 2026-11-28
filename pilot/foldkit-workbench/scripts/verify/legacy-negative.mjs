/** Adversarial checks: every foreign synthetic listener must receive zero TCP connections. */
import {spawn} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url),g=require('./legacy-guard.cjs'),here=import.meta.dirname
const children=new Set(),results=[]
const pause=ms=>new Promise(r=>setTimeout(r,ms))
const start=(file,args=[],env=process.env)=>{const p=spawn('/usr/bin/node',[file,...args],{env,stdio:'ignore'});children.add(p);p.on('exit',()=>children.delete(p));return p}
const ended=p=>p.exitCode!==null?Promise.resolve(p.exitCode):new Promise(r=>p.once('exit',r))
const stop=async p=>{p.kill();await ended(p)}
const wait=async pred=>{for(let i=0;i<150;i++){if(pred())return;await pause(20)}throw Error('readiness timeout')}
const count='/tmp/probe-count',proof=port=>g.dir+'/port-'+port+'.json'
const clearFatal=()=>{if(existsSync(g.fatalPath))unlinkSync(g.fatalPath)}
const test=async(name,f)=>{try{await f();results.push({name,ok:true});console.log('PASS '+name)}catch(e){results.push({name,ok:false,error:e.stack});console.log('FAIL '+name+' '+e.message)}finally{clearFatal()}}
const foreign=async port=>{writeFileSync(count,'');const p=start(here+'/legacy-probe.cjs',[String(port),count],{...process.env,NODE_OPTIONS:''});await wait(()=>g.listenInodes(port).length);return p}
const client=async code=>{const p=start('-e',[code]);return await ended(p)}
const zero=()=>assert.equal(readFileSync(count,'utf8'),'')
try{
 let owned=start(here+'/legacy-probe.cjs',['5900',count]);await wait(()=>existsSync(proof(5900)))
 await test('relative-path fake script registers its canonical role',async()=>{const p=start('dev/fake-model.js',['5907','morrow']);try{await g.waitOwned(5907,'fake');assert.equal(g.verify('127.0.0.1',5907).script,'/work/pilot/app/dev/fake-model.js')}finally{await stop(p)}})
 await test('owned fixture HTTP succeeds',async()=>assert.match(await(await fetch('http://127.0.0.1:5900')).text(),/synthetic probe/))
 for(const [name,change] of [
  ['forged token',p=>({...p,token:'forged'})],['wrong role',p=>({...p,role:'app'})],['dead PID',p=>({...p,pid:999999})],['PID start time mismatch',p=>({...p,start:'0'})],['replaced socket inode',p=>({...p,inodes:['0']})],
 ]) await test(name+' refuses before TCP',async()=>{
  const raw=readFileSync(proof(5900),'utf8');writeFileSync(count,'');writeFileSync(proof(5900),JSON.stringify(change(JSON.parse(raw))))
  try{assert.equal(await client("fetch('http://127.0.0.1:5900').then(()=>process.exit(1),()=>process.exit(0))"),0);zero();assert.ok(existsSync(g.fatalPath))}finally{writeFileSync(proof(5900),raw)}
 })
 await test('missing proof refuses before TCP',async()=>{const raw=readFileSync(proof(5900));unlinkSync(proof(5900));writeFileSync(count,'');try{assert.equal(await client("fetch('http://127.0.0.1:5900').then(()=>process.exit(1),()=>process.exit(0))"),0);zero()}finally{writeFileSync(proof(5900),raw)}})
 await test('owned curl positive control succeeds',async()=>assert.equal(await ended(start(here+'/legacy-curl.cjs',['-s','localhost:5900'])),0))
 await test('mixed Unix transport and resolver overrides are refused',async()=>{
  const unix=start(here+'/legacy-probe.cjs',['/tmp/foreign.sock',count],{...process.env,NODE_OPTIONS:''});await wait(()=>existsSync('/tmp/foreign.sock'));writeFileSync(count,'')
  try{for(const options of ["{port:5900,host:'127.0.0.1',path:'/tmp/foreign.sock'}","{port:5900,host:'127.0.0.1',lookup:(h,o,cb)=>cb(null,'127.0.0.1',4)}"]){assert.equal(await client("require('net').connect("+options+").on('error',()=>process.exit(0))"),0);zero();assert.ok(existsSync(g.fatalPath));clearFatal()}}finally{await stop(unix)}
 })
 const generation=JSON.parse(readFileSync(proof(5900))).generation
 await stop(owned)
 await test('expected stopped fake is normal refusal without fatal sentinel',async()=>{assert.throws(()=>g.verify('127.0.0.1',5900));assert.equal(existsSync(g.fatalPath),false)})
 owned=start(here+'/legacy-probe.cjs',['5900',count]);await wait(()=>g.listenInodes(5900).length&&JSON.parse(readFileSync(proof(5900))).generation!==generation)
 await test('legitimate restart gets a new verified generation',async()=>assert.match(await(await fetch('http://127.0.0.1:5900')).text(),/synthetic probe/))
 await stop(owned)
 const f=await foreign(5901)
 for(const [name,code] of [
  ['fetch',"fetch('http://127.0.0.1:5901').catch(()=>process.exit(0))"],
  ['socket positional',"require('net').connect(5901,'127.0.0.1').on('error',()=>process.exit(0))"],
  ['socket object',"require('net').connect({port:5901,host:'127.0.0.1'}).on('error',()=>process.exit(0))"],
  ['socket normalized array',"new(require('net').Socket)().on('error',()=>process.exit(0)).connect([{port:5901,host:'127.0.0.1'}])"],
  ['TLS',"require('tls').connect({port:5901,host:'127.0.0.1'}).on('error',()=>process.exit(0))"],
  ['WebSocket',"const w=new WebSocket('ws://127.0.0.1:5901');w.onerror=()=>process.exit(0)"],
 ])await test(name+' refuses unregistered listener before TCP',async()=>{assert.equal(await client(code),0);zero();assert.ok(existsSync(g.fatalPath))})
 for(const flag of ['--config','-K','--proxy','--resolve','--connect-to','--unix-socket','-L'])await test('curl refuses '+flag,async()=>{assert.notEqual(await ended(start(here+'/legacy-curl.cjs',[flag,'bad','http://127.0.0.1:5901'])),0);zero();assert.ok(existsSync(g.fatalPath))})
 await test('curl refuses unregistered listener before TCP',async()=>{assert.notEqual(await ended(start(here+'/legacy-curl.cjs',['-s','localhost:5901'])),0);zero()})
 await stop(f)
 for(const [role,port,file,args,extra] of [
  ['app',4747,'/work/pilot/app/server.js',[],{PILOT_CONFIG:'pilot.config.dev.json'}],
  ['fake',5701,'/work/pilot/app/dev/fake-model.js',['5701','frontier'],{}],
  ['CDP',9333,here+'/legacy-chrome.cjs',['--headless=new','--remote-debugging-port=9333','--user-data-dir=/tmp/pilot-cdp-negative','--no-first-run','about:blank'],{}],
 ])await test('occupied '+role+' port fails closed with zero TCP',async()=>{const foreignListener=await foreign(port);try{assert.notEqual(await ended(start(file,args,{...process.env,...extra})),0);zero();assert.ok(existsSync(g.fatalPath))}finally{await stop(foreignListener)}})
 const proxy=start(here+'/legacy-proxy.cjs',['19335']);await g.waitOwned(19335,'proxy')
 const proxyRequest=(url,method='GET',headers={})=>new Promise((resolve,reject)=>{
  const req=require('node:http').request({hostname:'127.0.0.1',port:19335,path:url,method,headers,agent:false},res=>{let body='';res.on('data',d=>body+=d);res.on('end',()=>resolve({status:res.statusCode,body}))})
  req.on('connect',(res,socket)=>{socket.destroy();resolve({status:res.statusCode})})
  req.on('upgrade',(res,socket)=>{socket.destroy();resolve({status:res.statusCode})})
  req.on('error',reject);req.end()
 })
 let target=start(here+'/legacy-probe.cjs',['5904',count]);await g.waitOwned(5904,'probe')
 await test('proxy forwards only an owned positive target',async()=>{const r=await proxyRequest('http://127.0.0.1:5904/');assert.equal(r.status,200);assert.match(r.body,/synthetic probe/)})
 await test('proxy flushes SSE headers and closes an interrupted upstream stream',async()=>{
  const request=require('node:http').get({hostname:'127.0.0.1',port:19335,path:'http://127.0.0.1:5904/stream',agent:false})
  const response=await Promise.race([new Promise((resolve,reject)=>{request.on('response',resolve);request.on('error',reject)}),pause(1500).then(()=>{throw Error('SSE headers buffered')})])
  const closed=new Promise(resolve=>{response.on('aborted',resolve);response.on('close',resolve);response.on('error',resolve);response.resume()})
  await stop(target)
  await Promise.race([closed,pause(1500).then(()=>{throw Error('interrupted SSE remained open')})])
  const previous=JSON.parse(readFileSync(proof(5904))).generation
  target=start(here+'/legacy-probe.cjs',['5904',count]);await wait(()=>JSON.parse(readFileSync(proof(5904))).generation!==previous)
  assert.equal((await proxyRequest('http://127.0.0.1:5904/')).status,200)
 })
 for(const [name,change] of [['forged target proof',p=>({...p,token:'bad'})],['replaced target socket',p=>({...p,inodes:['0']})],['dead target PID',p=>({...p,pid:999999})]])await test('proxy refuses '+name+' before target TCP',async()=>{
  const raw=readFileSync(proof(5904));writeFileSync(count,'');writeFileSync(proof(5904),JSON.stringify(change(JSON.parse(raw))));try{assert.equal((await proxyRequest('http://127.0.0.1:5904/')).status,403);zero();assert.ok(existsSync(g.fatalPath))}finally{writeFileSync(proof(5904),raw)}
 })
 await stop(target);target=await foreign(5904)
 await test('proxy refuses foreign replacement target with zero TCP',async()=>{assert.equal((await proxyRequest('http://127.0.0.1:5904/')).status,403);zero();assert.ok(existsSync(g.fatalPath))})
 await stop(target)
 const fake=start('/work/pilot/app/dev/fake-model.js',['5905','frontier']);await g.waitOwned(5905,'fake')
 await test('proxy refuses a model fixture role even with valid ownership',async()=>{assert.equal((await proxyRequest('http://127.0.0.1:5905/')).status,403);const rows=readFileSync(g.dir+'/connections.jsonl','utf8').trim().split('\n').map(x=>JSON.parse(x));assert.equal(rows.filter(x=>x.pid===fake.pid).length,0);assert.ok(existsSync(g.fatalPath))})
 await stop(fake)
 const tunnelTarget=await foreign(5906)
 await test('proxy refuses CONNECT tunnel with zero target TCP',async()=>{assert.equal((await proxyRequest('127.0.0.1:5906','CONNECT')).status,403);zero()})
 await test('proxy refuses WebSocket upgrade with zero target TCP',async()=>{assert.equal((await proxyRequest('http://127.0.0.1:5906/','GET',{Connection:'Upgrade',Upgrade:'websocket'})).status,403);zero()})
 await stop(tunnelTarget);await stop(proxy)
 await test('external and Unix endpoints refused before connection',async()=>{assert.throws(()=>g.verify('example.invalid',443));assert.throws(()=>g.verify('/tmp/socket',0))})
 await test('bad CDP target rejected before WebSocket',async()=>assert.throws(()=>g.cdp('ws://127.0.0.1:5901/devtools/page/1',9333)))
 await test('missing runner proof blocks preload',async()=>assert.notEqual(await ended(start('-e',['0'],{...process.env,LEGACY_RUN_TOKEN:''})),0))
}finally{for(const p of children){try{p.kill('SIGKILL')}catch{}}writeFileSync('/evidence/negative-results.json',JSON.stringify(results,null,2))}
process.exit(results.every(r=>r.ok)?0:1)

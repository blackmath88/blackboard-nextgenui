import {spawn} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync,unlinkSync} from 'node:fs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url),guard=require('./legacy-guard.cjs'),browserGuard=require('./legacy-browser.cjs'),here=import.meta.dirname
const pause=ms=>new Promise(r=>setTimeout(r,ms)),children=[],results=[]
const start=(file,args,extra={})=>{const p=spawn('/usr/bin/node',[here+'/'+file,...args],{env:{...process.env,...extra},stdio:'ignore'});children.push(p);return p}
const zero=()=>assert.equal(readFileSync('/tmp/foreign-count','utf8'),'')
const check=async(name,fn)=>{try{await fn();results.push({name,ok:true});console.log('PASS '+name)}catch(e){results.push({name,ok:false,error:e.stack});console.log('FAIL '+name+' '+e.message)}finally{if(existsSync(guard.fatalPath))unlinkSync(guard.fatalPath)}}
let ws,chrome
try{
 writeFileSync('/tmp/owned-count','');writeFileSync('/tmp/foreign-count','')
 start('legacy-probe.cjs',['5902','/tmp/owned-count']);await guard.waitOwned(5902,'probe')
 start('legacy-probe.cjs',['5903','/tmp/foreign-count'],{NODE_OPTIONS:''})
 for(let i=0;i<100&&!guard.listenInodes(5903).length;i++)await pause(20)
 chrome=start('legacy-chrome.cjs',['--headless=new','--remote-debugging-port=9334','--user-data-dir=/tmp/pilot-cdp-guard','--no-first-run','about:blank'])
 await guard.waitOwned(9334,'chrome')
 const connect=async target=>{
  guard.cdp(target.webSocketDebuggerUrl,9334)
  const socket=new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j})
  let id=0;const pending=new Map()
  const send=(method,params={})=>new Promise((r,j)=>{const n=++id;pending.set(n,{r,j});socket.send(JSON.stringify({id:n,method,params}))})
  socket.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.j(Error(JSON.stringify(m.error)));else p.r(m.result)}if(m.method==='Fetch.requestPaused')browserGuard.paused(m.params,send,'http://127.0.0.1:5902','probe').catch(e=>guard.error(e.message,true))}
  await send('Page.enable');await send('Runtime.enable');await browserGuard.install(send)
  return {socket,send}
 }
 const target=(await(await fetch('http://127.0.0.1:9334/json')).json()).find(t=>t.type==='page')
 const first=await connect(target);ws=first.socket;const send=first.send
 await check('owned CDP and browser navigation succeed',async()=>{await send('Page.navigate',{url:'http://127.0.0.1:5902/'});await pause(400);const r=await send('Runtime.evaluate',{expression:'document.body.innerText',returnByValue:true});assert.match(r.result.value,/synthetic probe/)})
 await check('browser fetch, image, WebSocket and preconnect foreign paths receive zero TCP',async()=>{
  await send('Runtime.evaluate',{expression:`fetch('http://127.0.0.1:5903/fetch').catch(()=>{});new Image().src='http://127.0.0.1:5903/image';try{new WebSocket('ws://127.0.0.1:5903/ws')}catch{};let l=document.createElement('link');l.rel='preconnect';l.href='http://127.0.0.1:5903';document.head.append(l);`});await pause(1000);zero()
 })
 await check('JavaScript foreign navigation is blocked before TCP',async()=>{await send('Runtime.evaluate',{expression:"location.href='http://127.0.0.1:5903/javascript'"}).catch(()=>{});await pause(500);zero();assert.ok(existsSync(guard.fatalPath))})
 await check('CDP foreign navigation is blocked before TCP',async()=>{await send('Page.navigate',{url:'http://127.0.0.1:5903/api'});await pause(400);zero();assert.ok(existsSync(guard.fatalPath))})
 await check('second tab owned load and blocked foreign navigation receive zero TCP',async()=>{
  const target=await(await fetch('http://127.0.0.1:9334/json/new?about:blank',{method:'PUT'})).json()
  const tab=await connect(target)
  try{await tab.send('Page.navigate',{url:'http://127.0.0.1:5902/'});await pause(300);const body=await tab.send('Runtime.evaluate',{expression:'document.body.innerText',returnByValue:true});assert.match(body.result.value,/synthetic probe/);await tab.send('Runtime.evaluate',{expression:"location.assign('http://127.0.0.1:5903/second-tab')"});await pause(400);zero();assert.ok(existsSync(guard.fatalPath))}finally{tab.socket.close()}
 })
 await check('idle and browser teardown leave the foreign counter at zero',async()=>{
  await pause(1500);zero();ws.close();chrome.kill();await new Promise(r=>chrome.exitCode!==null?r():chrome.once('exit',r));await pause(500);zero();assert.equal(guard.listenInodes(9334).length,0);assert.equal(guard.listenInodes(19334).length,0)
 })
}finally{ws?.close();for(const p of children)p.kill('SIGKILL');writeFileSync('/evidence/browser-negative-results.json',JSON.stringify(results,null,2))}
process.exit(results.length===6&&results.every(x=>x.ok)?0:1)

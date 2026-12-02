/** Disposable legacy execution only. The shell verdict never overrides a safety failure. */
import {spawn} from 'node:child_process'
import {mkdirSync,writeFileSync,readFileSync,existsSync,copyFileSync,chmodSync,readdirSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {assertIsolation,assertCleanEnv,namespaces,ALLOWED_ENV,listenInodes} from './guard.mjs'
const isolation=assertIsolation({hostNetns:process.env.VERIFY_HOST_NETNS,hostUserns:process.env.VERIFY_HOST_USERNS})
assertCleanEnv(process.env)
if(process.env.VERIFY_EVIDENCE!=='/evidence')throw Error('private evidence mount required')
const here=import.meta.dirname,dir='/tmp/legacy-'+randomBytes(8).toString('hex')
mkdirSync(dir,{mode:0o700});mkdirSync('/tmp/home',{recursive:true});mkdirSync('/tmp/bin')
for(const [name,file] of [['curl','legacy-curl.cjs'],['chromium','legacy-chrome.cjs']]){
 writeFileSync('/tmp/bin/'+name,`#!/bin/sh\nexec /usr/bin/node ${here}/${file} "$@"\n`,{mode:0o700})
}
const npm='/work/verification-tools/npm/bin/npm-cli.js'
if(!existsSync(npm)||!existsSync('/usr/bin/core_perl/shasum'))throw Error('Legacy toolchain incomplete: npm package export and shasum required')
writeFileSync('/tmp/bin/npm',`#!/bin/sh\nexec /usr/bin/node ${npm} "$@"\n`,{mode:0o700})
writeFileSync('/evidence/toolchain.json',JSON.stringify({node:process.version,npm:JSON.parse(readFileSync('/work/verification-tools/npm/package.json')).version,shasum:'/usr/bin/core_perl/shasum'},null,2))
const ns=namespaces(),env={}
for(const k of ALLOWED_ENV)if(process.env[k]!==undefined)env[k]=process.env[k]
Object.assign(env,{PATH:'/tmp/bin:/usr/bin:/usr/bin/core_perl',NODE_OPTIONS:`--require=${here}/legacy-guard.cjs`,LEGACY_PROOF_DIR:dir,LEGACY_RUN_TOKEN:randomBytes(32).toString('hex'),LEGACY_ROOT_PID:String(process.pid),LEGACY_NETNS:ns.netns,LEGACY_USERNS:ns.userns,CHROME:'/tmp/bin/chromium'})
const mode=process.argv[2]||'guards'
const allowed=['p0','p1','p2',...Array.from({length:11},(_,i)=>'v0.'+(i+3)),'browser-all','v0.6-portable','v0.9-portable','v0.10-portable','v0.11-portable','v0.12-portable','guards','browser-guards']
if(!allowed.includes(mode))throw Error('Unknown legacy case')
// Every runtime case is gated by freshly executed negatives using the same exported guards.
if(!['guards','browser-guards'].includes(mode)){
 for(const file of ['legacy-negative.mjs','legacy-browser-negative.mjs',...(mode.endsWith('-portable')&&mode!=='v0.6-portable'?['legacy-fixture-negative.cjs']:[])]){
  const fs=await import('node:fs'),fd=fs.openSync('/evidence/'+file+'.log','w')
  const p=spawn('/usr/bin/node',[here+'/'+file],{cwd:'/work/pilot/app',env,stdio:['ignore',fd,fd],detached:true})
  const t=setTimeout(()=>{try{process.kill(-p.pid,'SIGKILL')}catch{}},180000)
  const code=await new Promise(r=>{p.on('error',()=>r(98));p.on('exit',r)})
  clearTimeout(t);try{process.kill(-p.pid,'SIGKILL')}catch{};fs.closeSync(fd)
  if(code!==0||existsSync(dir+'/fatal.json')){
   writeFileSync('/evidence/summary.json',JSON.stringify({mode,isolation,ok:false,abort:'mandatory negative gate failed',file,exit:code},null,2));process.exit(97)
  }
 }
}
let overlay
if(!['guards','browser-guards'].includes(mode)){
 const testOverlay=await import('./legacy-overlay.mjs')
 overlay=testOverlay.overlay
 if(mode.endsWith('-portable')&&mode!=='v0.6-portable')testOverlay.portableFixtures(mode)
 if(mode==='v0.6-portable'){
  const p='/work/pilot/app/dev/verify-v0.6.sh',s=readFileSync(p,'utf8')
  if(!s.includes("sed -i '' "))throw Error('Portability overlay source mismatch')
  writeFileSync(p,s.replace("sed -i '' ","sed -i "));overlay.portability="verify-v0.6.sh: exact GNU sed -i substitution (test-only)"
 }
}
const args=mode==='guards'?[here+'/legacy-negative.mjs']:mode==='browser-guards'?[here+'/legacy-browser-negative.mjs']:mode==='browser-all'?['dev/browser-check.js','all']:['dev/verify-'+mode.replace('-portable','')+'.sh']
const cmd=mode==='guards'||mode==='browser-guards'||mode==='browser-all'?'/usr/bin/node':'/usr/bin/bash'
const log=await import('node:fs').then(fs=>fs.openSync('/evidence/run.log','w'))
const child=spawn(cmd,args,{cwd:'/work/pilot/app',env,stdio:['ignore',log,log],detached:true})
let timedOut=false
const timer=setTimeout(()=>{timedOut=true;try{process.kill(-child.pid,'SIGKILL')}catch{}},mode==='guards'?180000:240000)
const result=await new Promise(resolve=>{child.on('error',e=>resolve({error:e.message}));child.on('exit',(exit,signal)=>resolve({exit,signal}))})
clearTimeout(timer)
try{process.kill(-child.pid,'SIGKILL')}catch{}
const text=readFileSync('/evidence/run.log','utf8'),fatal=existsSync(dir+'/fatal.json')?JSON.parse(readFileSync(dir+'/fatal.json','utf8')):null
const failures=text.split('\n').filter(l=>/^FAIL\b|^\s*✗/.test(l))
const passes=text.split('\n').filter(l=>/^PASS\b/.test(l))
const skipped=/SKIP.*browser|browser.*SKIP/i.test(text)
let p0=true
if(mode==='p0'){
 try{const rows=readFileSync('/work/pilot/app/.pilot/transcript.jsonl','utf8').trim().split('\n').map(JSON.parse);p0=rows.length===6&&rows.filter(r=>r.role==='assistant'&&r.model==='frontier').length===2&&rows.at(-1).role==='assistant'&&rows.at(-1).model==='morrow'&&text.includes('total 4')}catch{p0=false}
}

const marker=mode==='p0'||mode.endsWith('guards')?true:mode==='browser-all'?text.includes('ALL BROWSER CHECKS PASSED'):text.includes(`ALL ${mode.replace('-portable','').toUpperCase().replace('V','v')} CHECKS PASSED`)
const browserMarker=!mode.startsWith('v0.')||text.includes('ALL BROWSER CHECKS PASSED')
const verdict={mode,isolation,overlay,...result,timedOut,fatal,passes:passes.length,failures,skipped,marker,browserMarker,p0Transcript:p0,ok:result.exit===0&&!timedOut&&!fatal&&!failures.length&&!skipped&&p0&&marker&&browserMarker&&(mode==='p0'||passes.length>0),finishedAt:new Date().toISOString()}
if(existsSync(dir+'/listeners.jsonl'))copyFileSync(dir+'/listeners.jsonl','/evidence/listeners.jsonl')
for(const f of ['browser-blocked.jsonl','connections.jsonl'])if(existsSync(dir+'/'+f))copyFileSync(dir+'/'+f,'/evidence/'+f)
if(existsSync(dir+'/proxy-blocked.jsonl'))copyFileSync(dir+'/proxy-blocked.jsonl','/evidence/proxy-blocked.jsonl')
writeFileSync('/evidence/summary.json',JSON.stringify(verdict,null,2));console.log(JSON.stringify(verdict,null,2))
process.exit(verdict.ok?0:1)

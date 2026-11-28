#!/usr/bin/node
'use strict'
const g=require('./legacy-guard.cjs')
const {spawn}=require('node:child_process')
const fs=require('node:fs')
const args=process.argv.slice(2)
const ports=args.filter(a=>a.startsWith('--remote-debugging-port='))
const profiles=args.filter(a=>a.startsWith('--user-data-dir='))
if(ports.length!==1||profiles.length!==1||!profiles[0].startsWith('--user-data-dir=/tmp/pilot-cdp-'))throw g.error('Chrome requires a private profile and one CDP port',true)
const port=g.endpoint('127.0.0.1',Number(ports[0].split('=')[1]))
if(g.listenInodes(port).length)throw g.error(`occupied CDP port ${port}`,true)
if(args.some(a=>!['--headless=new','--no-first-run','about:blank',ports[0],profiles[0]].includes(a)))throw g.error('unexpected Chrome argument',true)
const oldProof=g.dir+'/port-'+port+'.json';if(fs.existsSync(oldProof))fs.unlinkSync(oldProof)
const proxyPort=port+10000
if(proxyPort>65535||g.listenInodes(proxyPort).length)throw g.error('occupied browser proxy port',true)
const proxy=spawn('/usr/bin/node',[__dirname+'/legacy-proxy.cjs',String(proxyPort)],{stdio:'ignore'})
let child,closing=false
const stop=()=>{if(closing)return;closing=true;child?.kill();proxy.kill();setTimeout(()=>{child?.kill('SIGKILL');proxy.kill('SIGKILL')},1500).unref()}
proxy.on('error',e=>{g.error('proxy spawn failure: '+e.message,true);stop();process.exitCode=98})
proxy.on('exit',()=>{if(!closing){g.error('owned browser proxy exited unexpectedly',true);stop();process.exitCode=98}})
for(const sig of ['SIGTERM','SIGINT'])process.on(sig,stop)
;(async()=>{
 await g.waitOwned(proxyPort,'proxy')
 child=spawn('/usr/lib/chromium/chromium',[...args,'--no-sandbox','--disable-dev-shm-usage',`--proxy-server=http://127.0.0.1:${proxyPort}`,'--proxy-bypass-list=<-loopback>','--disable-quic','--disable-background-networking','--disable-component-update','--disable-sync','--disable-features=PreconnectToSearch,NetworkPrediction,OptimizationHints,MediaRouter,HttpsUpgrades','--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'],{stdio:'ignore'})
 child.on('exit',code=>{stop();process.exitCode=process.exitCode||code||0})
 child.on('error',e=>{g.error(e.message,true);stop();process.exitCode=98})
 for(let i=0;i<150;i++){
  if(g.listenInodes(port).length){g.register(child.pid,port,'chrome','/usr/lib/chromium/chromium');return}
  await new Promise(r=>setTimeout(r,50))
 }
 throw g.error('CDP ownership timeout',true)
})().catch(e=>{console.error(e.message);stop();process.exitCode=97})

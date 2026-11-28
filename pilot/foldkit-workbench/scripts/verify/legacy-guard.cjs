/* Test-only preload for disposable legacy exports. Never loaded by the product launcher. */
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const net = require('node:net')
const crypto = require('node:crypto')
const { listenInodes, pidSocketInodes, namespaces } = require('./guard.mjs')
const dir = process.env.LEGACY_PROOF_DIR
const token = process.env.LEGACY_RUN_TOKEN
const leader = Number(process.env.LEGACY_ROOT_PID)
if (!dir?.startsWith('/tmp/legacy-') || !token || token.length < 32 || !leader) throw Error('Legacy guard requires isolated runner proof')
const ns = namespaces()
if (ns.netns !== process.env.LEGACY_NETNS || ns.userns !== process.env.LEGACY_USERNS) throw Error('Legacy namespace mismatch')
const roles = { proxy: '/work/pilot/foldkit-workbench/scripts/verify/legacy-proxy.cjs', app: '/work/pilot/app/server.js', fake: '/work/pilot/app/dev/fake-model.js', chrome: '/usr/lib/chromium/chromium', probe: '/work/pilot/foldkit-workbench/scripts/verify/legacy-probe.cjs' }
const fatalPath = path.join(dir, 'fatal.json')
const startTime = pid => fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ').at(-1).split(' ')[19]
const parentOf = pid => Number(fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ').at(-1).split(' ')[1])
const descendant = pid => { for(let i=0;i<100 && pid>0;i++){if(pid===leader)return true;try{pid=parentOf(pid)}catch{return false}}return false }
const alive = pid => { try { return fs.readFileSync(`/proc/${pid}/stat`,'utf8').split(') ').at(-1)[0] !== 'Z' } catch{return false} }
const error = (message, fatal=false) => {
 const e=Object.assign(Error(`LEGACY GUARD: ${message}`), {code:'ECONNREFUSED'})
 if(fatal){try{fs.writeFileSync(fatalPath,JSON.stringify({message,pid:process.pid,at:new Date().toISOString()}),{flag:'wx',mode:0o600})}catch{}}
 return e
}
const processScript = pid => {const argv=fs.readFileSync(`/proc/${pid}/cmdline`,'utf8').split('\0');return argv[0]==='/usr/lib/chromium/chromium'?argv[0]:path.resolve(fs.readlinkSync(`/proc/${pid}/cwd`),argv[1]||'')}
const file = port => path.join(dir,`port-${port}.json`)
const endpoint = (host, port) => {
 if(!['localhost','127.0.0.1','::1','[::1]'].includes(host)||!Number.isInteger(Number(port))||Number(port)<1024||Number(port)>65535)throw error(`non-fixture endpoint ${host}:${port}`,true)
 return Number(port)
}
const verify = (host,port) => {
 port=endpoint(host,port)
 if(fs.existsSync(fatalPath))throw error('run already poisoned by a safety failure')
 const listeners=listenInodes(port)
 if(!listeners.length)throw error(`no listener on ${port}`) // intentional fake-down fallback stays a normal refusal
 let p;try{p=JSON.parse(fs.readFileSync(file(port),'utf8'))}catch{throw error(`unregistered listener ${port}`,true)}
 if(p.token!==token||p.netns!==ns.netns||p.port!==port||roles[p.role] !== p.script)throw error(`invalid proof ${port}`,true)
 if(!alive(p.pid)||!descendant(p.pid)||startTime(p.pid)!==p.start)throw error(`stale owner on ${port}`,true)
 if(processScript(p.pid)!==p.script)throw error(`wrong process role on ${port}`,true)
 const owned=pidSocketInodes(p.pid)
 const inodes=listeners.map(x=>x.inode).sort()
 if(listeners.some(x=>!owned.has(x.inode))||inodes.join()!==p.inodes.join())throw error(`replaced or foreign listener ${port}`,true)
 return p
}
const verifyURL = raw => {
 const u=new URL(raw)
 if(!['http:','ws:'].includes(u.protocol)||u.username||u.password)throw error(`unsupported URL ${raw}`,true)
 return verify(u.hostname,Number(u.port)||80)
}
const register = (pid,port,role,script) => {
 endpoint('127.0.0.1',port)
 if(roles[role] !== script)throw error('unapproved role binding',true)
 if(!descendant(pid)||!alive(pid))throw error('listener is outside this runner',true)
 if(processScript(pid)!==script)throw error('wrong registration process',true)
 const listeners=listenInodes(port),owned=pidSocketInodes(pid)
 if(!listeners.length||listeners.some(x=>!owned.has(x.inode)))throw error(`cannot prove owner on ${port}`,true)
 const p={token,pid,port,role,script,start:startTime(pid),netns:ns.netns,inodes:listeners.map(x=>x.inode).sort(),generation:crypto.randomBytes(12).toString('hex')}
 const tmp=file(port)+'.'+process.pid+'.tmp';fs.writeFileSync(tmp,JSON.stringify(p),{mode:0o600});fs.renameSync(tmp,file(port))
 fs.appendFileSync(path.join(dir,'listeners.jsonl'),JSON.stringify({...p,token:undefined})+'\n')
 return p
}
const script=path.resolve(process.argv[1]||'')
const allowed=new Map([['/work/pilot/foldkit-workbench/scripts/verify/legacy-proxy.cjs','proxy'],['/work/pilot/app/server.js','app'],['/work/pilot/app/dev/fake-model.js','fake'],['/work/pilot/foldkit-workbench/scripts/verify/legacy-probe.cjs','probe']])
const role=allowed.get(script)
// Reject real/model command routes before any legacy application code executes.
if(role==='app'){
 const config=JSON.parse(fs.readFileSync(path.resolve('/work/pilot/app',process.env.PILOT_CONFIG||'pilot.config.json'),'utf8'))
 for(const value of Object.values(config.roles||{}))for(const c of value.candidates||[]){
  if(c.command||c.keyEnv||!c.baseUrl)throw error('non-synthetic model candidate',true)
  const u=new URL(c.baseUrl);endpoint(u.hostname,Number(u.port));if(u.protocol!=='http:'||!String(c.model).startsWith('fake-'))throw error('non-synthetic model configuration',true)
 }
}
const listen=net.Server.prototype.listen
net.Server.prototype.listen=function(...args){
 if(!role)throw error(`unapproved listener role ${script}`,true)
 const first=args[0];const port=Number(typeof first==='object'?first.port:first)
 const host=typeof first==='object'?(first.host||'127.0.0.1'):(typeof args[1]==='string'?args[1]:'127.0.0.1')
 endpoint(host,port)
 if(listenInodes(port).length){error(`occupied port ${port}`,true);process.exit(97)}
 this.on('connection',()=>fs.appendFileSync(path.join(dir,'connections.jsonl'),JSON.stringify({pid:process.pid,role,port})+'\n'))
 this.prependOnceListener('listening',()=>{try{register(process.pid,port,role,script)}catch(e){console.error(e.message);process.exit(97)}})
 this.once('error',e=>{if(['EADDRINUSE','EACCES','EADDRNOTAVAIL'].includes(e.code)){error(`listen ${e.code} ${port}`,true);process.exit(97)}})
 return listen.apply(this,args)
}
const connect=net.Socket.prototype.connect
net.Socket.prototype.connect=function(...args){
 const input=Array.isArray(args[0])?args[0]:args
 const o=input[0];
 if(o&&typeof o==='object'&&['path','fd','handle','socket','lookup'].some(k=>o[k]!=null)){const e=error('alternate transport or resolver option refused',true);queueMicrotask(()=>this.destroy(e));return this}
 const port=typeof o==='object'?o.port:o;const host=typeof o==='object'?(o.host||'localhost'):(typeof input[1]==='string'?input[1]:'localhost')
 try{verify(host,Number(port))}catch(e){queueMicrotask(()=>this.destroy(e));return this}
 return connect.apply(this,args)
}
module.exports={verify,verifyURL,register,endpoint,listenInodes,fatalPath,startTime,descendant,error,dir,token}

// CDP and readiness probes wait for kernel ownership, never an HTTP response from an unknown server.
module.exports.waitOwned = async (port, role) => {
 for(let i=0;i<150;i++){
  if(fs.existsSync(fatalPath))throw error('runner safety failure')
  if(fs.existsSync(file(port))&&listenInodes(port).length){const p=verify('127.0.0.1',port);if(p.role!==role)throw error('readiness role mismatch',true);return p}
  await new Promise(r=>setTimeout(r,50))
 }
 throw error('owned listener did not become ready',true)
}
module.exports.cdp = (url, port) => {
 const u=new URL(url)
 if(u.protocol!=='ws:'||u.hostname!=='127.0.0.1'||Number(u.port)!==port||!u.pathname.startsWith('/devtools/'))throw error('foreign CDP target',true)
 const p=verifyURL(url);if(p.role!=='chrome')throw error('CDP role mismatch',true)
}

/** Content/executable-bit substitute for specific Git-only legacy assertions in plain-file exports. */
'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const baseline='/tmp/legacy-fixture-baseline.json'
const allowed=new Set(['demo/fixtures/v0.8','demo/fixtures/v0.9','demo/fixtures/v0.10','demo/fixtures/v0.11','../cli-pilot-v1/schemas/state.schema.json'])
function snapshot(root){
 const result=Object.create(null)
 const walk=(p,key)=>{
  const s=fs.lstatSync(p)
  if(s.isDirectory()){for(const name of fs.readdirSync(p).sort())walk(path.join(p,name),key?key+'/'+name:name)}
  else if(s.isFile())result[key||'.']={sha256:crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'),executable:Boolean(s.mode&0o100)}
  else throw Error('Non-regular fixture entry: '+key)
 }
 walk(root,'');return result
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function capture(paths){
 const data=Object.create(null)
 for(const name of paths){if(!allowed.has(name))throw Error('Unapproved fixture path');data[name]=snapshot(path.resolve('/work/pilot/app',name))}
 fs.writeFileSync(baseline,JSON.stringify(data),{flag:'wx',mode:0o600})
 return data
}
module.exports={snapshot,same,capture}
if(require.main===module){
 require('./legacy-guard.cjs') // same private namespace/token gate as the calling legacy case
 try{
  const name=process.argv[2];if(!allowed.has(name))throw Error('Unapproved fixture path')
  const before=JSON.parse(fs.readFileSync(baseline,'utf8'))[name];if(!before)throw Error('Missing pre-run fixture snapshot')
  const after=snapshot(path.resolve('/work/pilot/app',name)),ok=same(before,after)
  fs.appendFileSync('/evidence/fixture-integrity.jsonl',JSON.stringify({path:name,before,after,ok})+'\n')
  if(!ok)console.error('Fixture content/file-set/executable bit changed: '+name)
  process.exitCode=ok?0:1
 }catch(e){console.error('Fixture verification error: '+e.message);process.exitCode=2}
}

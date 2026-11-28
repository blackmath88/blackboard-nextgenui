'use strict'
require('./legacy-guard.cjs')
const fs=require('node:fs'),assert=require('node:assert/strict'),{snapshot,same}=require('./legacy-fixture.cjs')
const root='/tmp/fixture-negatives-'+process.pid,results=[]
fs.mkdirSync(root);const file=root+'/a';fs.writeFileSync(file,'original',{mode:0o600});const initial=snapshot(root)
const check=(name,fn)=>{fn();results.push({name,ok:true});console.log('PASS '+name)}
check('unchanged fixture content passes',()=>assert(same(initial,snapshot(root))))
check('changed fixture content fails',()=>{fs.writeFileSync(file,'changed');assert(!same(initial,snapshot(root)));fs.writeFileSync(file,'original')})
check('added fixture file fails',()=>{fs.writeFileSync(root+'/added','x');assert(!same(initial,snapshot(root)));fs.unlinkSync(root+'/added')})
check('a __proto__ filename is counted as an added file',()=>{fs.writeFileSync(root+'/__proto__','x');assert(!same(initial,snapshot(root)));fs.unlinkSync(root+'/__proto__')})
check('deleted fixture file fails',()=>{fs.unlinkSync(file);assert(!same(initial,snapshot(root)));fs.writeFileSync(file,'original',{mode:0o600})})
check('changed executable bit fails',()=>{fs.chmodSync(file,0o700);assert(!same(initial,snapshot(root)));fs.chmodSync(file,0o600)})
check('owner execute is distinguished from group-only execute',()=>{fs.chmodSync(file,0o700);const owner=snapshot(root);fs.chmodSync(file,0o610);assert(!same(owner,snapshot(root)));assert(same(initial,snapshot(root)));fs.chmodSync(file,0o600)})
check('symlink is refused without following it',()=>{fs.symlinkSync('/outside-mount',root+'/link');assert.throws(()=>snapshot(root),/Non-regular/);fs.unlinkSync(root+'/link')})
check('missing fixture is an error, not an empty passing snapshot',()=>assert.throws(()=>snapshot(root+'/missing')))
fs.writeFileSync('/evidence/fixture-negative-results.json',JSON.stringify(results,null,2))

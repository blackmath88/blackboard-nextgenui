#!/usr/bin/node
'use strict'
const g=require('./legacy-guard.cjs')
const {spawn}=require('node:child_process')
try {
 const args=process.argv.slice(2),urls=[]
 const value=new Set(['-X','-H','-d','-m','-o','-w'])
 for(let i=0;i<args.length;i++){
  const a=args[i]
  if(value.has(a)){if(++i>=args.length)throw g.error('curl option missing value',true);continue}
  if(['-s','-sN','-N','-f','-fsS','-sS','--path-as-is'].includes(a))continue
  if(a.startsWith('-'))throw g.error(`unsupported curl option ${a}`,true)
  if(/[{}\[\]]/.test(a))throw g.error('curl URL glob refused',true)
  urls.push(a)
 }
 if(urls.length!==1)throw g.error('curl requires exactly one URL',true)
 g.verifyURL(urls[0].includes('://')?urls[0]:`http://${urls[0]}`)
 // -q must be first: no .curlrc. No redirects/proxy/resolver overrides are accepted above.
 const child=spawn('/usr/bin/curl',['-q','--noproxy','*','--proto','=http','--max-time','20',...args],{stdio:'inherit'})
 child.on('exit',(code,signal)=>process.exit(code??(signal?98:0)))
 child.on('error',()=>process.exit(98))
} catch(e){console.error(e.message);process.exit(97)}

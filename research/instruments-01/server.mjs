import {createServer} from 'node:http'
import {execFile,execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {promisify} from 'node:util'

const dir = mkdtempSync(tmpdir()+'/board-')
const binary = dir+'/answer'
process.on('exit',()=>rmSync(dir,{recursive:true,force:true}))
process.on('SIGINT',()=>process.exit())
process.on('SIGTERM',()=>process.exit())
execFileSync('swiftc',['-parse-as-library',fileURLToPath(new URL('./Answer.swift',import.meta.url)),'-o',binary])
const origin = 'http://127.0.0.1:43864'
let busy=false
createServer(async(req,res)=>{
  const end=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}); res.end(JSON.stringify(value))}
  if(req.headers.host!==origin.slice(7))return end(403,{})
  if(req.method==='GET' && req.url==='/'){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; connect-src 'self'; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'none'"})
    return res.end(readFileSync(new URL('./index.html',import.meta.url)))
  }
  if(req.method!=='POST'||req.url!=='/turn'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return end(403,{})
  let input=''
  req.setEncoding('utf8')
  try{
    for await(const part of req){input+=part;if(input.length>16000)return end(413,{})}
    const {message,history,board}=JSON.parse(input)
    if(typeof message!=='string'||!message.trim()||message.length>1500||!Array.isArray(history)||history.length>6)return end(400,{})
    if(busy)return end(409,{})
    busy=true
    try{
      const task=promisify(execFile)(binary,[],{timeout:60000,maxBuffer:16000})
      task.child.stdin.on('error',()=>{})
      const context=history.length||board
        ? 'Recent turns: '+JSON.stringify(history)+'\nCurrent instrument: '+JSON.stringify(board)+'\nLatest user: '
        : ''
      // Supply exact date literals separately so the model need not reconstruct them.
      const dates=message.match(/\b\d{4}-\d{2}-\d{2}\b/g)
      const timing=dates ? 'Calendar dates: '+dates.join(', ')+'. Use time for a deadline or backward schedule.\n' : ''
      task.child.stdin.end(timing+context+message)
      end(200,JSON.parse((await task).stdout))
    }catch{end(503,{})}finally{busy=false}
  }catch{end(400,{})}
}).listen(43864,'127.0.0.1',()=>console.log(origin))

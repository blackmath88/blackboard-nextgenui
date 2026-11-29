// Synthetic listener used only by guard negative tests in a private namespace.
// Optional argv[4] (gate file) and argv[5] (mode) hold a startup window open until the test creates the gate file,
// so the pending-registration controls do not depend on timing. The guard itself has no test hook.
//   defer (default): the kernel listener exists, but the 'listening' event (hence the full proof) waits for the gate.
//   block: the process blocks synchronously right after listen() was requested, i.e. after the intent was
//          published and before the kernel bind, until the gate exists (bounded at 15 s).
const http=require('node:http'),fs=require('node:fs')
const port=process.argv[2].startsWith('/tmp/')?process.argv[2]:Number(process.argv[2]),count=process.argv[3]
const gate=process.argv[4],mode=process.argv[5]||'defer'
if(gate&&(!gate.startsWith('/tmp/')||!['defer','block'].includes(mode)))throw Error('probe gate must be a /tmp path with mode defer|block')
const server=http.createServer((req,res)=>{if(req.url==='/stream'){res.writeHead(200,{'content-type':'text/event-stream'});res.flushHeaders();return}res.setHeader('content-type','text/html');res.end('<!doctype html><title>Owned synthetic probe</title><p>synthetic probe</p>')})
server.on('connection',()=>fs.appendFileSync(count,'tcp\n'))
if(gate&&mode==='defer'){
 const emit=server.emit
 server.emit=function(event,...rest){
  if(event!=='listening')return emit.call(this,event,...rest)
  const timer=setInterval(()=>{if(fs.existsSync(gate)){clearInterval(timer);emit.call(this,event,...rest)}},10)
  return true
 }
}
if(typeof port==='string')server.listen(port);else server.listen(port,'127.0.0.1')
if(gate&&mode==='block'){const cell=new Int32Array(new SharedArrayBuffer(4));for(let i=0;i<1500&&!fs.existsSync(gate);i++)Atomics.wait(cell,0,0,10)}

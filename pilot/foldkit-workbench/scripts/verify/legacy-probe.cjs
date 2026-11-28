// Synthetic listener used only by guard negative tests in a private namespace.
const http=require('node:http'),fs=require('node:fs')
const port=process.argv[2].startsWith('/tmp/')?process.argv[2]:Number(process.argv[2]),count=process.argv[3]
const server=http.createServer((req,res)=>{res.setHeader('content-type','text/html');res.end('<!doctype html><title>Owned synthetic probe</title><p>synthetic probe</p>')})
server.on('connection',()=>fs.appendFileSync(count,'tcp\n'))
if(typeof port==='string')server.listen(port);else server.listen(port,'127.0.0.1')

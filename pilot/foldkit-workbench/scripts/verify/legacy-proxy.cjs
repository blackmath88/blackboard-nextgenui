// Browser-only egress proxy. Even preconnects terminate here, never at an unproved target.
'use strict'
const http=require('node:http'),guard=require('./legacy-guard.cjs')
const fs=require('node:fs')
const blocked=(kind,url)=>fs.appendFileSync(guard.dir+'/proxy-blocked.jsonl',JSON.stringify({kind,url,at:new Date().toISOString()})+'\n')
const port=Number(process.argv[2])
const server=http.createServer((req,res)=>{
 let url
 try{url=new URL(req.url);if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'){blocked('external request refused without DNS or TCP',req.url);res.writeHead(403);res.end('External destination refused');return}const p=guard.verifyURL(url.href);if(!['app','probe'].includes(p.role))throw guard.error('browser proxy target is not an app',true)}
 catch{res.writeHead(403);res.end('Unowned destination refused');return}
 const headers={...req.headers};delete headers['proxy-connection'];delete headers['proxy-authorization']
 const upstream=http.request(url,{method:req.method,headers,agent:false},reply=>{res.writeHead(reply.statusCode,reply.headers);res.flushHeaders();reply.on('aborted',()=>res.destroy());reply.on('error',()=>res.destroy());reply.pipe(res)})
 upstream.on('error',()=>{if(res.headersSent){res.destroy();return}res.writeHead(502);res.end('Owned app unavailable')})
 req.pipe(upstream);res.on('close',()=>upstream.destroy())
})
// This legacy app uses HTTP/EventSource, not HTTPS or WebSocket. No tunnel bypass.
server.on('connect',(req,socket)=>{blocked('CONNECT refused without a tunnel',req.url);socket.end('HTTP/1.1 403 Forbidden\r\n\r\n')})
server.on('upgrade',(req,socket)=>{blocked('upgrade refused without a tunnel',req.url);socket.end('HTTP/1.1 403 Forbidden\r\n\r\n')})
server.listen(port,'127.0.0.1')

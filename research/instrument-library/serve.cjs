// Local static server for public/ that applies public/_headers per path, like the Worker's asset handler.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const root=path.join(__dirname,'public'),port=+process.argv[2]||+process.env.PORT||8787
const rules=[];let cur=null
for(const line of fs.readFileSync(path.join(root,'_headers'),'utf8').split('\n')){if(!line.trim())continue
 if(!/^\s/.test(line)){cur={pattern:line.trim(),headers:{}};rules.push(cur)}else{const i=line.indexOf(':');cur.headers[line.slice(0,i).trim()]=line.slice(i+1).trim()}}
const matches=(p,u)=>p.endsWith('*')?u.startsWith(p.slice(0,-1)):p===u
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'}
http.createServer((req,res)=>{const url=decodeURIComponent(new URL(req.url,'http://x').pathname);let p=url.endsWith('/')?url+'index.html':url
 const f=path.join(root,path.normalize(p));if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()||path.basename(f)==='_headers'){res.writeHead(404);return res.end('Not found')}
 const headers={};for(const r of rules)if(matches(r.pattern,url))Object.assign(headers,r.headers)
 res.writeHead(200,{...headers,'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)}).listen(port,'127.0.0.1',()=>console.log('http://localhost:'+port))

// Local static server for public/ that applies the CSP and headers from public/_headers.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const root=path.join(__dirname,'public'),port=+process.env.PORT||8787
const headers=Object.fromEntries(fs.readFileSync(path.join(root,'_headers'),'utf8').split('\n').filter(l=>/^\s+\S+:/.test(l)).map(l=>{const i=l.indexOf(':');return [l.slice(0,i).trim(),l.slice(i+1).trim()]}))
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'}
http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html'
 const f=path.join(root,path.normalize(p));if(!f.startsWith(root)||!fs.existsSync(f)||path.basename(f)==='_headers'){res.writeHead(404);return res.end('Not found')}
 res.writeHead(200,{...headers,'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)}).listen(port,'127.0.0.1',()=>console.log('http://localhost:'+port))

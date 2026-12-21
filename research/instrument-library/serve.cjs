// Local static server for public/ that applies public/_headers, so the deployed CSP is exercised locally.
// Usage: node serve.cjs [port]   (default 8787)
const http = require('node:http'), fs = require('node:fs'), path = require('node:path')
const root = path.join(__dirname, 'public'), port = +process.argv[2] || 8787
// Minimal _headers support: exact paths and trailing /* splats; matching blocks merge in file order.
const rules = []
for (const line of fs.readFileSync(path.join(root, '_headers'), 'utf8').split('\n')) {
  if (!line.trim()) continue
  if (!/^\s/.test(line)) rules.push({ path: line.trim(), headers: {} })
  else { const l = line.trim(), i = l.indexOf(': '); rules.at(-1).headers[l.slice(0, i)] = l.slice(i + 2) }
}
const headersFor = p => Object.assign({}, ...rules.filter(r => r.path === p || (r.path.endsWith('/*') && p.startsWith(r.path.slice(0, -1)))).map(r => r.headers))
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' }
http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  const file = path.join(root, path.normalize(url.endsWith('/') ? url + 'index.html' : url))
  if (!file.startsWith(root) || path.basename(file).startsWith('_') || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found') }
  res.writeHead(200, { ...headersFor(url), 'Content-Type': types[path.extname(file)] || 'application/octet-stream' })
  fs.createReadStream(file).pipe(res)
}).listen(port, '127.0.0.1', () => console.log('http://localhost:' + port))

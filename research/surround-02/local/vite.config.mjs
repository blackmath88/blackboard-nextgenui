// Local research host. Only the caller's question, the permitted board facts and the turns shown in the inspector cross stdin.
import {fileURLToPath} from 'node:url'
import {execFile} from 'node:child_process'
import {readFile} from 'node:fs/promises'
import {isAbsolute} from 'node:path'

const executable = process.env.BOARD_ANSWER
const port = 43863
if (!executable || !isAbsolute(executable))
  throw Error('Set BOARD_ANSWER to the compiled helper path')
const host = '127.0.0.1:' + port
const files = new Map(['index.html','app.mjs','core.mjs','field.mjs','crossover.mjs','study.css']
  .map(name => ['/' + name, name]))
files.set('/', 'index.html')
let busy = false
const turn = (t) => t && Object.keys(t).sort().join(',') === 'answer,question' &&
  typeof t.question === 'string' && t.question.length <= 300 &&
  typeof t.answer === 'string' && t.answer.length <= 500
async function study(req, res) {
  const json = (status, result) => {
    if (res.destroyed || res.writableEnded) return
    res.writeHead(status, {'Content-Type':'application/json'})
    res.end(JSON.stringify(result))
  }
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Security-Policy', "frame-ancestors 'none'")
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  if (req.headers.host !== host) return json(403, {error:'Loopback only'})
  const name = files.get(req.url.split('?')[0])
  if (req.method === 'GET' && name) {
    try {
      const data = await readFile(new URL('../site/' + name, import.meta.url))
      const type = name.endsWith('.html') ? 'text/html' : name.endsWith('.css') ? 'text/css' : 'text/javascript'
      res.writeHead(200, {'Content-Type':type + '; charset=utf-8'})
      return res.end(data)
    } catch { return json(404, {error:'Study file unavailable'}) }
  }
  if (req.method !== 'POST' || req.url !== '/answer') return json(404, {error:'Unknown route'})
  if (req.headers.origin !== 'http://' + host || req.headers['content-type']?.split(';')[0] !== 'application/json')
    return json(403, {error:'Same-origin JSON required'})
  let input
  try {
    let size = 0
    const chunks = []
    for await (const chunk of req) {
      size += chunk.length
      if (size > 32768) return json(413, {error:'Turn too large'})
      chunks.push(chunk)
    }
    input = JSON.parse(Buffer.concat(chunks))
    if (!input || Object.keys(input).sort().join(',') !== 'context,history,question' ||
        typeof input.question !== 'string' || !input.question.trim() || input.question.length > 2000 ||
        typeof input.context !== 'string' || input.context.length > 3000 ||
        !Array.isArray(input.history) || input.history.length > 6 || !input.history.every(turn) ||
        input.history.reduce((n, t) => n + t.question.length + t.answer.length, 0) > 2400)
      throw Error()
  } catch { return json(400, {error:'Expected one question, short board context and at most six earlier turns'}) }
  if (busy) return json(409, {error:'Local model busy. Send again when ready.'})
  if (res.destroyed) return
  busy = true
  const child = execFile(executable, [], {env:{}, timeout:45000, killSignal:'SIGKILL', maxBuffer:32768},
    (error, output) => {
      busy = false
      if (!error) {
        try {
          const reply = JSON.parse(output)
          if (reply.model === 'Apple SystemLanguageModel.default' && typeof reply.answer === 'string' && reply.answer.trim())
            return json(200, {model:reply.model, answer:reply.answer})
        } catch { /* No diagnostic or alternate answer is returned. */ }
      }
      json(503, {error:'On-device response unavailable. Your board has not changed.'})
    })
  res.once('close', () => { if (!res.writableEnded) child.kill('SIGKILL') })
  child.stdin.on('error', () => {}) // early model exit is reported by the callback
  child.stdin.end(JSON.stringify(input))
}

// Use the existing Wasteboard Vite runtime. Serve the six study files verbatim,
// without development injection, directory lookup, plugins or a second listener.
export default {
  root:fileURLToPath(new URL('../site/',import.meta.url)),
  appType:'custom',
  publicDir:false,
  server:{host:'127.0.0.1',port,strictPort:true,hmr:false,cors:false,watch:null},
  optimizeDeps:{noDiscovery:true},
  plugins:[{
    name:'surround-local-study',
    configureServer(vite) {
      vite.middlewares.use((req,res) => {
        study(req,res).catch(() => res.destroy())
      })
    }
  }]
}

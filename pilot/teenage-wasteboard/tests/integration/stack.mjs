// N2 · Main-thread integration stack, all on loopback, no key, no live model:
//   fake OpenAI-compatible upstream (answers with the mock's reply for the packet it receives; a question containing
//   "invent" gets a reply naming an id the board never minted) → the real proxy (openai-compat adapter, its own
//   budget file judge/integration-budget.json, never the owner's judge/budget.json) → the built app on 127.0.0.1:4341.
// Prints READY when all three listen. Run by tests/integration/live_proxy.py.
import http from 'node:http'
import { readFileSync, rmSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { createProxy } from '../../proxy/server.mjs'
import { mockReply } from '../../src/provider/mock.ts'

const root = new URL('../../', import.meta.url).pathname
const dist = join(root, 'dist')
const budgetPath = join(root, 'judge', 'integration-budget.json')
rmSync(budgetPath, { force: true })

let upstreamCalls = 0
const upstream = http.createServer((req, res) => {
  let body = ''
  req.on('data', (c) => (body += c))
  req.on('end', () => {
    upstreamCalls++
    const msg = JSON.parse(body)
    const packet = JSON.parse(msg.messages.at(-1).content)
    let reply = mockReply(packet)
    if (/invent/i.test(packet.question)) reply = { ...reply, mode: 'new_view', views: [{ specimen: 'summary', refs: ['zz-404'], target: null }] }
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply) } }], usage: { prompt_tokens: Math.ceil(body.length / 4), completion_tokens: 200 } }))
  })
})
await new Promise((r) => upstream.listen(0, '127.0.0.1', r))
const upPort = upstream.address().port

const logs = []
const proxy = createProxy({ budgetPath, env: { OPENAI_COMPAT_URL: `http://127.0.0.1:${upPort}/v1` }, log: (l) => logs.push(l) })
await proxy.listen()

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' }
const app = http.createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html'
  const file = join(dist, path)
  try {
    if (!file.startsWith(dist) || !statSync(file).isFile()) throw new Error('no')
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    res.end(readFileSync(file))
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((r) => app.listen(4341, '127.0.0.1', r))
process.stdout.write('READY\n')
process.on('SIGTERM', () => {
  process.stdout.write(`upstream calls ${upstreamCalls}\n`)
  for (const l of logs) process.stdout.write(`${l}\n`)
  process.exit(0)
})

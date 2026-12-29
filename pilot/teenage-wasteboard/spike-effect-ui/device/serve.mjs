// Serves the built workspace and the model on this Mac, both only on 127.0.0.1:4344. The connection is PR #63's
// (research/instruments-01/server.mjs at 9d01377): one fresh Apple Foundation Models call for each turn over standard
// input; no key, no account, no transcript. Without Swift or the model the workspace still runs on its rules.
import { createServer } from 'node:http'
import { execFile, execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const PORT = 4344
const origin = `http://127.0.0.1:${PORT}`
const dist = fileURLToPath(new URL('../dist', import.meta.url))
const dir = mkdtempSync(`${tmpdir()}/board-`)
process.on('exit', () => rmSync(dir, { recursive: true, force: true }))
process.on('SIGINT', () => process.exit())
process.on('SIGTERM', () => process.exit())
let binary = `${dir}/answer`
try { execFileSync('swiftc', ['-parse-as-library', fileURLToPath(new URL('./Answer.swift', import.meta.url)), '-o', binary], { stdio: 'ignore' }) } catch { binary = null }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' }
const CSP = "default-src 'none'; connect-src 'self'; img-src 'self' data:; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"
let busy = false
createServer(async (req, res) => {
  const end = (status, value) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)) }
  if (req.headers.host !== origin.slice(7)) return end(403, {})
  if (req.method === 'GET') {
    const path = new URL(req.url, origin).pathname
    const file = resolve(dist, `.${path === '/' ? '/index.html' : path}`)
    if (!file.startsWith(dist + sep) || !TYPES[extname(file)] || !existsSync(file)) return end(404, {})
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)], 'Content-Security-Policy': CSP, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
    return res.end(readFileSync(file))
  }
  if (req.method !== 'POST' || req.url !== '/turn' || req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') return end(403, {})
  let input = ''
  req.setEncoding('utf8')
  try {
    for await (const part of req) { input += part; if (input.length > 16000) return end(413, {}) }
    const { message, history, board } = JSON.parse(input)
    if (typeof message !== 'string' || !message.trim() || message.length > 1500 || !Array.isArray(history) || history.length > 6) return end(400, {})
    if (!binary) return end(503, {})
    if (busy) return end(409, {})
    busy = true
    try {
      const task = promisify(execFile)(binary, [], { timeout: 60000, maxBuffer: 16000 })
      task.child.stdin.on('error', () => {})
      const context = history.length || board ? `Recent turns: ${JSON.stringify(history)}\nCurrent instrument: ${JSON.stringify(board)}\nLatest user: ` : ''
      task.child.stdin.end(context + message)
      end(200, JSON.parse((await task).stdout))
    } catch { end(503, {}) } finally { busy = false }
  } catch { end(400, {}) }
}).listen(PORT, '127.0.0.1', () => console.log(`${origin}  ·  ${binary ? 'rules, then the model on this Mac' : 'rules only: swiftc is not available'}`))

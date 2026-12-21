// A1 · Test helpers: a fake chat-completions upstream and a proxy wired to it, both on 127.0.0.1 ephemeral ports.
import http from 'node:http'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createProxy } from '../../proxy/server.mjs'

export const FAKE_KEY = 'test-key-0000SECRET'

export type Seen = { method: string; url: string; headers: http.IncomingHttpHeaders; body: any; closedEarly: boolean }
export type Handler = (seen: Seen, req: http.IncomingMessage, res: http.ServerResponse) => void

export const completion = (content: string, usage = { prompt_tokens: 100, completion_tokens: 50 }) =>
  JSON.stringify({ choices: [{ message: { role: 'assistant', content } }], usage })

export const json = (res: http.ServerResponse, status: number, body: string) => {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(body)
}

/** Fake upstream: each request takes the next handler (the last one repeats). */
export const fakeUpstream = async (handlers: Handler[]) => {
  const seen: Seen[] = []
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      const s: Seen = { method: req.method ?? '', url: req.url ?? '', headers: req.headers, body: raw ? JSON.parse(raw) : null, closedEarly: false }
      seen.push(s)
      res.on('close', () => { if (!res.writableFinished) s.closedEarly = true })
      const h = handlers[Math.min(seen.length - 1, handlers.length - 1)]!
      h(s, req, res)
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const port = (server.address() as any).port as number
  return {
    seen,
    url: `http://127.0.0.1:${port}/v1`,
    close: () => new Promise<void>((r) => { server.closeAllConnections(); server.close(() => r()) }),
  }
}

export const tempBudget = () => join(mkdtempSync(join(tmpdir(), 'tw-budget-')), 'budget.json')

export const startProxy = async (o: { upstream: string; budgetPath?: string; caps?: { calls: number; tokens: number }; timeoutMs?: number; env?: Record<string, string | undefined>; maxTokens?: number }) => {
  const logs: string[] = []
  const budgetPath = o.budgetPath ?? tempBudget()
  const proxy = createProxy({
    port: 0, budgetPath, timeoutMs: o.timeoutMs ?? 5000,
    ...(o.caps ? { caps: o.caps } : {}),
    ...(o.maxTokens ? { maxTokens: o.maxTokens } : {}),
    env: o.env ?? { MISTRAL_API_KEY: FAKE_KEY },
    log: (l: string) => logs.push(l),
    adapterOptions: { mistral: { baseUrl: o.upstream }, 'openai-compat': { baseUrl: o.upstream }, morrow: { baseUrl: o.upstream.replace(/\/v1$/, '') } },
  })
  const port = await proxy.listen()
  const base = `http://127.0.0.1:${port}`
  const post = async (provider: string, model: string, body: unknown = { requestId: 'rq-1', question: 'q' }, headers: Record<string, string> = {}) => {
    const res = await fetch(`${base}/reply?provider=${provider}&model=${model}`, {
      method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body),
    })
    const text = await res.text()
    return { status: res.status, headers: res.headers, text, body: JSON.parse(text) }
  }
  return { proxy, base, logs, budgetPath, post, close: () => proxy.close() }
}

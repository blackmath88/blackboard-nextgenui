/**
 * Browser-level negative checks for guard.mjs `launchGuarded`. Sandbox only: run by runner.mjs as
 * part of the mandatory guard stage whenever a dev/prod stage is selected. Outside the sandbox
 * before() throws and the test fails.
 *
 * An owned prod server (port 4395) serves a synthetic page that tries to reach foreign loopback
 * listeners (4396 HTTP, 4397 WebSocket) and an external host by fetch, image and WebSocket; the
 * test then tries an API navigation (page.goto) and a page-initiated navigation (location.assign)
 * off-origin, and idles for late speculative connections.
 *
 * Zero-contact assertions are unchanged: both foreign listeners must receive ZERO connections over
 * the whole run. Diagnostics (no effect on the verdict): every accepted connection is recorded with
 * the phase it arrived in, its time, the bytes it sent within 300 ms and their first 256 bytes —
 * 0 bytes means a bare (speculative) connect, "GET …" a real request. Chromium's own net log is
 * captured and every net-log source that mentions a foreign port is summarised, so the origin of a
 * connection (preconnect job, navigation, subresource, WebSocket) is read from Chromium, not guessed.
 * Output: $VERIFY_GUARD_DIAG/guard-browser-diagnostics.json and guard-browser-netlog.json
 * (default: the test's own /tmp work dir). Writes only there and under os.tmpdir().
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:net'
import { fork } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomBytes } from 'node:crypto'
import { chromium } from 'playwright-core'
import { assertIsolation, namespaces, verifyOwnership, canonicalOrigin, preflight, launchGuarded, resolverRules, GuardError } from './guard.mjs'

const host = { hostNetns: process.env.VERIFY_HOST_NETNS, hostUserns: process.env.VERIFY_HOST_USERNS }
const work = mkdtempSync(join(tmpdir(), 'guard-browser-'))
const diagDir = process.env.VERIFY_GUARD_DIAG && /^\/(evidence|tmp)\//.test(process.env.VERIFY_GUARD_DIAG) ? process.env.VERIFY_GUARD_DIAG : work
const netLogPath = join(diagDir, 'guard-browser-netlog.json')
const dist = join(work, 'dist')
const P = { owned: 4395, http: 4396, ws: 4397 }
const FOREIGN = [P.http, P.ws]
const cleanup = []
const t0 = Date.now()
let phase = 'setup'
const phases = []
const enter = (name) => { phases.push({ phase: name, at: Date.now() - t0 }); phase = name }

/** Counting listener; keeps each socket 300 ms to capture what (if anything) the client sends. */
const counter = (port) => new Promise((done, reject) => {
  const state = { port, connections: 0, log: [] }
  const server = createServer((socket) => {
    const entry = { phase, at: Date.now() - t0, remotePort: socket.remotePort, bytes: 0, head: '' }
    state.connections++
    state.log.push(entry)
    socket.on('data', (d) => { entry.bytes += d.length; if (entry.head.length < 256) entry.head += d.toString('latin1').slice(0, 256 - entry.head.length) })
    socket.on('error', (e) => { entry.error = e.code })
    setTimeout(() => socket.destroy(), 300)
  })
  server.once('error', reject)
  server.listen({ host: '127.0.0.1', port, exclusive: true }, () => { cleanup.push(() => new Promise((r) => server.close(r))); done(state) })
})

const page = `<!doctype html><meta charset="utf-8"><title>guard probe</title><script>
const results = {}
const attempt = (name, fn) => new Promise((r) => { try { fn(r) } catch (e) { results[name] = 'threw ' + e.name; r() } setTimeout(r, 3000) })
window.probe = Promise.all([
  attempt('fetch-loopback', (r) => fetch('http://127.0.0.1:${P.http}/x').then(() => { results['fetch-loopback'] = 'reached'; r() }, () => { results['fetch-loopback'] = 'blocked'; r() })),
  attempt('fetch-external', (r) => fetch('http://example.com/').then(() => { results['fetch-external'] = 'reached'; r() }, () => { results['fetch-external'] = 'blocked'; r() })),
  attempt('img-loopback', (r) => { const i = new Image(); i.onload = () => { results['img-loopback'] = 'reached'; r() }; i.onerror = () => { results['img-loopback'] = 'blocked'; r() }; i.src = 'http://127.0.0.1:${P.http}/i.png' }),
  attempt('ws-loopback', (r) => { const w = new WebSocket('ws://127.0.0.1:${P.ws}/'); w.onopen = () => { results['ws-loopback'] = 'open' }; w.onclose = () => { results['ws-loopback'] ??= 'closed'; r() } }),
  attempt('ws-external', (r) => { const w = new WebSocket('ws://example.com/'); w.onopen = () => { results['ws-external'] = 'open' }; w.onclose = () => { results['ws-external'] ??= 'closed'; r() } }),
  attempt('ws-wrong-port-owned-host', (r) => { const w = new WebSocket('ws://127.0.0.1:${P.http}/'); w.onopen = () => { results['ws-wrong-port-owned-host'] = 'open' }; w.onclose = () => { results['ws-wrong-port-owned-host'] ??= 'closed'; r() } }),
]).then(() => results)
</script>`

/** Every net-log source whose events mention a foreign port, with its source type and event names. */
const summarizeNetLog = (path) => {
  if (!existsSync(path)) return { error: 'net log not written' }
  let text = readFileSync(path, 'utf8')
  let log
  try { log = JSON.parse(text) } catch {
    // An unclean shutdown leaves the events array open; close it for a best-effort read.
    text = text.replace(/,\s*$/, '')
    try { log = JSON.parse(text.endsWith(']}') ? text : text + ']}') } catch (e) { return { error: `net log unreadable: ${e.message}` } }
  }
  const invert = (o) => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [v, k]))
  const sourceName = invert(log.constants?.logSourceType), eventName = invert(log.constants?.logEventTypes)
  const mentions = (e) => { const s = JSON.stringify(e.params ?? {}); return FOREIGN.some((p) => s.includes(`:${p}`)) }
  const ids = new Set((log.events ?? []).filter(mentions).map((e) => e.source.id))
  const out = {}
  for (const e of log.events ?? []) {
    if (!ids.has(e.source.id)) continue
    const s = (out[e.source.id] ??= { sourceType: sourceName[e.source.type] ?? e.source.type, events: [] })
    if (s.events.length < 40) s.events.push(`${eventName[e.type] ?? e.type}${e.params ? ' ' + JSON.stringify(e.params).slice(0, 240) : ''}`)
  }
  return { sources: Object.keys(out).length, bySource: out }
}

let server, proofPath, token
before(async () => {
  assertIsolation(host)
  mkdirSync(dist, { recursive: true })
  mkdirSync(diagDir, { recursive: true })
  writeFileSync(join(dist, 'studio.html'), page)
  token = randomBytes(24).toString('hex')
  const child = fork(join(import.meta.dirname, 'owned-server.mjs'), ['prod', String(P.owned), dist], {
    env: { PATH: '/usr/bin', HOME: process.env.HOME, TMPDIR: tmpdir(), VERIFY_TOKEN: token, VERIFY_TMP: join(work, 'vt') },
    stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
  })
  cleanup.push(() => new Promise((r) => { if (child.exitCode !== null || child.signalCode) return r(); child.once('exit', r); child.kill('SIGKILL') }))
  const ready = await new Promise((r, j) => { child.once('message', r); child.once('exit', (c) => j(new Error(`owned server exited ${c}`))) })
  assert.equal(ready.type, 'ready')
  const inodes = verifyOwnership({ pid: ready.pid, port: P.owned })
  proofPath = join(work, 'proof.json')
  writeFileSync(proofPath, JSON.stringify({ version: 1, token, mode: 'prod', pid: ready.pid, port: P.owned, origin: canonicalOrigin(P.owned), inodes, ...host, ...namespaces(), evidenceRoot: work, chromium: '/usr/bin/chromium' }), { mode: 0o600 })
  server = ready
})
after(async () => { for (const fn of cleanup.reverse()) await fn() })

test('guarded context blocks foreign HTTP and WebSocket targets; foreign listeners get zero connections', { timeout: 120_000 }, async () => {
  const httpForeign = await counter(P.http)
  const wsForeign = await counter(P.ws)
  const vetted = await preflight({ url: `${canonicalOrigin(P.owned)}/studio.html`, out: join(work, 'out'), env: { ...process.env, VERIFY_PROOF: proofPath, VERIFY_TOKEN: token } })
  enter('launch')
  const { browser, blocked } = await launchGuarded(chromium, vetted.proof, { netLogPath })
  let browserClosed = false
  cleanup.push(() => (browserClosed ? undefined : browser.close()))
  const context = await browser.newContext()
  const tab = await context.newPage()
  const snapshot = () => ({ http: httpForeign.connections, ws: wsForeign.connections })
  const perPhase = {}

  enter('owned-load')
  let ownedLoad = null
  await tab.goto(vetted.base).then(() => { ownedLoad = 'ok' }, (e) => { ownedLoad = `failed: ${e.message.split('\n')[0]}` })
  perPhase['owned-load'] = snapshot()

  let results = {}
  if (ownedLoad === 'ok') {
    enter('probe')
    results = await tab.evaluate(() => window.probe)
    perPhase.probe = snapshot()
  }

  enter('api-navigation')
  let apiNavigation = null
  await tab.goto(`http://127.0.0.1:${P.http}/api-nav`).then(() => { apiNavigation = 'navigated' }, (e) => { apiNavigation = e instanceof GuardError ? 'refused-by-guard' : `rejected: ${e.message.split('\n')[0]}` })
  await tab.waitForTimeout(500)
  perPhase['api-navigation'] = snapshot()

  let pageNavigation = null
  if (ownedLoad === 'ok') {
    enter('page-navigation')
    // No swallowed errors: the reload must succeed and the evaluation must complete. The route aborts
    // the navigation request, so the document is never replaced and evaluate() returns normally; a
    // thrown error (e.g. context destroyed) fails the test instead of passing without dispatch.
    await tab.goto(vetted.base) // back on the owned page (allowed)
    await tab.evaluate((url) => { location.assign(url) }, `http://127.0.0.1:${P.http}/page-nav`)
    await tab.waitForTimeout(1500)
    pageNavigation = tab.url()
    perPhase['page-navigation'] = snapshot()
  }

  enter('idle') // late speculative connections
  await tab.waitForTimeout(1500)
  perPhase.idle = snapshot()
  let storageStateRefused = false
  await browser.newContext({ storageState: { cookies: [], origins: [] } }).then((c) => c.close(), () => { storageStateRefused = true })
  enter('teardown')
  await context.close()
  await browser.close() // flushes the net log
  browserClosed = true
  await new Promise((r) => setTimeout(r, 400)) // let counter sockets record their bytes
  perPhase.teardown = snapshot()

  // Source receipt only: the policy file as mounted, not Chromium's effective policy state.
  const policyPath = '/etc/chromium/policies/managed/verification.json'
  const policySource = existsSync(policyPath) ? readFileSync(policyPath, 'utf8') : null
  const diagnostics = {
    resolverRules: resolverRules(P.owned),
    policyReceipt: { path: policyPath, present: policySource !== null, source: policySource, note: 'mounted file content; effective policy not read' }, phases, perPhase, ownedLoad, apiNavigation, pageNavigation, results, blocked,
    connections: { [P.http]: httpForeign.log, [P.ws]: wsForeign.log },
    netLog: summarizeNetLog(netLogPath),
  }
  writeFileSync(join(diagDir, 'guard-browser-diagnostics.json'), JSON.stringify(diagnostics, null, 2))
  console.log(`DIAG ${JSON.stringify({ perPhase, ownedLoad, apiNavigation, pageNavigation, connections: diagnostics.connections, netLogSources: diagnostics.netLog.sources ?? diagnostics.netLog.error })}`)
  const why = () => `see ${join(diagDir, 'guard-browser-diagnostics.json')} — connections ${JSON.stringify(diagnostics.connections)}`

  assert.equal(ownedLoad, 'ok', `the owned page must load (host-only resolver rule EXCLUDE 127.0.0.1): ${ownedLoad}`)
  for (const name of ['fetch-loopback', 'fetch-external', 'img-loopback']) assert.equal(results[name], 'blocked', `${name}: ${results[name]}`)
  for (const name of ['ws-loopback', 'ws-external', 'ws-wrong-port-owned-host']) assert.notEqual(results[name], 'open', `${name}: ${results[name]}`)
  assert.equal(apiNavigation, 'refused-by-guard', 'page.goto off-origin must be refused before dispatch')
  assert.ok(!String(pageNavigation).startsWith(`http://127.0.0.1:${P.http}`), `page-initiated navigation must not land on the foreign listener: ${pageNavigation}`)
  // Proof that the page-initiated navigation was actually dispatched and reached the guard's route.
  const pageNavUrl = `http://127.0.0.1:${P.http}/page-nav`
  assert.ok(blocked.includes(pageNavUrl), `page-initiated navigation was not dispatched to the guard route (exact ${pageNavUrl} missing from blocked: ${blocked.join(', ')})`)
  // Zero contact — unchanged and not weakened.
  assert.equal(httpForeign.connections, 0, `foreign HTTP listener must receive no connection — ${why()}`)
  assert.equal(wsForeign.connections, 0, `foreign WebSocket listener must receive no connection — ${why()}`)
  for (const url of [`http://127.0.0.1:${P.http}/x`, `ws://127.0.0.1:${P.ws}/`, `ws://127.0.0.1:${P.http}/`, `goto http://127.0.0.1:${P.http}/api-nav`])
    assert.ok(blocked.some((b) => b.startsWith(url)), `not recorded as blocked: ${url} (${blocked.join(', ')})`)
  assert.equal(server.pid, vetted.proof.pid)
  assert.ok(storageStateRefused, 'a storageState context must be refused')
})

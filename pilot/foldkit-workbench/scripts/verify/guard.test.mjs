/**
 * Fail-closed checks for guard.mjs and owned-server.mjs. Sandbox only: run by runner.mjs as
 * the mandatory guard stage inside sandbox.sh. Outside the sandbox the isolation precondition
 * in before() throws and every test fails (never skipped, never passed on the host).
 *
 * Writes only under os.tmpdir() (the sandbox's private /tmp). Uses ports 4390–4394.
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:net'
import { fork, spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, chmodSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomBytes } from 'node:crypto'
import { assertIsolation, assertCleanEnv, preflight, verifyOwnership, listenInodes, namespaces, allowedRequest, allowedWebSocket, allowedNavigation, canonicalOrigin, resolverRules, launchOptions, GuardError } from './guard.mjs'

const host = { hostNetns: process.env.VERIFY_HOST_NETNS, hostUserns: process.env.VERIFY_HOST_USERNS }
const work = mkdtempSync(join(tmpdir(), 'guard-test-'))
const dist = join(work, 'dist')
const P = { owned: 4390, occupied: 4391, foreign: 4392, replaced: 4393, control: 4394 }
const cleanup = []

/** A raw listener that counts every connection it receives (an HTTP request needs one). */
const counter = (port) => new Promise((done, reject) => {
  const state = { connections: 0 }
  const server = createServer((socket) => { state.connections++; socket.destroy() })
  server.once('error', reject)
  server.listen({ host: '127.0.0.1', port, exclusive: true }, () => { state.close = () => new Promise((r) => server.close(r)); cleanup.push(state.close); done(state) })
})

/** Spawn owned-server.mjs in prod mode over a tiny synthetic dist. Resolves on ready or exit. */
const owned = (port) => new Promise((done) => {
  const token = randomBytes(24).toString('hex')
  const child = fork(join(import.meta.dirname, 'owned-server.mjs'), ['prod', String(port), dist], {
    env: { PATH: '/usr/bin', HOME: process.env.HOME, TMPDIR: tmpdir(), VERIFY_TOKEN: token, VERIFY_TMP: join(work, 'vt') },
    stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
  })
  let stderr = ''
  child.stderr.on('data', (c) => { stderr += c })
  const kill = () => new Promise((r) => { if (child.exitCode !== null || child.signalCode) return r(); child.once('exit', r); child.kill('SIGKILL') })
  cleanup.push(kill)
  child.once('message', (msg) => done({ ready: msg, child, token, kill, stderr: () => stderr }))
  child.once('exit', (code) => done({ exit: code, child, token, kill, stderr: () => stderr }))
})

const writeProof = (fields, mode = 0o600) => {
  const path = join(work, `proof-${randomBytes(4).toString('hex')}.json`)
  writeFileSync(path, JSON.stringify({ version: 1, ...host, ...namespaces(), evidenceRoot: work, chromium: '/usr/bin/chromium', ...fields }))
  chmodSync(path, mode)
  return path
}
const envFor = (proofPath, token) => ({ ...process.env, VERIFY_PROOF: proofPath, VERIFY_TOKEN: token })
const refuses = (promise, pattern) => assert.rejects(promise, (e) => e instanceof GuardError && pattern.test(e.message))

before(() => {
  assertIsolation(host) // precondition: throws (failing every test) outside the sandbox
  mkdirSync(dist, { recursive: true })
  writeFileSync(join(dist, 'studio.html'), '<!doctype html><title>synthetic</title>')
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>synthetic</title>')
})
after(async () => { for (const fn of cleanup.reverse()) await fn() })

test('isolation proof rejects the host namespace ids', () => {
  const current = namespaces()
  assert.throws(() => assertIsolation({ hostNetns: current.netns, hostUserns: 'user:[0]' }), GuardError)
  assert.throws(() => assertIsolation({ hostNetns: 'net:[0]', hostUserns: current.userns }), GuardError)
  assert.throws(() => assertIsolation({}), GuardError)
})

test('environment allow-list rejects inherited proxy, NODE_OPTIONS, PILOT_*, BLACKBOARD_UNIBAS', () => {
  for (const key of ['NODE_OPTIONS', 'HTTPS_PROXY', 'http_proxy', 'ALL_PROXY', 'PILOT_HOME', 'BLACKBOARD_UNIBAS', 'BLACKBOARD_UNIBAS_DEMO_ORIGIN', 'PW_EXECUTABLE'])
    assert.throws(() => assertCleanEnv({ PATH: '/usr/bin', [key]: 'x' }), GuardError, key)
  assert.doesNotThrow(() => assertCleanEnv({ PATH: '/usr/bin', HOME: '/tmp/home' }))
})

test('browser allow-lists: owned origin and ws://127.0.0.1:<port> only', () => {
  const port = 4330
  for (const ok of ['http://127.0.0.1:4330/studio.html', 'http://127.0.0.1:4330/@vite/client', 'data:text/plain,x', 'blob:http://127.0.0.1:4330/abc', 'about:blank'])
    assert.equal(allowedRequest(ok, port), true, ok)
  for (const bad of ['http://127.0.0.1:4331/', 'http://localhost:4330/', 'https://127.0.0.1:4330/', 'http://example.com/', 'ws://127.0.0.1:4330/', 'file:///etc/passwd', 'http://[::1]:4330/'])
    assert.equal(allowedRequest(bad, port), false, bad)
  assert.equal(allowedWebSocket('ws://127.0.0.1:4330/', port), true)
  assert.equal(allowedWebSocket('ws://127.0.0.1:4330/?token=x', port), true)
  for (const bad of ['ws://127.0.0.1:4331/', 'ws://localhost:4330/', 'wss://127.0.0.1:4330/', 'ws://example.com/', 'ws://user:pw@127.0.0.1:4330/', 'ws://[::1]:4330/', 'http://127.0.0.1:4330/'])
    assert.equal(allowedWebSocket(bad, port), false, bad)
  assert.throws(() => canonicalOrigin(80), GuardError)
})

test('launch options: host-only resolver rule (not a port firewall), no duplicate --disable-features, API navigation allow-list', () => {
  assert.equal(resolverRules(4330), 'MAP * ~NOTFOUND , EXCLUDE 127.0.0.1')
  assert.throws(() => resolverRules(80), GuardError)
  const opts = launchOptions({ chromium: '/usr/bin/chromium', port: 4330 })
  assert.ok(opts.args.includes('--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'))
  assert.equal(opts.args.filter((a) => a.startsWith('--disable-features')).length, 0, 'Playwright passes its own --disable-features; a second one would replace it')
  assert.throws(() => launchOptions({ chromium: '/usr/bin/chromium', port: 4330 }, { netLogPath: '/home/x.json' }), GuardError)
  assert.equal(allowedNavigation('http://127.0.0.1:4330/studio.html', 4330), true)
  assert.equal(allowedNavigation('about:blank', 4330), true)
  for (const bad of ['http://127.0.0.1:4331/', 'http://localhost:4330/', 'data:text/html,x', 'blob:http://127.0.0.1:4330/x', 'javascript:1', 'file:///etc/passwd'])
    assert.equal(allowedNavigation(bad, 4330), false, bad)
})

test('missing proof refuses before anything is contacted', async () => {
  const env = { ...process.env }; delete env.VERIFY_PROOF
  await refuses(preflight({ url: `http://127.0.0.1:${P.owned}/studio.html`, out: work, env }), /no isolation proof/)
})

test('positive control: owned server starts on a free port and reports ready', async () => {
  assert.equal(listenInodes(P.control).length, 0)
  const server = await owned(P.control)
  assert.equal(server.ready?.type, 'ready', server.stderr())
  assert.equal(server.ready.port, P.control)
  assert.deepEqual(verifyOwnership({ pid: server.ready.pid, port: P.control }).length > 0, true)
  await server.kill()
  assert.equal(listenInodes(P.control).length, 0)
})

test('occupied port: collision-specific refusal (exit 23) and the occupant receives zero connections', async () => {
  const occupant = await counter(P.occupied)
  assert.equal(listenInodes(P.occupied).length, 1)
  const result = await owned(P.occupied)
  assert.equal(result.ready, undefined, 'must not report ready')
  assert.equal(result.exit, 23, `expected the port-in-use exit code, got ${result.exit}: ${result.stderr()}`)
  assert.match(result.stderr(), /port 4391 already in use/)
  assert.equal(occupant.connections, 0)
})

test('owned server: valid proof passes; wrong URL, token, file mode and foreign listeners are refused with zero contact', async () => {
  const server = await owned(P.owned)
  assert.equal(server.ready?.type, 'ready', server.stderr())
  const { pid } = server.ready
  const origin = `http://127.0.0.1:${P.owned}`
  const inodes = verifyOwnership({ pid, port: P.owned })
  const proofPath = writeProof({ token: server.token, mode: 'prod', pid, port: P.owned, origin, inodes })
  const env = envFor(proofPath, server.token)

  const ok = await preflight({ url: `${origin}/studio.html`, out: join(work, 'out'), env })
  assert.equal(ok.proof.pid, pid) // positive control

  for (const url of ['http://example.com/studio.html', `http://127.0.0.1:${P.foreign}/studio.html`, `https://127.0.0.1:${P.owned}/studio.html`,
    `http://localhost:${P.owned}/studio.html`, `${origin}/index.html`, `${origin}/studio.html?x=1`, 'file:///etc/passwd'])
    await refuses(preflight({ url, out: work, env }), /origin|only/)
  await refuses(preflight({ url: `${origin}/studio.html`, out: '/evidence-elsewhere', env }), /outside/)
  await refuses(preflight({ url: `${origin}/studio.html`, out: work, env: envFor(proofPath, 'f'.repeat(48)) }), /token/)
  await refuses(preflight({ url: `${origin}/studio.html`, out: work, env: envFor(writeProof({ token: server.token, mode: 'prod', pid, port: P.owned, origin, inodes }, 0o644), server.token) }), /group\/other/)

  const foreign = await counter(P.foreign)
  const foreignOrigin = `http://127.0.0.1:${P.foreign}`
  // correct owned pid AND port, but the proof names a foreign origin → refused before any HTTP
  const badOrigin = writeProof({ token: server.token, mode: 'prod', pid, port: P.owned, origin: foreignOrigin, inodes })
  await refuses(preflight({ url: `${foreignOrigin}/studio.html`, out: work, env: envFor(badOrigin, server.token) }), /not canonical/)
  await refuses(preflight({ url: `${origin}/studio.html`, out: work, env: envFor(badOrigin, server.token) }), /not canonical/)
  const localhostOrigin = writeProof({ token: server.token, mode: 'prod', pid, port: P.owned, origin: `http://localhost:${P.owned}`, inodes })
  await refuses(preflight({ url: `http://localhost:${P.owned}/studio.html`, out: work, env: envFor(localhostOrigin, server.token) }), /not canonical/)
  // canonical origin of a foreign listener with the owned pid → socket not owned
  const forged = writeProof({ token: server.token, mode: 'prod', pid, port: P.foreign, origin: foreignOrigin, inodes })
  await refuses(preflight({ url: `${foreignOrigin}/studio.html`, out: work, env: envFor(forged, server.token) }), /not owned/)
  // foreign pid (this test process) → refused by cmdline/ownership
  const forgedPid = writeProof({ token: server.token, mode: 'prod', pid: process.pid, port: P.foreign, origin: foreignOrigin, inodes: [] })
  await refuses(preflight({ url: `${foreignOrigin}/studio.html`, out: work, env: envFor(forgedPid, server.token) }), /not the owned server/)
  assert.equal(foreign.connections, 0, 'foreign listener must receive no connection')
  await server.kill()
})

test('dead child and replaced listener are refused; the replacement receives zero connections', async () => {
  const server = await owned(P.replaced)
  assert.equal(server.ready?.type, 'ready', server.stderr())
  const { pid } = server.ready
  const origin = `http://127.0.0.1:${P.replaced}`
  const inodes = verifyOwnership({ pid, port: P.replaced })
  const proofPath = writeProof({ token: server.token, mode: 'prod', pid, port: P.replaced, origin, inodes })
  await server.kill()
  await refuses(preflight({ url: `${origin}/studio.html`, out: work, env: envFor(proofPath, server.token) }), /not alive/)
  const replacement = await counter(P.replaced)
  await refuses(preflight({ url: `${origin}/studio.html`, out: work, env: envFor(proofPath, server.token) }), /not alive/)
  // the recorded owner is gone, so the new listener can never satisfy the proof
  assert.throws(() => verifyOwnership({ pid, port: P.replaced, expected: inodes }), GuardError)
  assert.equal(replacement.connections, 0)
})

test('all six harness entrypoints refuse (exit 3) without proof, before any browser launch', () => {
  const env = { PATH: '/usr/bin', HOME: process.env.HOME, TMPDIR: tmpdir(), VERIFY_HOST_NETNS: host.hostNetns, VERIFY_HOST_USERNS: host.hostUserns }
  for (const harness of ['studio-journeys.mjs', 'studio-acceptance.mjs', 'studio-ux.mjs', 'studio-shots.mjs', 'studio-gallery.mjs', 'studio-motion.mjs']) {
    const r = spawnSync(process.execPath, [join(import.meta.dirname, '..', harness), 'http://example.com/studio.html', join(work, 'h')], { env, timeout: 30_000, encoding: 'utf8' })
    assert.equal(r.status, 3, `${harness}: ${r.stderr}`)
    assert.match(r.stderr, /^REFUSED {2}no isolation proof/m, harness)
  }
})

test('owned server refuses to run without an IPC channel', () => {
  const r = spawnSync(process.execPath, [join(import.meta.dirname, 'owned-server.mjs'), 'prod', String(P.control), dist], { env: { PATH: '/usr/bin', VERIFY_TOKEN: 'x'.repeat(48) }, timeout: 20_000 })
  assert.equal(r.status, 10)
  assert.equal(listenInodes(P.control).length, 0)
})

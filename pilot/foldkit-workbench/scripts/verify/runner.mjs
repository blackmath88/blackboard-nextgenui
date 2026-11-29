#!/usr/bin/env node
/**
 * Verification runner — runs INSIDE the bwrap sandbox started by sandbox.sh. Never run it on
 * the host: its first act is the isolation proof, and it aborts when that fails.
 *
 *   node scripts/verify/runner.mjs [--stages check,dev,prod] [--harness acceptance,ux,shots]
 *                                  [--dev-port 4330] [--prod-port 4331]
 *
 * Order (fixed):
 *   isolation  assertIsolation — abort on failure
 *   guard      MANDATORY, always first, not selectable: node --test guard.test.mjs, and, when a
 *              browser stage is selected, guard.browser.test.mjs. Any failure aborts the run
 *              before any check, server or browser stage.
 *   check      tsc --noEmit · vitest (native config loader, /tmp cache) · vite build --outDir $VERIFY_TMP/dist
 *   dev        owned Vite dev server → selected harnesses
 *   prod       owned Vite preview of $VERIFY_TMP/dist → selected harnesses (needs `check` in the same run)
 *
 * Evidence: $VERIFY_EVIDENCE/<stage>/… and $VERIFY_EVIDENCE/summary.json.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync, openSync, closeSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { assertIsolation, assertCleanEnv, namespaces, listenInodes, verifyOwnership, identity, canonicalOrigin, ALLOWED_ENV } from './guard.mjs'

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback }
// `guard` may be listed for readability; it runs regardless and cannot be deselected.
const stages = arg('stages', 'check,dev,prod').split(',').filter((s) => s !== 'guard')
const harnesses = arg('harness', 'acceptance,ux,shots').split(',')
const ports = { dev: Number(arg('dev-port', '4330')), prod: Number(arg('prod-port', '4331')) }
const KNOWN_STAGES = ['check', 'dev', 'prod']
const HARNESS = { experience: 'scripts/studio-experience.mjs', journeys: 'scripts/studio-journeys.mjs', acceptance: 'scripts/studio-acceptance.mjs', ux: 'scripts/studio-ux.mjs', shots: 'scripts/studio-shots.mjs', gallery: 'scripts/studio-gallery.mjs', motion: 'scripts/studio-motion.mjs' }
const LIMIT = { tool: 300_000, harness: 420_000, ready: 60_000, guard: 180_000 }
const GUARD_PORTS = [4390, 4391, 4392, 4393, 4394, 4395, 4396, 4397]

const root = join(import.meta.dirname, '../..')
const evidence = process.env.VERIFY_EVIDENCE
const tmp = process.env.VERIFY_TMP ?? '/tmp/verify'
const chromium = '/usr/bin/chromium'
const browserStages = stages.filter((s) => s === 'dev' || s === 'prod')
const summary = { startedAt: new Date().toISOString(), stages: ['guard', ...stages], harnesses, ports, results: [], isolation: null }
const record = (entry) => { summary.results.push(entry); console.log(`${entry.ok ? 'PASS' : 'FAIL'}  ${entry.stage}/${entry.name}${entry.detail ? ' — ' + entry.detail : ''}`) }
const finish = (code) => {
  summary.finishedAt = new Date().toISOString()
  summary.ok = code === 0 && summary.results.every((r) => r.ok)
  if (evidence && existsSync(evidence)) writeFileSync(join(evidence, 'summary.json'), JSON.stringify(summary, null, 2))
  process.exit(summary.ok ? 0 : code || 1)
}
const abort = (message) => { console.error(`ABORT  ${message}`); summary.abort = message; finish(4) }

// ------------------------------------------------------------- 0 isolation, before anything starts
if (evidence !== '/evidence') abort('VERIFY_EVIDENCE must be the sandbox /evidence mount')
for (const s of stages) if (!KNOWN_STAGES.includes(s)) abort(`unknown stage ${s}`)
for (const h of harnesses) if (!HARNESS[h]) abort(`unknown harness ${h}`)
for (const p of Object.values(ports)) { try { canonicalOrigin(p) } catch (e) { abort(e.message) } }
if (ports.dev === ports.prod || GUARD_PORTS.includes(ports.dev) || GUARD_PORTS.includes(ports.prod)) abort('ports must be distinct and outside the guard-test range 4390–4397')
if (browserStages.length && !existsSync(chromium)) abort(`${chromium} not visible in sandbox`)
const host = { hostNetns: process.env.VERIFY_HOST_NETNS, hostUserns: process.env.VERIFY_HOST_USERNS }
try { summary.isolation = assertIsolation(host) } catch (e) { abort(`isolation proof failed: ${e.message}`) }
mkdirSync(tmp, { recursive: true, mode: 0o700 })
mkdirSync(process.env.HOME, { recursive: true, mode: 0o700 })

/** Explicit child environment: allow-list only, plus named VERIFY_* values. */
const childEnv = (extra = {}) => {
  const env = {}
  for (const k of ALLOWED_ENV) if (process.env[k] !== undefined) env[k] = process.env[k]
  Object.assign(env, { VERIFY_TMP: tmp, VERIFY_HOST_NETNS: host.hostNetns, VERIFY_HOST_USERNS: host.hostUserns }, extra)
  assertCleanEnv(env)
  return env
}

const killGroup = (pid, signal) => { if (pid) { try { process.kill(-pid, signal) } catch {} } }

/**
 * Run a child in its own process group, bounded; kill the whole group on timeout or after exit.
 * Resolves exactly once, also when spawning itself fails ('error' without 'exit').
 */
const run = (stage, name, cmd, args, { env = childEnv(), limit = LIMIT.tool } = {}) => new Promise((done) => {
  const dir = join(evidence, stage); mkdirSync(dir, { recursive: true })
  const log = openSync(join(dir, `${name}.log`), 'w')
  const started = Date.now()
  let settled = false
  const settle = (entry) => {
    if (settled) return
    settled = true
    clearTimeout(timer)
    try { closeSync(log) } catch {}
    killGroup(child.pid, 'SIGKILL') // reap stragglers of the group
    record({ stage, name, ms: Date.now() - started, log: `${stage}/${name}.log`, ...entry })
    done(summary.results.at(-1))
  }
  const child = spawn(cmd, args, { cwd: root, env, stdio: ['ignore', log, log], detached: true })
  const timer = setTimeout(() => killGroup(child.pid, 'SIGKILL'), limit)
  child.once('error', (error) => settle({ ok: false, detail: `spawn error: ${error.message}` }))
  child.once('exit', (code, signal) => settle({ ok: code === 0, exit: code, signal, ...(signal ? { detail: `killed by ${signal}` } : {}) }))
})

const node = process.execPath
const bin = (pkg, file) => join(root, 'node_modules', pkg, file)

// ------------------------------------------------------------- owned server lifecycle
/**
 * Spawn owned-server.mjs and resolve only after: IPC ready matches pid/port/mode/token, every
 * LISTEN socket on the port belongs to the child (/proc), and the identity route agrees. On any
 * failure the child's process group is stopped and awaited BEFORE the promise rejects.
 */
const startOwned = (mode, port) => new Promise((done, reject) => {
  if (listenInodes(port).length) return reject(new Error(`port ${port} already has a listener — refusing (no fallback port)`))
  const token = randomBytes(24).toString('hex')
  const dir = join(evidence, mode); mkdirSync(dir, { recursive: true })
  const log = openSync(join(dir, 'server.log'), 'w')
  const args = [join(import.meta.dirname, 'owned-server.mjs'), mode, String(port), ...(mode === 'prod' ? [join(tmp, 'dist')] : [])]
  const child = spawn(node, args, { cwd: root, env: childEnv({ VERIFY_TOKEN: token }), stdio: ['ignore', log, log, 'ipc'], detached: true })
  let exited = child.exitCode !== null
  const exitedPromise = new Promise((r) => child.once('exit', () => { exited = true; try { closeSync(log) } catch {}; r() }))
  const stop = async () => {
    if (!exited && child.pid) {
      killGroup(child.pid, 'SIGTERM')
      const t = setTimeout(() => killGroup(child.pid, 'SIGKILL'), 5000)
      await exitedPromise
      clearTimeout(t)
    }
    killGroup(child.pid, 'SIGKILL')
  }
  let settled = false
  const failWith = async (message) => {
    if (settled) return
    settled = true
    clearTimeout(timer)
    await stop()
    reject(new Error(message))
  }
  const timer = setTimeout(() => failWith(`${mode} server not ready within ${LIMIT.ready} ms`), LIMIT.ready)
  child.once('error', (error) => { exited = exited || child.pid === undefined; failWith(`${mode} server spawn error: ${error.message}`) })
  child.once('exit', (code) => failWith(`${mode} server exited before ready (exit ${code}) — see ${mode}/server.log`))
  child.once('message', async (msg) => {
    if (settled) return
    clearTimeout(timer)
    try {
      if (msg?.type !== 'ready' || msg.pid !== child.pid || msg.port !== port || msg.mode !== mode || msg.token !== token) throw new Error(`bad ready message ${JSON.stringify(msg)}`)
      const inodes = verifyOwnership({ pid: child.pid, port })
      const id = await identity(port)
      if (settled) return // readiness timeout or exit already stopped and rejected
      if (id.token !== token || id.pid !== child.pid || id.mode !== mode || id.port !== port) throw new Error(`identity mismatch ${JSON.stringify(id)}`)
      verifyOwnership({ pid: child.pid, port, expected: inodes })
      const proof = { version: 1, token, mode, pid: child.pid, port, origin: canonicalOrigin(port), inodes, ...host, ...namespaces(), evidenceRoot: evidence, chromium, createdAt: new Date().toISOString() }
      const proofPath = join(tmp, `proof-${mode}-${token.slice(0, 8)}.json`)
      writeFileSync(proofPath, JSON.stringify(proof), { mode: 0o600 })
      writeFileSync(join(dir, 'ownership.json'), JSON.stringify({ ...proof, token: `${token.slice(0, 8)}…` }, null, 2))
      settled = true
      done({ child, proof, proofPath, stop })
    } catch (e) { await failWith(e.message) }
  })
})

const browserStage = async (mode) => {
  let server
  try { server = await startOwned(mode, ports[mode]) } catch (e) { record({ stage: mode, name: 'server', ok: false, detail: e.message }); return }
  record({ stage: mode, name: 'server', ok: true, detail: `pid ${server.proof.pid} owns ${server.proof.origin} (inodes ${server.proof.inodes.join(',')})` })
  try {
    for (const h of harnesses) {
      const env = childEnv({ VERIFY_PROOF: server.proofPath, VERIFY_TOKEN: server.proof.token, ...(h === 'acceptance' ? { LABEL: mode } : {}) })
      await run(mode, h, node, [HARNESS[h], `${server.proof.origin}/studio.html`, join(evidence, mode, h)], { env, limit: LIMIT.harness })
      try { verifyOwnership({ pid: server.proof.pid, port: server.proof.port, expected: server.proof.inodes }) }
      catch (e) { record({ stage: mode, name: `${h}:ownership-after`, ok: false, detail: e.message }); break }
    }
  } finally { await server.stop() }
  record({ stage: mode, name: 'server-stopped', ok: listenInodes(ports[mode]).length === 0 })
}

// Anything left behind dies with the sandbox: sandbox.sh uses bwrap --unshare-pid --die-with-parent.
process.on('SIGTERM', () => finish(5))

// ------------------------------------------------------------- guard (mandatory, aborts on failure)
const guardTests = [['guard-test', 'guard.test.mjs'], ...(browserStages.length ? [['guard-browser-test', 'guard.browser.test.mjs']] : [])]
for (const [name, file] of guardTests) {
  // VERIFY_GUARD_DIAG: where guard.browser.test.mjs writes its connection diagnostics and Chromium net log.
  const result = await run('guard', name, node, ['--test', '--test-concurrency=1', '--test-reporter=spec', join(import.meta.dirname, file)], { limit: LIMIT.guard, env: childEnv({ VERIFY_GUARD_DIAG: join(evidence, 'guard') }) })
  if (!result.ok) abort(`guard stage failed (${name}) — no check, server or browser stage was started`)
}
for (const p of GUARD_PORTS) if (listenInodes(p).length) abort(`guard test left a listener on ${p}`)

// ------------------------------------------------------------- selected stages
if (stages.includes('check')) {
  await run('check', 'typecheck', node, [bin('typescript', 'bin/tsc'), '--noEmit', '-p', 'tsconfig.json'])
  await run('check', 'unit', node, [bin('vitest', 'vitest.mjs'), 'run', '--configLoader', 'native', '--config', 'scripts/verify/vitest.isolated.config.mjs'])
  await run('check', 'build', node, [bin('vite', 'bin/vite.js'), 'build', '--configLoader', 'native', '--config', 'scripts/verify/vite.isolated.config.mjs', '--outDir', join(tmp, 'dist'), '--emptyOutDir'])
}
if (stages.includes('dev')) await browserStage('dev')
if (stages.includes('prod')) {
  if (!existsSync(join(tmp, 'dist', 'studio.html'))) record({ stage: 'prod', name: 'server', ok: false, detail: 'no build in this run — include the check stage' })
  else await browserStage('prod')
}
finish(0)

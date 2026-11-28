#!/usr/bin/env node
/**
 * Owned test server, spawned only by runner.mjs with an IPC channel.
 *
 *   node scripts/verify/owned-server.mjs dev  <port>
 *   node scripts/verify/owned-server.mjs prod <port> <distDir>
 *
 * dev  — Vite dev server from vite.isolated.config.mjs (no unibas plugin, no model middleware).
 * prod — Vite preview of an already built static dist (no plugins, static files only).
 *
 * strictPort: an occupied port is a startup failure, never a fallback port. After a successful
 * listen the process reports { type: 'ready', pid, port, mode, token, address } over IPC and
 * serves GET /__owned__/identity with the same fields. The runner does not trust either until
 * it has matched the listening socket's inode to this pid in /proc.
 */
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { createServer, preview } from 'vite'

const [mode, portArg, distDir] = process.argv.slice(2)
const port = Number(portArg)
const token = process.env.VERIFY_TOKEN
const die = (code, message) => { console.error(`owned-server: ${message}`); process.exit(code) }

if (typeof process.send !== 'function') die(10, 'must be spawned by runner.mjs with an IPC channel')
if (!token || token.length < 32) die(11, 'VERIFY_TOKEN missing')
if (!Number.isInteger(port) || port < 1024 || port > 65535) die(12, `bad port ${portArg}`)
if (mode !== 'dev' && mode !== 'prod') die(13, `bad mode ${mode}`)
if (mode === 'prod' && (!distDir || !distDir.startsWith('/tmp/') || !existsSync(join(distDir, 'studio.html')))) die(14, `prod needs a built dist under /tmp: ${distDir}`)

const identity = () => ({ token, pid: process.pid, mode, port })
const identityMiddleware = (req, res, next) => {
  if (req.url !== '/__owned__/identity') return next()
  if (req.method !== 'GET') { res.statusCode = 405; return res.end() }
  res.setHeader('content-type', 'application/json')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(identity()))
}
const identityPlugin = {
  name: 'verify-owned-identity',
  configureServer: (server) => { server.middlewares.use(identityMiddleware) },
  configurePreviewServer: (server) => { server.middlewares.use(identityMiddleware) },
}

const root = join(import.meta.dirname, '../..')
const configFile = join(import.meta.dirname, 'vite.isolated.config.mjs')
const network = { host: '127.0.0.1', port, strictPort: true, open: false }

// configLoader 'native': the config is imported as plain ESM. The default 'bundle' loader writes
// node_modules/.vite-temp regardless of cacheDir, and node_modules is read-only in the sandbox.
const common = { root, configFile, configLoader: 'native', plugins: [identityPlugin] }
/** Exit 23 = the requested port is occupied (Vite strictPort); 21 = any other startup failure. */
const PORT_IN_USE = 23
const isPortInUse = (error) => error?.code === 'EADDRINUSE' || /^Port \d+ is already in use$/.test(error?.message ?? '')

let server
try {
  server = mode === 'dev'
    ? await createServer({ ...common, server: network }) // HMR websocket attaches to the same http server (no second port)
    : await preview({ ...common, build: { outDir: distDir }, preview: network })
  const names = server.config.plugins.map((p) => p.name)
  if (names.includes('blackboard-unibas')) die(20, 'unibas plugin present in isolated config — refusing')
  if (mode === 'dev') await server.listen()
} catch (error) {
  if (isPortInUse(error)) die(PORT_IN_USE, `port ${port} already in use — refusing (no fallback port)`)
  die(21, `startup failed: ${error?.code ?? ''} ${error?.message ?? error}`)
}

const address = server.httpServer?.address()
if (!address || typeof address !== 'object' || address.port !== port || address.address !== '127.0.0.1') die(22, `unexpected address ${JSON.stringify(address)}`)

process.send({ type: 'ready', ...identity(), address })
const stop = () => { Promise.resolve(server.close?.()).finally(() => process.exit(0)) }
process.on('SIGTERM', stop)
process.on('disconnect', stop) // runner gone → stop

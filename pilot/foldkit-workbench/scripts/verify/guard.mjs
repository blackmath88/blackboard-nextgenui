/**
 * Fail-closed isolation and server-ownership guard for the studio browser harnesses.
 *
 * Linux only. Every check reads kernel state (/proc) or the runner's proof file; nothing
 * here trusts an HTTP answer until the listening socket on the requested port has been
 * proven to belong to the server process the runner spawned. There is no bypass switch:
 * a harness started outside `runner.mjs` (no proof, wrong token, host network) refuses to
 * launch a browser.
 *
 * Proof file (written by runner.mjs, mode 0600, inside the sandbox's private /tmp):
 *   { version, token, mode, pid, port, origin, inodes[], hostNetns, hostUserns,
 *     netns, userns, evidenceRoot, chromium, createdAt }
 */
import { readFileSync, readdirSync, readlinkSync, existsSync, realpathSync, statSync } from 'node:fs'
import { request } from 'node:http'
import { resolve, sep } from 'node:path'

export class GuardError extends Error {
  constructor(message) { super(message); this.name = 'GuardError' }
}
const fail = (message) => { throw new GuardError(message) }

/** Env keys that must never reach the sandboxed tools (checked by name and prefix). */
export const FORBIDDEN_ENV = [/^NODE_OPTIONS$/, /^NODE_PATH$/, /^NODE_USE_ENV_PROXY$/, /proxy$/i, /^PILOT_/, /^BLACKBOARD_UNIBAS/,
  /^PW_/, /^PLAYWRIGHT_/, /^DISPLAY$/, /^WAYLAND_DISPLAY$/, /^DBUS_/, /^XDG_RUNTIME_DIR$/, /^SSH_AUTH_SOCK$/, /^ANTHROPIC_/, /^OPENAI_/]
/** The only keys a sandboxed child receives (plus VERIFY_* set explicitly by the runner). */
export const ALLOWED_ENV = ['PATH', 'HOME', 'TMPDIR', 'LANG', 'TZ', 'CI']

export const assertCleanEnv = (env = process.env) => {
  const bad = Object.keys(env).filter((k) => FORBIDDEN_ENV.some((re) => re.test(k)))
  if (bad.length) fail(`forbidden environment variables present: ${bad.join(', ')}`)
}

// ------------------------------------------------------------------ network namespace

export const namespaces = () => ({
  netns: readlinkSync('/proc/self/ns/net'),
  userns: readlinkSync('/proc/self/ns/user'),
})

/** Interface names visible in the current network namespace. */
export const interfaces = () => readFileSync('/proc/net/dev', 'utf8').split('\n').slice(2)
  .map((l) => l.split(':')[0].trim()).filter(Boolean)

/** Every IPv4 main-table route and every IPv6 route must use `lo`; IPv4 main table must be empty. */
export const routes = () => {
  const v4 = readFileSync('/proc/net/route', 'utf8').split('\n').slice(1).filter((l) => l.trim())
    .map((l) => l.trim().split(/\s+/)[0])
  const v6path = '/proc/net/ipv6_route'
  const v6 = existsSync(v6path) ? readFileSync(v6path, 'utf8').split('\n').filter((l) => l.trim())
    .map((l) => l.trim().split(/\s+/).at(-1)) : []
  return { v4, v6 }
}

/**
 * The isolation proof every stage re-checks: different net + user namespace than the host
 * values the outer wrapper captured, only `lo`, no IPv4 routes, IPv6 only via lo, a
 * throw-away HOME, no host home or runtime sockets mounted, a clean environment.
 */
export const assertIsolation = ({ hostNetns, hostUserns }, env = process.env) => {
  if (process.platform !== 'linux') fail('isolation proof requires Linux /proc')
  if (!hostNetns || !hostUserns) fail('host namespace ids missing (VERIFY_HOST_NETNS / VERIFY_HOST_USERNS)')
  const ns = namespaces()
  if (ns.netns === hostNetns) fail(`network namespace is the host's (${ns.netns})`)
  if (ns.userns === hostUserns) fail(`user namespace is the host's (${ns.userns})`)
  const ifs = interfaces()
  if (ifs.length !== 1 || ifs[0] !== 'lo') fail(`interfaces other than lo visible: ${ifs.join(', ')}`)
  const r = routes()
  if (r.v4.length) fail(`IPv4 routes present: ${r.v4.join(', ')}`)
  if (r.v6.some((dev) => dev !== 'lo')) fail(`IPv6 routes via non-lo device: ${r.v6.join(', ')}`)
  const home = env.HOME ?? ''
  if (!home.startsWith('/tmp/')) fail(`HOME is not a throw-away path under /tmp: ${home}`)
  for (const hostPath of ['/run/user', '/run/dbus', '/var/run/docker.sock', '/run/docker.sock'])
    if (existsSync(hostPath)) fail(`host runtime path visible in sandbox: ${hostPath}`)
  if (existsSync('/home') && readdirSync('/home').length) fail('host /home is visible in sandbox')
  assertCleanEnv(env)
  return { ...ns, interfaces: ifs, routes: r }
}

// ------------------------------------------------------------------ socket ownership

const hexPort = (port) => port.toString(16).toUpperCase().padStart(4, '0')

/** Inodes of LISTEN sockets on `port` (any address) from /proc/net/tcp and tcp6. */
export const listenInodes = (port) => {
  const out = []
  for (const file of ['/proc/net/tcp', '/proc/net/tcp6']) {
    if (!existsSync(file)) continue
    for (const line of readFileSync(file, 'utf8').split('\n').slice(1)) {
      const f = line.trim().split(/\s+/)
      if (f.length < 10) continue
      const [addr, p] = f[1].split(':')
      if (p === hexPort(port) && f[3] === '0A') out.push({ file, addr, inode: f[9] })
    }
  }
  return out
}

/** Socket inodes held open by `pid` (requires same user; fails closed if unreadable). */
export const pidSocketInodes = (pid) => {
  const dir = `/proc/${pid}/fd`
  const inodes = new Set()
  for (const fd of readdirSync(dir)) {
    let link
    try { link = readlinkSync(`${dir}/${fd}`) } catch { continue }
    const m = /^socket:\[(\d+)\]$/.exec(link)
    if (m) inodes.add(m[1])
  }
  return inodes
}

export const pidAlive = (pid) => {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8')
    const state = stat.slice(stat.lastIndexOf(')') + 2, stat.lastIndexOf(')') + 3)
    return state !== 'Z' && state !== 'X'
  } catch { return false }
}

/**
 * Every LISTEN socket on `port` must be held by `pid`, there must be at least one, and
 * (when `expected` is given) the set must equal the inodes recorded at startup — a
 * restarted or replaced listener gets new inodes and is refused.
 */
export const verifyOwnership = ({ pid, port, expected, cmdlineIncludes = 'owned-server.mjs' }) => {
  if (!Number.isInteger(pid) || pid <= 1) fail(`invalid server pid ${pid}`)
  if (!Number.isInteger(port) || port < 1024 || port > 65535) fail(`invalid port ${port}`)
  if (!pidAlive(pid)) fail(`server pid ${pid} is not alive`)
  const cmdline = readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0').join(' ')
  if (!cmdline.includes(cmdlineIncludes)) fail(`pid ${pid} is not the owned server (${cmdline.slice(0, 120)})`)
  const listening = listenInodes(port)
  if (!listening.length) fail(`nothing listens on port ${port}`)
  const owned = pidSocketInodes(pid)
  const foreign = listening.filter((l) => !owned.has(l.inode))
  if (foreign.length) fail(`port ${port} has listeners not owned by pid ${pid}: ${foreign.map((l) => l.inode).join(', ')}`)
  const inodes = listening.map((l) => l.inode).sort()
  if (expected && inodes.join(',') !== [...expected].sort().join(',')) fail(`listener on port ${port} was replaced (${expected.join(',')} → ${inodes.join(',')})`)
  return inodes
}

/** The only origin a proof may name: http on 127.0.0.1 at the proven port. */
export const canonicalOrigin = (port) => {
  if (!Number.isInteger(port) || port < 1024 || port > 65535) fail(`invalid port ${port}`)
  return `http://127.0.0.1:${port}`
}

/**
 * GET /__owned__/identity on 127.0.0.1:<port> — only called after verifyOwnership succeeded
 * for that same port. Takes the port, not an origin string, so no proof field can redirect it.
 */
export const identity = (port, timeoutMs = 5000) => { canonicalOrigin(port); return new Promise((resolvePromise, reject) => {
  const req = request({ host: '127.0.0.1', port, path: '/__owned__/identity', method: 'GET', timeout: timeoutMs, agent: false }, (res) => {
    let body = ''
    res.setEncoding('utf8')
    res.on('data', (c) => { body += c; if (body.length > 4096) req.destroy(new GuardError('identity response too large')) })
    res.on('end', () => {
      if (res.statusCode !== 200) return reject(new GuardError(`identity status ${res.statusCode}`))
      try { resolvePromise(JSON.parse(body)) } catch { reject(new GuardError('identity response is not JSON')) }
    })
  })
  req.on('timeout', () => req.destroy(new GuardError('identity request timed out')))
  req.on('error', reject)
  req.end()
}) }

// ------------------------------------------------------------------ harness preflight

const insideDir = (child, root) => {
  const c = resolve(child); const r = realpathSync(root)
  return c === r || c.startsWith(r + sep)
}

export const readProof = (env = process.env) => {
  const path = env.VERIFY_PROOF
  if (!path) fail('no isolation proof (VERIFY_PROOF unset) — run through scripts/verify/runner.mjs')
  if (!path.startsWith('/tmp/')) fail(`proof outside sandbox /tmp: ${path}`)
  const st = statSync(path)
  if ((st.mode & 0o077) !== 0) fail('proof file is group/other accessible')
  if (st.uid !== process.getuid()) fail('proof file not owned by this user')
  const proof = JSON.parse(readFileSync(path, 'utf8'))
  if (proof.version !== 1) fail('unknown proof version')
  if (!env.VERIFY_TOKEN || proof.token !== env.VERIFY_TOKEN) fail('proof token does not match this run (VERIFY_TOKEN)')
  return proof
}

/**
 * Called by every harness before it launches a browser or opens a URL.
 * Returns the vetted base URL and output directory.
 */
export const preflight = async ({ url, out, env = process.env }) => {
  const proof = readProof(env)
  // Canonical origin first: a proof naming any other origin is refused before any contact.
  if (proof.origin !== canonicalOrigin(proof.port)) fail(`proof origin ${proof.origin} is not canonical ${canonicalOrigin(proof.port)}`)
  assertIsolation(proof, env)
  const ns = namespaces()
  if (ns.netns !== proof.netns) fail('harness runs in a different network namespace than the proof')
  let parsed
  try { parsed = new URL(url) } catch { fail(`not a URL: ${url}`) }
  if (parsed.protocol !== 'http:') fail(`only http on loopback is allowed: ${url}`)
  if (parsed.origin !== proof.origin) fail(`URL origin ${parsed.origin} is not the owned server ${proof.origin}`)
  if (parsed.pathname !== '/studio.html' || parsed.search || parsed.hash || parsed.username || parsed.password) fail(`only ${proof.origin}/studio.html is allowed: ${url}`)
  verifyOwnership({ pid: proof.pid, port: proof.port, expected: proof.inodes })
  const id = await identity(proof.port)
  if (id.token !== proof.token || id.pid !== proof.pid || id.mode !== proof.mode || id.port !== proof.port) fail(`identity mismatch: ${JSON.stringify(id)}`)
  // Re-check after the request: the socket that answered must still be the owned one.
  verifyOwnership({ pid: proof.pid, port: proof.port, expected: proof.inodes })
  if (!out) fail('output directory required')
  if (!insideDir(out, proof.evidenceRoot) && !insideDir(out, '/tmp')) fail(`output ${out} is outside the evidence root / sandbox tmp`)
  return { base: parsed.href, out: resolve(out), proof }
}

// ------------------------------------------------------------------ browser

/**
 * Host-resolver rule: every host except 127.0.0.1 resolves to NOTFOUND inside Chromium. Host-only:
 * a port-scoped `EXCLUDE 127.0.0.1:<port>` was tried and the owned page failed with
 * ERR_NAME_NOT_RESOLVED (browser attempt 3), so EXCLUDE does not match host:port as used.
 * This rule does NOT restrict loopback ports — it is not a port firewall. Other loopback ports are
 * limited only by the request/WebSocket routes, the API navigation guard and (for browser-side
 * speculative preconnects) the managed NetworkPredictionOptions policy that sandbox.sh mounts
 * read-only at /etc/chromium/policies/managed/verification.json. The test verifies the combined
 * guard behavior; it does not establish effective policy state or isolate that policy's contribution.
 */
export const resolverRules = (port) => { canonicalOrigin(port); return 'MAP * ~NOTFOUND , EXCLUDE 127.0.0.1' }

/**
 * Chromium inside the sandbox: explicit binary, no proxy, loopback-only resolution, background
 * traffic off. Deliberately NO `--disable-features` here: Playwright already passes its own
 * `--disable-features=<list>` (incl. PreconnectToSearch, OptimizationHints, MediaRouter) and appends
 * user args after it; a second switch of the same name replaces the first in Chromium's command line,
 * which re-enabled Playwright's whole list in the previous version.
 * `netLogPath` (diagnostics only, under /evidence or /tmp) records Chromium's own socket events.
 */
export const launchOptions = (proof, { netLogPath } = {}) => {
  if (netLogPath && !/^\/(evidence|tmp)\//.test(netLogPath)) fail(`net log path outside /evidence or /tmp: ${netLogPath}`)
  return {
    executablePath: proof.chromium,
    headless: true,
    env: { HOME: process.env.HOME, TMPDIR: process.env.TMPDIR ?? '/tmp', PATH: '/usr/bin', LANG: process.env.LANG ?? 'C.UTF-8', TZ: process.env.TZ ?? 'UTC' },
    args: [
      // Chromium's own sandbox cannot nest inside the unprivileged bwrap user namespace;
      // the outer bwrap sandbox is the boundary. Recorded as an open decision.
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--no-proxy-server',
      `--host-resolver-rules=${resolverRules(proof.port)}`,
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-sync',
      '--no-first-run',
      ...(netLogPath ? [`--log-net-log=${netLogPath}`, '--net-log-capture-mode=Everything'] : []),
    ],
  }
}

/** Navigation target allowed through page.goto / frame.goto: the owned origin or about:blank. */
export const allowedNavigation = (href, port) => {
  if (href === 'about:blank') return true
  // protocol check first: URL.origin unwraps blob: (blob:http://127.0.0.1:<port>/x has the http origin)
  try { const u = new URL(href); return u.protocol === 'http:' && !u.username && !u.password && u.origin === canonicalOrigin(port) } catch { return false }
}

/** HTTP(S) request allowed in a guarded context: the owned origin, or data:/blob:/about:. */
export const allowedRequest = (href, port) => {
  if (href.startsWith('data:') || href.startsWith('blob:') || href.startsWith('about:')) return true
  try { return new URL(href).origin === canonicalOrigin(port) } catch { return false }
}
/** WebSocket allowed in a guarded context: exactly ws://127.0.0.1:<owned port> (Vite HMR). */
export const allowedWebSocket = (href, port) => {
  try { const u = new URL(href); return u.protocol === 'ws:' && u.host === `127.0.0.1:${port}` && !u.username && !u.password } catch { return false }
}

/**
 * Launch Chromium and make every new context fresh, synthetic and limited to the owned
 * origin plus data:/blob:/about: for requests and ws://127.0.0.1:<owned port> for WebSockets.
 * Anything else is aborted (requests) or closed before reaching a server (WebSockets: the
 * route never calls connectToServer). Blocked URLs are recorded in `blocked`.
 */
export const launchGuarded = async (chromium, proof, { netLogPath } = {}) => {
  canonicalOrigin(proof.port)
  if (proof.origin !== canonicalOrigin(proof.port)) fail('proof origin is not canonical')
  const browser = await chromium.launch(launchOptions(proof, { netLogPath }))
  const blocked = []
  // API-initiated navigations are checked in Node BEFORE Playwright sends them to Chromium, so a
  // refused page.goto never reaches the browser (no navigation start, hence no navigation preconnect).
  // Page-initiated navigations still go to Chromium and are covered by route + resolver rules.
  const guardedPages = new WeakSet()
  const guardPage = (page) => {
    if (guardedPages.has(page)) return page
    guardedPages.add(page)
    for (const target of [page, page.mainFrame()]) {
      const goto = target.goto.bind(target)
      target.goto = async (url, options) => {
        let href
        try { href = new URL(String(url), proof.origin).href } catch { href = String(url) }
        if (!allowedNavigation(href, proof.port)) { blocked.push(`goto ${href}`); throw new GuardError(`navigation outside the owned origin refused before dispatch: ${href}`) }
        return goto(url, options)
      }
    }
    return page
  }
  const newContext = browser.newContext.bind(browser)
  browser.newContext = async (options = {}) => {
    if (options.storageState || options.proxy || options.httpCredentials) fail('non-synthetic context option refused')
    const context = await newContext({ ...options, serviceWorkers: 'block', acceptDownloads: false })
    await context.route((url) => !allowedRequest(url.href, proof.port), (route) => { blocked.push(route.request().url()); return route.abort('blockedbyclient') })
    await context.routeWebSocket((url) => !allowedWebSocket(url.href, proof.port), (ws) => { blocked.push(ws.url()); return ws.close({ code: 1008, reason: 'blocked by verification guard' }) })
    context.on('page', guardPage)
    const newPage = context.newPage.bind(context)
    context.newPage = async () => guardPage(await newPage())
    return context
  }
  return { browser, blocked }
}

/** One call for the harness top level: preflight, then launch. Exits non-zero on refusal. */
export const guardedStart = async ({ chromium, url, out }) => {
  try {
    const vetted = await preflight({ url, out })
    const { browser, blocked } = await launchGuarded(chromium, vetted.proof)
    return { ...vetted, browser, blocked }
  } catch (error) {
    console.error(`REFUSED  ${error instanceof GuardError ? error.message : String(error)}`)
    process.exit(3)
  }
}

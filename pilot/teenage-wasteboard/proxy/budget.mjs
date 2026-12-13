// A1 · Persistent live budget: one JSON counter file (default judge/budget.json, git-ignored).
//   { calls, tokens, input, output, updatedAt }   calls/tokens/input/output: non-negative integers
// Before an upstream call is dispatched, the call AND a conservative token reservation (estimated input + the
// request's max_tokens) are persisted; after it, the reservation is reconciled with the provider-reported usage
// (missing usage keeps the reservation). A crash after dispatch therefore never loses spend.
// Every read-check-write runs under a cross-process lock file (`<counter>.lock`, created with O_EXCL), with a
// bounded retry. The lock holds a unique owner token: the holder re-verifies it before writing the counter and
// before unlinking, never unlinks a lock it does not own, and aborts (fail closed as `budget`) if it lost the lock.
// A lock is broken (atomic rename) ONLY when its owner is provably gone: the token names this host and a pid that
// no longer exists (process.kill(pid, 0) → ESRCH). Age alone never breaks a lock: a live owner, however slow, is
// waited on, and the bounded retry then fails closed as `budget`. Writes are atomic (temp file + rename).
// Only a MISSING counter starts at zero; an existing file that is not a complete, valid counter refuses.
import { randomUUID } from 'node:crypto'
import { hostname } from 'node:os'
import { closeSync, linkSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

export const CAPS = Object.freeze({ calls: 400, tokens: 1_500_000 }) // NIGHT-02 §1 BUDGET line
const LOCK_RETRY_MS = 15
const LOCK_TRIES = 400 // ≈ 6 s, then fail closed

const FIELDS = ['calls', 'tokens', 'input', 'output']
const count = (x) => Number.isSafeInteger(x) && x >= 0

/** { ok: true, value } | { ok: false, reason }. Missing file → zeros. */
export const readCounter = (path) => {
  let text
  try {
    text = readFileSync(path, 'utf8')
  } catch (e) {
    if (e && e.code === 'ENOENT') return { ok: true, value: { calls: 0, tokens: 0, input: 0, output: 0, updatedAt: null } }
    return { ok: false, reason: 'the budget counter file cannot be read' }
  }
  let d
  try { d = JSON.parse(text) } catch { return { ok: false, reason: 'the budget counter file is not JSON' } }
  if (d === null || typeof d !== 'object' || Array.isArray(d)) return { ok: false, reason: 'the budget counter file is not an object' }
  for (const f of FIELDS) if (!count(d[f])) return { ok: false, reason: `the budget counter field ${f} is missing or invalid` }
  if (!(d.updatedAt === null || (typeof d.updatedAt === 'string' && Number.isFinite(Date.parse(d.updatedAt))))) return { ok: false, reason: 'the budget counter field updatedAt is invalid' }
  // Internal consistency: tokens = reported usage + still-open reservations, so it can never be below input + output;
  // nothing can be spent without a call; a counter that was ever written carries its time.
  if (d.tokens < d.input + d.output) return { ok: false, reason: 'the budget counter is inconsistent (tokens < input + output)' }
  if (d.calls === 0 && (d.tokens !== 0 || d.input !== 0 || d.output !== 0)) return { ok: false, reason: 'the budget counter is inconsistent (tokens without calls)' }
  if (d.calls > 0 && d.updatedAt === null) return { ok: false, reason: 'the budget counter is inconsistent (calls without a time)' }
  return { ok: true, value: { calls: d.calls, tokens: d.tokens, input: d.input, output: d.output, updatedAt: d.updatedAt } }
}

/** Back-compat view for tests and tools: the counter, or NaN-free zeros plus `invalid`. */
export const readBudget = (path) => {
  const r = readCounter(path)
  return r.ok ? r.value : { calls: 0, tokens: 0, input: 0, output: 0, updatedAt: null, invalid: r.reason }
}

const writeAtomic = (path, data) => {
  mkdirSync(dirname(path), { recursive: true })
  const tmp = `${path}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`
  writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n')
  renameSync(tmp, path)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Is the lock's owner provably gone? Same host + pid that does not exist. Unreadable/foreign → not provable. */
export const ownerGone = (token) => {
  const m = /^(.+):([0-9]+):[^:]+$/.exec(String(token ?? ''))
  if (!m || m[1] !== hostname()) return false
  const pid = Number(m[2])
  if (!Number.isSafeInteger(pid) || pid <= 0) return false
  try { process.kill(pid, 0); return false } catch (e) { return e?.code === 'ESRCH' }
}

const owns = (lock, token) => { try { return readFileSync(lock, 'utf8') === token } catch { return false } }

class LockLost extends Error {}

/**
 * Run fn(guard) while holding `<path>.lock` (O_EXCL, unique owner token). fn must call guard() right before it
 * writes; guard throws if the lock no longer holds our token. Resolves fn's value, or { ok:false } (fail closed).
 */
const withLock = async (path, fn, tries = LOCK_TRIES, afterAcquire = null) => {
  const lock = `${path}.lock`
  const token = `${hostname()}:${process.pid}:${randomUUID()}`
  mkdirSync(dirname(path), { recursive: true })
  for (let i = 0; i < tries; i++) {
    let fd
    try {
      fd = openSync(lock, 'wx')
    } catch (e) {
      if (e?.code !== 'EEXIST') return { ok: false, reason: 'the budget lock cannot be created' }
      let held = null
      try { held = readFileSync(lock, 'utf8') } catch { continue } // released between open and read: retry now
      if (ownerGone(held)) {
        // Break by atomic rename; if what we moved is not the dead owner's lock (it changed hands), put it back.
        const moved = `${lock}.stale.${randomUUID()}`
        try {
          renameSync(lock, moved)
          let got = null
          try { got = readFileSync(moved, 'utf8') } catch { /* ignore */ }
          if (got !== held) { try { linkSync(moved, lock) } catch { /* someone holds the lock now; theirs stands */ } }
          unlinkSync(moved)
        } catch { /* another breaker moved it first */ }
      } else await sleep(LOCK_RETRY_MS + Math.floor(Math.random() * LOCK_RETRY_MS))
      continue
    }
    try {
      writeFileSync(fd, token)
    } finally {
      closeSync(fd)
    }
    try {
      afterAcquire?.(lock)
      return fn(() => { if (!owns(lock, token)) throw new LockLost() })
    } catch (e) {
      if (e instanceof LockLost) return { ok: false, reason: 'the budget lock was lost before the update; nothing written' }
      throw e
    } finally {
      if (owns(lock, token)) { try { unlinkSync(lock) } catch { /* ignore */ } } // never unlink a lock we do not own
    }
  }
  return { ok: false, reason: 'the budget lock stayed busy' }
}

// lockTries / afterAcquire: test hooks (bounded wait; simulate losing the lock while holding it).
export const createBudget = ({ path, caps = CAPS, now = () => new Date().toISOString(), lockTries = LOCK_TRIES, afterAcquire = null }) => ({
  caps,
  read: () => readBudget(path),
  /**
   * Reserve one call and `tokens` (a conservative estimate) before dispatch.
   * → { ok: true, reservation } | { ok: false, reason }   (nothing is written when refused)
   */
  reserve: (tokens = 0) => withLock(path, (guard) => {
    const r = readCounter(path)
    if (!r.ok) return { ok: false, reason: r.reason }
    const b = r.value
    const t = Math.max(0, Math.ceil(tokens))
    if (b.calls + 1 > caps.calls) return { ok: false, reason: `the live call cap (${caps.calls}) is reached` }
    if (b.tokens + t > caps.tokens) return { ok: false, reason: `the live token cap (${caps.tokens}) would be crossed` }
    guard()
    writeAtomic(path, { ...b, calls: b.calls + 1, tokens: b.tokens + t, updatedAt: now() })
    return { ok: true, reservation: t }
  }, lockTries, afterAcquire),
  /** Reconcile a reservation with provider-reported usage; `usage` null/undefined (not reported) keeps the reservation. */
  settle: (reservation, usage) => withLock(path, (guard) => {
    const reported = usage && count(usage.input) && count(usage.output)
    if (!reported) return { ok: true }
    const r = readCounter(path)
    if (!r.ok) return { ok: false, reason: r.reason }
    const b = r.value
    const actual = usage.input + usage.output
    guard()
    writeAtomic(path, { ...b, tokens: Math.max(b.input + usage.input + b.output + usage.output, b.tokens - reservation + actual), input: b.input + usage.input, output: b.output + usage.output, updatedAt: now() })
    return { ok: true }
  }, lockTries, afterAcquire),
})

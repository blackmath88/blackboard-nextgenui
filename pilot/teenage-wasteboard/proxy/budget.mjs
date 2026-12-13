// A1 · Persistent live budget: one JSON counter file (default judge/budget.json, git-ignored).
//   { calls, tokens, input, output, updatedAt }   calls/tokens/input/output: non-negative integers
// Before an upstream call is dispatched, the call AND a conservative token reservation (estimated input + the
// request's max_tokens) are persisted; after it, the reservation is reconciled with the provider-reported usage
// (missing usage keeps the reservation). A crash after dispatch therefore never loses spend.
// Every read-check-write runs under a cross-process lock file (`<counter>.lock`, created with O_EXCL), with a
// bounded retry; a lock older than STALE_LOCK_MS is broken. Writes are atomic (temp file + rename).
// Only a MISSING counter starts at zero; an existing file that is not a complete, valid counter refuses.
import { closeSync, mkdirSync, openSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

export const CAPS = Object.freeze({ calls: 400, tokens: 1_500_000 }) // NIGHT-02 §1 BUDGET line
export const STALE_LOCK_MS = 10_000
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
  if (!(d.updatedAt === null || typeof d.updatedAt === 'string')) return { ok: false, reason: 'the budget counter field updatedAt is invalid' }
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

/** Run fn() while holding `<path>.lock` (O_EXCL). Resolves fn's value, or { ok:false } when the lock stays busy. */
const withLock = async (path, fn, staleMs) => {
  const lock = `${path}.lock`
  mkdirSync(dirname(path), { recursive: true })
  for (let i = 0; i < LOCK_TRIES; i++) {
    let fd
    try {
      fd = openSync(lock, 'wx')
    } catch (e) {
      if (e?.code !== 'EEXIST') return { ok: false, reason: 'the budget lock cannot be created' }
      try {
        if (Date.now() - statSync(lock).mtimeMs > staleMs) unlinkSync(lock) // break a stale lock, then retry at once
        else await sleep(LOCK_RETRY_MS + Math.floor(Math.random() * LOCK_RETRY_MS))
      } catch { /* the holder released it between open and stat */ }
      continue
    }
    try {
      writeFileSync(fd, `${process.pid}\n`)
      return fn()
    } finally {
      closeSync(fd)
      try { unlinkSync(lock) } catch { /* already broken as stale */ }
    }
  }
  return { ok: false, reason: 'the budget lock stayed busy' }
}

export const createBudget = ({ path, caps = CAPS, now = () => new Date().toISOString(), staleLockMs = STALE_LOCK_MS }) => ({
  caps,
  read: () => readBudget(path),
  /**
   * Reserve one call and `tokens` (a conservative estimate) before dispatch.
   * → { ok: true, reservation } | { ok: false, reason }   (nothing is written when refused)
   */
  reserve: (tokens = 0) => withLock(path, () => {
    const r = readCounter(path)
    if (!r.ok) return { ok: false, reason: r.reason }
    const b = r.value
    const t = Math.max(0, Math.ceil(tokens))
    if (b.calls + 1 > caps.calls) return { ok: false, reason: `the live call cap (${caps.calls}) is reached` }
    if (b.tokens + t > caps.tokens) return { ok: false, reason: `the live token cap (${caps.tokens}) would be crossed` }
    writeAtomic(path, { ...b, calls: b.calls + 1, tokens: b.tokens + t, updatedAt: now() })
    return { ok: true, reservation: t }
  }, staleLockMs),
  /** Reconcile a reservation with provider-reported usage; `usage` null/undefined (not reported) keeps the reservation. */
  settle: (reservation, usage) => withLock(path, () => {
    const reported = usage && count(usage.input) && count(usage.output)
    if (!reported) return { ok: true }
    const r = readCounter(path)
    if (!r.ok) return { ok: false, reason: r.reason }
    const b = r.value
    const actual = usage.input + usage.output
    writeAtomic(path, { ...b, tokens: Math.max(0, b.tokens - reservation + actual), input: b.input + usage.input, output: b.output + usage.output, updatedAt: now() })
    return { ok: true }
  }, staleLockMs),
})

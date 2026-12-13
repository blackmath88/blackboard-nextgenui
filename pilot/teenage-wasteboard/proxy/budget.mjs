// A1 · Persistent live budget: one JSON counter file (default judge/budget.json, git-ignored).
// A call is RESERVED (counter incremented and written atomically: temp file + rename) BEFORE it is sent; the
// provider-reported tokens are added after. The file is re-read on every operation, so a restarted proxy (or a
// second instance on the same file) continues from the persisted counts. Operations are serialised in-process.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

export const CAPS = Object.freeze({ calls: 400, tokens: 1_500_000 }) // NIGHT-02 §1 BUDGET line

const empty = () => ({ calls: 0, tokens: 0, input: 0, output: 0, updatedAt: null })

export const readBudget = (path) => {
  try {
    const d = JSON.parse(readFileSync(path, 'utf8'))
    const n = (x) => (Number.isFinite(x) && x >= 0 ? x : 0)
    return { calls: n(d.calls), tokens: n(d.tokens), input: n(d.input), output: n(d.output), updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : null }
  } catch (e) {
    if (e && e.code === 'ENOENT') return empty()
    // A corrupt counter must not reset the budget to zero: fail closed.
    return { ...empty(), calls: Number.POSITIVE_INFINITY, corrupt: true }
  }
}

const writeAtomic = (path, data) => {
  mkdirSync(dirname(path), { recursive: true })
  const tmp = `${path}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`
  writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n')
  renameSync(tmp, path)
}

export const createBudget = ({ path, caps = CAPS, now = () => new Date().toISOString() }) => {
  let chain = Promise.resolve()
  const serial = (fn) => {
    const next = chain.then(fn, fn)
    chain = next.catch(() => {})
    return next
  }
  return {
    caps,
    read: () => readBudget(path),
    /** Reserve one call. Resolves { ok: true } or { ok: false, reason } without writing when a cap is reached. */
    reserve: () => serial(() => {
      const b = readBudget(path)
      if (b.corrupt) return { ok: false, reason: 'the budget counter file is unreadable' }
      if (b.calls >= caps.calls) return { ok: false, reason: `the live call cap (${caps.calls}) is reached` }
      if (b.tokens >= caps.tokens) return { ok: false, reason: `the live token cap (${caps.tokens}) is reached` }
      writeAtomic(path, { calls: b.calls + 1, tokens: b.tokens, input: b.input, output: b.output, updatedAt: now() })
      return { ok: true }
    }),
    /** Add provider-reported usage to the persisted counter. */
    spend: (usage) => serial(() => {
      const input = Number.isFinite(usage?.input) ? usage.input : 0
      const output = Number.isFinite(usage?.output) ? usage.output : 0
      if (input === 0 && output === 0) return
      const b = readBudget(path)
      if (b.corrupt) return
      writeAtomic(path, { calls: b.calls, tokens: b.tokens + input + output, input: b.input + input, output: b.output + output, updatedAt: now() })
    }),
  }
}

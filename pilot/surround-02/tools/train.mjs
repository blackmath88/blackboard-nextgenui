// Trains the classifier for the kind of a question. Deterministic: same lines, same weights.
// node tools/train.mjs            writes src/brain/weights.ts
// node tools/train.mjs --cross    trains without one writer and tests on that writer
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { features, neutral } from '../src/brain/features.ts'
const dir = new URL('../training/', import.meta.url)
const mask = (s) => s.replace(/\{([TPG]):([^}]*)\}/g, (_, k, x) => { const art = x.match(/^(?:der|die|das|den|dem|des|ein\w*|unser\w*)\s+/i)?.[0] ?? ''; return `${art}${{ T: 'qtask', P: 'qperson', G: 'qgoal' }[k]}` })
const rows = readdirSync(dir).filter((f) => f.endsWith('.tsv')).flatMap((f) => readFileSync(new URL(f, dir), 'utf8').split('\n').filter((l) => l.includes('\t')).map((l) => { const [label, text] = l.split('\t'); return { from: f, label: label.trim(), text, x: [...features(neutral(mask(text)))] } }))
const labels = [...new Set(rows.map((r) => r.label))].sort()
export const train = (data, size = 24000, epochs = 120) => {
  const count = new Map(), by = new Map()
  for (const r of data) for (const f of r.x) { count.set(f, (count.get(f) ?? 0) + 1); const m = by.get(f) ?? new Map(); m.set(r.label, (m.get(r.label) ?? 0) + 1); by.set(f, m) }
  // Keep what is frequent and tells labels apart.
  const worth = (f) => { const n = count.get(f); let best = 0; for (const c of by.get(f).values()) best = Math.max(best, c / n); return Math.log(1 + n) * (best - 1 / labels.length) }
  const vocab = [...count.keys()].filter((f) => count.get(f) > 1).sort((a, b) => worth(b) - worth(a) || (a < b ? -1 : 1)).slice(0, size).sort()
  const at = new Map(vocab.map((f, i) => [f, i])), L = labels.length, V = vocab.length
  const X = data.map((r) => { const ids = r.x.flatMap((f) => at.has(f) ? [at.get(f)] : []); return { ids, v: 1 / Math.sqrt(ids.length || 1), y: labels.indexOf(r.label) } })
  const W = new Float64Array((V + 1) * L), G = new Float64Array(W.length), M = new Float64Array(W.length), S = new Float64Array(W.length)
  for (let e = 1; e <= epochs; e++) {
    G.fill(0)
    for (const { ids, v, y } of X) {
      const z = new Float64Array(L); for (const i of ids) for (let l = 0; l < L; l++) z[l] += W[i * L + l] * v; for (let l = 0; l < L; l++) z[l] += W[V * L + l]
      const m = Math.max(...z); let sum = 0; for (let l = 0; l < L; l++) sum += z[l] = Math.exp(z[l] - m)
      for (let l = 0; l < L; l++) { const d = z[l] / sum - (l === y ? 0.97 : 0.03 / (L - 1)); for (const i of ids) G[i * L + l] += d * v; G[V * L + l] += d }
    }
    for (let k = 0; k < W.length; k++) { const g = G[k] / X.length + 2e-5 * W[k]; M[k] = 0.9 * M[k] + 0.1 * g; S[k] = 0.999 * S[k] + 0.001 * g * g; W[k] -= 0.12 * (M[k] / (1 - 0.9 ** e)) / (Math.sqrt(S[k] / (1 - 0.999 ** e)) + 1e-8) }
  }
  return { vocab, W, at }
}
const guess = (m, x) => { const L = labels.length, ids = x.flatMap((f) => m.at.has(f) ? [m.at.get(f)] : []), v = 1 / Math.sqrt(ids.length || 1), z = labels.map((_, l) => m.W[m.vocab.length * L + l] + ids.reduce((n, i) => n + m.W[i * L + l] * v, 0)); return labels[z.indexOf(Math.max(...z))] }
if (process.argv.includes('--cross')) {
  for (const f of new Set(rows.map((r) => r.from))) {
    const m = train(rows.filter((r) => r.from !== f)), test = rows.filter((r) => r.from === f), wrong = test.filter((r) => guess(m, r.x) !== r.label)
    console.log(f, `${test.length - wrong.length}/${test.length}`); if (process.argv.includes('-v')) { const pairs = new Map(); for (const r of wrong) { const k = `${r.label} -> ${guess(m, r.x)}`; pairs.set(k, [...(pairs.get(k) ?? []), r.text]) } for (const [k, v] of [...pairs].sort((a, b) => b[1].length - a[1].length).slice(0, 14)) console.log('  ', v.length, k, '|', v[0]) }
  }
} else {
  const m = train(rows), max = m.W.reduce((a, b) => Math.max(a, Math.abs(b)), 0), q = Int8Array.from(m.W, (x) => Math.round(x / max * 127))
  writeFileSync(new URL('../src/brain/weights.ts', import.meta.url), `// Written by tools/train.mjs from training/*.tsv. Do not edit.\nexport const labels = ${JSON.stringify(labels)} as const\nexport const scale = ${max / 127}\nexport const vocab = ${JSON.stringify(m.vocab.join('|'))}\nexport const weights = ${JSON.stringify(Buffer.from(q.buffer).toString('base64'))}\n`)
  console.log(`${rows.length} lines, ${labels.length} labels, ${m.vocab.length} features`)
}

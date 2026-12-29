// Extracted from the reviewed #54 Neutral study. Bind one readout per host draw.
const total = (w) => w[0] + w[1]
/* Every Price share that integer priorities 0..3 can produce. */
const SHARES = (() => {
  const m = new Map()
  for (let p = 0; p < 4; p++)
    for (let q = 0; q < 4; q++) {
      if (p + q) {
        const k = (p / (p + q)).toFixed(6)
        if (!m.has(k)) m.set(k, { x: p / (p + q), pairs: [] })
        m.get(k).pairs.push([p, q])
      }
    }
  return [...m.values()].sort((a, b) => a.x - b.x)
})()
const M = { l: 30, r: 14, t: 22, b: 46 }
export function drawPlot(box, values) {
  const state = { w: values.slice(0, 2), r: [values.slice(2, 4), values.slice(4)] }
  const W = box.clientWidth,
    H = 230
  if (!W) return
  const X = (s) => M.l + s * (W - M.l - M.r),
    Y = (v) => M.t + (1 - v / 100) * (H - M.t - M.b)
  const at = (v, s) => 20 * (s * state.r[v][0] + (1 - s) * state.r[v][1])
  let o = `<svg width="${W}" height="${H}" aria-hidden="true">`
  ;[0, 25, 50, 75, 100].forEach(
    (v) =>
      (o += `<line x1="${M.l}" x2="${W - M.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e4e6e9"/><text x="${M.l - 6}" y="${Y(v) + 4}" text-anchor="end" fill="#626973">${v}</text>`),
  )
  ;[0, 0.25, 0.5, 0.75, 1].forEach(
    (s) =>
      (o += `<text x="${X(s)}" y="${H - M.b + 24}" text-anchor="${s === 0 ? 'start' : s === 1 ? 'end' : 'middle'}" fill="#626973">${s * 100}%</text>`),
  )
  o += `<text x="${M.l}" y="${H - 3}" fill="#4c525a">← all Quiet</text><text x="${W - M.r}" y="${H - 3}" text-anchor="end" fill="#4c525a">all Price →</text>`
  o += `<text x="0" y="10" fill="#4c525a">Score</text>`
  /* crossover */
  const d0 = at(0, 0) - at(1, 0),
    d1 = at(0, 1) - at(1, 1)
  if (d0 * d1 < 0) {
    const s = d0 / (d0 - d1)
    o += `<line x1="${X(s)}" x2="${X(s)}" y1="${M.t}" y2="${H - M.b}" stroke="#80868f" stroke-dasharray="2 3"/><text x="${Math.max(110, Math.min(W - 54, X(s)))}" y="${M.t - 8}" text-anchor="middle" fill="#4c525a">tie at ${Math.abs(d0) / 20}/${Math.abs(d0 - d1) / 20} Price</text>`
  }
  o += `<line x1="${X(0)}" y1="${Y(at(0, 0))}" x2="${X(1)}" y2="${Y(at(0, 1))}" stroke="#17191c" stroke-width="2"/>`
  o += `<line x1="${X(0)}" y1="${Y(at(1, 0))}" x2="${X(1)}" y2="${Y(at(1, 1))}" stroke="#3f6f9c" stroke-width="2" stroke-dasharray="7 4"/>`
  SHARES.forEach(
    (h) =>
      (o += `<line x1="${X(h.x)}" x2="${X(h.x)}" y1="${H - M.b - 5}" y2="${H - M.b}" stroke="#626973"/>`),
  )
  if (total(state.w)) {
    const s = state.w[0] / total(state.w),
      x = X(s)
    o += `<line x1="${x}" x2="${x}" y1="${M.t}" y2="${H - M.b}" stroke="#2f5d8a" stroke-width="1.5"/>`
    o += `<circle cx="${x}" cy="${Y(at(0, s))}" r="5.5" fill="#17191c" stroke="#fff" stroke-width="1.5"/>`
    o += `<rect x="${x - 5}" y="${Y(at(1, s)) - 5}" width="10" height="10" fill="#3f6f9c" stroke="#fff" stroke-width="1.5"/>`
    o += `<path d="M${x} ${H - M.b - 1}l-7 11h14z" fill="#2f5d8a"/>`
  }
  box.innerHTML = o + '</svg>'
}

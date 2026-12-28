// A synthetic fixture. Preference keys and model requests are intentionally disjoint from host events.
export const names = ['Old Mill', 'Harbour Hall']
export const labels = [
  'Price',
  'Quiet',
  'Old Mill price',
  'Old Mill quiet',
  'Harbour Hall price',
  'Harbour Hall quiet',
]
export const fixture = [2, 1, 5, 2, 2, 5]
export const valid = (v) =>
  Array.isArray(v) &&
  v.length === 6 &&
  v.every((n, i) => Number.isInteger(n) && n >= (i < 2 ? 0 : 1) && n <= (i < 2 ? 3 : 5))
export function compare(values) {
  if (!valid(values)) throw new TypeError('Invalid comparison')
  const [p, q, a, b, c, d] = values,
    total = p + q
  const left = p * a + q * b,
    right = p * c + q * d
  const scores = total ? [left, right].map((v) => Number(((20 * v) / total).toFixed(1))) : [null, null]
  const winner = !total ? 'No score' : left === right ? 'Tie' : names[Number(right > left)]
  const reason = !total
    ? 'Give at least one priority a weight.'
    : left === right
      ? 'Neither venue leads on the weighted total.'
      : winner + ' leads by ' + Number(((20 * Math.abs(left - right)) / total).toFixed(1)) + ' points.'
  return { scores, winner, reason }
}
export function reverse(v) {
  const base = compare(v).winner
  if (!names.includes(base)) return []
  const wins = []
  for (let p = 0; p <= 3; p++)
    for (let q = 0; q <= 3; q++) {
      const w = compare([p, q, ...v.slice(2)]).winner
      if (names.includes(w) && w !== base)
        wins.push({ p, q, distance: Math.abs(v[0] - p) + Math.abs(v[1] - q) })
    }
  return wins.filter((x) => x.distance === Math.min(...wins.map((y) => y.distance)))
}
export const profiles = {
  Visual: { figure: 'Chart', evidence: false, motion: true },
  Detailed: { figure: 'Table', evidence: true, motion: true },
  Reading: { figure: 'Text', evidence: false, motion: false },
}
/** @typedef {{figure:'Chart'|'Table'|'Text', evidence:boolean, motion:boolean}} Presentation */
/** @returns {Presentation} */
export function presentation(profile, overrides = {}) {
  const p = Object.hasOwn(profiles, profile) ? profiles[profile] : profiles.Visual
  return {
    figure: ['Table', 'Chart', 'Text'].includes(overrides.figure) ? overrides.figure : p.figure,
    evidence: typeof overrides.evidence === 'boolean' ? overrides.evidence : p.evidence,
    motion: typeof overrides.motion === 'boolean' ? overrides.motion : p.motion,
  }
}
export function project(state) {
  if (!state.share) return { revision: state.rev }
  return { revision: state.rev, comparison: [...state.values], latest: state.events.at(-1)?.text }
}
// The local reply can ask to present a known instrument. It cannot save, restore or edit data.
export function reply(text, packet) {
  const { revision, comparison: v, latest } = packet
  if (!v)
    return { revision, action: 'say', text: 'Context is off. Enable it to discuss your current scores.' }
  const { reason } = compare(v)
  const [p, q, a, b, c, d] = v
  const effect = (label, term) =>
    term === 0
      ? label + ' makes no difference'
      : label +
        ' favours ' +
        names[Number(term < 0)] +
        ' by ' +
        Number(((20 * Math.abs(term)) / (p + q)).toFixed(1)) +
        ' points'
  const evidence = p + q ? effect('Price', p * (a - c)) + '. ' + effect('Quiet', q * (b - d)) + '.' : ''
  if (/revers|smallest|would change|flip/i.test(text))
    return {
      revision,
      action: 'preview',
      text: reverse(v).length
        ? 'Try these closest changes. No weights have changed yet.'
        : 'There is no strict reversal from this result.',
    }
  if (/compar|venue|hall|mill|concert|price|quiet|weight|why|how|what|which|rank|changed|show/i.test(text))
    return {
      revision,
      action: 'show',
      text: [latest, reason, evidence, 'Price ×' + v[0] + ', quiet ×' + v[1] + '.'].filter(Boolean).join(' '),
    }
  return {
    revision,
    action: 'say',
    text: 'I can compare the two concert venues, explain scores or look for a reversal.',
  }
}
export function permitted(r, rev) {
  return (
    !!r &&
    r.revision === rev &&
    ['preview', 'say', 'show'].includes(r.action) &&
    typeof r.text === 'string' &&
    r.text.length <= 600 &&
    Object.keys(r).every((k) => ['action', 'revision', 'text'].includes(k))
  )
}

// Probe the 15 nonzero integer priorities. The ratings stay fixed.
export function boundary(values) {
  const [price, quiet, ...ratings] = values
  const matrix = []
  for (let q = 3; q >= 0; q--) {
    matrix.push(`<span>${q}</span>`)
    for (let p = 0; p < 4; p++) {
      const { winner } = compare([p, q, ...ratings])
      const token = winner === names[0] ? 'M' : winner === names[1] ? 'H' : winner === 'Tie' ? '=' : '–'
      matrix.push(
        `<button data-act="weight:${p}${q}" aria-pressed="${p === price && q === quiet}" aria-label="Price ${p}, quiet ${q}. ${winner}" data-token="${token}" ${p + q ? '' : 'disabled'}>${token}</button>`,
      )
    }
  }
  return `<section class="boundary"><figure><figcaption>Fig. 2 &nbsp; / &nbsp; Where the result changes</figcaption>
 <div class="matrix" role="group" aria-label="Choose a pair of priorities"><strong>Quiet ↑</strong>
 ${matrix.join('')}<span></span>${[0, 1, 2, 3].map((n) => `<span>${n}</span>`).join('')}<strong>Price →</strong></div>
 <div class="legend">M · Old Mill &nbsp; H · Harbour Hall &nbsp; = · Tie</div></figure>
 <div><h2>What would change our minds?</h2><p>Each square is a different balance of price and quiet. Choose one to recalculate the brief. The outline marks your current draft.</p><p>At price ×${price} and quiet ×${quiet}, ${compare(values).reason}</p></div></section>`
}
export function vignette(i) {
  const frames = [
    [
      [1, 1, 11, 16],
      [15, 1, 15, 16],
    ],
    [
      [1, 3, 6, 10],
      [10, 1, 11, 16],
      [24, 5, 6, 12],
    ],
    [
      [7, 1, 17, 3],
      [7, 6, 17, 7],
      [7, 15, 12, 2],
    ],
    [
      [1, 1, 11, 8],
      [14, 5, 16, 7],
      [3, 11, 8, 6],
    ],
    [
      [4, 1, 23, 3],
      [4, 6, 16, 2],
      [4, 10, 23, 7],
    ],
    [
      [1, 1, 7, 16],
      [10, 1, 20, 5],
      [10, 8, 9, 9],
      [21, 8, 9, 9],
    ],
  ]
  return `<svg class="vignette" width="37" height="24" viewBox="0 0 31 18" aria-hidden="true">${frames[i].map(([x, y, w, h], j) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${j === 1 ? 'currentColor' : '#bfc9db'}" rx="1"/>`).join('')}</svg>`
}

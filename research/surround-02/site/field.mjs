export const names = ['Old Mill', 'Harbour Hall']
export const valid = (v) =>
  Array.isArray(v) &&
  v.length === 6 &&
  Array.from(v).every((n, i) => Number.isInteger(n) && n >= (i < 2 ? 0 : 1) && n <= (i < 2 ? 3 : 5))
export function compare(values) {
  if (!valid(values)) throw new TypeError('Invalid comparison')
  const [p, q, a, b, c, d] = values,
    total = p + q
  const left = p * a + q * b,
    right = p * c + q * d
  const scores = total
    ? [left, right].map((v) => Number(((20 * v) / total).toFixed(1)))
    : [null, null]
  const winner = !total ? 'No score' : left === right ? 'Tie' : names[Number(right > left)]
  const reason = !total
    ? 'Give at least one priority a weight.'
    : left === right
      ? 'Neither venue leads on the weighted total.'
      : winner +
        ' leads by ' +
        Number(((20 * Math.abs(left - right)) / total).toFixed(1)) +
        ' points.'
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

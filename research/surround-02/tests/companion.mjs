/** @typedef {{rev:number,price:number,quiet:number,withdrawn:boolean,day:number,limit:number}} Snapshot */
export const initial = {
  rev: 1,
  price: 2,
  quiet: 1,
  withdrawn: false,
  day: 4,
  limit: 60,
}
export function venue({ price: p, quiet: q }) {
  const sum = p + q,
    raw = [5 * p + 2 * q, 2 * p + 5 * q]
  return {
    scores: raw.map((n) => (sum ? (20 * n) / sum : null)),
    winner: !sum
      ? 'Choose a positive priority'
      : p === q
        ? 'Tie'
        : p > q
          ? 'Old Mill leads'
          : 'Harbour Hall leads',
  }
}

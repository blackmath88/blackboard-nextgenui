// N2 · The chat-header state display as a dot matrix, after the north-star sheet (research/surround-16, "DOT MATRIX
// (own 3×5 font)": 23×7 dots, pitch 3, dot radius 0.38·pitch, READY in glass blue, THINK in amber). Data only; the
// view renders it as SVG circles with the word as its accessible name.
const GLYPH: Record<string, readonly number[]> = {
  A: [2, 5, 7, 5, 5], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7], H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], K: [5, 5, 6, 5, 5],
  N: [6, 5, 5, 5, 5], R: [6, 5, 6, 5, 5], T: [7, 2, 2, 2, 2], Y: [5, 5, 2, 2, 2], ' ': [0, 0, 0, 0, 0],
}
export const COLS = 23
export const ROWS = 7
export const PITCH = 3
export const ON: Record<string, string> = { READY: '#a9d6f2', THINK: '#f0c27a' }
export const OFF = '#202428'

/** Lit dot coordinates for a word, centred like the reference (`x = floor((cols - w) / 2)`, row 1). */
export const litDots = (word: string): ReadonlySet<string> => {
  const s = word.toUpperCase()
  let x = Math.floor((COLS - (s.length * 4 - 1)) / 2)
  const on = new Set<string>()
  for (const ch of s) {
    const g = GLYPH[ch] ?? GLYPH[' ']!
    for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (g[r]! & (4 >> k)) on.add(`${x + k},${1 + r}`)
    x += 4
  }
  return on
}

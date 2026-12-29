// The two displays of Surround 16 (research/surround-16/16-blackboard-surround.html), drawn as SVG instead of canvas:
// the dot matrix with its own 3×5 font, and the seven-segment digits. Same glyphs, same geometry.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'

const FONT: Readonly<Record<string, ReadonlyArray<number>>> = {
  A: [2, 5, 7, 5, 5], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7], H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], K: [5, 5, 6, 5, 5], N: [6, 5, 5, 5, 5], R: [6, 5, 6, 5, 5], T: [7, 2, 2, 2, 2], Y: [5, 5, 2, 2, 2],
}
const PITCH = 3, COLS = 23, ROWS = 7, R = PITCH * 0.38
const dot = (x: number, y: number) => { const cx = x * PITCH + PITCH / 2, cy = y * PITCH + PITCH / 2; return `M${cx - R} ${cy}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0` }
/** Two paths: the lit dots of a word, centred, and the unlit rest. */
const dots = (text: string): { readonly on: string; readonly off: string } => {
  const left = Math.floor((COLS - (text.length * 4 - 1)) / 2)
  const lit = (x: number, y: number) => { const i = Math.floor((x - left) / 4), k = (x - left) % 4; return y >= 1 && y <= 5 && x >= left && k < 3 && ((FONT[text[i] ?? '']?.[y - 1] ?? 0) & (4 >> k)) > 0 }
  let on = '', off = ''
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) lit(x, y) ? (on += dot(x, y)) : (off += dot(x, y))
  return { on, off }
}

/** READY in ice blue, THINK in amber, as the reference shows them. */
export const DotStatus = Html.component({ name: 'DotStatus', props: Schema.Struct({ text: Schema.Literals(['READY', 'THINK']) }), model: Schema.Null, message: UiSchema.TaggedEnum({}) }).make({
  init: () => null,
  update: {},
  view: (h) => {
    const { text } = h.props, d = dots(text)
    return h.span.class('s16-lcd').attrs({ role: 'img', 'aria-label': text === 'READY' ? 'Ready' : 'Thinking' }).children(
      h.svg.attrs({ width: String(COLS * PITCH), height: String(ROWS * PITCH), viewBox: `0 0 ${COLS * PITCH} ${ROWS * PITCH}`, 'aria-hidden': 'true' }).children(
        h.path.attrs({ d: d.off, fill: '#202428' }), h.path.attrs({ d: d.on, fill: text === 'READY' ? '#a9d6f2' : '#f0c27a' }),
      ),
    )
  },
})

const SEGMENTS: Readonly<Record<string, string>> = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' }
const RECTS: Readonly<Record<string, readonly [number, number, number, number]>> = { a: [4, 0, 12, 3.6], d: [4, 32.4, 12, 3.6], g: [4, 16.2, 12, 3.6], f: [0, 3, 3.6, 13.4], b: [16.4, 3, 3.6, 13.4], e: [0, 19.6, 3.6, 13.4], c: [16.4, 19.6, 3.6, 13.4] }

/** Seven-segment digits. `glow`: the value moved from its reference. The text beside it carries the value for readers. */
export const Digits = Html.component({ name: 'Digits', props: Schema.Struct({ value: Schema.String, height: Schema.Number, tone: Schema.Literals(['ink', 'blue', 'glow']) }), model: Schema.Null, message: UiSchema.TaggedEnum({}) }).make({
  init: () => null,
  update: {},
  view: (h) => {
    const { value, height, tone } = h.props, w = value.length * 27 + 2
    return h.svg.class(`seg7 ${tone}`).attrs({ height: String(height), width: String((height * w) / 38), viewBox: `-3 -1 ${w} 38`, 'aria-hidden': 'true' }).children(
      ...[...value].map((ch, i) => h.g.key(String(i)).attrs({ transform: `translate(${i * 27},0) skewX(-6)` }).children(
        ...Object.entries(RECTS).map(([k, [x, y, rw, rh]]) => h.rect.key(k).attrs({ x: String(x), y: String(y), width: String(rw), height: String(rh), rx: '1.4', class: (SEGMENTS[ch] ?? '').includes(k) ? 'on' : '' })),
      )),
    )
  },
})

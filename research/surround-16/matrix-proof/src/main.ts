import { Schema } from 'effect'
import { Runtime } from 'foldkit'
import { defineMessageUnion } from 'foldkit/message'
import type { HtmlBuilder, Document } from 'foldkit/html'
import type { Return } from 'foldkit/update'
const Model = Schema.Struct({
  weights: Schema.Array(Schema.Number),
  selected: Schema.String,
  sharing: Schema.Boolean,
  why: Schema.Boolean,
})
type Model = typeof Model.Type
const M = defineMessageUnion({
  ToggleSharing: {},
  ToggleWhy: {},
  Reset: {},
  Weight: { index: Schema.Number, value: Schema.Number },
  Pick: { name: Schema.String },
})
type Msg = typeof M.Type
const initial: Model = { weights: [1, 1, 1, 1], selected: '', sharing: true, why: false }
const update = (m: Model, msg: Msg): Return<Model, Msg> =>
  M.match(msg, {
    ToggleSharing: () => ({ model: { ...m, sharing: !m.sharing } }),
    ToggleWhy: () => ({ model: { ...m, why: !m.why } }),
    Reset: () => ({ model: initial }),
    Weight: ({ index, value }) => ({
      model: { ...m, weights: m.weights.map((w, i) => (i === index ? value : w)) },
    }),
    Pick: ({ name }) => ({ model: { ...m, selected: name } }),
  })
const criteria = ['COST', 'OPS', 'TEACH', 'FIT']
const rows = [
  ['Harbor', [3, 5, 3, 4]],
  ['Kiln', [5, 3, 2, 3]],
  ['Lumen', [3, 2, 5, 4]],
] as const
const segments = {
  a: [4, 0, 12, 3.6],
  d: [4, 32.4, 12, 3.6],
  g: [4, 16.2, 12, 3.6],
  f: [0, 3, 3.6, 13.4],
  b: [16.4, 3, 3.6, 13.4],
  e: [0, 19.6, 3.6, 13.4],
  c: [16.4, 19.6, 3.6, 13.4],
}
const digits = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg']
const view = (m: Model, h: HtmlBuilder<Msg>): Document => {
  const c = h.Class,
    a = h.Attribute
  const score = (n: number) =>
    h.svg(
      [
        a('class', 'seg7'),
        h.Style({ '--h': '18px' }),
        a('viewBox', '-3 -1 ' + (String(n).length * 27 + 2) + ' 38'),
      ],
      Array.from(String(n), (ch, i) =>
        h.g(
          [a('transform', 'translate(' + i * 27 + ',0) skewX(-6)')],
          [
            ...Object.entries(segments).map(([k, r]) =>
              h.rect(
                [
                  a('x', String(r[0])),
                  a('y', String(r[1])),
                  a('width', String(r[2])),
                  a('height', String(r[3])),
                  a('rx', '1.4'),
                  a('class', digits[+ch]!.includes(k) ? 'on' : ''),
                ],
                [],
              ),
            ),
            h.circle([a('cx', '22.6'), a('cy', '34'), a('r', '1.9')], []),
          ],
        ),
      ),
    )
  const ranked = rows.map(([name, scores]) => ({
    name,
    scores,
    value: Math.round(
      (scores.reduce<number>((v, x, i) => v + x * m.weights[i]!, 0) /
        (m.weights.reduce((v, x) => v + x, 0) || 1) /
        5) *
        100,
    ),
  }))
  const order = ranked.slice().sort((a, b) => b.value - a.value)
  const shared = m.sharing
    ? [
        ...criteria.flatMap((k, i) =>
          m.weights[i] !== 1 ? [k + ' weight ×' + m.weights[i]!.toFixed(1)] : [],
        ),
        ...(m.selected ? ['Selected ' + m.selected] : []),
      ]
    : []
  const total = m.weights.reduce((v, x) => v + x, 0)
  const leaders = order.filter((row) => row.value === order[0]!.value)
  const message =
    total === 0
      ? 'Set at least one weight to compare.'
      : leaders.map((row) => row.name).join(' and ') +
        (leaders.length === 1 ? ' leads' : ' are tied') +
        ' at ' +
        order[0]!.value +
        ' points.'
  const comparison = h.section(
    [
      c('po on' + (m.why ? ' flip' : '')),
      h.DataAttribute('face', 'full'),
      h.AriaLabel('Weighted comparison'),
    ],
    [
      h.header(
        [c('poh')],
        [
          h.i([c('dot')], []),
          h.span([c('nm')], ['COMPARISON · WEIGHTED']),
          h.a([c('from'), h.Href('#turn-1'), h.AriaLabel('Go to first question')], ['#01']),
          h.button(
            [
              c('mini'),
              h.AriaLabel('Why this comparison?'),
              h.AriaPressed(String(m.why)),
              h.OnClick(M.ToggleWhy()),
            ],
            ['?'],
          ),
        ],
      ),
      h.div(
        [c('pob'), ...(m.why ? [a('inert', '')] : [])],
        [
          h.div(
            [c('face full')],
            [
              h.div(
                [c('wts')],
                criteria.map((k, i) =>
                  h.div(
                    [],
                    [
                      h.span([c('lg')], [k + ' ', h.b([], ['×' + m.weights[i]!.toFixed(1)])]),
                      h.div(
                        [
                          c('hf'),
                          h.Style({
                            '--c': 'var(--navy)',
                            '--v': String(m.weights[i] === 1 ? 0.33 : m.weights[i]! / 3),
                          }),
                        ],
                        [
                          h.span([c('groove')], []),
                          h.span([c('fcap')], []),
                          h.input([
                            h.Type('range'),
                            h.Min('0'),
                            h.Max('3'),
                            h.Step('0.5'),
                            h.Value(String(m.weights[i])),
                            h.AriaLabel(k),
                            h.Style({
                              position: 'absolute',
                              inset: '0',
                              width: '100%',
                              margin: '0',
                              opacity: '0',
                            }),
                            h.OnInput((v) => M.Weight({ index: i, value: Number(v) })),
                          ]),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              h.div(
                [c('mhead')],
                [
                  ...['', 'PLATFORM', ...criteria].map((x) => h.span([], [x])),
                  h.span([h.Style({ 'text-align': 'right' })], ['SCORE']),
                ],
              ),
              h.div(
                [c('mrows')],
                ranked.map((row) => {
                  const pos = order.indexOf(row)
                  return h.button(
                    [
                      c('mrow' + (pos === 0 ? ' lead' : '') + (row.name === m.selected ? ' sel' : '')),
                      h.Style({ top: pos * 50 + 'px' }),
                      h.OnClick(M.Pick({ name: row.name })),
                      h.AriaLabel(row.name + ' ' + row.value),
                      h.AriaPressed(String(row.name === m.selected)),
                    ],
                    [
                      h.span([c('rk')], [String(pos + 1)]),
                      h.span([], [row.name]),
                      ...row.scores.map((v) =>
                        h.span(
                          [c('dots')],
                          Array.from({ length: 5 }, (_, i) => h.i([c(i < v ? 'on' : '')], [])),
                        ),
                      ),
                      h.span([h.Style({ 'text-align': 'right' })], [score(row.value)]),
                    ],
                  )
                }),
              ),
            ],
          ),
        ],
      ),
      h.div(
        [c('why')],
        [
          h.span([c('k')], ['WHY AM I SEEING THIS']),
          'Three alternatives have comparable scores. Each weight changes the contribution of one criterion to a weighted average out of 100.',
          h.span([c('k')], ['FROM']),
          'Turn #01 · fictional examples',
          h.span([c('k')], ['LEFT OUT']),
          'Exact licence prices and two platforms that failed the initial requirements.',
        ],
      ),
    ],
  )
  return {
    title: 'Surround · Comparison study',
    lang: 'en',
    body: h.div(
      [c('study')],
      [
        h.span([c('legend')], ['PANEL 01 / SURROUND · FOLDKIT STUDY']),
        h.section(
          [c('chat')],
          [
            h.div(
              [c('screen')],
              [
                h.header([c('shdr')], [h.span([c('ttl')], ['New learning platform · local study'])]),
                h.div(
                  [c('scroll')],
                  [
                    h.div(
                      [c('thread')],
                      [
                        h.div(
                          [c('turn u'), h.Id('turn-1'), h.Tabindex(-1)],
                          [
                            h.div([c('gut')], [h.span([c('no')], ['01'])]),
                            h.div(
                              [c('uwrap')],
                              [h.div([c('ub')], ['What are our options for a new learning platform?'])],
                            ),
                          ],
                        ),
                        h.div(
                          [c('turn a')],
                          [
                            h.div([c('gut')], [h.span([c('mk')], [])]),
                            h.div(
                              [c('body')],
                              [
                                h.p(
                                  [],
                                  [
                                    'Harbor is easiest to run. Kiln costs least. Lumen scores highest for teaching.',
                                  ],
                                ),
                                h.p([], ['Try setting TEACH to ×3, then select Lumen.']),
                                h.div([c('slip'), h.Role('status')], [message]),
                              ],
                            ),
                          ],
                        ),
                      ],
                    ),
                  ],
                ),
                h.div(
                  [c('dock')],
                  [
                    h.div(
                      [c('composer')],
                      [
                        h.div(
                          [c('ctx')],
                          [
                            h.span([c('lab')], ['CONTEXT PREVIEW']),
                            ...shared.map((label) => h.span([c('cx')], [label])),
                          ],
                        ),
                        h.div(
                          [h.Id('live'), h.Role('status')],
                          [
                            !m.sharing
                              ? 'Board sharing is off. The preview is empty.'
                              : shared.length
                                ? 'These are the changes a follow-up could use.'
                                : 'Change a weight or select a platform to preview context.',
                          ],
                        ),
                        h.div(
                          [c('crow')],
                          [
                            h.button(
                              [c('chip'), h.AriaPressed(String(m.sharing)), h.OnClick(M.ToggleSharing())],
                              [h.i([c('d')], []), 'Board context'],
                            ),
                            h.span([c('sp')], []),
                            h.button([c('btn sm'), h.OnClick(M.Reset())], [h.span([], ['Reset'])]),
                          ],
                        ),
                      ],
                    ),
                    h.div([c('fine')], ['Fictional data · no model · nothing is sent or saved']),
                  ],
                ),
              ],
            ),
          ],
        ),
        comparison,
      ],
    ),
  }
}
Runtime.run(
  Runtime.makeApplication({
    Model,
    init: () => ({ model: initial, commands: [] }),
    update,
    view,
    container: document.getElementById('app'),
  }),
)

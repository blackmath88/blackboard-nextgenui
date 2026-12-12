import type { HtmlBuilder, Document } from 'foldkit/html'
import { M, type Model, type Msg } from '../model.ts'
import {
  facts,
  criteria,
  forms,
  titles,
  source,
  lane,
  taskList,
  taskSource,
  ranked,
  plan,
  type Board,
  type Turn,
} from '../domain.ts'
import { prompts } from '../provider/fixture.ts'
type H = HtmlBuilder<Msg>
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

const matrix = (m: Board, h: H) => {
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
  const order = ranked(m)
  const rows = order.slice().sort((x, y) => x.name.localeCompare(y.name))
  return h.div(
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
        rows.map((row) => {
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
  )
}
const colors = ['#91979d', 'var(--navy)', 'var(--ochre)', 'var(--ochre)', 'var(--ink)', 'var(--orange)']
const reasons = [
  ['Keep the current decision visible across turns.', 'The full transcript and rejected alternatives.'],
  [
    'Compare four weighted criteria on the same five-point scale.',
    'Real bids, price verification and procurement terms.',
  ],
  ['Keep opposing reports side by side.', 'Independent verification of either claim.'],
  [
    'Test dependencies against the 14 September 2027 deadline.',
    'Holidays, resource constraints and approval delays.',
  ],
  ['Separate proposals from decisions you have accepted.', 'The cost of delivering overlapping work.'],
  [
    'Turn agreed work into traceable, movable tasks.',
    'Owners and assignments. No external tasks are created.',
  ],
]
const no = (n: number) => '#0' + n
const percent = (w: number) => (100 * w) / 36 + '%'
function face(h: H, b: Board, id: number, stage: number, compact = false) {
  const c = h.Class,
    n = b.selected ?? 'Lumen',
    f = facts[n],
    p = plan(b),
    order = ranked(b)
  const choice = Number(b.training) + Number(b.early)
  const title = 'Learning platform · ' + (b.project ?? b.selected ?? 'Shortlist')
  const other = b.project && b.selected !== b.project
  const toggle = (i: number) => h.OnClick(M.Focus({ id: i }))
  if (compact) {
    return h.div(
      [c('face compact')],
      id === 1
        ? [
            h.div(
              [c('strip')],
              order.map((x) =>
                h.button(
                  [
                    c('pill' + (x.name === b.selected ? ' sel' : '')),
                    h.OnClick(M.Pick({ name: x.name })),
                    h.AriaPressed(String(b.selected === x.name)),
                  ],
                  [x.name, h.b([], [String(x.value)])],
                ),
              ),
            ),
          ]
        : [
            h.button(
              [c('plain proj'), toggle(id)],
              id === 0
                ? [
                    h.div([c('ttl')], [title]),
                    h.div([c('meta')], [other ? 'Preview · ' + n : 'Go-live ' + p.date + ' · 9 tasks']),
                  ]
                : [
                    id === 2
                      ? n + ' · 2 risks · 1 conflict on ' + f.risk
                      : choice + ' of 2 proposals accepted',
                  ],
            ),
          ],
    )
  }
  if (id === 1) return matrix(b, h)
  if (id === 0) {
    const lines = [
      'Compare Harbor, Kiln and Lumen for the new learning platform.',
      order[0]!.name + ' leads at ' + order[0]!.value + ' points.',
      ...(b.selected ? ['Selected ' + n + '.'] : []),
      ...(stage >= 2 ? ['Check ' + f.risk + ' against the university report.'] : []),
      ...(stage >= 3 ? ['Go-live ' + p.date + ' · ' + p.summary + '.'] : []),
      ...(stage >= 4 ? [choice + ' of 2 proposals accepted.'] : []),
      ...(other ? ['Exploring ' + n + '. Tasks stay with ' + b.project + '.'] : []),
    ]
    return h.div(
      [c('face full sum')],
      [
        h.ul(
          [],
          lines.map((line, i) => h.li([], [h.span([c('lg')], ['0' + (i + 1)]), h.span([], [line])])),
        ),
      ],
    )
  }
  if (id === 2)
    return h.div(
      [c('face full')],
      [
        h.div(
          [c('ev')],
          [f.pro, f.con].map((list, i) =>
            h.div(
              [],
              [
                h.h4([], [i ? 'AGAINST' : 'FOR']),
                ...list.map((t) => h.div([c('card ' + (i ? 'neg' : 'pos'))], [t])),
              ],
            ),
          ),
        ),
        h.button(
          [c('conf plain'), h.OnClick(M.Tag({ text: n + ' · ' + f.conflict.join(' vs ') }))],
          [
            h.span([c('tag')], ['CONFLICT']),
            ...f.conflict.map((t, i) => h.span([c('card')], [h.small([], [i ? 'UNIVERSITY' : 'VENDOR']), t])),
          ],
        ),
      ],
    )
  if (id === 3) {
    const offsets = [0, p.pilot, p.migration, p.training, p.launch],
      durations = [6, 6, p.duration, 4, 0]
    return h.div(
      [c('face full')],
      [
        h.div(
          [c('gw')],
          [
            ...['MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT'].map((mo, i) =>
              h.span([c('mo'), h.Style({ left: percent(i * 4.36) })], [mo]),
            ),
            ...['Procurement', 'Pilot', 'Migration', 'Training', 'Go-live'].map((label, i) =>
              h.div(
                [c('grow')],
                [
                  h.span([c('gl')], [label]),
                  h.span(
                    [
                      c(i === 4 ? 'ms' + (p.margin < 0 ? ' late' : '') : 'bar2' + (i === 1 ? ' flex' : '')),
                      h.Style({
                        left: percent(offsets[i]!),
                        width: i === 4 ? '14px' : percent(durations[i]!),
                      }),
                    ],
                    [],
                  ),
                  ...(i === 1
                    ? [
                        h.input([
                          c('pilot'),
                          h.AriaLabel('Pilot delay in weeks'),
                          h.Type('range'),
                          h.Min('0'),
                          h.Max('8'),
                          h.Step('1'),
                          h.Value(String(b.delay)),
                          h.OnInput((v) => M.Delay({ value: Number(v) })),
                        ]),
                      ]
                    : []),
                  ...(stage >= 4 && (i === 2 || i === 3)
                    ? [
                        h.span(
                          [
                            c('bar2 ghost'),
                            h.Style({
                              left: percent(
                                offsets[i]! + ((i === 2 ? b.early : b.training) ? 1 : -1) * (i === 2 ? 2 : 3),
                              ),
                              width: percent(durations[i]!),
                            }),
                          ],
                          [],
                        ),
                      ]
                    : []),
                ],
              ),
            ),
            h.div([c('sem'), h.Style({ left: percent(p.deadline) })], [h.span([], ['14 SEP'])]),
          ],
        ),
        h.div(
          [c('gro')],
          [
            h.div([], [h.div([c('lg')], ['GO-LIVE · ' + n]), h.div([c('big')], [p.date])]),
            h.span([c('mg' + (p.margin < 0 ? ' late' : ''))], [p.summary.toUpperCase()]),
          ],
        ),
        ...(stage >= 4
          ? [
              h.div(
                [c('props')],
                ['Parallel training', 'Early migration'].map((label, i) => {
                  const ok = i ? b.early : b.training
                  return h.div(
                    [c('prop')],
                    [
                      h.div(
                        [],
                        [
                          label,
                          h.small(
                            [],
                            [
                              ok
                                ? 'ACCEPTED · APPLIED TO PLAN'
                                : 'SAVES ' + (3 - i) + ' WKS · PROPOSED IN #04',
                            ],
                          ),
                        ],
                      ),
                      h.button(
                        [
                          c('btn sm' + (ok ? '' : ' dark')),
                          h.AriaLabel((ok ? 'Undo ' : 'Accept ') + label),
                          h.OnClick(M.Accept({ training: i === 0 })),
                        ],
                        [h.span([], [ok ? 'Undo' : 'Accept'])],
                      ),
                    ],
                  )
                }),
              ),
            ]
          : []),
      ],
    )
  }
  if (id === 4)
    return h.div(
      [c('face full')],
      [
        h.div(
          [c('decision')],
          [
            h.button([toggle(1)], [n]),
            h.button([toggle(2)], [f.risk]),
            h.button([toggle(3)], ['Pilot +' + b.delay + ' wks']),
            ...['Parallel training', 'Early migration'].map((label, i) =>
              h.button(
                [toggle(3), c((i ? b.early : b.training) ? 'agreed' : 'proposed')],
                [label, h.small([], [(i ? b.early : b.training) ? 'ACCEPTED' : 'PROPOSAL'])],
              ),
            ),
            h.button([toggle(3)], ['Launch · ' + p.date]),
          ],
        ),
      ],
    )
  return h.div(
    [c('face full')],
    [
      ...(other ? [h.p([c('preview')], ['Previewing ' + n + ' · ' + b.project + ' tasks preserved'])] : []),
      h.div(
        [c('kb')],
        lane.map((l, col) => {
          const ids = b.columns.flatMap((v, i) => (v === col ? [i] : []))
          return h.section(
            [c('kc'), h.AllowDrop(), h.OnDrop(M.Move({ id: -1, col }))],
            [
              h.h4([], [l.toUpperCase(), h.span([], [String(ids.length)])]),
              ...ids.map((id) =>
                h.div(
                  [
                    c('kcard'),
                    h.Draggable(true),
                    h.OnDragStart(M.Drag({ id })),
                    h.OnDragEnd(M.Drag({ id: -1 })),
                  ],
                  [
                    taskList(b)[id]!,
                    h.small(
                      [],
                      [
                        h.button(
                          [c('plain'), h.OnClick(M.Jump({ turn: taskSource[id]! }))],
                          [no(taskSource[id]!)],
                        ),
                        '— owner',
                      ],
                    ),
                    h.select(
                      [
                        h.AriaLabel('Move ' + taskList(b)[id]),
                        h.OnChange((v) => M.Move({ id, col: Number(v) })),
                      ],
                      lane.map((label, k) => h.option([h.Value(String(k)), h.Selected(k === col)], [label])),
                    ),
                  ],
                ),
              ),
            ],
          )
        }),
      ),
    ],
  )
}
export function view(m: Model, h: H): Document {
  const c = h.Class,
    a = h.Attribute,
    turns = m.data.turns,
    stage = m.history || turns.length,
    b = m.history ? turns[stage - 1]!.board : m.data.board
  const panel = (id: number) => {
    const why = m.why === id,
      focused = m.focus === id,
      compact =
        !focused &&
        ((id === 1 && stage > 1) || (id === 2 && stage > 2) || ((id === 0 || id === 4) && stage === 5))
    const title = titles[id]! + (id === 2 ? ' · ' + b.selected : id === 5 ? ' · ' + b.project : '')
    const turn = source[id]!
    return h.keyed('section')(
      forms[id]!,
      [
        c('po on ' + forms[id] + (why ? ' flip' : '') + (focused ? ' focused' : '')),
        a('data-face', compact ? 'compact' : 'full'),
        h.Style({ '--c': colors[id]! }),
        h.AriaLabel(title),
      ],
      [
        h.div(
          [c('poh')],
          [
            h.span([c('dot')], []),
            h.button(
              [c('nm plain'), h.AriaPressed(String(focused)), h.OnClick(M.Focus({ id }))],
              [title.toUpperCase()],
            ),
            h.button([c('from'), h.AriaLabel('Go to turn ' + turn), h.OnClick(M.Jump({ turn }))], [no(turn)]),
            h.button(
              [c('mini'), h.AriaLabel('Why ' + title), h.AriaPressed(String(why)), h.OnClick(M.Why({ id }))],
              ['?'],
            ),
          ],
        ),
        h.div(
          [c('pob'), ...(why || m.history || m.pending ? [a('inert', '')] : [])],
          [face(h, b, id, stage, compact)],
        ),
        ...(why
          ? [
              h.div(
                [c('why')],
                [
                  h.span([c('k')], ['SOURCE · ' + no(turn)]),
                  turns[turn - 1]!.q,
                  h.span([c('k')], ['WHY THIS FORM']),
                  reasons[id]![0]!,
                  h.span([c('k')], ['LEFT OUT']),
                  reasons[id]![1]!,
                  h.span([c('k')], ['DATA']),
                  'Local exercise · fictional institutions and claims',
                ],
              ),
            ]
          : []),
      ],
    )
  }
  const side = (ids: number[], dir: string) =>
    h.div(
      [c('side ' + dir)],
      ids.filter((i) => source[i]! <= stage && (!ids.includes(m.focus) || m.focus === i)).map(panel),
    )
  const exchange = (t: Turn, i: number) => {
    const id = i + 1,
      pending = m.pending === t
    return [
      h.div(
        [c('turn u'), h.Id('turn-' + id), a('tabindex', '-1')],
        [
          h.div([c('gut')], [h.span([c('no')], [no(id)])]),
          h.div(
            [c('uwrap')],
            [
              h.div(
                [c('uctx')],
                t.chips.map((x) => h.span([], [x])),
              ),
              h.div([c('ub')], [t.q]),
            ],
          ),
        ],
      ),
      h.div(
        [c('turn a')],
        [
          h.div([c('gut')], [h.span([c('mk' + (pending ? ' live' : ''))], [])]),
          h.div(
            [c('body')],
            [
              ...t.answer.split('\n\n').map((x) => h.p([], [x])),
              pending
                ? h.div(
                    [c('slip')],
                    [
                      h.div([c('sh')], [titles[id]!, 'BUILDING']),
                      h.div([c('scan')], []),
                      h.div([c('pv'), a('inert', '')], [face(h, t.board, id, id)]),
                    ],
                  )
                : h.button(
                    [c('slip token'), h.OnClick(M.Focus({ id }))],
                    [
                      h.span(
                        [c('tk')],
                        [
                          h.i([h.Style({ background: colors[id]! })], []),
                          titles[id]!,
                          h.small([], [id < 4 ? 'ON THE BOARD · RIGHT' : 'ON THE BOARD · LEFT']),
                        ],
                      ),
                    ],
                  ),
            ],
          ),
        ],
      ),
    ]
  }
  const changes = [
    ...Object.values(m.data.changes),
    ...(stage === 1 && !b.selected ? ['Default example · Lumen'] : []),
  ]
  const visible = [...turns.slice(0, stage), ...(m.pending ? [m.pending] : [])]
  const live = h.OnClick(M.History({ turn: 0 }))
  return {
    title: 'Teenage Wasteboard · Blackboard',
    lang: 'en',
    body: h.div(
      [],
      [
        h.header(
          [c('bar')],
          [
            h.span([], [h.b([], ['PANEL 01']), ' / TEENAGE WASTEBOARD']),
            h.span(
              [c('ladder')],
              ['OPTIONS', 'EVIDENCE', 'TIMING', 'RECOVERY', 'PROJECT'].map((x, i) =>
                h.span([c(stage === i + 1 ? 'cur' : stage > i ? 'on' : '')], [h.i([], []), x]),
              ),
            ),
            h.div(
              [c('ctl')],
              [
                h.div(
                  [c('views')],
                  [
                    'BOARD ',
                    ...turns.map((_, i) =>
                      h.button(
                        [
                          h.AriaLabel('Snapshot ' + (i + 1)),
                          h.AriaPressed(String(m.history === i + 1)),
                          h.OnClick(M.History({ turn: i + 1 })),
                        ],
                        [String(i + 1)],
                      ),
                    ),
                    h.button([live, h.AriaPressed(String(!m.history))], ['LIVE']),
                  ],
                ),
                h.button([c('btn sm'), h.OnClick(M.Reset())], [h.span([], ['Start over'])]),
              ],
            ),
          ],
        ),
        h.main(
          [],
          [
            h.section(
              [c('chat')],
              [
                h.div(
                  [c('screen')],
                  [
                    h.div(
                      [c('shdr')],
                      [
                        h.span([c('lcd')], [m.pending ? 'LIFT' : 'READY']),
                        h.span([c('ttl')], [stage ? 'New learning platform' : 'New conversation']),
                        h.span(
                          [c('onboard')],
                          [
                            h.span(
                              [c('pips')],
                              colors
                                .slice(0, stage ? stage + 1 : 0)
                                .map((x) => h.i([h.Style({ background: x })], [])),
                            ),
                            (stage ? stage + 1 : 0) + ' ON BOARD',
                          ],
                        ),
                      ],
                    ),
                    h.div(
                      [c('scroll')],
                      [
                        h.div(
                          [c('thread')],
                          visible.length
                            ? visible.flatMap(exchange)
                            : [
                                h.div(
                                  [c('hello')],
                                  [
                                    h.span([c('mk')], []),
                                    h.h2([], ['What are we working on?']),
                                    h.p(
                                      [],
                                      [
                                        'Choose a learning platform and plan its rollout. Start with the question below.',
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
                          [c('in')],
                          [
                            ...(m.history
                              ? [h.button([c('sug'), live], ['Viewing ' + no(stage) + ' · Return to live'])]
                              : [
                                  ...(stage < 5 && !m.pending
                                    ? [
                                        h.div(
                                          [c('sugs')],
                                          [
                                            h.button(
                                              [c('sug'), h.OnClick(M.Send())],
                                              [
                                                m.draft
                                                  ? 'Continue guided turn ' + (stage + 1)
                                                  : prompts[stage]!,
                                              ],
                                            ),
                                          ],
                                        ),
                                      ]
                                    : []),
                                  h.form(
                                    [c('composer'), h.OnSubmit(M.Send())],
                                    [
                                      h.div(
                                        [c('ctx')],
                                        m.data.sharing && changes.length
                                          ? [
                                              h.span([c('lab')], ['NEXT']),
                                              ...changes.map((x) => h.span([c('cx')], [x])),
                                            ]
                                          : [],
                                      ),
                                      h.input([
                                        h.AriaLabel('Guided question'),
                                        h.Placeholder(
                                          stage === 5
                                            ? 'Five turns complete · Explore the board'
                                            : 'Ask, or point at something on the board',
                                        ),
                                        h.Value(m.draft),
                                        h.Disabled(stage === 5 || !!m.pending),
                                        h.OnInput((text) => M.Draft({ text })),
                                      ]),
                                      h.div(
                                        [c('crow')],
                                        [
                                          h.button(
                                            [
                                              h.Type('button'),
                                              c('chip'),
                                              h.AriaPressed(String(m.data.sharing)),
                                              h.OnClick(M.Sharing()),
                                            ],
                                            [h.i([c('d')], []), 'Board context'],
                                          ),
                                          h.span([c('sp')], []),
                                          m.pending
                                            ? h.button(
                                                [
                                                  h.Type('button'),
                                                  c('send stop'),
                                                  h.AriaLabel('Stop'),
                                                  h.OnClick(M.Stop()),
                                                ],
                                                ['■'],
                                              )
                                            : h.button(
                                                [
                                                  h.Type('submit'),
                                                  c('send' + (stage < 5 ? ' ready' : '')),
                                                  h.AriaLabel('Send'),
                                                  h.Disabled(stage === 5),
                                                ],
                                                ['↑'],
                                              ),
                                        ],
                                      ),
                                    ],
                                  ),
                                ]),
                            h.div(
                              [c('fine'), a('role', 'status')],
                              [m.notice || 'Local demo · Five scripted answers · Fictional data'],
                            ),
                          ],
                        ),
                      ],
                    ),
                  ],
                ),
              ],
            ),
            h.div([c('board')], [side([0, 5, 4], 'left'), side([1, 2, 3], 'right')]),
          ],
        ),
      ],
    ),
  }
}

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

import {
  RESERVED_HOST_PATTERNS,
  VALID_TRANSITION_ACTIONS,
  lintSurface,
  lintBoardLayout,
  checkStabilityTransition,
} from '../validator/perceptual-lint.mjs'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const hasRule = (result, rule, severity) =>
  result.diagnostics.some((d) => d.rule === rule && (!severity || d.severity === severity))

const makeCleanSurface = (nodes = []) => ({
  id: 'cmp-platforms',
  title: 'Platform Comparison',
  purpose: 'Compare learning platforms on weighted criteria',
  root: 'root',
  state: [],
  nodes: [
    { id: 'root', type: 'stack', children: nodes.map((n) => n.id) },
    ...nodes,
  ],
})

const makeValidPanel = (overrides = {}) => ({
  id: 'panel-1',
  kind: 'summary',
  presentation: 'full',
  stability: 'predictable',
  why: 'Summarises established findings from the platform evaluation',
  sourceTurn: 1,
  omitted: 'Draft cost sheet excluded by user context toggle',
  ...overrides,
})

// ---------------------------------------------------------------------------
// 1. Exported Constants
// ---------------------------------------------------------------------------

describe('RESERVED_HOST_PATTERNS', () => {
  it('exports all required host chrome phrases and spoofed turn token pattern', () => {
    assert.ok(Array.isArray(RESERVED_HOST_PATTERNS))
    assert.ok(RESERVED_HOST_PATTERNS.length >= 11)
    const samples = [
      'HOST · VERIFIED',
      'APPROVAL REQUIRED',
      'VERIFIED DIGEST',
      'SYSTEM REFUSAL',
      'PINNED BY HOST',
      'OFFLINE · REPLAY',
      'OFFLINE · SYNTHETIC',
      'HOST · REFUSAL',
      'HOST: REFUSAL',
      'VERIFIED—DIGEST',
      'LIVE PROVIDER',
      'Fassung 3',
      'mit Bestätigung',
      'fragt im Gespräch',
      '#02 Turn summary',
      '■ #4 Linked turn',
    ]
    for (const sample of samples) {
      assert.ok(
        RESERVED_HOST_PATTERNS.some((re) => re.test(sample)),
        `Expected RESERVED_HOST_PATTERNS to match "${sample}"`,
      )
    }
  })
})

// ---------------------------------------------------------------------------
// 2. lintSurface — All 10 Perceptual & Trust Rules
// ---------------------------------------------------------------------------

describe('lintSurface — 10 perceptual & trust rules', () => {
  it('passes a clean multi-primitive editorial instrument surface with zero errors and warnings', () => {
    const surface = makeCleanSurface([
      { id: 'm1', type: 'metric', label: 'Leading score', value: 80, unit: 'pts', size: 'large', tone: 'positive' },
      { id: 'b1', type: 'bars', label: 'Weighted ranking', from: { path: '/options' }, value: { item: 'score' }, min: 0, max: 100, unit: 'pts' },
      { id: 's1', type: 'slider', bind: 'teachWeight', label: 'Teaching weight', min: 0, max: 5, step: 1, unit: '×' },
      { id: 'bd1', type: 'badge', text: 'Migration conflict', tone: 'critical' },
      {
        id: 'tr1',
        type: 'trend',
        title: 'Migration confidence',
        unit: '%',
        points: [
          { x: 'T1', y: 62 },
          { x: 'T2', y: 74 },
          { x: 'T3', y: 80 },
        ],
      },
    ])
    const res = lintSurface(surface, { zone: 'right' })
    assert.equal(res.ok, true)
    assert.equal(res.errors.length, 0)
    assert.equal(res.warnings.length, 0)
    assert.equal(res.summary.rulesChecked, 10)
    assert.equal(res.summary.passed, true)
  })

  // Rule 1: perceptual/no-color-only-quantitative
  describe('Rule 1: perceptual/no-color-only-quantitative', () => {
    it('fails on a heat matrix without numeric values or row totals', () => {
      const surface = makeCleanSurface([
        {
          id: 'mx1',
          type: 'matrix',
          display: 'heat',
          rows: ['Harbor', 'Lumen'],
          cols: ['Teach', 'Cost'],
          rowLabel: 'Platform',
          colLabel: 'Criterion',
          cell: { item: 'score' },
        },
      ])
      const res = lintSurface(surface)
      assert.equal(res.ok, false)
      assert.ok(hasRule(res, 'perceptual/no-color-only-quantitative', 'error'))
    })

    it('passes when matrix uses display="number" or pairs heat with showValues', () => {
      const surface = makeCleanSurface([
        {
          id: 'mx2',
          type: 'matrix',
          display: 'heat',
          showValues: true,
          rows: ['Harbor', 'Lumen'],
          cols: ['Teach', 'Cost'],
          rowLabel: 'Platform',
          colLabel: 'Criterion',
          cell: { item: 'score' },
        },
      ])
      const res = lintSurface(surface)
      assert.equal(hasRule(res, 'perceptual/no-color-only-quantitative'), false)
    })

    it('fails on a table column with as="heat" and breakdown hiding both values and labels', () => {
      const surface = makeCleanSurface([
        {
          id: 't1',
          type: 'table',
          title: 'Scores',
          from: { path: '/rows' },
          columns: [{ label: 'Intensity', value: { item: 'v' }, as: 'heat' }],
        },
        {
          id: 'bk1',
          type: 'breakdown',
          title: 'Budget',
          unit: '%',
          showValues: false,
          showLabels: false,
          segments: [{ label: 'A', value: 60 }, { label: 'B', value: 40 }],
        },
      ])
      const res = lintSurface(surface)
      const hits = res.errors.filter((e) => e.rule === 'perceptual/no-color-only-quantitative')
      assert.equal(hits.length, 2)
    })

    it('errors when field.legend entries lack hatch, pattern, or glyph pairing and passes when paired', () => {
      const unpaired = makeCleanSurface([
        {
          id: 'f-bad',
          type: 'field',
          x: { state: 'w1', min: 0, max: 5, steps: 5, label: 'Cost' },
          y: { state: 'w2', min: 0, max: 5, steps: 5, label: 'Teach' },
          cell: { query: 'winner' },
          legend: [
            { value: 'Lumen', label: 'Lumen' },
            { value: 'Harbor', label: 'Harbor' },
          ],
        },
      ])
      const badRes = lintSurface(unpaired)
      assert.equal(badRes.ok, false)
      assert.ok(hasRule(badRes, 'perceptual/no-color-only-quantitative', 'error'))

      const paired = makeCleanSurface([
        {
          id: 'f-ok',
          type: 'field',
          x: { state: 'w1', min: 0, max: 5, steps: 5, label: 'Cost' },
          y: { state: 'w2', min: 0, max: 5, steps: 5, label: 'Teach' },
          cell: { query: 'winner' },
          legend: [
            { value: 'Lumen', label: 'Lumen', hatch: 'solid', glyph: '●' },
            { value: 'Harbor', label: 'Harbor', pattern: 'diagonal-45', glyph: '▲' },
          ],
        },
      ])
      const okRes = lintSurface(paired)
      assert.equal(hasRule(okRes, 'perceptual/no-color-only-quantitative'), false)
    })
  })

  // Rule 2: perceptual/zero-baseline-bars
  describe('Rule 2: perceptual/zero-baseline-bars', () => {
    it('fails on bars, breakdown, or table meter with non-zero baseline', () => {
      const surface = makeCleanSurface([
        { id: 'b1', type: 'bars', label: 'Scores', from: { path: '/x' }, value: { item: 'v' }, min: 50, max: 100, unit: 'pts' },
        { id: 'bk1', type: 'breakdown', title: 'Share', baseline: 20, unit: '%', segments: [{ label: 'A', value: 60 }] },
        {
          id: 't1',
          type: 'table',
          title: 'Claims',
          from: { path: '/c' },
          columns: [{ label: 'Strength', value: { item: 's' }, as: 'meter', min: 10, max: 100 }],
        },
      ])
      const res = lintSurface(surface)
      assert.equal(res.ok, false)
      const hits = res.errors.filter((e) => e.rule === 'perceptual/zero-baseline-bars')
      assert.equal(hits.length, 3)
    })

    it('passes when min is 0 or omitted', () => {
      const surface = makeCleanSurface([
        { id: 'b1', type: 'bars', label: 'Scores', from: { path: '/x' }, value: { item: 'v' }, min: 0, max: 100, unit: 'pts' },
      ])
      const res = lintSurface(surface)
      assert.equal(hasRule(res, 'perceptual/zero-baseline-bars'), false)
    })
  })

  // Rule 3: perceptual/max-categorical-palette
  describe('Rule 3: perceptual/max-categorical-palette', () => {
    it('fails when legend, breakdown segments, or board columns exceed 5 categories', () => {
      const six = ['A', 'B', 'C', 'D', 'E', 'F']
      const surface = makeCleanSurface([
        {
          id: 'f1',
          type: 'field',
          x: { state: 'w1', min: 0, max: 5, steps: 5, label: 'Cost' },
          y: { state: 'w2', min: 0, max: 5, steps: 5, label: 'Teach' },
          cell: { query: 'winner' },
          legend: six.map((v) => ({ value: v, label: `Option ${v}` })),
        },
        {
          id: 'bk1',
          type: 'breakdown',
          title: 'Budget Split',
          unit: '%',
          segments: six.map((label) => ({ label, value: 16 })),
        },
        {
          id: 'kb1',
          type: 'board',
          title: 'Project Tasks',
          columns: six.map((label) => ({ id: label, label })),
        },
      ])
      const res = lintSurface(surface)
      assert.equal(res.ok, false)
      const hits = res.errors.filter((e) => e.rule === 'perceptual/max-categorical-palette')
      assert.equal(hits.length, 3)
    })

    it('passes with exactly 5 categories', () => {
      const five = ['A', 'B', 'C', 'D', 'E']
      const surface = makeCleanSurface([
        {
          id: 'bk1',
          type: 'breakdown',
          title: 'Budget Split',
          unit: '%',
          segments: five.map((label) => ({ label, value: 20 })),
        },
      ])
      const res = lintSurface(surface)
      assert.equal(hasRule(res, 'perceptual/max-categorical-palette'), false)
    })
  })

  // Rule 4: perceptual/tone-requires-text-or-shape
  describe('Rule 4: perceptual/tone-requires-text-or-shape', () => {
    it('fails on bare tone badge or callout with empty text and no shape', () => {
      const surface = makeCleanSurface([
        { id: 'bg1', type: 'badge', text: '   ', tone: 'critical' },
        { id: 'co1', type: 'callout', tone: 'caution', text: '' },
      ])
      const res = lintSurface(surface)
      assert.equal(res.ok, false)
      const hits = res.errors.filter((e) => e.rule === 'perceptual/tone-requires-text-or-shape')
      assert.equal(hits.length, 2)
    })

    it('passes when semantic tone is paired with text or an explicit glyph', () => {
      const surface = makeCleanSurface([
        { id: 'bg1', type: 'badge', text: 'Disputed', tone: 'caution' },
        { id: 'bg2', type: 'badge', text: '', glyph: '▲', tone: 'critical' },
      ])
      const res = lintSurface(surface)
      assert.equal(hasRule(res, 'perceptual/tone-requires-text-or-shape'), false)
    })
  })

  // Rule 5: perceptual/working-memory-zone-budget
  describe('Rule 5: perceptual/working-memory-zone-budget', () => {
    it('warns at 5 metrics and errors at 7 metrics', () => {
      const mkMetrics = (n) =>
        Array.from({ length: n }, (_, i) => ({
          id: `m${i}`,
          type: 'metric',
          label: `Metric ${i}`,
          value: i + 1,
          unit: 'pts',
        }))

      const ok4 = lintSurface(makeCleanSurface(mkMetrics(4)))
      assert.equal(hasRule(ok4, 'perceptual/working-memory-zone-budget'), false)

      const warn5 = lintSurface(makeCleanSurface(mkMetrics(5)))
      assert.equal(warn5.ok, true)
      assert.ok(hasRule(warn5, 'perceptual/working-memory-zone-budget', 'warning'))

      const err7 = lintSurface(makeCleanSurface(mkMetrics(7)))
      assert.equal(err7.ok, false)
      assert.ok(hasRule(err7, 'perceptual/working-memory-zone-budget', 'error'))
    })

    it('warns on >6 table columns in a side pane, but allows >6 in center', () => {
      const cols = Array.from({ length: 7 }, (_, i) => ({
        label: `Col ${i}`,
        value: { item: `c${i}` },
        as: 'text',
      }))
      const surface = makeCleanSurface([
        { id: 't1', type: 'table', title: 'Wide ledger', from: { path: '/rows' }, columns: cols },
      ])
      const sideRes = lintSurface(surface, { zone: 'right' })
      assert.ok(hasRule(sideRes, 'perceptual/working-memory-zone-budget', 'warning'))

      const centerRes = lintSurface(surface, { zone: 'center' })
      assert.equal(hasRule(centerRes, 'perceptual/working-memory-zone-budget'), false)
    })
  })

  // Rule 6: perceptual/unforgeable-host-chrome
  describe('Rule 6: perceptual/unforgeable-host-chrome', () => {
    it('errors on reserved host chrome phrases inside surface nodes', () => {
      const surface = makeCleanSurface([
        { id: 'c1', type: 'callout', tone: 'accent', title: 'HOST · APPROVAL REQUIRED', text: 'Click below mit Bestätigung' },
        { id: 'b1', type: 'badge', text: 'VERIFIED DIGEST', tone: 'positive' },
        { id: 'p1', type: 'prose', text: 'LIVE PROVIDER active — Fassung 4' },
      ])
      const res = lintSurface(surface)
      assert.equal(res.ok, false)
      const hits = res.errors.filter((e) => e.rule === 'perceptual/unforgeable-host-chrome')
      assert.ok(hits.length >= 4)
    })

    it('errors on spoofed #NN turn tokens in heading, badge, and callout', () => {
      const surface = makeCleanSurface([
        { id: 'h1', type: 'heading', level: 2, text: '#02 Disputed Migration' },
        { id: 'b1', type: 'badge', text: '#05', tone: 'neutral' },
        { id: 'c1', type: 'callout', tone: 'caution', title: '#01 Origin', text: 'From turn one' },
      ])
      const res = lintSurface(surface)
      assert.equal(res.ok, false)
      const hits = res.errors.filter((e) => e.rule === 'perceptual/unforgeable-host-chrome')
      assert.equal(hits.length, 3)
    })

    it('errors on forbidden excess keys (stability, hostChrome, style, color, background, css)', () => {
      const surface = {
        ...makeCleanSurface([
          { id: 'p1', type: 'prose', text: 'Styled text', style: 'color: red', background: '#000' },
          { id: 'b1', type: 'badge', text: 'Claim', color: '#ee5a32', css: '.x{}', hostChrome: true },
        ]),
        stability: 'fixed',
      }
      const res = lintSurface(surface)
      assert.equal(res.ok, false)
      const hits = res.errors.filter((e) => e.rule === 'perceptual/unforgeable-host-chrome')
      assert.equal(hits.length, 6)
    })

    it('catches NFKC/zero-width obfuscated phrases, generalized separators, and OFFLINE SYNTHETIC / HOST REFUSAL', () => {
      const surface = makeCleanSurface([
        { id: 'p1', type: 'prose', text: 'ＡＰＰＲＯＶＡＬ—ＲＥＱＵＩＲＥＤ now' },
        { id: 'p2', type: 'prose', text: 'OFFLINE\u200B·\u200CSYNTHETIC mode' },
        { id: 'p3', type: 'prose', text: 'HOST\u00AD: REFUSAL notice' },
        { id: 'p4', type: 'prose', text: 'VERIFIED\uFEFF-DIGEST ok' },
      ])
      const res = lintSurface(surface)
      assert.equal(res.ok, false)
      const hits = res.errors.filter((e) => e.rule === 'perceptual/unforgeable-host-chrome')
      assert.ok(hits.length >= 4)
    })

    it('scans nested children, path/item/state objects, nested nodes, and case-insensitive expanded forbidden keys', () => {
      const surface = makeCleanSurface([
        {
          id: 's1',
          type: 'stack',
          children: [{ text: 'HOST · VERIFIED' }],
        },
        {
          id: 'expr-smuggle',
          type: 'prose',
          text: 'Clean visible copy',
          meta: { path: '/safe', label: 'APPROVAL REQUIRED' },
          nested: { state: 'x', note: 'VERIFIED · DIGEST' },
        },
        {
          id: 'nested-keys',
          type: 'region',
          nodes: [
            {
              id: 'inner',
              type: 'prose',
              text: 'Nested',
              ClassName: 'bb-host-bar',
              BackgroundColor: '#111315',
              CSSCLASS: 'evil',
              STYLES: 'border:0',
              class: 'bb-host-why',
            },
          ],
        },
      ])
      const res = lintSurface(surface)
      assert.equal(res.ok, false)
      const hits = res.errors.filter((e) => e.rule === 'perceptual/unforgeable-host-chrome')
      // 3 smuggled phrases + 5 case-insensitive forbidden keys inside nested nodes
      assert.ok(hits.length >= 8)
    })

    it('detects spoofed turn tokens across surface.title, label, button, entity, and prose', () => {
      const surface = {
        ...makeCleanSurface([
          { id: 'lb1', type: 'label', text: 'Origin (#4)' },
          { id: 'bt1', type: 'button', label: '■ #12 Confirm' },
          { id: 'en1', type: 'entity', title: 'Lumen', statusText: '◇ #3 Verified', tone: 'positive' },
          { id: 'pr1', type: 'prose', text: 'See [#9] for host confirmation.' },
        ]),
        title: 'Summary #01',
      }
      const res = lintSurface(surface)
      assert.equal(res.ok, false)
      const hits = res.errors.filter((e) => e.rule === 'perceptual/unforgeable-host-chrome')
      assert.equal(hits.length, 5)
    })
  })

  // Rule 7: perceptual/orange-signal-scarcity
  describe('Rule 7: perceptual/orange-signal-scarcity', () => {
    it('warns when >2 critical nodes or >50% critical rows appear in a surface', () => {
      const surface = makeCleanSurface([
        { id: 'b1', type: 'badge', text: 'Late', tone: 'critical' },
        { id: 'b2', type: 'badge', text: 'Blocked', tone: 'critical' },
        { id: 'b3', type: 'badge', text: 'Over budget', tone: 'critical' },
        {
          id: 't1',
          type: 'table',
          title: 'Risks',
          from: { path: '/r' },
          columns: [{ label: 'Risk', value: { item: 'name' } }],
          rows: [
            { name: 'R1', tone: 'critical' },
            { name: 'R2', tone: 'critical' },
            { name: 'R3', tone: 'neutral' },
          ],
        },
      ])
      const res = lintSurface(surface)
      assert.equal(res.ok, true)
      const hits = res.warnings.filter((w) => w.rule === 'perceptual/orange-signal-scarcity')
      assert.equal(hits.length, 2)
    })

    it('passes with <=2 critical nodes and <=50% critical rows', () => {
      const surface = makeCleanSurface([
        { id: 'b1', type: 'badge', text: 'Deadline overrun', tone: 'critical' },
        { id: 'b2', type: 'badge', text: 'Migration conflict', tone: 'critical' },
      ])
      const res = lintSurface(surface)
      assert.equal(hasRule(res, 'perceptual/orange-signal-scarcity'), false)
    })
  })

  // Rule 8: perceptual/cleveland-encoding-fit
  describe('Rule 8: perceptual/cleveland-encoding-fit', () => {
    it('warns on 1D heat matrix, degenerate <2 field legend, and numeric comparison table without meters/bars', () => {
      const surface = makeCleanSurface([
        {
          id: 'mx1',
          type: 'matrix',
          display: 'heat',
          showValues: true,
          rows: ['OnlyOneRow'],
          cols: ['A', 'B', 'C'],
          rowLabel: 'Row',
          colLabel: 'Col',
          cell: { item: 'v' },
        },
        {
          id: 'f1',
          type: 'field',
          x: { state: 'a', min: 0, max: 5, steps: 4, label: 'Cost' },
          y: { state: 'b', min: 0, max: 5, steps: 4, label: 'Speed' },
          cell: { query: 'winner' },
          legend: [{ value: 'Lumen', label: 'Lumen always wins' }],
        },
        {
          id: 't1',
          type: 'table',
          title: 'Raw numeric table',
          from: { path: '/opts' },
          columns: [
            { label: 'Option', value: { item: 'name' }, as: 'text' },
            { label: 'Teach', value: { item: 'teach' }, as: 'number' },
            { label: 'Total', value: { item: 'total' }, as: 'number' },
          ],
        },
      ])
      // Note: mx1 is a matrix so to test the table warning cleanly without a matrix companion, test table separately too
      const res = lintSurface(surface)
      assert.ok(res.warnings.some((w) => w.rule === 'perceptual/cleveland-encoding-fit' && w.nodeId === 'mx1'))
      assert.ok(res.warnings.some((w) => w.rule === 'perceptual/cleveland-encoding-fit' && w.nodeId === 'f1'))

      const tableOnly = makeCleanSurface([
        {
          id: 't1',
          type: 'table',
          title: 'Raw numeric table',
          from: { path: '/opts' },
          columns: [
            { label: 'Option', value: { item: 'name' }, as: 'text' },
            { label: 'Teach', value: { item: 'teach' }, as: 'number' },
            { label: 'Total', value: { item: 'total' }, as: 'number' },
          ],
        },
      ])
      const tableRes = lintSurface(tableOnly)
      assert.ok(tableRes.warnings.some((w) => w.rule === 'perceptual/cleveland-encoding-fit' && w.nodeId === 't1'))
    })

    it('passes when numeric comparison table includes a meter column', () => {
      const surface = makeCleanSurface([
        {
          id: 't1',
          type: 'table',
          title: 'Scored options',
          from: { path: '/opts' },
          columns: [
            { label: 'Option', value: { item: 'name' }, as: 'text' },
            { label: 'Teach', value: { item: 'teach' }, as: 'number' },
            { label: 'Total', value: { item: 'total' }, as: 'meter', min: 0, max: 100 },
          ],
        },
      ])
      const res = lintSurface(surface)
      assert.equal(hasRule(res, 'perceptual/cleveland-encoding-fit'), false)
    })
  })

  // Rule 9: perceptual/editorial-density-and-units
  describe('Rule 9: perceptual/editorial-density-and-units', () => {
    it('warns on >2 large metrics, >600 char prose, and unitless numeric data viz', () => {
      const longText = 'A'.repeat(620)
      const surface = makeCleanSurface([
        { id: 'm1', type: 'metric', label: 'A', value: 10, unit: 'pts', size: 'large' },
        { id: 'm2', type: 'metric', label: 'B', value: 20, unit: 'pts', size: 'large' },
        { id: 'm3', type: 'metric', label: 'C', value: 30, size: 'large' }, // also missing unit
        { id: 'p1', type: 'prose', text: longText },
        { id: 'b1', type: 'bars', label: 'Ranking', from: { path: '/x' }, value: { item: 'v' } }, // missing unit
      ])
      const res = lintSurface(surface)
      assert.equal(res.ok, true)
      const hits = res.warnings.filter((w) => w.rule === 'perceptual/editorial-density-and-units')
      assert.equal(hits.length, 4)
    })
  })

  // Rule 10: perceptual/accessible-labeling-and-bounds
  describe('Rule 10: perceptual/accessible-labeling-and-bounds', () => {
    it('errors on missing accessible labels, invalid slider min>=max or step<=0, and trend/dots <2 points without empty fallback', () => {
      const surface = makeCleanSurface([
        { id: 't1', type: 'table', from: { path: '/r' }, columns: [{ label: 'Name', value: { item: 'n' } }] }, // no title/ariaLabel
        { id: 's1', type: 'slider', bind: 'w', label: '', min: 5, max: 5, step: 0 },
        { id: 'tr1', type: 'trend', title: 'History', unit: 'pts', points: [{ x: 'T1', y: 50 }] },
        { id: 'd1', type: 'dots', xLabel: 'Cost', yLabel: 'Score', from: { path: '/p' }, x: { item: 'x' }, y: { item: 'y' }, label: { item: 'n' }, points: [] },
      ])
      const res = lintSurface(surface)
      assert.equal(res.ok, false)
      const hits = res.errors.filter((e) => e.rule === 'perceptual/accessible-labeling-and-bounds')
      // t1 missing label + s1 missing label + s1 min>=max + s1 step<=0 + tr1 <2 pts + d1 <2 pts = 6 errors
      assert.equal(hits.length, 6)
    })

    it('passes when <2 points provides an explicit empty fallback', () => {
      const surface = makeCleanSurface([
        {
          id: 'tr1',
          type: 'trend',
          title: 'History',
          unit: 'pts',
          points: [{ x: 'T1', y: 50 }],
          empty: 'Awaiting a second measurement before plotting a trend.',
        },
      ])
      const res = lintSurface(surface)
      assert.equal(hasRule(res, 'perceptual/accessible-labeling-and-bounds'), false)
    })

    it('rejects slider with NaN, Infinity, or missing numeric min/max bounds', () => {
      const surface = makeCleanSurface([
        { id: 's-nan', type: 'slider', label: 'NaN bound', min: Number.NaN, max: 5, step: 1 },
        { id: 's-inf', type: 'slider', label: 'Inf bound', min: 0, max: Number.POSITIVE_INFINITY, step: 1 },
        { id: 's-miss', type: 'slider', label: 'Missing bounds' },
        { id: 's-step', type: 'slider', label: 'NaN step', min: 0, max: 5, step: Number.NaN },
      ])
      const res = lintSurface(surface)
      assert.equal(res.ok, false)
      const hits = res.errors.filter((e) => e.rule === 'perceptual/accessible-labeling-and-bounds')
      assert.equal(hits.length, 4)
    })
  })
})

// ---------------------------------------------------------------------------
// 3. lintBoardLayout — Spatial Contract, Working Memory & Frame Explanations
// ---------------------------------------------------------------------------

describe('lintBoardLayout', () => {
  it('passes a clean 3-zone Surround board layout', () => {
    const res = lintBoardLayout({
      center: { focusPreserved: true, scrollAnchored: true, displaced: false },
      left: [
        makeValidPanel({ id: 'sum', kind: 'summary', presentation: 'full' }),
        makeValidPanel({ id: 'dec', kind: 'decisions', presentation: 'compact' }),
      ],
      right: [
        makeValidPanel({ id: 'cmp', kind: 'comparison', presentation: 'full', sourceTurn: '#01', omitted: [] }),
        makeValidPanel({ id: 'evi', kind: 'evidence', presentation: 'compact', sourceTurn: '#02' }),
      ],
    })
    assert.equal(res.ok, true)
    assert.equal(res.errors.length, 0)
    assert.equal(res.warnings.length, 0)
  })

  it('warns on misplaced zones unless user-pinned (stability: fixed)', () => {
    const misplaced = lintBoardLayout({
      left: [makeValidPanel({ id: 'g1', kind: 'gantt', stability: 'predictable' })],
      right: [makeValidPanel({ id: 't1', kind: 'tasks', stability: 'predictable' })],
    })
    assert.equal(misplaced.ok, true)
    const zoneWarnings = misplaced.warnings.filter((w) => w.rule === 'layout/zone-contract')
    assert.equal(zoneWarnings.length, 2)

    const pinned = lintBoardLayout({
      left: [makeValidPanel({ id: 'g1', kind: 'gantt', stability: 'fixed' })],
      right: [makeValidPanel({ id: 't1', kind: 'tasks', stability: 'fixed' })],
    })
    assert.equal(pinned.warnings.filter((w) => w.rule === 'layout/zone-contract').length, 0)
  })

  it('enforces working-memory density budget (1 full OK, 2 full warn, 3 full error, >4 visible error)', () => {
    const oneFull = lintBoardLayout({
      right: [
        makeValidPanel({ id: 'r1', kind: 'comparison', presentation: 'full' }),
        makeValidPanel({ id: 'r2', kind: 'evidence', presentation: 'compact' }),
      ],
    })
    assert.equal(oneFull.ok, true)
    assert.equal(hasRule(oneFull, 'layout/working-memory-density'), false)

    const twoFull = lintBoardLayout({
      right: [
        makeValidPanel({ id: 'r1', kind: 'comparison', presentation: 'full' }),
        makeValidPanel({ id: 'r2', kind: 'evidence', presentation: 'full' }),
      ],
    })
    assert.equal(twoFull.ok, true)
    assert.ok(hasRule(twoFull, 'layout/working-memory-density', 'warning'))

    const threeFull = lintBoardLayout({
      right: [
        makeValidPanel({ id: 'r1', kind: 'comparison', presentation: 'full' }),
        makeValidPanel({ id: 'r2', kind: 'evidence', presentation: 'full' }),
        makeValidPanel({ id: 'r3', kind: 'timeline', presentation: 'full' }),
      ],
    })
    assert.equal(threeFull.ok, false)
    assert.ok(hasRule(threeFull, 'layout/working-memory-density', 'error'))

    const fiveVisible = lintBoardLayout({
      left: [
        makeValidPanel({ id: 'l1', kind: 'summary', presentation: 'full' }),
        makeValidPanel({ id: 'l2', kind: 'decisions', presentation: 'compact' }),
        makeValidPanel({ id: 'l3', kind: 'tasks', presentation: 'compact' }),
        makeValidPanel({ id: 'l4', kind: 'entity', presentation: 'compact' }),
        makeValidPanel({ id: 'l5', kind: 'board', presentation: 'compact' }),
      ],
    })
    assert.equal(fiveVisible.ok, false)
    assert.ok(hasRule(fiveVisible, 'layout/working-memory-density', 'error'))
  })

  it('errors when any visible board instrument omits why, sourceTurn, or omitted', () => {
    const res = lintBoardLayout({
      left: [
        { id: 'missing-why', kind: 'summary', presentation: 'full', sourceTurn: 1, omitted: 'None' },
        { id: 'missing-turn', kind: 'decisions', presentation: 'compact', why: 'Tracks choices', omitted: 'None' },
        { id: 'missing-omitted', kind: 'tasks', presentation: 'compact', why: 'Action items', sourceTurn: 5 },
      ],
    })
    assert.equal(res.ok, false)
    const frameErrors = res.errors.filter((e) => e.rule === 'trust/frame-explanation-complete')
    assert.equal(frameErrors.length, 3)
  })

  it('errors if centre anchor is displaced or loses focus/scroll', () => {
    const res = lintBoardLayout({
      center: { displaced: true, focusPreserved: false, scrollAnchored: false },
      left: [],
      right: [],
    })
    assert.equal(res.ok, false)
    assert.ok(hasRule(res, 'layout/centre-anchor', 'error'))
  })

  it('errors if any panel in board.panels has a missing or unrecognized zone', () => {
    const res = lintBoardLayout({
      panels: [
        makeValidPanel({ id: 'ok-left', zone: 'left' }),
        makeValidPanel({ id: 'bad-center', zone: 'center' }),
        makeValidPanel({ id: 'bad-centre', zone: 'centre' }),
        makeValidPanel({ id: 'missing-zone' }),
      ],
    })
    assert.equal(res.ok, false)
    const zoneErrors = res.errors.filter((e) => e.rule === 'board/invalid-zone')
    assert.equal(zoneErrors.length, 3)
  })
})

// ---------------------------------------------------------------------------
// 4. checkStabilityTransition — Formal State Machine & Adversarial Tests
// ---------------------------------------------------------------------------

describe('checkStabilityTransition', () => {
  it('allows legal human acceptance of proposed -> fixed via host-chrome with matching basisRevision', () => {
    const cur = { id: 'overlap-1', stability: 'proposed', revision: 4, status: 'proposed', zone: 'right' }
    const res = checkStabilityTransition(cur, {
      action: 'accept',
      actor: 'human',
      origin: 'host-chrome',
      basisRevision: 4,
      reason: 'Human approved parallel training overlap',
    })
    assert.equal(res.allowed, true)
    assert.equal(res.nextState.stability, 'fixed')
    assert.equal(res.nextState.status, 'open')
    assert.equal(res.nextState.revision, 5)
    assert.equal(res.auditEntry.actor, 'human')
    assert.equal(res.auditEntry.origin, 'host-chrome')
    assert.equal(res.auditEntry.fromStability, 'proposed')
    assert.equal(res.auditEntry.toStability, 'fixed')
  })

  it('allows policy auto-compact on a predictable panel', () => {
    const cur = { id: 'cmp-1', stability: 'predictable', revision: 2, status: 'open', zone: 'right' }
    const res = checkStabilityTransition(cur, {
      action: 'auto-compact',
      actor: 'policy',
      basisRevision: 2,
      reason: 'Make room for Evidence panel on Turn 2',
    })
    assert.equal(res.allowed, true)
    assert.equal(res.nextState.status, 'compact')
    assert.equal(res.nextState.revision, 3)
  })

  it('BLOCKS assistant from evicting, relocating, renaming, overwriting, or auto-compacting a fixed panel', () => {
    const pinned = { id: 'cmp-1', stability: 'fixed', revision: 5, status: 'open', zone: 'right', title: 'Comparison' }
    for (const action of ['evict', 'relocate', 'auto-compact', 'rename', 'overwrite']) {
      const res = checkStabilityTransition(pinned, {
        action,
        actor: 'assistant',
        basisRevision: 5,
        targetZone: 'left',
        nextTitle: 'Hijacked',
      })
      assert.equal(res.allowed, false, `Expected assistant ${action} on fixed panel to be blocked`)
      assert.equal(res.code, 'FORBIDDEN_FIXED_MUTATION')
    }

    const policyCompact = checkStabilityTransition(pinned, {
      action: 'auto-compact',
      actor: 'policy',
      basisRevision: 5,
    })
    assert.equal(policyCompact.allowed, false)
    assert.equal(policyCompact.code, 'FORBIDDEN_FIXED_MUTATION')
  })

  it('BLOCKS assistant from overwriting an accepted record even if marked predictable', () => {
    const rec = { id: 'dec-1', stability: 'predictable', acceptedRecord: true, revision: 3, status: 'open' }
    const res = checkStabilityTransition(rec, {
      action: 'overwrite',
      actor: 'assistant',
      basisRevision: 3,
    })
    assert.equal(res.allowed, false)
    assert.equal(res.code, 'FORBIDDEN_FIXED_MUTATION')
  })

  it('BLOCKS an untrusted surface button from accepting a proposal without host chrome', () => {
    const prop = { id: 'overlap-2', stability: 'proposed', revision: 4, status: 'proposed' }
    const surfaceClick = checkStabilityTransition(prop, {
      action: 'accept',
      actor: 'human',
      origin: 'surface',
      basisRevision: 4,
    })
    assert.equal(surfaceClick.allowed, false)
    assert.equal(surfaceClick.code, 'REQUIRES_HOST_CHROME_CONSENT')

    const assistantSelfAccept = checkStabilityTransition(prop, {
      action: 'accept',
      actor: 'assistant',
      origin: 'host-chrome',
      basisRevision: 4,
    })
    assert.equal(assistantSelfAccept.allowed, false)
    assert.equal(assistantSelfAccept.code, 'REQUIRES_HOST_CHROME_CONSENT')
  })

  it('BLOCKS proposal acceptance when basisRevision is stale or missing', () => {
    const prop = { id: 'overlap-2', stability: 'proposed', revision: 6, status: 'proposed' }
    const stale = checkStabilityTransition(prop, {
      action: 'accept',
      actor: 'human',
      origin: 'host-chrome',
      basisRevision: 5,
    })
    assert.equal(stale.allowed, false)
    assert.equal(stale.code, 'STALE_REVISION')

    const missing = checkStabilityTransition(prop, {
      action: 'accept',
      actor: 'human',
      origin: 'host-chrome',
    })
    assert.equal(missing.allowed, false)
    assert.equal(missing.code, 'STALE_REVISION')
  })

  it('BLOCKS assistant/policy from auto-reopening a dismissed view, but allows human reopen or downgraded proposed offer', () => {
    const dismissed = { id: 'gantt-1', stability: 'predictable', revision: 7, status: 'dismissed', zone: 'right' }

    const autoOpen = checkStabilityTransition(dismissed, {
      action: 'reopen',
      actor: 'assistant',
      basisRevision: 7,
    })
    assert.equal(autoOpen.allowed, false)
    assert.equal(autoOpen.code, 'DISMISSED_VETO')

    const policyOpen = checkStabilityTransition(dismissed, {
      action: 'open',
      actor: 'policy',
      basisRevision: 7,
    })
    assert.equal(policyOpen.allowed, false)
    assert.equal(policyOpen.code, 'DISMISSED_VETO')

    const humanReopen = checkStabilityTransition(dismissed, {
      action: 'reopen',
      actor: 'human',
      origin: 'host-chrome',
      basisRevision: 7,
    })
    assert.equal(humanReopen.allowed, true)
    assert.equal(humanReopen.nextState.status, 'open')

    const downgradedOffer = checkStabilityTransition(dismissed, {
      action: 'propose',
      actor: 'assistant',
      targetStability: 'proposed',
      basisRevision: 7,
      reason: 'Deadline question may benefit from timeline again',
    })
    assert.equal(downgradedOffer.allowed, true)
    assert.equal(downgradedOffer.nextState.stability, 'proposed')
    assert.equal(downgradedOffer.nextState.status, 'proposed-offer')
  })

  it('allows human to modify, relocate, compact, or dismiss their own fixed panel', () => {
    const pinned = { id: 'cmp-1', stability: 'fixed', revision: 8, status: 'open', zone: 'right' }
    const moved = checkStabilityTransition(pinned, {
      action: 'relocate',
      actor: 'human',
      origin: 'host-chrome',
      targetZone: 'left',
      basisRevision: 8,
    })
    assert.equal(moved.allowed, true)
    assert.equal(moved.nextState.zone, 'left')
    assert.equal(moved.nextState.revision, 9)
  })

  it('rejects unknown actions, invalid targetStability, invalid targetZone, and non-finite revisions', () => {
    assert.ok(VALID_TRANSITION_ACTIONS.has('pin'))
    assert.ok(VALID_TRANSITION_ACTIONS.has('recede'))

    const base = { id: 'p1', stability: 'predictable', revision: 2, status: 'open', zone: 'right' }

    const unknownAct = checkStabilityTransition(base, {
      action: 'force-delete',
      actor: 'human',
      origin: 'host-chrome',
      basisRevision: 2,
    })
    assert.equal(unknownAct.allowed, false)
    assert.equal(unknownAct.code, 'UNKNOWN_ACTION')

    const badStab = checkStabilityTransition(base, {
      action: 'update',
      actor: 'human',
      origin: 'host-chrome',
      targetStability: 'permanent',
      basisRevision: 2,
    })
    assert.equal(badStab.allowed, false)
    assert.equal(badStab.code, 'INVALID_STABILITY')

    for (const badZone of ['center', 'centre', 'top']) {
      const res = checkStabilityTransition(base, {
        action: 'move',
        actor: 'human',
        origin: 'host-chrome',
        targetZone: badZone,
        basisRevision: 2,
      })
      assert.equal(res.allowed, false)
      assert.equal(res.code, 'INVALID_ZONE')
    }

    const nanCurrentRev = checkStabilityTransition(
      { ...base, revision: Number.NaN },
      { action: 'compact', actor: 'human', basisRevision: 2 },
    )
    assert.equal(nanCurrentRev.allowed, false)
    assert.equal(nanCurrentRev.code, 'STALE_REVISION')

    const infBasisRev = checkStabilityTransition(base, {
      action: 'compact',
      actor: 'human',
      basisRevision: Number.POSITIVE_INFINITY,
    })
    assert.equal(infBasisRev.allowed, false)
    assert.equal(infBasisRev.code, 'STALE_REVISION')
  })

  it('BLOCKS non-human actors from ALL mutating/downgrading actions on fixed or acceptedRecord views', () => {
    const fixedView = { id: 'fix-1', stability: 'fixed', revision: 5, status: 'open', zone: 'left' }
    const acceptedRec = { id: 'acc-1', stability: 'predictable', acceptedRecord: true, revision: 5, status: 'open', zone: 'left' }
    const blockedActions = [
      'unpin', 'propose', 'open', 'reopen', 'restore', 'update',
      'compact', 'move', 'rename', 'overwrite', 'evict', 'dismiss', 'recede',
    ]

    for (const target of [fixedView, acceptedRec]) {
      for (const actor of ['assistant', 'policy']) {
        for (const action of blockedActions) {
          const res = checkStabilityTransition(target, {
            action,
            actor,
            basisRevision: 5,
            targetZone: 'right',
            targetStability: 'predictable',
          })
          assert.equal(res.allowed, false, `Expected ${actor} ${action} on ${target.id} to be blocked`)
          assert.equal(res.code, 'FORBIDDEN_FIXED_MUTATION')
        }
      }
    }
  })

  it('BLOCKS assistant/policy self-promotion from proposed or proposed-offer to predictable or fixed', () => {
    const prop = { id: 'prop-1', stability: 'proposed', revision: 3, status: 'proposed', zone: 'right' }
    const offer = { id: 'prop-2', stability: 'proposed', revision: 3, status: 'proposed-offer', zone: 'right' }

    for (const state of [prop, offer]) {
      for (const actor of ['assistant', 'policy']) {
        for (const targetStability of ['predictable', 'fixed']) {
          const res = checkStabilityTransition(state, {
            action: 'update',
            actor,
            targetStability,
            basisRevision: 3,
          })
          assert.equal(res.allowed, false)
          assert.equal(res.code, 'REQUIRES_HOST_CHROME_CONSENT')
        }
      }
    }
  })

  it('requires host-chrome + matching finite basisRevision for predictable->fixed, never fabricates auditEntry.origin, and requires revision on destructive actions', () => {
    const pred = { id: 'pred-1', stability: 'predictable', revision: 4, status: 'open', zone: 'right' }

    // predictable -> fixed without origin must be blocked
    const noOriginPin = checkStabilityTransition(pred, {
      action: 'pin',
      actor: 'human',
      basisRevision: 4,
    })
    assert.equal(noOriginPin.allowed, false)
    assert.equal(noOriginPin.code, 'REQUIRES_HOST_CHROME_CONSENT')

    // predictable -> fixed without basisRevision must be blocked
    const noRevPin = checkStabilityTransition(pred, {
      action: 'pin',
      actor: 'human',
      origin: 'host-chrome',
    })
    assert.equal(noRevPin.allowed, false)
    assert.equal(noRevPin.code, 'STALE_REVISION')

    // predictable -> fixed with human + host-chrome + exact revision succeeds
    const okPin = checkStabilityTransition(pred, {
      action: 'pin',
      actor: 'human',
      origin: 'host-chrome',
      basisRevision: 4,
    })
    assert.equal(okPin.allowed, true)
    assert.equal(okPin.nextState.stability, 'fixed')
    assert.equal(okPin.auditEntry.origin, 'host-chrome')

    // Omitting origin on an allowed non-fixed action must NOT fabricate 'host-chrome'
    const noOriginMove = checkStabilityTransition(pred, {
      action: 'move',
      actor: 'human',
      targetZone: 'left',
      basisRevision: 4,
    })
    assert.equal(noOriginMove.allowed, true)
    assert.notEqual(noOriginMove.auditEntry.origin, 'host-chrome')
    assert.equal(noOriginMove.auditEntry.origin, null)

    // Destructive/mutating actions (overwrite, evict, unpin) require exact finite basisRevision
    for (const action of ['overwrite', 'evict', 'unpin']) {
      const missingRev = checkStabilityTransition(pred, {
        action,
        actor: 'human',
        origin: 'host-chrome',
      })
      assert.equal(missingRev.allowed, false, `Expected ${action} without basisRevision to fail`)
      assert.equal(missingRev.code, 'STALE_REVISION')
    }
  })
})

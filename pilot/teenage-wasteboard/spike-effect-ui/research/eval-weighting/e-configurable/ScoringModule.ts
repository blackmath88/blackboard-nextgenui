// E · one highly configurable generic module. A factory takes a configuration object (state mode, columns,
// formatters, scoring function, feature flags, labels, layout) and returns an Effect UI component.
import { Schema } from 'effect'
import { UiSchema, type View } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { type Criterion, Dataset, Lock, type Option } from '../data.ts'

export type Weights = Readonly<Record<string, number>>
export interface ScoredRow { readonly option: Option; readonly score: number; readonly rank: number }

export type Column =
  | { readonly kind: 'rank' }
  | { readonly kind: 'option' }
  | { readonly kind: 'criteria' }
  | { readonly kind: 'score' }
  | { readonly kind: 'bar' }
  | { readonly kind: 'custom'; readonly header: string; readonly render: (row: ScoredRow) => string }

export interface ScoringConfig {
  readonly name: string
  /** internal: the module owns weights + selection. controlled: the host passes them and receives requests. */
  readonly state: 'internal' | 'controlled'
  readonly weightRange: { readonly min: number; readonly max: number; readonly step: number; readonly initial: number }
  /** What to do with an out-of-range weight. */
  readonly outOfRange: 'clamp' | 'refuse'
  /** Must honour option.notApplicable itself: the module passes every criterion through. */
  readonly score: (option: Option, criteria: ReadonlyArray<Criterion>, weights: Weights) => number
  readonly tieBreak: (a: Option, b: Option) => number
  readonly columns: ReadonlyArray<Column>
  readonly layout: 'table' | 'list'
  readonly format: {
    readonly score: (n: number) => string
    readonly weight: (n: number) => string
    readonly criterionCell: (score: number | undefined, criterion: Criterion) => string
    readonly notApplicableCell: (criterion: Criterion) => string
  }
  readonly features: {
    readonly reset: boolean
    readonly selection: 'none' | 'replace' | 'toggle'
    readonly statusLine: boolean
    readonly title: string | null
    /** honour: locked weights are read-only and skip reset. ignore: locks prop is disregarded. */
    readonly locks: 'honour' | 'ignore'
    readonly notApplicable: 'exclude' | 'ignore'
  }
  readonly labels: {
    readonly reset: string
    readonly status: (selected: string | undefined) => string
    readonly faderAria: (criterion: Criterion) => string
    readonly lockedBy: (by: string) => string
  }
}

export const weightedMean = (option: Option, criteria: ReadonlyArray<Criterion>, weights: Weights) => {
  let num = 0
  let den = 0
  for (const c of criteria) {
    if (option.notApplicable.includes(c.id)) continue
    const w = weights[c.id] ?? 0
    num += (option.scores[c.id] ?? 0) * w
    den += w
  }
  return den === 0 ? 0 : Math.round((20 * num) / den)
}

export const defaultConfig: ScoringConfig = {
  name: 'ScoringModule',
  state: 'internal',
  weightRange: { min: 0, max: 3, step: 1, initial: 1 },
  outOfRange: 'clamp',
  score: weightedMean,
  tieBreak: (a, b) => a.id.localeCompare(b.id),
  columns: [{ kind: 'rank' }, { kind: 'option' }, { kind: 'criteria' }, { kind: 'score' }],
  layout: 'table',
  format: { score: String, weight: (n) => `×${n}`, criterionCell: (s) => (s === undefined ? '–' : String(s)), notApplicableCell: () => 'n/a' },
  features: { reset: true, selection: 'toggle', statusLine: true, title: null, locks: 'honour', notApplicable: 'exclude' },
  labels: {
    reset: 'Reset weights', status: (l) => `Selected: ${l ?? 'none'}`, faderAria: (c) => `Weight for ${c.label}`, lockedBy: (by) => `Locked by ${by}`,
  },
}

/** Shallow-per-section merge so callers override one flag without restating the section. */
export const configure = (overrides: {
  readonly [K in keyof ScoringConfig]?: ScoringConfig[K] extends (...args: never) => unknown ? ScoringConfig[K]
    : ScoringConfig[K] extends ReadonlyArray<unknown> ? ScoringConfig[K]
    : ScoringConfig[K] extends object ? Partial<ScoringConfig[K]> : ScoringConfig[K]
}): ScoringConfig => {
  const out: Record<string, unknown> = { ...defaultConfig }
  for (const [k, v] of Object.entries(overrides)) {
    const base = (defaultConfig as unknown as Record<string, unknown>)[k]
    out[k] = base && typeof base === 'object' && !Array.isArray(base) && v && typeof v === 'object' && !Array.isArray(v) ? { ...base, ...v } : v
  }
  return out as unknown as ScoringConfig
}

export const ScoringMessage = UiSchema.TaggedEnum({
  MovedFader: { criterion: Schema.String, value: Schema.Number },
  ClickedOption: { option: Schema.String },
  ClickedReset: {},
})
export const ScoringEvents = UiSchema.TaggedEnum({
  ChangedWeights: { weights: Schema.Record(Schema.String, Schema.Number) },
  ChangedSelection: { option: Schema.NullOr(Schema.String) },
})
export const ScoringProps = Schema.Struct({
  dataset: Dataset,
  /** Only read when state = controlled. */
  weights: Schema.NullOr(Schema.Record(Schema.String, Schema.Number)),
  selected: Schema.NullOr(Schema.String),
  locks: Schema.Array(Lock),
})

export const makeScoringModule = (cfg: ScoringConfig) => {
  const initial = (criteria: ReadonlyArray<Criterion>): Weights => Object.fromEntries(criteria.map((c) => [c.id, cfg.weightRange.initial]))
  const normalise = (value: number): number | null => {
    if (!Number.isFinite(value)) return null
    const { min, max, step } = cfg.weightRange
    const stepped = Math.round(value / step) * step
    if (stepped < min || stepped > max) return cfg.outOfRange === 'clamp' ? Math.min(max, Math.max(min, stepped)) : null
    return stepped
  }
  const activeLocks = (locks: ReadonlyArray<Lock>) => (cfg.features.locks === 'honour' ? locks : [])
  const isLocked = (locks: ReadonlyArray<Lock>, id: string) => activeLocks(locks).some((l) => l.criterion === id)
  // With notApplicable = ignore the module hides n/a from the score function by clearing it on a copy.
  const forScoring = (o: Option): Option => (cfg.features.notApplicable === 'exclude' ? o : { ...o, notApplicable: [] })
  return Html.component({
    name: cfg.name,
    props: ScoringProps,
    model: Schema.Struct({ weights: Schema.Record(Schema.String, Schema.Number), selected: Schema.NullOr(Schema.String) }),
    message: ScoringMessage,
    events: ScoringEvents,
  }).make({
    init: ($) => ({ weights: initial($.props.dataset.criteria), selected: null }),
    update: {
      MovedFader: ($, { criterion, value }) => {
        const v = normalise(value)
        if (v === null || isLocked($.props.locks, criterion)) return $.model
        const current = cfg.state === 'controlled' ? ($.props.weights ?? $.model.weights) : $.model.weights
        const weights = { ...current, [criterion]: v }
        return cfg.state === 'controlled'
          ? $.emit(ScoringEvents.ChangedWeights({ weights }))
          : $.evolve({ weights }).emit(ScoringEvents.ChangedWeights({ weights }))
      },
      ClickedOption: ($, { option }) => {
        if (cfg.features.selection === 'none') return $.model
        const current = cfg.state === 'controlled' ? $.props.selected : $.model.selected
        const next = cfg.features.selection === 'toggle' && current === option ? null : option
        return cfg.state === 'controlled'
          ? $.emit(ScoringEvents.ChangedSelection({ option: next }))
          : $.evolve({ selected: next }).emit(ScoringEvents.ChangedSelection({ option: next }))
      },
      ClickedReset: ($) => {
        if (!cfg.features.reset) return $.model
        const current = cfg.state === 'controlled' ? ($.props.weights ?? $.model.weights) : $.model.weights
        const weights = Object.fromEntries($.props.dataset.criteria.map((c) =>
          [c.id, isLocked($.props.locks, c.id) ? (current[c.id] ?? cfg.weightRange.initial) : cfg.weightRange.initial]))
        return cfg.state === 'controlled'
          ? $.emit(ScoringEvents.ChangedWeights({ weights }))
          : $.evolve({ weights }).emit(ScoringEvents.ChangedWeights({ weights }))
      },
    },
    view: (h, model) => {
      const { criteria, options } = h.props.dataset
      const userWeights = cfg.state === 'controlled' ? (h.props.weights ?? model.weights) : model.weights
      const locks = activeLocks(h.props.locks)
      const weights = { ...userWeights, ...Object.fromEntries(locks.map((l) => [l.criterion, l.value])) }
      const selected = cfg.state === 'controlled' ? h.props.selected : model.selected
      const rows: ReadonlyArray<ScoredRow> = options
        .map((option) => ({ option, score: cfg.score(forScoring(option), criteria, weights) }))
        .sort((a, b) => b.score - a.score || cfg.tieBreak(a.option, b.option))
        .map((r, i) => ({ ...r, rank: i + 1 }))
      const top = Math.max(1, ...rows.map((r) => r.score))
      const optionCell = (r: ScoredRow) =>
        cfg.features.selection === 'none'
          ? h.span.children(r.option.label)
          : h.button.attrs({ type: 'button', 'aria-pressed': selected === r.option.id ? 'true' : 'false' })
              .on('click', ScoringMessage.ClickedOption({ option: r.option.id })).children(r.option.label)
      // The column switch yields td and th builders; without this annotation inference collapses to `unknown`.
      const cells = (r: ScoredRow): Array<View.Content<typeof ScoringMessage.Type>> =>
        cfg.columns.flatMap((col): Array<View.Content<typeof ScoringMessage.Type>> => {
          switch (col.kind) {
            case 'rank': return [h.td.children(String(r.rank))]
            case 'option': return [h.th.attr('scope', 'row').children(optionCell(r))]
            case 'criteria': return criteria.map((c) =>
              cfg.features.notApplicable === 'exclude' && r.option.notApplicable.includes(c.id)
                ? h.td.class('cfg-na').attr('aria-label', `${c.label} not applicable`).children(cfg.format.notApplicableCell(c))
                : h.td.children(cfg.format.criterionCell(r.option.scores[c.id], c)))
            case 'score': return [h.td.children(h.strong.children(cfg.format.score(r.score)))]
            case 'bar': return [h.td.children(h.span.class('cfg-bar').attr('style', `--w:${(100 * r.score) / top}%`))]
            case 'custom': return [h.td.children(col.render(r))]
          }
        })
      const ranking = cfg.layout === 'table'
        ? h.table.children(h.tbody.children(
            ...rows.map((r) => h.tr.key(r.option.id).attrs({ 'data-option': r.option.id, 'data-score': String(r.score) }).children(...cells(r)))))
        : h.ol.children(
            ...rows.map((r) => h.li.key(r.option.id).attrs({ 'data-option': r.option.id, 'data-score': String(r.score) }).children(
              optionCell(r), h.strong.children(cfg.format.score(r.score)),
              // The list layout has no criteria column, so n/a needs its own marker here too.
              ...(cfg.features.notApplicable === 'exclude'
                ? criteria.filter((c) => r.option.notApplicable.includes(c.id)).map((c) =>
                    h.span.class('cfg-na').attr('aria-label', `${c.label} not applicable`).children(cfg.format.notApplicableCell(c)))
                : []))))
      return h.section.class('cfg').children(
        cfg.features.title === null ? null : h.h1.children(cfg.features.title),
        h.div.attr('role', 'group').attr('aria-label', 'Weights').children(
          ...criteria.map((c) => {
            const lock = locks.find((l) => l.criterion === c.id)
            if (lock) {
              return h.div.class('cfg-locked').children(
                h.span.children(c.label),
                h.span.attr('aria-label', `${cfg.labels.faderAria(c)}: ${lock.value}, locked`).children(cfg.format.weight(lock.value)),
                h.span.children(cfg.labels.lockedBy(lock.by)),
              )
            }
            return h.label.children(
              h.span.children(c.label),
              h.input
                .attrs({
                  type: 'range', min: String(cfg.weightRange.min), max: String(cfg.weightRange.max), step: String(cfg.weightRange.step),
                  'aria-label': cfg.labels.faderAria(c),
                })
                .value(String(weights[c.id] ?? 0))
                .on('input', ({ value }) => ScoringMessage.MovedFader({ criterion: c.id, value: Number(value) })),
              h.span.children(cfg.format.weight(weights[c.id] ?? 0)),
            )
          }),
          cfg.features.reset ? h.button.attr('type', 'button').on('click', ScoringMessage.ClickedReset()).children(cfg.labels.reset) : null,
        ),
        ranking,
        cfg.features.statusLine
          ? h.p.attr('role', 'status').children(cfg.labels.status(options.find((o) => o.id === selected)?.label))
          : null,
      )
    },
  })
}

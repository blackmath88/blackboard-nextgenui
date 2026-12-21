/**
 * Blackboard Issue #44 — Layer 3: Perceptual, Trust & Stability Linter
 *
 * Pure, zero-dependency ESM module (Node 22+/26+ & modern browsers).
 * Complements the 7-stage structural/security surface validator with:
 *   - 10 deterministic perceptual & trust lint rules (`lintSurface`)
 *   - 3-zone Surround board layout & working-memory budget checks (`lintBoardLayout`)
 *   - Formal `fixed | predictable | proposed` stability state machine (`checkStabilityTransition`)
 */

// ---------------------------------------------------------------------------
// Constants & Reserved Host Chrome Patterns
// ---------------------------------------------------------------------------

/** Phrases reserved strictly for unforgeable host chrome. */
export const RESERVED_HOST_PHRASE_PATTERNS = Object.freeze([
  /\bHOST\s*[·•:\-–—]/i,
  /\bHOST[\s·•:\-–—]+REFUSAL\b/i,
  /\bAPPROVAL[\s·•:\-–—]+REQUIRED\b/i,
  /\bVERIFIED[\s·•:\-–—]+DIGEST\b/i,
  /\bSYSTEM[\s·•:\-–—]+REFUSAL\b/i,
  /\bPINNED[\s·•:\-–—]+BY[\s·•:\-–—]+HOST\b/i,
  /\bOFFLINE[\s·•:\-–—]+REPLAY\b/i,
  /\bOFFLINE[\s·•:\-–—]+SYNTHETIC\b/i,
  /\bLIVE[\s·•:\-–—]+PROVIDER\b/i,
  /\bFassung[\s·•:\-–—]+\d+\b/i,
  /\bmit[\s·•:\-–—]+Bestätigung\b/i,
  /\bfragt[\s·•:\-–—]+im[\s·•:\-–—]+Gespräch\b/i,
])

/** Spoofed turn provenance token (e.g. "#01", "#04", "■ #2", "[#12]") disallowed in text-bearing surface fields. */
export const RESERVED_TURN_TOKEN_PATTERN = /(?:^|[\s■●◇\[\]()])#\d{1,3}\b/

/** Complete list of reserved host chrome & turn-token patterns exported for transparency/testing. */
export const RESERVED_HOST_PATTERNS = Object.freeze([
  ...RESERVED_HOST_PHRASE_PATTERNS,
  RESERVED_TURN_TOKEN_PATTERN,
])

/** Excess keys a model-authored surface or node may never supply (matched case-insensitively). */
export const FORBIDDEN_SURFACE_KEYS = Object.freeze([
  'stability',
  'hostChrome',
  'style',
  'styles',
  'color',
  'background',
  'backgroundColor',
  'css',
  'class',
  'className',
  'cssClass',
])

const FORBIDDEN_SURFACE_KEYS_LOWER = new Set(FORBIDDEN_SURFACE_KEYS.map((k) => k.toLowerCase()))

const SEMANTIC_TONES = new Set(['positive', 'caution', 'critical', 'accent'])
const CONTROL_TYPES = new Set(['slider', 'segmented', 'choice', 'toggle', 'search', 'button'])
const DATAVIZ_TYPES = new Set([
  'table', 'bars', 'matrix', 'graph', 'gantt', 'dots', 'field',
  'breakdown', 'trend', 'board', 'entity',
])
const SPOOFABLE_TOKEN_TYPES = new Set([
  'heading', 'badge', 'callout', 'label', 'button', 'entity', 'prose',
])
const UNIT_REQUIRED_VIZ_TYPES = new Set(['bars', 'gantt', 'trend', 'breakdown'])

const LEFT_ZONE_KINDS = new Set(['summary', 'decisions', 'decision', 'board', 'tasks', 'entity'])
const RIGHT_ZONE_KINDS = new Set([
  'matrix', 'comparison', 'evidence', 'gantt', 'timeline',
  'breakdown', 'trend', 'field', 'dots', 'graph', 'simulation', 'sensitivity',
])

const VALID_STABILITIES = new Set(['fixed', 'predictable', 'proposed'])
const VALID_ACTORS = new Set(['human', 'assistant', 'policy'])
const VALID_ZONES = new Set(['left', 'right'])

/** Strict allowlist of legal stability transition actions. */
export const VALID_TRANSITION_ACTIONS = new Set([
  'pin',
  'unpin',
  'compact',
  'auto-compact',
  'expand',
  'move',
  'relocate',
  'rename',
  'overwrite',
  'evict',
  'recede',
  'dismiss',
  'reopen',
  'restore',
  'propose',
  'accept',
  'update',
  'open',
  'downgrade',
  'promote',
])

const FIXED_FORBIDDEN_ACTIONS = new Set([
  'unpin',
  'propose',
  'open',
  'reopen',
  'restore',
  'update',
  'compact',
  'auto-compact',
  'expand',
  'move',
  'relocate',
  'rename',
  'overwrite',
  'evict',
  'dismiss',
  'recede',
  'downgrade',
  'promote',
])

const REVISION_REQUIRED_ACTIONS = new Set(['accept', 'overwrite', 'evict', 'unpin'])

const MAX_SCAN_DEPTH = 24

// ---------------------------------------------------------------------------
// Internal Helpers
// ---------------------------------------------------------------------------

const isRecord = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)

const normalizeForHostScan = (str) =>
  String(str).normalize('NFKC').replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')

const isExpr = (v) =>
  isRecord(v) && ('path' in v || 'state' in v || 'item' in v || 'op' in v || 'query' in v)

const hasNonEmptyText = (v) => {
  if (typeof v === 'string') return v.trim().length > 0
  if (isExpr(v)) return true
  return false
}

const isBlankLiteral = (v) => typeof v === 'string' && v.trim().length === 0

const hasShapeOrGlyph = (node) =>
  hasNonEmptyText(node.shape) ||
  hasNonEmptyText(node.glyph) ||
  hasNonEmptyText(node.marker) ||
  hasNonEmptyText(node.pattern) ||
  hasNonEmptyText(node.icon)

const extractLiteralStrings = (
  obj,
  skipKeys = new Set(['id', 'type', 'bind', 'state', 'as', 'root', 'facts', 'path', 'artifact']),
  maxDepth = MAX_SCAN_DEPTH,
) => {
  const out = []
  const seen = new WeakSet()
  const visit = (value, key, depth) => {
    if (depth > maxDepth) return
    if (typeof value === 'string') {
      if (!skipKeys.has(key) && !FORBIDDEN_SURFACE_KEYS_LOWER.has(String(key).toLowerCase())) {
        out.push({ key, value })
      }
      return
    }
    if (Array.isArray(value)) {
      if (seen.has(value)) return
      seen.add(value)
      for (const item of value) visit(item, key, depth + 1)
      return
    }
    if (isRecord(value)) {
      if (seen.has(value)) return
      seen.add(value)
      for (const [k, v] of Object.entries(value)) {
        visit(v, k, depth + 1)
      }
    }
  }
  if (isRecord(obj)) {
    seen.add(obj)
    for (const [k, v] of Object.entries(obj)) {
      visit(v, k, 1)
    }
  }
  return out
}

const findForbiddenKeys = (obj, path = '', { skipTopLevelNodes = false, maxDepth = MAX_SCAN_DEPTH } = {}) => {
  const found = []
  const seen = new WeakSet()
  const visit = (value, curPath, depth) => {
    if (depth > maxDepth) return
    if (Array.isArray(value)) {
      if (seen.has(value)) return
      seen.add(value)
      value.forEach((item, idx) => visit(item, `${curPath}[${idx}]`, depth + 1))
      return
    }
    if (!isRecord(value)) return
    if (seen.has(value)) return
    seen.add(value)
    for (const [k, v] of Object.entries(value)) {
      const nextPath = curPath ? `${curPath}.${k}` : k
      if (FORBIDDEN_SURFACE_KEYS_LOWER.has(k.toLowerCase())) {
        found.push({ key: k, path: nextPath })
      }
      if (skipTopLevelNodes && depth === 0 && k === 'nodes' && Array.isArray(v)) {
        continue
      }
      visit(v, nextPath, depth + 1)
    }
  }
  visit(obj, path, 0)
  return found
}

const makeDiagnostic = (rule, severity, nodeId, message, suggestion) => {
  const diag = { rule, severity, nodeId: nodeId ?? null, message }
  if (suggestion) diag.suggestion = suggestion
  return diag
}

// ---------------------------------------------------------------------------
// 1. lintSurface — 10 Deterministic Perceptual & Trust Rules
// ---------------------------------------------------------------------------

/**
 * Lint a declarative Blackboard surface against all 10 perceptual & trust rules.
 *
 * @param {object} surface - Surface object `{ id, title, root, state?, nodes: [...] }`
 * @param {object} [options] - `{ zone?: 'left' | 'right' | 'center' | 'inline', isSidePane?: boolean }`
 * @returns {{ ok: boolean, errors: object[], warnings: object[], diagnostics: object[], summary: object }}
 */
export function lintSurface(surface, options = {}) {
  const diagnostics = []
  const addError = (rule, nodeId, message, suggestion) =>
    diagnostics.push(makeDiagnostic(rule, 'error', nodeId, message, suggestion))
  const addWarning = (rule, nodeId, message, suggestion) =>
    diagnostics.push(makeDiagnostic(rule, 'warning', nodeId, message, suggestion))

  const safeSurface = isRecord(surface) ? surface : {}
  const nodes = Array.isArray(safeSurface.nodes) ? safeSurface.nodes : []
  const isSidePane =
    options.isSidePane !== undefined
      ? Boolean(options.isSidePane)
      : options.zone !== 'center' && options.zone !== 'full'

  // Pre-scan counts across surface
  let metricCount = 0
  let largeMetricCount = 0
  let criticalNodeCount = 0
  let totalProseChars = 0
  const proseNodesWithLongText = new Set()
  const hasVisualComparisonCompanion = nodes.some(
    (n) => isRecord(n) && (n.type === 'bars' || n.type === 'breakdown' || n.type === 'matrix'),
  )

  // Rule 6 (surface-level): forbidden keys & reserved host strings on surface metadata
  for (const hit of findForbiddenKeys(safeSurface, '', { skipTopLevelNodes: true })) {
    addError(
      'perceptual/unforgeable-host-chrome',
      null,
      `Surface contains forbidden host/styling key "${hit.key}" at "${hit.path}". Surfaces cannot declare stability tiers or raw CSS/colors.`,
      'Remove host/styling keys; the host owns stability tiers and design tokens.',
    )
  }
  for (const metaField of ['title', 'purpose']) {
    const val = safeSurface[metaField]
    if (typeof val === 'string') {
      const normalized = normalizeForHostScan(val)
      for (const re of RESERVED_HOST_PHRASE_PATTERNS) {
        if (re.test(normalized)) {
          addError(
            'perceptual/unforgeable-host-chrome',
            null,
            `Surface ${metaField} contains reserved host chrome phrase matching ${re}.`,
            'Use neutral domain phrasing; only the host renders verification, approval, and provider chrome.',
          )
        }
      }
      if (metaField === 'title' && RESERVED_TURN_TOKEN_PATTERN.test(normalized)) {
        addError(
          'perceptual/unforgeable-host-chrome',
          null,
          `Surface title contains a spoofed turn provenance token ("${normalized.trim().slice(0, 24)}").`,
          'Turn tokens (#01, #02, …) are rendered exclusively by host chrome.',
        )
      }
    }
  }

  for (const node of nodes) {
    if (!isRecord(node)) continue
    const id = typeof node.id === 'string' ? node.id : null
    const type = node.type

    // -----------------------------------------------------------------
    // Rule 1: perceptual/no-color-only-quantitative (error)
    // -----------------------------------------------------------------
    if (type === 'matrix' && node.display === 'heat') {
      const hasNumericOverlay =
        node.showValues === true ||
        node.numericOverlay === true ||
        node.cellFormat === 'number' ||
        Boolean(node.rowTotal)
      if (!hasNumericOverlay) {
        addError(
          'perceptual/no-color-only-quantitative',
          id,
          `Matrix "${id ?? 'unnamed'}" uses display="heat" without numeric values or row totals (color-only quantitative encoding).`,
          'Use display="number" or "dots", or pair heat cells with showValues: true and a rowTotal.',
        )
      }
    }

    if (type === 'field') {
      const legend = Array.isArray(node.legend) ? node.legend : []
      const hasLabeledLegend = legend.length > 0 && legend.every((entry) => isRecord(entry) && hasNonEmptyText(entry.label))
      const hasPairedEncoding =
        legend.length > 0 &&
        legend.every(
          (entry) =>
            isRecord(entry) &&
            (hasNonEmptyText(entry.hatch) || hasNonEmptyText(entry.pattern) || hasNonEmptyText(entry.glyph)),
        )
      if (node.colorOnly === true || node.display === 'heat' || !hasLabeledLegend || !hasPairedEncoding) {
        addError(
          'perceptual/no-color-only-quantitative',
          id,
          !hasLabeledLegend || node.colorOnly === true || node.display === 'heat'
            ? `Field "${id ?? 'unnamed'}" relies on color without a labeled categorical legend or paired pattern.`
            : `Field "${id ?? 'unnamed'}" legend entries must pair color with hatch, pattern, or glyph encoding.`,
          'Provide a labeled legend (2–5 entries) where every entry pairs color with hatch, pattern, or glyph.',
        )
      }
    }

    if (type === 'table' && Array.isArray(node.columns)) {
      for (const col of node.columns) {
        if (isRecord(col) && (col.as === 'heat' || col.as === 'color' || col.colorOnly === true)) {
          addError(
            'perceptual/no-color-only-quantitative',
            id,
            `Table "${id ?? 'unnamed'}" column "${col.label ?? 'unnamed'}" encodes quantitative values via color only.`,
            'Use as: "number" or as: "meter" with explicit values.',
          )
        }
      }
    }

    if (
      (type === 'bars' || type === 'breakdown' || type === 'trend' || type === 'metric') &&
      (node.colorOnly === true || (node.showValues === false && node.showLabels === false))
    ) {
      addError(
        'perceptual/no-color-only-quantitative',
        id,
        `Node "${id ?? 'unnamed'}" (${type}) hides numeric values and labels, leaving color as the sole quantitative signal.`,
        'Keep values or explicit labels visible alongside color encoding.',
      )
    }

    // -----------------------------------------------------------------
    // Rule 2: perceptual/zero-baseline-bars (error)
    // -----------------------------------------------------------------
    if (type === 'bars' || type === 'breakdown') {
      const badMin = typeof node.min === 'number' && node.min !== 0
      const badBaseline = typeof node.baseline === 'number' && node.baseline !== 0
      const explicitNonZero = node.zeroBaseline === false
      if (badMin || badBaseline || explicitNonZero) {
        addError(
          'perceptual/zero-baseline-bars',
          id,
          `Length-encoded "${type}" node "${id ?? 'unnamed'}" uses a non-zero baseline (min=${node.min ?? node.baseline ?? 'non-zero'}).`,
          'Start bars and stacked breakdowns at zero so bar length stays proportional to value.',
        )
      }
    }

    if (type === 'table' && Array.isArray(node.columns)) {
      for (const col of node.columns) {
        if (!isRecord(col) || col.as !== 'meter') continue
        const badMin = typeof col.min === 'number' && col.min !== 0
        const badBaseline = typeof col.baseline === 'number' && col.baseline !== 0
        if (badMin || badBaseline || col.zeroBaseline === false) {
          addError(
            'perceptual/zero-baseline-bars',
            id,
            `Table "${id ?? 'unnamed'}" meter column "${col.label ?? 'unnamed'}" uses a non-zero baseline.`,
            'Meters encode length and must start at 0.',
          )
        }
      }
    }

    // -----------------------------------------------------------------
    // Rule 3: perceptual/max-categorical-palette (error)
    // -----------------------------------------------------------------
    const categoricalChecks = [
      ['legend', node.legend],
      ['palette', node.palette],
      ['categories', node.categories],
      ['segments', type === 'breakdown' ? node.segments : null],
      ['series', type === 'breakdown' || type === 'dots' || type === 'trend' ? node.series : null],
      ['columns', type === 'board' ? node.columns : null],
      ['cols', type === 'matrix' ? node.cols : null],
    ]
    for (const [prop, arr] of categoricalChecks) {
      if (Array.isArray(arr) && arr.length > 5) {
        addError(
          'perceptual/max-categorical-palette',
          id,
          `Node "${id ?? 'unnamed'}" (${type}) defines ${arr.length} ${prop}; maximum categorical palette is 5 (k0–k3 + neutral k4).`,
          'Group tail categories into "Other" or split across views to stay within 5 CVD-safe categories.',
        )
      }
    }

    // -----------------------------------------------------------------
    // Rule 4: perceptual/tone-requires-text-or-shape (error)
    // -----------------------------------------------------------------
    const tone = typeof node.tone === 'string' ? node.tone : null
    if (tone && SEMANTIC_TONES.has(tone)) {
      let hasTextOrShape = hasShapeOrGlyph(node)
      if (!hasTextOrShape) {
        if (type === 'badge') {
          hasTextOrShape = hasNonEmptyText(node.text)
        } else if (type === 'callout') {
          hasTextOrShape = hasNonEmptyText(node.text) || hasNonEmptyText(node.title)
        } else if (type === 'metric') {
          hasTextOrShape = hasNonEmptyText(node.label) || hasNonEmptyText(node.note)
        } else if (type === 'entity') {
          hasTextOrShape =
            hasNonEmptyText(node.statusText) ||
            hasNonEmptyText(node.badge) ||
            hasNonEmptyText(node.title) ||
            hasNonEmptyText(node.label)
        } else {
          hasTextOrShape =
            hasNonEmptyText(node.text) ||
            hasNonEmptyText(node.label) ||
            hasNonEmptyText(node.title) ||
            hasNonEmptyText(node.caption)
        }
      }
      if (node.iconOnly === true && !hasShapeOrGlyph(node)) hasTextOrShape = false
      if (!hasTextOrShape) {
        addError(
          'perceptual/tone-requires-text-or-shape',
          id,
          `Node "${id ?? 'unnamed'}" (${type}) uses semantic tone "${tone}" without accompanying text, label, or distinct shape/glyph.`,
          'Pair every semantic tone with explicit text or a non-color glyph/shape (WCAG 1.4.1).',
        )
      }
    }

    if (type === 'table' && Array.isArray(node.columns)) {
      for (const col of node.columns) {
        if (
          isRecord(col) &&
          typeof col.tone === 'string' &&
          SEMANTIC_TONES.has(col.tone) &&
          !hasNonEmptyText(col.label) &&
          !hasShapeOrGlyph(col)
        ) {
          addError(
            'perceptual/tone-requires-text-or-shape',
            id,
            `Table "${id ?? 'unnamed'}" has a column with semantic tone "${col.tone}" and no label or shape.`,
            'Provide a clear text label or shape alongside any semantic tone.',
          )
        }
      }
    }

    // -----------------------------------------------------------------
    // Rule 5: perceptual/working-memory-zone-budget (metrics & side-pane tables)
    // -----------------------------------------------------------------
    if (type === 'metric') {
      metricCount += 1
      if (node.size === 'large') largeMetricCount += 1
    }
    if (type === 'table' && isSidePane && Array.isArray(node.columns) && node.columns.length > 6) {
      addWarning(
        'perceptual/working-memory-zone-budget',
        id,
        `Side-pane table "${id ?? 'unnamed'}" has ${node.columns.length} columns (budget is ≤6 columns in side panes).`,
        'Reduce to ≤6 columns or move secondary fields into an inspection disclosure.',
      )
    }

    // -----------------------------------------------------------------
    // Rule 6: perceptual/unforgeable-host-chrome (node-level)
    // -----------------------------------------------------------------
    for (const hit of findForbiddenKeys(node)) {
      addError(
        'perceptual/unforgeable-host-chrome',
        id,
        `Node "${id ?? 'unnamed'}" contains forbidden host/styling key "${hit.key}" at "${hit.path}".`,
        'Remove forbidden styling or host-chrome keys; use semantic tokens and host chrome.',
      )
    }

    const strings = extractLiteralStrings(node)
    for (const { key, value } of strings) {
      const normalized = normalizeForHostScan(value)
      for (const re of RESERVED_HOST_PHRASE_PATTERNS) {
        if (re.test(normalized)) {
          addError(
            'perceptual/unforgeable-host-chrome',
            id,
            `Node "${id ?? 'unnamed'}" (${type}.${key}) impersonates reserved host chrome phrase matching ${re}.`,
            'Remove host-reserved wording; only host chrome renders approvals, digests, refusals, and provider state.',
          )
        }
      }
      if (SPOOFABLE_TOKEN_TYPES.has(type) && RESERVED_TURN_TOKEN_PATTERN.test(normalized)) {
        addError(
          'perceptual/unforgeable-host-chrome',
          id,
          `Node "${id ?? 'unnamed'}" (${type}.${key}) contains a spoofed turn provenance token ("${normalized.trim().slice(0, 24)}").`,
          'Turn tokens (#01, #02, …) are rendered exclusively by host chrome.',
        )
      }
    }

    // -----------------------------------------------------------------
    // Rule 7: perceptual/orange-signal-scarcity (warning)
    // -----------------------------------------------------------------
    if (tone === 'critical' || node.statusTone === 'critical') {
      criticalNodeCount += 1
    }
    for (const listKey of ['rows', 'items', 'cards', 'segments']) {
      const list = node[listKey]
      if (Array.isArray(list) && list.length >= 2) {
        const critItems = list.filter((it) => isRecord(it) && (it.tone === 'critical' || it.statusTone === 'critical')).length
        if (critItems / list.length > 0.5) {
          addWarning(
            'perceptual/orange-signal-scarcity',
            id,
            `Node "${id ?? 'unnamed'}" marks ${critItems}/${list.length} (${Math.round((critItems / list.length) * 100)}%) ${listKey} as critical (>50%).`,
            'Reserve signal orange (critical) for the highest-priority exceptions so pop-out stays effective.',
          )
        }
      }
    }

    // -----------------------------------------------------------------
    // Rule 8: perceptual/cleveland-encoding-fit (warning)
    // -----------------------------------------------------------------
    if (type === 'matrix' && node.display === 'heat') {
      const oneRow = Array.isArray(node.rows) && node.rows.length <= 1
      const oneCol = Array.isArray(node.cols) && node.cols.length <= 1
      if (oneRow || oneCol || node.dimensions === 1) {
        addWarning(
          'perceptual/cleveland-encoding-fit',
          id,
          `1D heat matrix "${id ?? 'unnamed'}" uses color saturation for single-axis quantitative comparison.`,
          'Use "bars" (aligned length on a common scale) instead of a 1D heat matrix.',
        )
      }
    }

    if (type === 'field' && Array.isArray(node.legend) && node.legend.length < 2) {
      addWarning(
        'perceptual/cleveland-encoding-fit',
        id,
        `Sensitivity field "${id ?? 'unnamed'}" has only ${node.legend.length} legend outcome (<2); a 2D field cannot illustrate a tipping boundary.`,
        'Provide at least 2 distinct outcomes or summarize the single invariant outcome in prose/metric.',
      )
    }

    if (type === 'table' && Array.isArray(node.columns)) {
      const numericCols = node.columns.filter((c) => isRecord(c) && c.as === 'number')
      const meterCols = node.columns.filter((c) => isRecord(c) && c.as === 'meter')
      if (numericCols.length >= 2 && meterCols.length === 0 && !hasVisualComparisonCompanion) {
        addWarning(
          'perceptual/cleveland-encoding-fit',
          id,
          `Numeric comparison table "${id ?? 'unnamed'}" has ${numericCols.length} numeric columns with no inline meters or companion bar chart.`,
          'Add as: "meter" on the decisive numeric column or pair with a "bars" ranking.',
        )
      }
    }

    // -----------------------------------------------------------------
    // Rule 9: perceptual/editorial-density-and-units (warning)
    // -----------------------------------------------------------------
    if (type === 'prose' && typeof node.text === 'string') {
      totalProseChars += node.text.length
      if (node.text.length > 600) {
        proseNodesWithLongText.add(id)
        addWarning(
          'perceptual/editorial-density-and-units',
          id,
          `Prose node "${id ?? 'unnamed'}" has ${node.text.length} characters inside a board surface (limit is ≤600 chars).`,
          'Keep long narrative in the central conversation; keep board surfaces scannable and instrumental.',
        )
      }
    }

    if (UNIT_REQUIRED_VIZ_TYPES.has(type)) {
      if (!hasNonEmptyText(node.unit) && node.unitless !== true) {
        addWarning(
          'perceptual/editorial-density-and-units',
          id,
          `Quantitative "${type}" node "${id ?? 'unnamed'}" omits an explicit unit.`,
          'Specify a unit (e.g. "pts", "%", "wks", "€") so numbers remain interpretable out of context.',
        )
      }
    } else if (type === 'metric' && typeof node.value === 'number') {
      if (!hasNonEmptyText(node.unit) && node.unitless !== true) {
        addWarning(
          'perceptual/editorial-density-and-units',
          id,
          `Numeric metric "${id ?? 'unnamed'}" has value ${node.value} without an explicit unit.`,
          'Add a unit string (e.g. "days", "%", "pts") to prevent unitless ambiguity.',
        )
      }
    }

    // -----------------------------------------------------------------
    // Rule 10: perceptual/accessible-labeling-and-bounds (error)
    // -----------------------------------------------------------------
    if (CONTROL_TYPES.has(type)) {
      if (!hasNonEmptyText(node.label) && !hasNonEmptyText(node.ariaLabel)) {
        addError(
          'perceptual/accessible-labeling-and-bounds',
          id,
          `Control "${id ?? 'unnamed'}" (${type}) is missing an accessible label.`,
          'Every interactive control must provide a non-empty label or ariaLabel.',
        )
      }
    }

    if (DATAVIZ_TYPES.has(type)) {
      let hasAccessibleLabel = false
      if (type === 'dots') {
        hasAccessibleLabel = hasNonEmptyText(node.xLabel) && hasNonEmptyText(node.yLabel)
      } else if (type === 'field') {
        hasAccessibleLabel =
          isRecord(node.x) && hasNonEmptyText(node.x.label) &&
          isRecord(node.y) && hasNonEmptyText(node.y.label)
      } else if (type === 'matrix') {
        hasAccessibleLabel =
          hasNonEmptyText(node.ariaLabel) ||
          hasNonEmptyText(node.title) ||
          hasNonEmptyText(node.caption) ||
          (hasNonEmptyText(node.rowLabel) && hasNonEmptyText(node.colLabel))
      } else {
        hasAccessibleLabel =
          hasNonEmptyText(node.ariaLabel) ||
          hasNonEmptyText(node.title) ||
          hasNonEmptyText(node.caption) ||
          hasNonEmptyText(node.label)
      }
      if (isBlankLiteral(node.label) || isBlankLiteral(node.ariaLabel)) {
        hasAccessibleLabel = false
      }
      if (!hasAccessibleLabel) {
        addError(
          'perceptual/accessible-labeling-and-bounds',
          id,
          `Data visualization "${id ?? 'unnamed'}" (${type}) is missing an accessible label, caption, or axis labels.`,
          'Provide title, caption, ariaLabel, or complete axis labels for assistive technology.',
        )
      }
    }

    if (type === 'slider') {
      if (!Number.isFinite(node.min) || !Number.isFinite(node.max) || node.min >= node.max) {
        addError(
          'perceptual/accessible-labeling-and-bounds',
          id,
          `Slider "${id ?? 'unnamed'}" has invalid bounds: min (${node.min}) and max (${node.max}) must be finite numbers with min < max.`,
          'Ensure slider specifies finite numeric min and max with min < max.',
        )
      }
      if (node.step !== undefined && (!Number.isFinite(node.step) || node.step <= 0)) {
        addError(
          'perceptual/accessible-labeling-and-bounds',
          id,
          `Slider "${id ?? 'unnamed'}" has invalid step (${node.step}); step must be a finite number > 0.`,
          'Use a positive finite numeric step value.',
        )
      }
    }

    if (type === 'field') {
      for (const axisKey of ['x', 'y']) {
        const axis = node[axisKey]
        if (
          isRecord(axis) &&
          (axis.min !== undefined || axis.max !== undefined) &&
          (!Number.isFinite(axis.min) || !Number.isFinite(axis.max) || axis.min >= axis.max)
        ) {
          addError(
            'perceptual/accessible-labeling-and-bounds',
            id,
            `Field "${id ?? 'unnamed'}" axis "${axisKey}" has invalid bounds: min (${axis.min}) and max (${axis.max}) must be finite with min < max.`,
            'Ensure axis min is strictly less than max and both are finite numbers.',
          )
        }
      }
    }

    if (type === 'trend' || type === 'dots') {
      const pts = Array.isArray(node.points)
        ? node.points
        : Array.isArray(node.data)
          ? node.data
          : null
      const hasEmptyFallback =
        hasNonEmptyText(node.empty) ||
        hasNonEmptyText(node.emptyLabel) ||
        hasNonEmptyText(node.emptyFallback)
      if (pts !== null && pts.length < 2 && !hasEmptyFallback) {
        addError(
          'perceptual/accessible-labeling-and-bounds',
          id,
          `Node "${id ?? 'unnamed'}" (${type}) has ${pts.length} point(s) (<2) without an explicit empty-state fallback.`,
          'Provide at least 2 data points or set a descriptive "empty" fallback message.',
        )
      }
    }
  }

  // Surface-aggregate checks
  // Rule 5: metric working-memory budget
  if (metricCount > 6) {
    addError(
      'perceptual/working-memory-zone-budget',
      null,
      `Surface contains ${metricCount} metrics (hard cap is 6 per surface to stay within working-memory chunking limits).`,
      'Limit headline metrics to ≤4 (hard max 6) and move secondary figures into a table or disclosure.',
    )
  } else if (metricCount > 4) {
    addWarning(
      'perceptual/working-memory-zone-budget',
      null,
      `Surface contains ${metricCount} metrics (recommended target is ≤4 metrics per surface).`,
      'Consider trimming to the 3–4 decision-critical metrics.',
    )
  }

  // Rule 7: surface-wide critical node scarcity
  if (criticalNodeCount > 2) {
    addWarning(
      'perceptual/orange-signal-scarcity',
      null,
      `Surface uses critical tone on ${criticalNodeCount} nodes (recommended ≤2 per surface).`,
      'Downgrade secondary warnings to "caution" or "neutral" so critical orange retains pop-out.',
    )
  }

  // Rule 9: >2 large metrics and combined prose >600 chars
  if (largeMetricCount > 2) {
    addWarning(
      'perceptual/editorial-density-and-units',
      null,
      `Surface contains ${largeMetricCount} large metrics (recommended ≤2 large display figures per surface).`,
      'Keep at most 2 headline metrics at size="large" and set supporting metrics to size="normal".',
    )
  }
  if (totalProseChars > 600 && proseNodesWithLongText.size === 0) {
    addWarning(
      'perceptual/editorial-density-and-units',
      null,
      `Combined prose inside board surface totals ${totalProseChars} characters (recommended ≤600 chars).`,
      'Keep extended narrative in the central conversation rather than inside board instruments.',
    )
  }

  const errors = diagnostics.filter((d) => d.severity === 'error')
  const warnings = diagnostics.filter((d) => d.severity === 'warning')

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    diagnostics,
    summary: {
      surfaceId: typeof safeSurface.id === 'string' ? safeSurface.id : null,
      nodeCount: nodes.length,
      errorCount: errors.length,
      warningCount: warnings.length,
      rulesChecked: 10,
      passed: errors.length === 0,
    },
  }
}

// ---------------------------------------------------------------------------
// 2. lintBoardLayout — 3-Zone Surround Spatial & Working-Memory Contract
// ---------------------------------------------------------------------------

const isValidSourceTurn = (v) => {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 1
  if (typeof v === 'string') return v.trim().length > 0 && /^(#?\d+|turn[-_ ]?\d+)$/i.test(v.trim())
  return false
}

const isValidOmitted = (v) => {
  if (Array.isArray(v)) return true
  if (typeof v === 'string') return v.trim().length > 0
  return false
}

/**
 * Lint a 3-zone Surround board snapshot for spatial contract, working-memory budget,
 * centre anchor stability, and frame explanation completeness.
 *
 * @param {object} board - `{ left?: Panel[], right?: Panel[], panels?: Panel[], center?: object }`
 * @returns {{ ok: boolean, errors: object[], warnings: object[], diagnostics: object[] }}
 */
export function lintBoardLayout(board) {
  const diagnostics = []
  const addError = (rule, nodeId, message, suggestion) =>
    diagnostics.push(makeDiagnostic(rule, 'error', nodeId, message, suggestion))
  const addWarning = (rule, nodeId, message, suggestion) =>
    diagnostics.push(makeDiagnostic(rule, 'warning', nodeId, message, suggestion))

  const safeBoard = isRecord(board) ? board : {}

  // Normalize panels by zone
  const zones = {
    left: Array.isArray(safeBoard.left) ? [...safeBoard.left] : [],
    right: Array.isArray(safeBoard.right) ? [...safeBoard.right] : [],
  }
  if (Array.isArray(safeBoard.panels)) {
    for (const p of safeBoard.panels) {
      if (!isRecord(p)) continue
      if (p.zone === 'left') zones.left.push(p)
      else if (p.zone === 'right') zones.right.push(p)
      else {
        const id = typeof p.id === 'string' ? p.id : 'unnamed-panel'
        addError(
          'board/invalid-zone',
          id,
          `Board panel "${id}" has missing or unrecognized zone "${p.zone ?? 'undefined'}". Only "left" and "right" Surround side zones are allowed.`,
          'Assign every board panel to zone "left" (established work) or "right" (exploration).',
        )
      }
    }
  }

  // Centre anchor invariants
  if (isRecord(safeBoard.center)) {
    const c = safeBoard.center
    if (c.hidden === true || c.displaced === true) {
      addError(
        'layout/centre-anchor',
        'center',
        'Central conversation column must never be hidden or displaced when side zones change.',
        'Preserve the bright central reading column and collapse side instruments instead.',
      )
    }
    if (c.focusPreserved === false || c.scrollAnchored === false) {
      addError(
        'layout/centre-anchor',
        'center',
        'Central conversation lost keyboard focus or scroll anchor during a side-zone layout change.',
        'Maintain focus continuity and scroll anchoring across side-zone transitions.',
      )
    }
  }

  for (const zoneName of ['left', 'right']) {
    const panels = zones[zoneName].filter(isRecord)
    const visiblePanels = panels.filter(
      (p) => p.visible !== false && p.presentation !== 'hidden' && p.presentation !== 'dismissed' && p.status !== 'dismissed',
    )

    let fullCount = 0
    for (const panel of visiblePanels) {
      const id = typeof panel.id === 'string' ? panel.id : `${zoneName}-panel`
      const kind = String(panel.kind ?? panel.type ?? panel.family ?? '').toLowerCase()
      const presentation = panel.presentation ?? panel.mode ?? (panel.compact === true ? 'compact' : 'full')
      const isUserPinned = panel.stability === 'fixed' || panel.pinned === true

      if (presentation === 'full') fullCount += 1

      // Zone contract check
      if (zoneName === 'left' && RIGHT_ZONE_KINDS.has(kind) && !isUserPinned) {
        addWarning(
          'layout/zone-contract',
          id,
          `Panel "${id}" (kind="${kind}") is placed in the left zone (established work), but "${kind}" belongs in the right zone (exploration instruments) unless user-pinned.`,
          'Place exploratory instruments on the right, or mark stability: "fixed" if explicitly pinned left by the human.',
        )
      }
      if (zoneName === 'right' && LEFT_ZONE_KINDS.has(kind) && !isUserPinned) {
        addWarning(
          'layout/zone-contract',
          id,
          `Panel "${id}" (kind="${kind}") is placed in the right zone (exploration), but "${kind}" belongs in the left zone (established work) unless user-pinned.`,
          'Place summaries, decisions, tasks, and entities on the left, or mark stability: "fixed" if pinned right by the human.',
        )
      }

      // Frame explanation completeness check
      const missingFields = []
      if (!hasNonEmptyText(panel.why)) missingFields.push('why')
      if (!isValidSourceTurn(panel.sourceTurn)) missingFields.push('sourceTurn')
      if (!isValidOmitted(panel.omitted)) missingFields.push('omitted')

      if (missingFields.length > 0) {
        addError(
          'trust/frame-explanation-complete',
          id,
          `Visible board instrument "${id}" is missing required frame explanation field(s): ${missingFields.join(', ')}.`,
          'Every visible board instrument must disclose why it appeared, its sourceTurn, and what was omitted.',
        )
      }
    }

    // Working-memory density budget per side zone
    if (fullCount > 2) {
      addError(
        'layout/working-memory-density',
        zoneName,
        `${zoneName} zone has ${fullCount} full-expanded instruments (hard maximum is 2 full per side zone).`,
        'Compact older instruments into compact cards so at most 1–2 full views occupy a side zone.',
      )
    } else if (fullCount > 1) {
      addWarning(
        'layout/working-memory-density',
        zoneName,
        `${zoneName} zone has ${fullCount} full-expanded instruments (recommended target is ≤1 full per side zone).`,
        'Consider compacting secondary instruments to keep visual scanning effortless.',
      )
    }

    if (visiblePanels.length > 4) {
      addError(
        'layout/working-memory-density',
        zoneName,
        `${zoneName} zone has ${visiblePanels.length} visible instruments (hard maximum is 4 visible per side zone).`,
        'Dismiss or archive excess instruments to stay within the 4-object side-zone budget.',
      )
    }
  }

  const errors = diagnostics.filter((d) => d.severity === 'error')
  const warnings = diagnostics.filter((d) => d.severity === 'warning')

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    diagnostics,
  }
}

// ---------------------------------------------------------------------------
// 3. checkStabilityTransition — Formal `fixed | predictable | proposed` Machine
// ---------------------------------------------------------------------------

/**
 * Validate and apply a transition in the Blackboard stability & authority state machine.
 *
 * Invariants:
 *  - `assistant` / `policy` can NEVER evict, relocate, auto-compact, rename, or overwrite
 *    a `fixed` view or accepted record (`FORBIDDEN_FIXED_MUTATION`).
 *  - `proposed → fixed` requires `actor === 'human'`, `origin === 'host-chrome'`, and
 *    `basisRevision === current.revision` (`REQUIRES_HOST_CHROME_CONSENT` / `STALE_REVISION`).
 *  - A `dismissed` view cannot be auto-opened by `assistant` / `policy` (`DISMISSED_VETO`);
 *    only explicit `actor === 'human'` reopen or a downgraded `proposed` offer is allowed.
 *
 * @param {object} current - `{ id, stability, revision, status?, zone?, title?, acceptedRecord? }`
 * @param {object} transition - `{ action, actor, origin?, basisRevision?, targetStability?, targetZone?, nextTitle?, reason?, timestamp? }`
 * @returns {{ allowed: true, nextState: object, auditEntry: object } | { allowed: false, code: string, reason: string }}
 */
export function checkStabilityTransition(current, transition) {
  if (!isRecord(current) || !isRecord(transition)) {
    return {
      allowed: false,
      code: 'INVALID_TRANSITION',
      reason: 'Both current state and transition must be objects.',
    }
  }

  const stability = current.stability
  const rawRevision = current.revision
  const status = current.status ?? 'open'
  const { action, actor, origin, basisRevision, targetStability, targetZone, nextTitle, reason, timestamp } = transition

  if (!VALID_STABILITIES.has(stability)) {
    return {
      allowed: false,
      code: 'INVALID_STABILITY',
      reason: `Unknown current stability tier "${stability}". Expected fixed | predictable | proposed.`,
    }
  }

  if (!VALID_ACTORS.has(actor)) {
    return {
      allowed: false,
      code: 'INVALID_TRANSITION',
      reason: `Unknown actor "${actor}". Expected human | assistant | policy.`,
    }
  }

  if (typeof action !== 'string' || !VALID_TRANSITION_ACTIONS.has(action)) {
    return {
      allowed: false,
      code: 'UNKNOWN_ACTION',
      reason: `Unknown or disallowed transition action "${action}".`,
    }
  }

  if (targetStability !== undefined && !VALID_STABILITIES.has(targetStability)) {
    return {
      allowed: false,
      code: 'INVALID_STABILITY',
      reason: `Invalid targetStability "${targetStability}". Expected fixed | predictable | proposed.`,
    }
  }

  if (targetZone !== undefined && !VALID_ZONES.has(targetZone)) {
    return {
      allowed: false,
      code: 'INVALID_ZONE',
      reason: `Invalid targetZone "${targetZone}". Only "left" or "right" Surround side zones are allowed.`,
    }
  }

  if (typeof rawRevision !== 'number' || !Number.isFinite(rawRevision)) {
    return {
      allowed: false,
      code: 'STALE_REVISION',
      reason: `Current revision (${rawRevision}) on "${current.id ?? 'unnamed'}" must be a finite number.`,
    }
  }
  const revision = rawRevision

  if (basisRevision !== undefined && (typeof basisRevision !== 'number' || !Number.isFinite(basisRevision))) {
    return {
      allowed: false,
      code: 'STALE_REVISION',
      reason: `Transition basisRevision (${basisRevision}) on "${current.id ?? 'unnamed'}" must be a finite number.`,
    }
  }

  const isAutomated = actor !== 'human'
  const isProtectedFixed = stability === 'fixed' || current.acceptedRecord === true
  const wantsPromotionToFixed =
    targetStability === 'fixed' ||
    action === 'accept' ||
    action === 'pin' ||
    (action === 'promote' && (stability === 'proposed' || targetStability === 'fixed'))

  // 1. Protect `fixed` views and accepted records from ANY non-human mutating/downgrading action
  if (isProtectedFixed && isAutomated && FIXED_FORBIDDEN_ACTIONS.has(action)) {
    return {
      allowed: false,
      code: 'FORBIDDEN_FIXED_MUTATION',
      reason: `Actor "${actor}" cannot perform "${action}" on fixed view or accepted record "${current.id ?? 'unnamed'}". Only explicit human action may alter a fixed view.`,
    }
  }

  // 2. Block assistant/policy self-promotion from `proposed` or `proposed-offer` to `predictable` or `fixed`
  if ((stability === 'proposed' || status === 'proposed-offer') && isAutomated) {
    const attemptsSelfPromotion =
      targetStability === 'predictable' ||
      targetStability === 'fixed' ||
      action === 'accept' ||
      action === 'pin' ||
      action === 'promote' ||
      action === 'unpin' ||
      action === 'downgrade'
    if (attemptsSelfPromotion) {
      return {
        allowed: false,
        code: 'REQUIRES_HOST_CHROME_CONSENT',
        reason: `Actor "${actor}" cannot self-promote proposed view "${current.id ?? 'unnamed'}" to "${targetStability ?? 'predictable/fixed'}". Explicit human consent via host-chrome is required.`,
      }
    }
  }

  // 3. Enforce human + host-chrome consent + exact finite basisRevision for ANY transition targeting `fixed`
  if (wantsPromotionToFixed) {
    if (actor !== 'human' || origin !== 'host-chrome') {
      return {
        allowed: false,
        code: 'REQUIRES_HOST_CHROME_CONSENT',
        reason: `Promoting or pinning "${current.id ?? 'unnamed'}" to fixed requires actor="human" via origin="host-chrome" (got actor="${actor}", origin="${origin ?? 'none'}").`,
      }
    }
    if (typeof basisRevision !== 'number' || !Number.isFinite(basisRevision) || basisRevision !== revision) {
      return {
        allowed: false,
        code: 'STALE_REVISION',
        reason: `Cannot promote "${current.id ?? 'unnamed'}" to fixed: basisRevision (${basisRevision}) does not match current revision (${revision}).`,
      }
    }
  }

  // 4. Require exact finite basisRevision on all destructive/mutating actions (`accept`, `overwrite`, `evict`, `unpin`)
  if (REVISION_REQUIRED_ACTIONS.has(action)) {
    if (typeof basisRevision !== 'number' || !Number.isFinite(basisRevision) || basisRevision !== revision) {
      return {
        allowed: false,
        code: 'STALE_REVISION',
        reason: `Action "${action}" on "${current.id ?? 'unnamed'}" requires an exact finite basisRevision matching current revision (${revision}); got ${basisRevision}.`,
      }
    }
  }

  // 5. General stale-revision guard whenever basisRevision is supplied
  if (basisRevision !== undefined && basisRevision !== revision) {
    return {
      allowed: false,
      code: 'STALE_REVISION',
      reason: `Transition "${action}" on "${current.id ?? 'unnamed'}" rejected: basisRevision (${basisRevision}) is stale against current revision (${revision}).`,
    }
  }

  // 6. Dismissed veto: assistant/policy may not auto-open a dismissed view
  if (status === 'dismissed' && isAutomated) {
    const isDowngradedOffer = action === 'propose' && targetStability === 'proposed'
    if (!isDowngradedOffer) {
      return {
        allowed: false,
        code: 'DISMISSED_VETO',
        reason: `View "${current.id ?? 'unnamed'}" was dismissed by the human; "${actor}" cannot auto-open or mutate it via "${action}". Downgrade to a "proposed" offer or wait for explicit human reopen.`,
      }
    }
  }

  // 7. Compute next state
  const nextState = {
    ...current,
    revision: revision + 1,
  }

  if (action === 'accept' || action === 'pin' || (action === 'promote' && wantsPromotionToFixed)) {
    nextState.stability = 'fixed'
    nextState.status = 'open'
  } else if (action === 'unpin' || action === 'downgrade') {
    nextState.stability = targetStability && VALID_STABILITIES.has(targetStability) ? targetStability : 'predictable'
  } else if (action === 'propose') {
    nextState.stability = 'proposed'
    nextState.status = status === 'dismissed' ? 'proposed-offer' : 'proposed'
  } else if (action === 'dismiss') {
    nextState.status = 'dismissed'
  } else if (action === 'evict') {
    nextState.status = 'evicted'
  } else if (action === 'recede') {
    nextState.status = 'receded'
  } else if (action === 'compact' || action === 'auto-compact') {
    nextState.status = 'compact'
  } else if (action === 'expand' || action === 'reopen' || action === 'open' || action === 'restore') {
    nextState.status = 'open'
    if (targetStability && VALID_STABILITIES.has(targetStability)) {
      nextState.stability = targetStability
    }
    if (targetZone) nextState.zone = targetZone
  } else if (action === 'move' || action === 'relocate') {
    if (targetZone) nextState.zone = targetZone
  } else if (action === 'rename') {
    if (typeof nextTitle === 'string' && nextTitle.trim().length > 0) {
      nextState.title = nextTitle.trim()
    }
  } else if (action === 'overwrite' || action === 'update') {
    if (targetStability && VALID_STABILITIES.has(targetStability)) {
      nextState.stability = targetStability
    }
    if (targetZone) nextState.zone = targetZone
    if (typeof nextTitle === 'string' && nextTitle.trim().length > 0) {
      nextState.title = nextTitle.trim()
    }
  }

  const auditEntry = {
    id: current.id ?? null,
    action,
    actor,
    origin: origin ?? null,
    fromStability: stability,
    toStability: nextState.stability,
    fromStatus: status,
    toStatus: nextState.status ?? status,
    fromRevision: revision,
    toRevision: nextState.revision,
    reason: reason ?? null,
    timestamp: timestamp ?? new Date().toISOString(),
  }

  return {
    allowed: true,
    nextState,
    auditEntry,
  }
}

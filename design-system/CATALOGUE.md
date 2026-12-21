# Blackboard Unified Catalogue Reference (Layer 2)

This document is the human-readable reference for Blackboard's unified 4-layer catalogue (`design-system/catalogue/catalogue.mjs`). It reconciles three previously separate repo inventories—the **18 morphology families** (`research/surround-16/MORPHOLOGY.md`), the **24 generative UI patterns** (`research/generative-ui-01/docs/02-pattern-catalogue.md`), and the **33 composition primitives** (`research/generative-ui-01/lab/src/compose/schema.ts`)—into one coherent system with **4 pragmatic v1 additions** (**37 primitives**, **22 active form patterns**, **6 behaviour rules**, **5 trust rules**).

---

## 1. Two Distinct Axes (Never Conflated)

Every entry in the catalogue distinguishes **runtime authority/surprise** from **engineering evidence readiness**:

| Axis | Allowed Values | Meaning | Owner |
| --- | --- | --- | --- |
| **`stability`** | `fixed` · `predictable` · `proposed` | Issue #44's adaptive-UI permanence & surprise contract. Controls whether the host/assistant may move, compact, or evict a live panel. | **Host runtime & human** (never declared inside a model-authored surface). |
| **`maturity`** | `proven` · `candidate` · `experimental` · `deferred` | Engineering & empirical evidence readiness of a primitive, family, or pattern. | **Catalogue governance** (promoted via cross-domain tests & studies). |

---

## 2. 18-Family Reconciliation Table

| # | Family | Core Knowledge Question | Status | Maturity | Form Patterns | Primitives | Surround 16 Object | Studio Leaf |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **`collection`** | Several objects can be browsed, filtered, or summarised together | `covered` | `proven` | `#2`, `#3`, `#4`, `#10`, `#17` | `each`, `table`, `grid`, `search`, `choice`, `segmented`, `toggle`, `metric` | Summary | `table / list` |
| 2 | **`comparison`** | Alternatives share interpretable attributes and trade-offs | `covered` | `proven` | `#5`, `#6`, `#7` | `matrix`, `bars`, `slider`, `each`, `table`, `disclosure` | Comparison | `compare.matrix` |
| 3 | **`network`** | Entities connect through named relationships | `covered` | `proven` | `#8`, `#19` | `graph`, `custom` | Decisions | `graph` |
| 4 | **`dependency`** | The direction of a relationship or prerequisite matters | `covered` | `proven` | `#8`, `#9` | `graph`, `gantt` | Timeline | `plan.graph` |
| 5 | **`correlation`** | Paired observations can be compared across two dimensions | `covered` | `proven` | `#18`, `#19` | `dots`, `matrix`, `field`, `custom` | — | `dots / field` |
| 6 | **`sequence`** | Events or phases have a meaningful chronological order | `covered` | `proven` | `#9`, `#16` | `gantt`, `steps`, `each` | Timeline | `plan.timeline` |
| 7 | **`process`** | Inputs pass through named stages or operations | `covered` | `proven` | `#15` | `steps`, `bars`, `callout`, `toggle` | — | `explain` |
| 8 | **`simulation`** | Defined human inputs drive a deterministic host calculation | `covered` | `proven` | `#14`, `#9` | `slider`, `metric`, `gantt`, `bars` | Timeline | `cost` |
| 9 | **`sensitivity`** | Varying inputs can reverse a recommendation or conclusion | `covered` | `proven` | `#18` | `field`, `slider`, `callout` | — | `tipping` |
| 10 | **`decision`** | Choices have criteria, consequences, and gated commitments | `covered` | `proven` | `#11` | `choice`, `tabs`, `button`, `callout`, `cite` | Decisions | `decision` |
| 11 | **`argumentation`** | Claims have sources, strength, support, or conflict | `covered` | `proven` | `#12`, `#13` | `table`, `cite`, `tabs`, `prose`, `badge`, `disclosure` | Evidence | `evidence` |
| 12 | **`entity`** | One identifiable object has structured attributes and provenance | `v1-new` | `candidate` | `#25` Entity Card | `entity`, `keyvalue`, `badge`, `cite` | Entity Sheet *(new v1)* | — |
| 13 | **`state`** | Entities occupy discrete states with meaningful transitions | `v1-new` | `candidate` | `#26` State Board | `board`, `badge`, `button` | Tasks *(new v1)* | — |
| 14 | **`composition`** | Quantities share a meaningful part-to-whole total | `v1-new` | `candidate` | `#27` Stacked Breakdown | `breakdown`, `bars`, `metric` | — *(new v1)* | — |
| 15 | **`evolution`** | A measure or object changes over ordered time | `v1-new` | `experimental` | `#28` Trend Sparkline | `trend`, `metric`, `cite` | — *(new v1)* | — |
| 16 | **`anatomy`** | Components occupy identifiable visual parts of a physical or diagrammatic whole | `deferred` | `deferred` | `#19` *(escape hatch)* | `custom` | — | — |
| 17 | **`spatial`** | Geographic position, floorplan coordinates, or proximity carries meaning | `deferred` | `deferred` | `#19` *(escape hatch)* | `custom`, `dots` | — | — |
| 18 | **`hierarchy`** | Recursive parent-and-child relations are structurally meaningful | `deferred` | `deferred` | — *(shallow outline via `disclosure`)* | `disclosure`, `stack`, `region` | — | — |

---

## 3. Separation of Behaviour Rules, Trust Rules & Form Patterns

The earlier 24-pattern catalogue mixed **interaction/host invariants** with **visual form patterns**. In Layer 2 (`design-system/catalogue/catalogue.mjs`) they are separated cleanly:

### 3.1 Six Behaviour Rules (`P1`, `P20`–`P24`)

| ID | # | Rule | Category | Host Invariant | Human Invariant |
| --- | --- | --- | --- | --- | --- |
| `P1` | `#1` | **Prose first, no surface** | `escalation-to-surface` | A turn may emit zero surface operations and must leave existing workspace objects untouched when prose suffices. | Simple questions stay light and readable in the paper transcript without visual clutter or unsolicited panels. |
| `P20` | `#20` | **Inline preview, persistent object** | `continuity` | Inline preview and lifted board sheet share one object identity and one state store; focus, drafts, and edits survive the lift. | The person can always see where an object came from and jump between the transcript turn and the live sheet. |
| `P21` | `#21` | **Evolve, don’t replace** | `reconciliation` | State reconciliation retains every human-modified variable whose name and kind still match, and rejects patches with a stale `basisRevision`. | Weights, filters, selections, and schedule shifts remain intact while the assistant adds detail or switches framing. |
| `P22` | `#22` | **Question from the surface** | `bidirectional-context` | A `button(do: ask)` inserts a visible user turn tagged "from the surface" in host chrome and never triggers hidden tool calls. | Asking a question and executing a consequential action look and behave unmistakably differently. |
| `P23` | `#23` | **Honest controls** | `trust-boundary` | Static validation rejects effect-promising labels on non-invoke controls and host-impersonating copy; runtime host chrome labels every button kind and names the real effect. | Every button, slider, and confirmation dialog truthfully states whether it changes local view state, asks in chat, or requests a gated effect. |
| `P24` | `#24` | **Streaming skeleton** | `progressive-rendering` | Partial streams are strictly non-interactive and discarded atomically on validation failure, leaving the previously accepted surface identical. | The person sees progress immediately without ever clicking half-formed or inconsistent controls. |

### 3.2 Five Trust Rules (`T1`–`T5` from `catalogue.mjs`)

| ID | Name | Rule | Host Invariant | Human Invariant |
| --- | --- | --- | --- | --- |
| `T1` | **Data-only compositions, zero code in surfaces** | Surfaces consist exclusively of flat schema-validated primitive nodes, JSON Pointers into the host fact document, declared state bindings, and named host queries—never HTML, CSS, URLs, or scripts. | Schema rejects unknown node types, excess properties, markup, and URLs; custom visualisations run only as pre-registered artifacts in opaque-origin sandboxed iframes. | Rendering a model-proposed view never grants execution authority or injects unstyled/spoofed markup into the workspace. |
| `T2` | **Unforgeable Host Chrome for framing, approvals & refusals** | Provenance drawers (`?` Why), consequential approval docks, policy refusal banners, and provider status lamps are rendered strictly by the host using the reserved dark-ground + 3px diagonal knurl + 4px left-rail visual grammar. | Generated surfaces can only render light-plate primitives and cannot instantiate `.bb-host-*` chrome or intercept host controls. | The person can tell at a glance what the trusted application is certifying versus what the model proposed. |
| `T3` | **Gated consequential commitment** | Action execution is separated from rendering: consequential `invoke` requests resolve arguments against the fact document and pause in a host-drawn approval dock until the human explicitly confirms. | At press time the host re-reads the stored surface node, validates arguments via `checkInvocation`, and executes effects solely on human click inside host approval chrome. | No model turn or misleading button label can record a decision, modify external systems, or commit a change without transparent confirmation. |
| `T4` | **Fact-bound provenance & redacted context boundary** | Citations resolve solely against the host fact document; outgoing model context packets carry only declared shared human state (`share: true`), entity IDs, and interaction kinds—never untrusted displayed text or private local UI state. | Disabling Board Context redacts workspace state at the request boundary, cancels in-flight turns, and ignores late completions; literal metrics outside facts are explicitly flagged. | The person controls what workspace context flows to the model and can verify every cited claim back to its source. |
| `T5` | **Identity, revision & stability permanence** | Accepted objects (`fixed`), completed historical records, and human-entered edits retain their subject identity and revision history across recomposition, scenario branching, and topic shifts. | Stability state machine forbids assistant or policy eviction of `fixed` objects, requires `actor === "human"` + `origin === "host-chrome"` + matching `basisRevision` to promote `proposed → fixed`, and enforces dismissed vetoes. | Changing your mind or exploring an alternative never mutates completed tasks or silently erases pinned work. |

### 3.3 Twenty-Two Active Form Patterns (`#2`–`#19` + `#25`–`#28`)

- **Core 18 (`#2`–`#19`):** `#2` Lead sentence + figure, `#3` Executive summary with signals, `#4` Same facts as brief, `#5` Weighted comparison matrix, `#6` Options as reading columns, `#7` Verdict first (table on demand), `#8` Dependency network, `#9` Timeline with critical path & what-if delays, `#10` Ledger sorted by what matters, `#11` Decision workspace with gated commitment, `#12` Evidence explorer, `#13` Synthesis with tabs by lens, `#14` Adjustable scenario calculator, `#15` Interactive technical explanation, `#16` Conversational planning board, `#17` Multi-dimensional filter, `#18` Tipping map (sensitivity field), `#19` Embedded custom surface.
- **New Pragmatic v1 (`#25`–`#28`):** `#25` Entity Card (`entity`), `#26` State Board (`board`), `#27` Stacked Breakdown (`breakdown`), `#28` Trend Sparkline (`trend`).

---

## 4. Detailed Specifications: 4 New v1 Families & Primitives

### 4.1 `entity` — Entity Card / Fact Sheet (Pattern `#25`, Family: `entity`, Maturity: `candidate`)
- **Use when:** A single identifiable subject (a candidate vendor, concert venue, milestone, or policy) needs its structured attributes, status, and source provenance pinned for reference.
- **Avoid when:** Comparing ≥2 entities side by side (use `#5` / `#6`), or listing >5 homogeneous items (use `#10`).
- **Default Zone:** Left (*established reference object*).
- **Core Properties:** `id`, `type: 'entity'`, `title`, `subtitle?`, `statusText?`, `tone?` (must pair with `statusText`/`glyph`), `fields: [{ label, value, unit? }]` (max 8), `sources?` (host-resolved citations).
- **Lifecycle:**
  - *Inline:* Single-line named card with headline status & 2 key attributes.
  - *Working:* Structured fact sheet with unit-bearing attributes and expandable citations.
  - *Compact:* Name, status badge, and 1 decisive figure.
  - *Candidate Context:* Entity ID + focused attribute key.
- **Accessibility:** Semantic `<article>` / `<dl>` definition list with `aria-labelledby`; non-neutral status badge pairs tone + text + glyph.
- **Explanation Template:** `why`: *"Keeps verified attributes of {entity} accessible while comparing alternatives."* · `omitted`: *"Unverified notes or withheld private fields."*

### 4.2 `board` — State Board / Kanban (Pattern `#26`, Family: `state`, Maturity: `candidate`)
- **Use when:** Work items occupy discrete lifecycle columns (e.g., `To do`, `In progress`, `Blocked`, `Done`) and humans need to inspect status distribution and move items across states.
- **Avoid when:** There are >5 status columns (violates categorical budget) or strict calendar dates/overlaps dominate (use `gantt`).
- **Default Zone:** Left (*committed work & task state*).
- **Core Properties:** `id`, `type: 'board'`, `title`, `columns: [{ id, label, tone? }]` (2–5 columns), `cards` / `from` with `{ id, title, columnId, owner?, sourceTurn?, tone? }`, `moveAction` (human-initiated state transition).
- **Lifecycle:**
  - *Inline:* Summary strip showing item counts per status column.
  - *Working:* Interactive multi-column board preserving task ID, origin turn, and human move provenance (`movedBy: user`).
  - *Compact:* Column count chips (`3 To do · 2 Active · 4 Done`).
  - *Candidate Context:* Focused card ID, current status, and human-initiated transitions.
- **Accessibility:** Every drag-and-drop move MUST have a full keyboard equivalent: explicit per-card **"Move to…"** menu + **`Alt+ArrowLeft` / `Alt+ArrowRight`** (and `Alt+ArrowUp` / `Alt+ArrowDown`) with focus preserved on the moved card and polite live-region announcement (`aria-live="polite"`).
- **Explanation Template:** `why`: *"Tracks concrete commitments and status transitions derived from accepted decisions."* · `omitted`: *"Rejected scenario tasks and archived items."*

### 4.3 `breakdown` — Part-to-Whole Stacked Bar (Pattern `#27`, Family: `composition`, Maturity: `candidate`)
- **Use when:** Quantities share a meaningful total (budget allocation, effort hours, risk exposure share, venue cost structure) and proportional composition matters.
- **Avoid when:** Parts do not sum to a coherent total, values are negative, or there are >5 segments (group tail into `"Other"`).
- **Default Zone:** Right (*quantitative exploration*).
- **Core Properties:** `id`, `type: 'breakdown'`, `title`, `unit` (required), `total?`, `min: 0` (zero-baseline enforced), `segments: [{ id?, label, value, share?, category? }]` (1–5 segments mapped to `k0`–`k4` + SVG hatch/pattern).
- **Lifecycle:**
  - *Inline:* Single horizontal zero-based stacked bar with total figure and top-2 segment labels.
  - *Working:* Stacked bar + tabular legend with exact values, percentages, and CVD hatch swatches (`k0`–`k4`).
  - *Compact:* Total figure + leading segment share (`Total €14,200 · Venue 48%`).
  - *Candidate Context:* Selected segment ID + total + unit.
- **Accessibility:** `<figure>` with `<figcaption>`, `role="img"` summary on the SVG bar, plus an accessible tabular/list legend pairing `k0`–`k4` color swatches with distinct hatch patterns and exact text values (never color-only).
- **Explanation Template:** `why`: *"Shows how individual components contribute to the overall {unit} total."* · `omitted`: *"Zero-value categories or excluded scenario line items."*

### 4.4 `trend` — Trend / Sparkline with Baseline & Delta (Pattern `#28`, Family: `evolution`, Maturity: `experimental`)
- **Use when:** A single key measure changes over ≥2 ordered time points or revision turns (score trajectory, budget drift, schedule margin history) and direction + delta relative to baseline matter.
- **Avoid when:** Fewer than 2 observations exist without an explicit `empty` fallback message, or multi-series clutter (>5 series) obscures the baseline.
- **Default Zone:** Right (*analytical evolution*).
- **Core Properties:** `id`, `type: 'trend'`, `title`, `unit` (required), `points: [{ x, y, note? }]` (≥2 points, or explicit `empty` fallback), `baseline?` (reference horizontal rule), `delta?` (computed change vs baseline/first point), `tone?` (paired with explicit signed delta text).
- **Lifecycle:**
  - *Inline:* Compact sparkline beside current value and signed delta (`+12 pts vs Turn 1`).
  - *Working:* SVG sparkline with baseline rule, start/end/min/max callouts, unit label, and hover/focus point readout.
  - *Compact:* Latest figure + signed delta + directional glyph (`▲ +12 pts`).
  - *Candidate Context:* Selected time point, baseline value, and net delta.
- **Accessibility:** SVG exposes `role="img"` with full summary `aria-label` (start, end, min, max, delta, unit), keyboard-focusable point list or accessible data table fallback, and non-color directional glyphs (`▲` / `▼` / `—`) alongside signed text.
- **Explanation Template:** `why`: *"Tracks how {metric} evolved across turns/revisions relative to baseline."* · `omitted`: *"Intermediate aborted drafts and unaccepted drag ticks."*

---

## 5. Deferred Families & Promotion Criteria

| Family | Status | Escape Hatch in v1 | Deferral Reason | Promotion Criteria for v2 |
| --- | --- | --- | --- | --- |
| **`anatomy`** | `deferred` | `custom` (sandboxed host-registered artifact) | Spatial callout pinning on bespoke diagrams/schematics cannot be expressed safely via generic JSON layout without coordinate-fragile overlap and severe accessibility debt. | Verified accessible SVG/hotspot contract across ≥2 unrelated domains, keyboard-navigable callout order, and non-overlapping layout at 390 px & 1440 px. |
| **`spatial`** | `deferred` | `custom` (maps/floorplans) or `dots` (2D scatter) | Geographic maps and floorplans require external tile/projection engines, heavy runtime dependencies, and bespoke zoom/pan accessibility outside Blackboard's zero-dep v1 core. | Zero-external-tracker vector projection or vetted host artifact contract + full keyboard landmark navigation + ≥2 domain evaluations showing superiority over structured tables/dots. |
| **Complex `hierarchy`** | `deferred` | `disclosure` + nested `stack`/`region` (covers shallow 2–3 level outlines) | Deep interactive treeviews, sunbursts, and treemaps carry high working-memory and keyboard-roving-tabindex complexity while rarely arising in conversational decision work. | Demonstrated failure of `disclosure` + `table` on ≥2 real multi-level domain tasks + complete W3C ARIA APG `tree` / `treegrid` keyboard suite passing automated axe checks. |

---

## 6. Complete 37-Primitive Perceptual Encoding Table

The 33 primitives from `research/generative-ui-01/lab/src/compose/schema.ts` plus the 4 new v1 primitives (`entity`, `board`, `breakdown`, `trend`), mapped directly to `PRIMITIVES` in `design-system/catalogue/catalogue.mjs` (Bertin's visual variables and Cleveland & McGill's perceptual accuracy hierarchy: *Rank 1 = Position on common scale*, *Rank 2 = Position on non-aligned scales*, *Rank 3 = Length*, *Rank 4 = Direction/Slope*, *Rank 5 = Area*, *Rank 6 = Shading/Color saturation*, *Rank 7 = Color hue*, *`null` = Structural/textual/non-quantitative*):

| # | Primitive | Category | Bertin Channels | Cleveland Rank | Data Types | `supportsCompact` | Maturity | ARIA Pattern |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `stack` | `layout` | `position` | `null` | `structural` | `true` | `proven` | `group` |
| 2 | `row` | `layout` | `position` | `null` | `structural` | `true` | `proven` | `group` |
| 3 | `grid` | `layout` | `position` | `null` | `structural` | `true` | `proven` | `group` |
| 4 | `split` | `layout` | `position` | `null` | `structural` | `true` | `proven` | `region` |
| 5 | `region` | `layout` | `position` | `null` | `structural` | `true` | `proven` | `region` |
| 6 | `tabs` | `layout` | `position`, `shape` | `null` | `categorical` | `true` | `proven` | `tablist` |
| 7 | `disclosure` | `layout` | `position`, `shape` | `null` | `hierarchical`, `structural` | `true` | `proven` | `disclosure` |
| 8 | `when` | `layout` | — | `null` | `boolean` | `true` | `proven` | — |
| 9 | `each` | `layout` | `position` | `null` | `collection` | `true` | `proven` | `list` |
| 10 | `heading` | `text` | `size`, `position` | `null` | `text` | `true` | `proven` | `heading` |
| 11 | `prose` | `text` | `position`, `size` | `null` | `text` | `true` | `proven` | — |
| 12 | `label` | `text` | `position`, `size` | `null` | `text` | `true` | `proven` | — |
| 13 | `badge` | `text` | `color`, `shape` | `null` | `categorical`, `status` | `true` | `proven` | — |
| 14 | `metric` | `text` | `size`, `color` | `null` | `quantitative` | `true` | `proven` | — |
| 15 | `callout` | `text` | `color`, `shape`, `texture` | `null` | `text`, `status` | `true` | `proven` | `note` |
| 16 | `keyvalue` | `text` | `position` | `null` | `entity`, `categorical`, `quantitative` | `true` | `proven` | `definition-list` |
| 17 | `cite` | `text` | `shape`, `color` | `null` | `provenance` | `true` | `proven` | — |
| 18 | `divider` | `text` | `position` | `null` | `structural` | `true` | `proven` | `separator` |
| 19 | `table` | `data` | `position`, `size`, `color` | `3` | `collection`, `quantitative`, `categorical` | `true` | `proven` | `table` |
| 20 | `bars` | `data` | `position`, `size`, `color`, `texture` | `1` | `quantitative`, `categorical` | `true` | `proven` | `img-with-table-fallback` |
| 21 | `matrix` | `data` | `position`, `value`, `size`, `color` | `6` | `quantitative`, `ordinal`, `categorical` | `true` | `proven` | `grid` |
| 22 | `graph` | `data` | `position`, `shape`, `color` | `1` | `network`, `dependency` | `false` | `proven` | `img-with-list-fallback` |
| 23 | `gantt` | `data` | `position`, `size`, `color`, `texture` | `1` | `temporal`, `dependency`, `quantitative` | `true` | `proven` | `img-with-keyboard-controls` |
| 24 | `dots` | `data` | `position`, `shape`, `color` | `1` | `quantitative`, `correlation` | `false` | `proven` | `img-with-table-fallback` |
| 25 | `field` | `data` | `position`, `color`, `texture`, `value` | `6` | `quantitative`, `categorical`, `sensitivity` | `false` | `proven` | `grid` |
| 26 | `steps` | `data` | `position`, `shape`, `color` | `1` | `sequence`, `ordinal` | `true` | `proven` | `tablist` |
| 27 | `slider` | `control` | `position`, `size` | `1` | `quantitative` | `false` | `proven` | `slider` |
| 28 | `segmented` | `control` | `position`, `shape` | `null` | `categorical` | `true` | `proven` | `radiogroup` |
| 29 | `choice` | `control` | `position`, `shape`, `color` | `null` | `categorical` | `true` | `proven` | `radiogroup-or-checkbox-group` |
| 30 | `toggle` | `control` | `position`, `shape` | `null` | `boolean` | `true` | `proven` | `switch` |
| 31 | `search` | `control` | `position` | `null` | `text` | `false` | `proven` | `searchbox` |
| 32 | `button` | `control` | `shape`, `color` | `null` | `action` | `true` | `proven` | `button` |
| 33 | `custom` | `escape-hatch` | `position` | `null` | `spatial`, `anatomy`, `freeform` | `false` | `proven` | `region-sandboxed-iframe` |
| 34 | **`entity`** *(v1)* | `data` | `position`, `shape`, `color` | `null` | `entity`, `categorical`, `provenance` | `true` | `candidate` | `article` |
| 35 | **`board`** *(v1)* | `data` | `position`, `shape`, `color`, `texture` | `null` | `state`, `collection`, `categorical` | `true` | `candidate` | `region-columns-with-move-menu` |
| 36 | **`breakdown`** *(v1)* | `data` | `size`, `position`, `color`, `texture` | `2` | `composition`, `quantitative`, `categorical` | `true` | `candidate` | `img-with-table-fallback` |
| 37 | **`trend`** *(v1)* | `data` | `position`, `orientation`, `color` | `1` | `temporal`, `quantitative`, `evolution` | `true` | `experimental` | `img-with-summary-text` |

---

## 7. Ten Perceptual & Trust Lint Rules (`validator/perceptual-lint.mjs`)

| # | Rule ID | Severity | What it checks |
| --- | --- | --- | --- |
| 1 | `perceptual/no-color-only-quantitative` | `error` | Blocks heat matrices without numeric values/totals, `field` nodes without labeled `legend` entries paired with `hatch`/`pattern`/`glyph`, color-only table columns, or value-hidden charts. |
| 2 | `perceptual/zero-baseline-bars` | `error` | Requires `min === 0` (or default zero) on `bars`, `breakdown`, and `table` meter columns. |
| 3 | `perceptual/max-categorical-palette` | `error` | Caps categorical legends, breakdown segments, series, board columns, and literal matrix columns at ≤5 (`k0`–`k3` + neutral `k4`). |
| 4 | `perceptual/tone-requires-text-or-shape` | `error` | Requires every non-neutral semantic tone (`positive`, `caution`, `critical`, `accent`) to pair with non-empty text or an explicit glyph/shape. |
| 5 | `perceptual/working-memory-zone-budget` | `warning` / `error` | Warns at >4 metrics or >6 side-pane table columns; errors at >6 metrics per surface. |
| 6 | `perceptual/unforgeable-host-chrome` | `error` | Normalizes strings (NFKC + zero-width/soft-hyphen stripping), recursively scans nested arrays/objects (including `children`, `nodes`, and expression-like records), blocks reserved host phrases with generalized separators (`HOST ·`, `HOST REFUSAL`, `APPROVAL REQUIRED`, `VERIFIED DIGEST`, `SYSTEM REFUSAL`, `PINNED BY HOST`, `OFFLINE · REPLAY`, `OFFLINE · SYNTHETIC`, `LIVE PROVIDER`, `Fassung \d+`, `mit Bestätigung`, `fragt im Gespräch`), blocks spoofed `#N`–`#NNN` turn tokens across text-bearing surface fields (`surface.title`, `heading`, `badge`, `callout`, `label`, `button`, `entity`, `prose`), and blocks case-insensitive forbidden keys (`stability`, `hostChrome`, `style`, `styles`, `color`, `background`, `backgroundColor`, `css`, `class`, `className`, `cssClass`). |
| 7 | `perceptual/orange-signal-scarcity` | `warning` | Warns when >2 nodes or >50% of literal rows/cards/segments in a surface use `critical` tone. |
| 8 | `perceptual/cleveland-encoding-fit` | `warning` | Warns on 1D heat matrices (suggests `bars`), degenerate `<2`-entry sensitivity fields, and multi-number comparison tables lacking meters or companion bars. |
| 9 | `perceptual/editorial-density-and-units` | `warning` | Warns on >2 `large` metrics, >600 characters of prose inside a board surface, and unitless numeric data visualizations/metrics. |
| 10 | `perceptual/accessible-labeling-and-bounds` | `error` | Errors on missing accessible labels on controls or data visualizations, non-finite or invalid slider/axis bounds (`!Number.isFinite(min) \|\| !Number.isFinite(max) \|\| min >= max` or `step <= 0`), and `trend`/`dots` with `<2` points lacking an `empty` fallback. |

Board-level layout checks (`lintBoardLayout`) additionally enforce:
- **Valid Side-Zone Assignment** (`board/invalid-zone`, `error`): every panel in `board.panels` must declare `zone: 'left'` or `zone: 'right'` (missing or unrecognized zones such as `'center'`/`'centre'` are rejected).
- **Spatial Zone Contract** (`layout/zone-contract`, `warning` unless user-pinned `fixed`): Left = `summary`, `decisions`, `board`/`tasks`, `entity`; Right = `matrix`/`comparison`, `evidence`, `gantt`/`timeline`, `breakdown`, `trend`, `field`, `dots`, `graph`.
- **Side-Zone Working-Memory Budget** (`layout/working-memory-density`): per side zone, `>1` full-expanded instrument warns, `>2` full-expanded errors, `>4` total visible instruments errors.
- **Frame Explanation Completeness** (`trust/frame-explanation-complete`, `error`): every visible board instrument must declare non-empty `why`, valid `sourceTurn`, and `omitted`.
- **Centre Anchor Invariant** (`layout/centre-anchor`, `error`): the central conversation must never be hidden, displaced, or lose focus/scroll anchor.

---

## 8. Stability Tiers (`fixed` | `predictable` | `proposed`)

Stability is encoded simultaneously across **4 redundant perceptual channels** (never color alone):

| Tier | Border / Texture | Glyph | Host Badge | Calibrated Color | Who May Mutate |
| --- | --- | --- | --- | --- | --- |
| **`fixed`** | Solid 1.5px machined border + subtle pin notch | `■` | `FIXED` *(or `FIXED · PINNED`)* | Deep navy / ink | **Human only.** Any non-human mutating or downgrading action on a `fixed` view or `acceptedRecord` is rejected (`FORBIDDEN_FIXED_MUTATION`). |
| **`predictable`** | Hairline 1px quiet seam | `●` | `PREDICTABLE` *(shown compactly as `LIVE` in showcase panel chrome; canonical tier ID is `predictable`)* | Muted graphite | Human, or workspace policy (e.g., `compact` / `auto-compact` when a newer instrument enters the zone), obeying dismissed vetoes. |
| **`proposed`** | Dashed 1.5px border + diagonal hatch | `◇` | `PROPOSED` | Calibrated ochre (`#7c5d26` text) | Model/policy may suggest; non-human self-promotion to `predictable` or `fixed` is blocked (`REQUIRES_HOST_CHROME_CONSENT`). Any promotion to `fixed` (from `proposed` or `predictable`) requires `actor === 'human'`, `origin === 'host-chrome'`, and exact finite `basisRevision === current.revision`. |

---

## 9. Explicit Caveats & Epistemic Boundaries

To prevent mistaking design hypotheses for established facts, Blackboard records four explicit caveats:

1. **Third-party & practitioner sources:** External comparisons to vendor generative UIs (e.g., OpenUI's technical reconstruction of ChatGPT Intelligent UI, practitioner blogs on adaptive canvases) are third-party observations, not peer-reviewed findings or vendor guarantees.
2. **Working-memory budget is a rough engineering heuristic:** The ~4-chunk ceiling (Cowan's ~4±1 estimate) motivates our side-zone limits (`≤4` visible objects, `≤4` recommended metrics) as a **defensible starting budget**, not a universal psychophysical constant. Domain expertise and task familiarity shift effective chunking substantially.
3. **Catalogue & prose-vs-surface rules are testable hypotheses:** Both the 18-family morphology atlas and the 4-condition heuristic for choosing a surface over prose (`adjust`, `compare >2×2`, `non-linear structure`, `revisited later`) are working heuristics—not proven laws—until validated across unfamiliar prompts and multiple domains.
4. **Strict evidence-level separation:**
   - *Deterministic replay* proves visual layout, state reconciliation, and accessibility mechanics.
   - *Simulated/mock providers* prove schema validation, cancellation, stale-revision refusal, and protocol handling.
   - *Live model runs on unseen turns* are required to claim genuine adaptive language-to-UI fit, and must be reported separately from fixtures.

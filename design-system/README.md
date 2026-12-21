# Blackboard Design System · Editorial Instrument (`PANEL-Next`)

> Bright editorial prose in the centre; tactile, verifiable instruments on the perimeter; authority held visibly by the host and the human.

`design-system/` is the unified visual, taxonomic, and perceptual-trust layer for **Blackboard** (Issue #44). It ships as zero-dependency, standard ESM JavaScript, semantic HTML, and W3C DTCG CSS/JS tokens—runnable directly in Node 22+/26+ and static GitHub Pages with no build step required to serve.

---

## Philosophy: Editorial Instrument (`PANEL-Next`)

Chat transcripts are good for curiosity and poor for ongoing decisions: comparisons scroll away, weights live nowhere you can point to, and unstyled model prose easily masquerades as system authority. **Editorial Instrument (`PANEL-Next`)** resolves this tension through a deliberate contrast between two physical materials:

- **The Paper Centre (Conversation):** A calm, bright, comfortable reading measure (`60–68ch`) where human and model think aloud. The centre never shifts width, hides, or loses scroll/focus anchor when side instruments appear or recede.
- **The Graphite Dotted Field (Perimeter):** A quiet machined dark-graphite workspace carrying tactile instruments—recessed faders, 7-segment scores, dot-matrix status readouts, compact cards, and micro-legends. Left remembers what is established (*summary, decisions, tasks, entities*); right holds what you can inspect or vary (*comparison, evidence, timeline, breakdown, trend, sensitivity*).
- **Unforgeable Host Chrome:** Approvals, verification digests, provider lamps (`LIVE PROVIDER` vs `OFFLINE · REPLAY`), `?` frame-explanation drawers, and stability badges live on a visually and structurally distinct dark machined rail with diagonal knurling. Model-generated surfaces can never draw, style, or mimic this chrome.

---

## Four Historical Pillars

1. **Editorial Typography & Grid Discipline** *(Bringhurst, Swiss grid systems)* — Restraint, hairline seams, scannable typographic hierarchy, explicit units on numbers, and legitimate empty space.
2. **Industrial Instrument Craft (`PANEL`)** *(Dieter Rams / Braun, Teenage Engineering / Teenage Wasteland)* — Physical clarity over decorative glassmorphism: recessed grooves for draggable controls, crisp tabular figures, scarce signal orange reserved for true exceptions, and selectable surface depth (`flat` | `standard` | `machined`).
3. **Perceptual Data Graphics** *(Bertin, Cleveland & McGill, Mackinlay's APT, Tufte)* — Position and aligned length on zero-based scales beat color intensity; categorical hues are capped at 5 CVD-safe values paired with hatches/glyphs; every non-neutral tone carries redundant text or shape.
4. **Mixed-Initiative & Calibrated Trust** *(Engelbart's NLS, Hearsay-II blackboards, Horvitz, Lee & See)* — The model proposes; the host calculates, checks, and renders provenance; the human commits. Surprise is bounded by explicit stability tiers (`fixed` | `predictable` | `proposed`) rather than hidden heuristics.

---

## Adopted Priors & Standards

| Prior / Standard | How Blackboard adopts it |
| --- | --- |
| **Surround 16** (`research/surround-16/16-blackboard-surround.html`) | Immutable interaction reference (Git blob `bc6717730b9edcff9d96654a7ce85c0deff0035b`). Preserves the 3-zone spatial contract, inline-to-board lift, linked provenance tokens, and restrained navy/ochre/orange palette—while fixing WCAG contrast deficits (`ink.muted`, `ochre.text`, `orange.text`, label floors). |
| **W3C DTCG + OKLCH** | Design tokens authored in `tokens/tokens.dtcg.json` with `$type`, `$value`, `$description`, and `$extensions["dev.blackboard.color"]` (`oklch` + verified contrast ratios). Includes 4 CVD-verified categorical hues (`k0`–`k3`) + neutral (`k4`) paired with SVG hatches/glyphs. |
| **W3C ARIA APG** | Keyboard & assistive-tech contracts for `tablist` (390 px Chat/Board switch), `slider` (commit-on-release recessed faders), `radiogroup` (5-segment ratings), `disclosure` (`?` frame inspector), focus-restoring sheets (`"← Back to turn"`), and `Alt+Arrow` + Move-menu Kanban controls. |
| **APT / Vega-Lite Encoding Rules** | Operationalised as deterministic, zero-dependency rules in `validator/perceptual-lint.mjs` (zero-baseline bars, no color-only quantitative maps, Cleveland encoding fit, working-memory budgets). |

---

## 4-Layer Architecture

```text
design-system/
├── package.json                  # Zero-dep ESM scripts (build, test, check, dev on port 4345)
├── tokens/
│   ├── tokens.dtcg.json          # Layer 1: W3C DTCG source of truth (OKLCH, depth, host chrome, stability)
│   ├── build-tokens.mjs          # Zero-dep generator → CSS custom properties + ESM JS module
│   └── generated/
│       ├── tokens.css            # Light/dark tokens, [data-depth], .bb-host-*, .bb-stab-*, .bb-cat-label
│       └── tokens.mjs            # Typed JS token constants for SVG/canvas/tests
├── catalogue/
│   ├── catalogue.mjs             # Layer 2: 18 families, 6 behaviour rules (P1, P20–P24), 5 trust rules (T1–T5), 22 specimens, 37 primitives
│   ├── export-json.mjs           # Deterministic catalogue JSON exporter
│   └── catalogue.json            # Generated machine-readable catalogue snapshot
├── validator/
│   └── perceptual-lint.mjs       # Layer 3: 10 perceptual/trust rules, 3-zone layout linter, stability state machine
├── index.html                    # Layer 4: Interactive zero-build Showcase (?view=workbench|primitives|catalogue)
├── showcase/
│   ├── app.css                   # Showcase layout & specimen styles
│   └── app.mjs                   # Dual-domain Surround workbench, 37-primitive sheet, live linter playground
├── tests/
│   ├── tokens.test.mjs           # DTCG integrity, WCAG contrast across all depth modes & CVD checks
│   ├── catalogue.test.mjs        # Inventory reconciliation & referential completeness
│   ├── validator.test.mjs        # All 10 perceptual rules, layout budgets & adversarial stability attacks
│   └── showcase-smoke.test.mjs   # Showcase DOM shell, CSS token hygiene & fixture lint smoke tests
├── CATALOGUE.md                  # Full human-readable catalogue reference & deferral criteria
└── TRUST-EXPERIMENT.md           # Pre-registered triangulated empirical study protocol
```

---

## Commands

Run from `design-system/` (requires Node 22+ / 26+, zero `npm install` needed):

```sh
# Run the full verification suite (tokens + catalogue + perceptual/stability validator)
npm run check

# Run individual test suites directly
node --test tests/validator.test.mjs

# Serve the static interactive showcase locally
npm run dev
# Opens on http://127.0.0.1:4345/ (or serve repo root via `python3 -m http.server`)
```

Showcase routes:
- `design-system/index.html?view=workbench` — Dual-domain Surround Workbench (University Learning Platform & Neighbourhood Concert Venue)
- `design-system/index.html?view=primitives` — All 37 primitives, 4 new v1 live specimens, OKLCH/CVD ramp, host chrome vs callout
- `design-system/index.html?view=catalogue` — Searchable 18-family reconciliation matrix, behaviour/trust rules, live Perceptual & Stability Linter playground

---

## Evidence Level & Caveats

The interactive showcase (`design-system/index.html`) runs entirely on **offline synthetic data** (`OFFLINE · SYNTHETIC SHOWCASE` in host chrome) with deterministic local scoring and scripted replies—not live LLM inference:

- **What this package verifies:** W3C DTCG token contrast across `flat` / `standard` / `machined` depth modes, CVD-safe categorical pairing, catalogue referential integrity, deterministic perceptual/trust linting, and stability state-machine invariants (`fixed | predictable | proposed`).
- **What it does not prove:** Live model composition quality on unseen prompts, real-world user comprehension, or long-term consent habituation. Those require live-provider runs and the pre-registered study in [TRUST-EXPERIMENT.md](TRUST-EXPERIMENT.md) (see also [CATALOGUE.md §9](CATALOGUE.md#9-explicit-caveats--epistemic-boundaries)).

---

## Adoption Bridge: Teenage Wasteboard (PR #40 / Effect UI)

`design-system/` is designed for incremental, zero-framework-lock-in adoption by **Teenage Wasteboard** (Effect UI workspace, PR #35–#40):

1. **Layer 1 (Tokens & Depth):** Import `design-system/tokens/generated/tokens.css` directly into the Effect UI shell stylesheet. Bind `data-depth="flat|standard|machined"` and `data-motion="normal|reduced"` at the workspace root. Replace legacy grey split-screen surfaces with the Surround bright-paper centre + graphite dotted perimeter tokens, and adopt `.bb-host-*` classes exclusively inside the host chrome layer (never exposed to untrusted surface renderers).
2. **Layer 2 (Catalogue Alignment):** Extend the Effect Schema node union (`33` existing `schema.ts` primitives) with the `4` pragmatic v1 primitives (`entity`, `board`, `breakdown`, `trend` → `37` total) documented in [CATALOGUE.md](CATALOGUE.md). Keep `anatomy`, `spatial`, and deep `hierarchy` deferred behind `custom` / `disclosure` until promotion criteria are met.
3. **Layer 3 (Stage-8 Perceptual & Stability Gate):**
   - Run `lintSurface(surface, { zone })` immediately after the existing 7-stage structural/security validator (`validate.ts`): block commits on `errors` (`perceptual/unforgeable-host-chrome`, `perceptual/zero-baseline-bars`, `perceptual/no-color-only-quantitative`, `perceptual/max-categorical-palette`, `perceptual/tone-requires-text-or-shape`, `perceptual/accessible-labeling-and-bounds`) and log `warnings` to the telemetry/inspector ledger.
   - Run `lintBoardLayout(boardSnapshot)` inside the workspace layout reducer before committing side-zone transitions so the working-memory budget (`≤1` full recommended / `≤2` hard cap, `≤4` visible per side) and mandatory frame explanations (`why`, `sourceTurn`, `omitted`) remain invariant.
   - Gate every panel lifecycle mutation through `checkStabilityTransition(current, transition)` inside the Effect journal/store so `fixed` pins, `acceptedRecord` immutability, host-chrome-only `proposed → fixed` consent with `basisRevision` matching, and `dismissed` vetoes are enforced by construction.
4. **Layer 4 (Empirical Gate):** Use [TRUST-EXPERIMENT.md](TRUST-EXPERIMENT.md) to evaluate the integrated Teenage Wasteboard build across both domains (University Learning Platform and Neighbourhood Concert Venue) before declaring live adaptive layout a net win over a fixed pane or plain transcript.

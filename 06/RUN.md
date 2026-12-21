# Local Preview & Verified Test Report (`06/RUN.md`)

Reproducible commands and verified test results for **Design Mission 06 ("Return to Instruments")**.

---

## 1. Local Preview

Run from the repository root:

```bash
python3 -m http.server 4345 --bind 127.0.0.1
```

Open the Mission 06 review hub in a browser:
- **Hub Overview:** `http://127.0.0.1:4345/06/`
- **Baseline Audit & Reference Board:** `http://127.0.0.1:4345/06/references/index.html`
- **Three Divergent Directions (A / B / C):** `http://127.0.0.1:4345/06/directions/index.html`
- **Flagship 8 Instruments Drawer:** `http://127.0.0.1:4345/06/instruments/index.html`
- **Composed Teenage Wasteboard (Modes A–E):** `http://127.0.0.1:4345/06/compositions/index.html`
- **Visual Refinement Cycles, Screenshots & Rubric:** `http://127.0.0.1:4345/06/review/gallery.html`

> All assets are zero-dependency native ESM and static HTML/CSS — no build step, bundler, or external CDN required.

---

## 2. Automated Verification Suite (`node --test`)

Run from the repository root:

```bash
node --test 06/tests/mission06.test.mjs
```

### Verified Result: **14 / 14 Pass**

| # | Test Case | Verified Contract |
|---:|---|---|
| 1 | Module exports & syntax contracts | Exact ESM exports of `engines.mjs`, `data.mjs`, `feedback.mjs`, and `instruments.mjs` (all 8 `mount*` functions + `INSTRUMENT_META`). |
| 2a | Ranking math (both synthetic domains) | Exact weighted scores & baseline deltas across **Autumn Learning Platform** (`Harbor 75 / Lumen 70 / Kiln 65` → `TEACH ×3` flips `Lumen 80 (+10)`) and **Autumn Showcase Venue** (`Kaserne 80 / Rhein 75 / Werkstatt 70` → `RENT ×5` flips `Werkstatt 85 (+15)`). |
| 2b | Schedule math & immutable baseline | Exact go-live dates and deadline margins across both domains (`+4 wk` pilot slip + `-3 wk` parallel training recovery); baseline date never mutates. |
| 2c | Pin protection & non-authoritative open | Pinned instruments reject `closeInstrument()`; `openInstrument(..., { source: 'inferred' })` is blocked; explicit user open/unpin succeeds. |
| 2d | Governed proposal gating | Accepting a proposal updates overlaps cleanly; dismissing never mutates schedule or store state. |
| 2e | Append-only project memory restore | `commitSnapshot()` and `restoreSnapshot()` append new revisions (`rev`) without rewriting or erasing earlier snapshots. |
| 2f | Withheld-edit exclusion | Marking a staged board edit as withheld excludes it from outgoing context chips and is acknowledged in the deterministic reply. |
| 3 | Rule R11 — Zero dot-grid backgrounds | Scans every `.css` and `.html` file under `06/` (`<style>` + inline `style=""`) for zero `radial-gradient(`. |
| 4 | Rule R12 — Round toggles & checkboxes | Verifies circular switch tracks/knobs in `material.css`, zero square `border-radius: 0` regressions, and zero raw unstyled `<input type="checkbox">`. |
| 5 | Rule R13 — Flat depth default | Verifies every `.html` page under `06/` declares `<body data-depth="flat">`. |
| 6 | Rule R14 — Concentric radii wiring | Verifies `nestRadii` is wired in every interactive module page under `06/`. |
| 7 | Rule L10 — Sound OFF by default | Verifies `AU.on === false` and every `data-shell="sound"` switch ships with `aria-checked="false"`. |
| 8 | Feedback isolation & JSON export | Verifies `STORAGE_KEY === 'bb-m06-feedback-v1'` (strictly isolated from `bb-studio-feedback-v1`) and valid structured JSON export. |
| 9 | Internal link integrity | Scans every `href` and `src` across `06/**/*.html` (including `06/review/gallery.html` and all 16 screenshot captures) — **0 broken local links**. |

---

## 3. Multi-Viewport Browser Test Matrix

Executed in headless Chromium against the local HTTP server (`127.0.0.1:4345`).

| Target Page | Viewports Verified (px) | Console Errors | Failed Requests | Horizontal Overflow | Key Interactive Checks |
|---|---|---:|---:|---:|---|
| `06/compositions/index.html` | `320`, `390`, `768`, `1024`, `1440`, `1920` | **0** | **0** | **0 px** | Modes A–E switching, Domain toggle (`PLATFORM \| VENUE`), non-authoritative proposal card (`PREVIEW / ACCEPT / DISMISS`), Mode E pinned strips, Depth (`flat / layered / machined`), Seams (`data-expose`), Reduced Motion (`data-motion="reduced"`), reload persistence of `bb-m06-feedback-v1`. |
| `06/instruments/index.html` | `320`, `390`, `768`, `1024`, `1440`, `1920` | **0** | **0** | **0 px** | All 8 flagship devices rendered live, Full/Compact toggle, `?focus=<id>` solo mode, faders, rotary encoders, sand physics, tape reel, Depth / Seams / Reduced Motion, feedback persistence. |
| `06/index.html` | `1440` | **0** | **0** | **0 px** | 5 entry bays, jump pills, Before/After preview, feedback JSON badge & export modal. |
| `06/directions/direction-{a,b,c}.html` | `1440` | **0** | **0** | **0 px** | Shared reactive store across all three divergent hardware architectures, `TJ-05` R10 knob clearance verified. |
| `06/review/gallery.html` | Static & Link Suite (`mission06.test.mjs`) | — | — | — | Automated suite verified R11 (zero dot-grids), R12 (round toggles), R13 (`data-depth="flat"`), R14 (`nestRadii`), L10 (Sound OFF), and 16/16 resolved local image/page paths (`../references/img/before-workbench.png` + 15 `shots/*.png`). |

---

## 4. Honest Limitations & Unverified Scope

To avoid overclaiming test coverage, the following were **not** executed in this offline design mission:
- **Browser engines:** Verified in **headless Chromium only**. **Firefox** and **WebKit / Safari** were not run.
- **Physical mobile hardware:** Narrow layouts (`320px`, `390px`) were verified via headless viewport emulation only — physical iOS/Android touch gestures (especially circular SVG tape-reel winding and vertical fader dragging under touch scroll) were not tested on hardware.
- **Assistive technology:** ARIA attributes, keyboard focus rings, and dot-matrix mirrors were coded and checked structurally, but **VoiceOver**, **NVDA**, and **JAWS** screen-reader sessions were not conducted.
- **Live LLM inference:** All conversation replies, proposal suggestions, and token meter counts run on the deterministic offline store (`06/assets/data.mjs`); no live model provider or streaming API was called.

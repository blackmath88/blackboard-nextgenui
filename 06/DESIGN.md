# Design Mission 06 — Return to Instruments (`06/DESIGN.md`)

Concise design system record for **Teenage Wasteboard** (Blackboard · Issue #44 recovery).

---

## 1. Baseline Selection & Git Provenance

| Artifact / Branch | Role | Provenance & Boundary |
|---|---|---|
| `feat/design-system-catalogue-44` @ `c0a300b` | **Before baseline** | Frozen intact under `design-system/`. Captured as visual evidence in `06/references/img/before-workbench.png`. |
| `feat/design-mission-06-instruments` | **Active Mission 06 branch** | Isolated workspace under `06/` only. Zero edits to `design-system/` or `research/surround-16/16-blackboard-surround.html`. |
| PR #42 | **Read-only inspection** | Reviewed for architectural context only; never merged into Mission 06. |
| `foldkit-teenage-wasteland` | **Read-only source reference** | 100% of Section 01 hardware prototypes (`04`, `05`, `07`, `08`, `10`, `11`, `12`, `16`, `17`, `34`, `35-options`) operated live in browser and documented across Plates P1–P7 in `06/references/index.html`. |

---

## 2. Recovered PANEL Material Grammar

### Depth Dials (`body` — never `:root`)
All depth multipliers and derived shadow tokens live strictly on `body` in `06/assets/material.css` so runtime toggles recompute live without CSS inheritance bugs:
- `body[data-depth="flat"]` (**default**, R13): `--seam: 1px`, `--lift: 0`, `--hi: 0` — crisp architectural seams, zero drop-shadow clutter.
- `body[data-depth="layered"]`: `--seam: 2px`, `--lift: 1`, `--hi: 1` — subtle recess and bevel highlights.
- `body[data-depth="machined"]`: `--seam: 3px`, `--lift: 1.8`, `--hi: 1.15` — deep chassis shadows and metallic contrast.
- `body[data-expose="true"]`: `--seam: 7px` — exposes the `#2d2f32` dark substrate beneath every plate.

### Five Anodised Housing Roles
| Role Token | Hex | Anodised Finish | Instruments / Semantics |
|---|---|---|---|
| `--body-input` | `#c2c5c8` | Brushed Aluminium (Silver) | `01 Decision Mixer`, `10 Project Memory`, Direction A monolith |
| `--body-data` | `#3a3d41` | Dark Graphite | `02 Evidence Inspector`, `03 Timeline Sequencer`, `09 Dependency Patch Bay` |
| `--body-commerce` | `#e8603a` | Signal Orange | `07 Context Meter` (Token Jar) |
| `--body-system` | `#34405e` | Deep Navy | `05 Routing Board`, `08 Scenario Controller`, Direction B Task Register |
| `--body-media` | `#c4a67c` | Warm Ochre | `04 Task Register`, `06 Communication Receiver`, Direction B Timeline Wheel & Talkie |

### Core Material Laws (L1–L12)
- **L1–L3 (Substrate, Plates, Tactile Press):** Plain `#e5e6e7` bench (`--env`), integer dark substrate seams (`--substrate: #2d2f32`), crisp inner plates (`--plate`), and honest recess vs. raised cap contrast.
- **L4–L5 (Displays & Actuators):** Deep dark glass (`--display: #111315`) with ice-blue `#a9d6f2` (`--glass`) or olive `#c9ccc4` (`--lcd`) 7-segment readouts; calibrated vertical/horizontal faders and 21-detent rotary encoders.
- **L6 (Scarce Signal Orange):** `--orange` (`#ee5a32`) is rationed to at most one primary commit/send actuator or critical alert per visual field — never spent on secondary badges or routine buttons.
- **L7–L9 (Warm Paper & Calm Hierarchy):** Conversation prose sits on bright warm paper (`--paper: #fbfbfa`, `60–68ch`) while hardware flanks it calmly without stealing reading focus.
- **L10 (WebAudio Strictly OFF by Default):** `AU.on === false` and `aria-checked="false"` on every page; tactile blips fire only after explicit user opt-in.
- **L11–L12 (Clean Surfaces & Floating Chassis):** Zero decorative noise; temporary modals/lightboxes mount as flat floating PANEL chassis overlays.

### Owner Rules (R1–R15)
- **R3 (No `translateY` Press Bounce):** Caps press via shadow swap / inward ring (`--pad-pressed`), keeping centred labels rock-steady.
- **R4 (Dot-Matrix ARIA Mirror):** Every dot-matrix canvas (`DM`) mirrors its live state to `data-dm-log` and accessible `role="img"` text.
- **R8 (Clean Where Clean):** Paper conversation register stays free of heavy hardware chrome.
- **R10 (Rotary Knob Clearance):** Encoders require explicit breathing room above and below their labels so dial ticks never collide with legends.
- **R11 (Zero Dot-Grid Backgrounds):** Strictly zero `radial-gradient(...)` dot grids anywhere in `06/`. Plain `--env` bench, crisp seams, and machined line-slot grilles (`.lgrille`) only.
- **R12 (Round Toggles & Checkboxes):** Circular wells, pill track switches (`.sw`), and round completion caps everywhere — zero square checkboxes.
- **R13 (Flat Depth Default):** Every HTML page ships with `<body data-depth="flat">`.
- **R14 (Concentric Corner Radii):** `nestRadii()` computes nested radii live via `max(2px, parentRadius - inset)` across `[data-r]` / `[data-nest]` hierarchies.
- **R15 (Typography Restraint):** Helvetica Neue / sans (`--sans`) for reading prose and titles; monospace (`--mono`) sparingly for short legends, indices, and tabular numeric readouts. Zero serif fonts.

---

## 3. Component-to-Reference Map

| Mission 06 Artifact | Housing & Silhouette | Primary `foldkit-teenage-wasteland` Reference(s) |
|---|---|---|
| **01 · Decision Mixer** (`matrix`) | Aluminium · Tall vertical console | `04-assembly`, `05-assembly-craft`, `35-options/components` (calibrated vertical fader bank + dark score glass + round orange `COMMIT`) |
| **02 · Evidence Inspector** (`evidence`) | Graphite · Landscape signal analyser | `08-craft`, `10-widgets`, `35-options/widgets` (rotary source selector + split dark glass + conflict bridge) |
| **03 · Timeline Sequencer** (`timeline`) | Graphite · Wide horizontal sequencer | `05-assembly-craft`, `10-widgets`, `12-widgets-bold` (dual baseline/scenario step rail + rotary Time Wheel + R12 overlap toggles) |
| **04 · Task Register** (`tasks`) | Ochre · Compact vertical tally | `08-craft`, `35-options/primitives`, `35-options/widgets` (olive 7-segment tally LCD + round R12 completion wells) |
| **05 · Routing Board** (`routing`) | Navy · Wide 3-track router | `10-widgets`, `35-options/components` (slotted cartridge tracks + lane seg7 counters + 3-dot routing levers) |
| **06 · Communication Receiver** (`receiver`) | Ochre · Tall desk Talkie | `35-options/widgets` (Q5 Field Talkie: R11 line-slot grille, HD harmonic scope) + `11-blackboard` + `17-hermes-surround` |
| **07 · Context Meter** (`context`) | Signal Orange · Deep-glass Token Jar | `35-options/widgets` (J2 Token Jar: R10 knob clearance, R14 `9→2→2` corners) + `12-widgets-bold` (22×40 cellular-automata sand physics) |
| **08 · Scenario Controller** (`scenario`) | Deep Navy · Landscape 2D Scope | `04-assembly` (color-coded rotary tiles with corner legends) + `05-assembly-craft` (Z-stack glass + explicit human Accept) |
| **09 · Dependency Patch Bay** (`patchbay`) | Graphite · Tall TRS Causal Rack | `05-assembly-craft` + `11-blackboard` (circular 3.5mm jacks + causal SVG routes strictly for real dependencies, zero decorative wires per R1) |
| **10 · Project Memory** (`memory`) | Aluminium · Square tape-reel bank | `12-widgets-bold` (windable circular tape reel) + `17-hermes-surround` (`Entscheide` immutable append-only revision ledger) |
| **Direction A · Precision Lab** | Raw aluminium monolith | `04-assembly`, `05-assembly-craft`, `08-craft` (21-detent rotary bench, olive LCDs) |
| **Direction B · Colourful Desk Devices** *(Priority)* | 5 sculpted anodised desk objects | `12-widgets-bold`, `35-options/widgets` (circular ochre wheel, tall mixer, navy register, ochre talkie, orange jar) |
| **Direction C · Modular Workstation** | Dark-substrate 12-col frame + Signal Bus | `11-blackboard`, `16-blackboard-surround` (live lit 4-channel bus linking modules without decorative wires) |
| **Composed Wasteboard (`Modes A–E`)** | Plain `#e5e6e7` bench + warm paper centre | `16-blackboard-surround`, `17-hermes-surround`, `35-options` (Quiet, Inline + Lift, Surround, Focus, Compact Pinned Tray) |

---

## 4. Record of Rejected Approaches & Lessons

1. **Dark Dot-Grid Dashboard (`design-system/` @ `c0a300b`) — Rejected:**
   - The Issue #44 dark canvas with radial dot-grid tiling created constant visual static behind every panel (violating R11) and gave every widget the exact same white rounded card border.
   - Five-button card headers (`FIXED`, `UNPIN`, `COMPACT`, `#01`, `?`) clipped titles and made adjacent widgets indistinguishable at 25% scale.
   - Uppercase monospace everywhere made body copy and metadata fight equally for attention (R15).
2. **Scrim-Boxed Debug Badges & Permanent Lint Counters — Rejected:**
   - Top-bar `BOARD LINT 0 ERR · 0 WARN` and heavy dark pill clusters turned the workbench into a developer telemetry console instead of a calm thinking instrument. Replaced with a quiet two-row hardware bar and subtle seam-expose toggle.
3. **Uniform Card Headers Across Devices — Rejected:**
   - Wrapping every instrument inside identical bordered containers flattened silhouette identity. Moving to distinct anodised bodies (tall silver console, circular wheel, wide graphite rail, compact ochre tally, deep orange jar) restored immediate 25%-scale recognition.
4. **Cycle 1 → Cycle 2/3 Craft Corrections (Documented in `06/review/gallery.html`):**
   - `TJ-05` Token Jar rotary knob overlapped `BUDGET 32k` → added explicit R10 vertical clearance.
   - `01` Decision Mixer `COMMIT` label overflowed its circular cap → enlarged circular cap and centred label cleanly.
   - `03` Timeline Sequencer `DL 14 SEP` crowded `W28` → elevated deadline flag cleanly above the week ruler.
   - `08` Project Memory header truncated (`REV 04 / ..`) and competed in orange (`RESTORE AS NEW REV` + `02 UNRESOLVED`) → tightened header to `08 · MEMORY REV 04/04` and demoted secondary pills to dark graphite to uphold L6 orange scarcity.
   - Mode C left-rail header occluded `COMPACT / FOCUS / HIDE` behind the central paper column, and top-bar domain switch clipped `CONCERT VENU` → shortened rail title to `04 · TASK REGISTER` and top-bar domain pills to `PLATFORM | VENUE`.
5. **Cycle 4 (Iteration 2) Precision Corrections:**
   - `.btn:hover:not(:disabled) > span` overrode `.btn.orange > span` causing white-on-white hover flash on `Accept Scenario` → scoped neutral hover to `:not(.dark):not(.navy):not(.orange):not(.ochre)` and added dedicated dark/navy/orange hover fills.
   - `03 Timeline Sequencer` at `1.5× ZOOM` protruded `TRN`/`TRAI` outside `.tl-lane` → added mathematical `[minW, totalW]` bar clipping + `overflow: hidden`.
   - `?focus=<id>` solo mode left empty sibling `.drw-cluster` headings visible (`display: grid` beat `[hidden]`) → enforced `.drw-cluster[hidden] { display: none !important; }`.
   - `09 Dependency Patch Bay` jack labels truncated with ellipses and `08`/`09` exceeded `320px` mobile bounds → shortened labels (`Weights`, `Conflict`, `Overlaps`, `DL 14 Sep`) and added `<=440px` responsive wrapping so both measure `300px` at `320px` viewport (0 overflow).
   - Mode C above-the-fold chrome trimmed to match `16-blackboard-surround` & `17-hermes-surround` calm — full central conversation + flanking instruments now sit above the fold at `1440×900`.

---

## 5. 10-Criterion Self-Evaluation Rubric Summary

> **Disclaimer:** Scores below are an internal author-team design critique aid based on headless Chromium inspection and deterministic tests. They are **not** independent user research, usability testing, or assistive-technology certification.

| Instrument | Identity | Geom. | Material | Interact. | Hier. | Clarity | Useful. | Orig. | Access. | Coher. | **Mean** |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **01 · Decision Mixer** | 9 | 9 | 9 | 9 | 9 | 8 | 9 | 8 | *7* | 9 | **8.6** |
| **02 · Evidence Inspector** | 8 | 8 | 8 | 8 | 8 | 8 | 8 | *7* | *7* | 8 | **7.8** |
| **03 · Timeline Sequencer** | 9 | 8 | 9 | 9 | 8 | *7* | 9 | 9 | *7* | 9 | **8.4** |
| **04 · Task Register** | 8 | 9 | 9 | 8 | 9 | 9 | 8 | *7* | 8 | 9 | **8.4** |
| **05 · Routing Board** | 8 | *7* | 8 | 8 | 8 | 8 | *7* | 8 | *7* | 8 | **7.7** |
| **06 · Comm Receiver** | 9 | 8 | 9 | 8 | *7* | 8 | *7* | 9 | 8 | 8 | **8.1** |
| **07 · Context Meter** | 9 | 9 | 9 | 9 | 9 | 8 | *7* | 9 | *7* | 9 | **8.5** |
| **08 · Scenario Controller** | 9 | 9 | 9 | 9 | 9 | 8 | 9 | 9 | *7* | 9 | **8.7** |
| **09 · Dependency Patch Bay** | 9 | 8 | 9 | 8 | 8 | 8 | 8 | 9 | *7* | 9 | **8.3** |
| **10 · Project Memory** | 9 | 8 | 9 | *7* | 8 | 8 | 8 | 9 | *7* | 9 | **8.2** |
| **Criterion Mean** | **8.7** | **8.3** | **8.8** | **8.3** | **8.3** | **8.0** | **8.0** | **8.4** | **7.2** | **8.7** | **8.3** |

**Explanations for every score below 8:**
- **01 Decision Mixer — Accessibility (7):** Keyboard-operable sliders have not yet been audited on screen readers or physical touchscreens.
- **02 Evidence Inspector — Originality (7), Accessibility (7):** Closest to an editorial comparison card inside a graphite frame; conflict triage state changes need live-region screen-reader verification.
- **03 Timeline Sequencer — Clarity (7), Accessibility (7):** Tight rails abbreviate phase labels (`PROC`, `PILO`, `MIGR`, `TRAI`); dual baseline/scenario rails lack a screen-reader tabular diff summary.
- **04 Task Register — Originality (7):** Authentic ochre tally housing and round wells, though the vertical list beneath the LCD remains close to a classic checklist.
- **05 Routing Board — Geometry (7), Usefulness (7), Accessibility (7):** Crisp at `~520px` wide but tight in narrow Mode C side rails; lacks intra-lane reorder and screen-reader drag announcements.
- **06 Comm Receiver — Hierarchy (7), Usefulness (7):** Slightly denser than Mode C's standalone warm-paper column; replies are deterministic offline logic rather than live streaming inference.
- **07 Context Meter — Usefulness (7), Accessibility (7):** Synthetic telemetry estimates (clearly badged) rather than live tokenizer counts; sand-bead settling relies on numeric mirrors for non-visual users.
- **08 Scenario Controller — Accessibility (7):** 6×6 tipping grid supports arrow-key navigation with crisp blue focus rings, but dense 3-letter codes under glass need screen-reader and 200% browser text-zoom audits.
- **09 Dependency Patch Bay — Accessibility (7):** Both TRS jacks and SVG cables are focusable with keyboard route stepping and an Olive-LCD readout, yet multi-route fan-out announcements need VoiceOver/NVDA testing.
- **10 Project Memory — Interaction (7), Accessibility (7):** Circular pointer winding on the SVG tape reel is memorable on trackpads/mice but less forgiving on touchscreens than the discrete `R01–R04` buttons and Arrow keys.

---

## 6. Recommended Direction for Next Iteration

1. **Spatial & Visual Synthesis:** Combine **Direction B's sculpted anodised silhouettes** with **Direction C's lit 4-channel Signal Bus** inside **Mode C Surround** — preserving the steady `560px` warm-paper conversation anchor on the plain `#e5e6e7` bench while giving users an at-a-glance live pulse of Leader, Schedule, Tasks, and Focus/Conflict state.
2. **Production Porting Order (Effect UI + PR #40 Single-Journal Store):** Once live-model evaluation runs, port the four highest-leverage instruments first into Effect UI on top of PR #40's single-journal store:
   1. **Decision Mixer (`01`)** — weighted scoring & rank diffs.
   2. **Timeline Sequencer (`03`)** — immutable baseline vs. scenario shift & overlap proposals.
   3. **Context Meter Token Jar (`07`)** — wired to real prompt token counts & host-boundary withholding.
   4. **Communication Receiver (`06`)** — live streaming transcript, staged `FROM BOARD` chips, and non-authoritative proposal cards.
3. **Accessibility Hardening Before Release:** Run VoiceOver / NVDA / physical mobile touch passes on faders, rotary encoders, the SVG tape reel, and timeline rails to raise every accessibility score above 8.

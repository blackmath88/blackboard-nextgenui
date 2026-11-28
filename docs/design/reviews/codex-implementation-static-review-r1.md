Static review of the requested diff and design language; no PLAN.md found. No files changed, browser, server, or network used. References below are within `pilot/foldkit-workbench/src/studio/`.

Default geometry is correct:

| Viewport | Rail / thread / board | Rows: title / workspace / status | Automatic panes |
|---|---|---|---|
| 1280×800 | 216 / 400 / 664 | 40 / 736 / 24 | Single |
| 1440×900 | 216 / 440 / 784 | 40 / 836 / 24 | Single |
| 1920×1080 | 216 / 460 / 1244 | 40 / 1016 / 24 | 691.1 / 552.9 |

The tab strip subtracts another 36px. Explicit splits stack into 350px/400px panes at the first two sizes, before log space. No default shell overflow or status-bar overlap follows from these tracks.

1. **[FIX · High] studio.css:105,811 — Manual resizing breaks phone layout.** `.studio:not(.board-auto)` outranks the phone `.studio` rule. With `railOpen=true`, width 390px and stored board width 600px, tracks become **0 / 360 / 30**, while phone chat and board explicitly occupy **column 1: zero width**. `.rail-closed` happens to override this through equal specificity, making layout depend on navigation state.

2. **[FIX · Medium] studio.css:384,744; view.ts:895 — Companion contents use the wrong responsive width.** At 1920, the secondary pane is 552.9px, with at most 503.9px body width before its scrollbar gutter, but queries inspect the 1244px board. Narrow matrix/diagram alternatives never activate. A three-layer diagram has `W=604`, minimum rendered width **556px**, forcing at least **52.1px** horizontal overflow. This regression appears precisely when automatic companionship activates.

3. **[FIX · Medium] studio.css:428,439,441 — Selection bar obscures the log.** Its absolute position remains at the board bottom when the log opens. Only `.pane` receives clearance; `.log` retains 12px bottom padding. The usual 40px bar sits 16px above the bottom and covers log entries. Pane padding also provides no scroll-padding to protect keyboard-focused objects behind the overlay.

4. **[FIX · Medium] view.ts:90,667 — Stored width is not an ownership flag.** Deliberately choosing 560px restores automatic fill; the split-specific 900px case also conflates user choice with defaults. At 1920, stored 560 means rendered 1244, yet the separator announces 560. The manual CSS otherwise correctly caps the board at viewport minus rail minus 360px.

5. **[FIX · Medium] studio.css:135,278,325,723 — Contrast promise fails.** Calculated WCAG ratios below use sRGB luminance; each cell lists workspace/side/raised backgrounds:

| Text token | Light | Dark |
|---|---|---|
| `fg` | 17.24/16.08/14.97 | 14.48/13.74/12.03 |
| `fg-2` | 6.72/6.27/5.83 | 7.09/6.72/5.89 |
| `fg-3` | 5.36/5.00/4.66 | 5.52/5.24/4.59 |
| `accent` | 4.72/**4.40/4.10** | 6.88/6.53/5.72 |
| `positive` | 5.03/4.69/**4.36** | 8.43/7.99/7.00 |
| `caution` | 6.33/5.90/5.50 | 9.13/8.66/7.59 |
| `critical` | 5.51/5.14/4.78 | 6.99/6.63/5.81 |

Actual failures include light status selection text **4.40**, chips **4.20**, selected chat references **3.93**, and dark selected-row metadata **4.25**. `on-accent/accent` passes at **4.72/7.26**; reversed `bg` on `fg`, `fg-2`, and `critical` passes. Timeline `fg/line-strong` passes **11.03/8.88**. Warning-tinted `fg-2` passes, minimum **5.65**. Dimmed diagram detail falls to **2.71/3.37** (`studio.css:590`).

6. **[FIX · Medium] studio.css:297,299,312 — Focus remains defective.** Textarea outline is removed; replacement is a 1px border with only **1.88/2.66** contrast. The always-mounted jump button remains keyboard-focusable while opacity-zero, without a focus reveal. These are retained problems. Message/card tools do reveal on keyboard focus; they are not hover-only.

7. **[FIX · Medium] view.ts:674,687,746 — New state lacks accessible communication.** Companion visibility has neither an accessible state nor the specified “daneben” label; human-edit dots are `aria-hidden`. Below 1180px, the rail is visible when `railOpen=false`, reversing the new toggle’s `aria-pressed`. Tabs retain missing panel associations and ordinary-arrow navigation.

8. **[FIX · Medium] studio.css:622 — Previously visible risk durations disappear.** `color:transparent` suppresses timeline “n W” text formerly displayed; accessible labels survive, visual information does not. `view.ts:645` also replaces fully displayed purposes with ellipsis and mouse-dependent title disclosure.

9. **[FIX · Medium] studio.css:751,833 — Phone sticky headers collide.** Matrix totals stick at fixed `top:40px`, while the phone pane header can wrap beyond 40px and has higher z-index, covering totals.

10. **[FIX · Low] studio.css:79,140,445,616,665 — Minimum typography is violated:** shortcuts 10.5–11px, log code 11.5px, timeline text and record letters 11px; workspace inline code reaches 11.18px. Gradients remain at 563/622/630/700, although hatching is explicitly requested elsewhere in the design document. Structural radii stay ≤6px; no oversized headings or extra decorative accent found.

11. **[CHECK · Low] view.ts:641,893 — Duplication audit:** pane keys are distinct; hidden companions and alternate renderers use `display:none`, removing descendants from keyboard/accessibility navigation. SVG marker IDs remain collision-prone: multiple diagrams per pane, or IDs `a.b`/`ab`, generate identical IDs. This is inherited.

`studio.css:281`’s `.kind` matches nothing emitted here. `pinned-item`, `rail-toggle`, `stop`, `strength`, and `kind-icon` lack dedicated CSS but inherit usable styling. No ß found; `sources: 'Befunde'` (`view.ts:72`) mislabels sources as findings.

**Static estimates:** Craftsmanship **5/10**—responsive ownership and state handling remain brittle. Hierarchy **7/10**—workspace allocation is coherent. Interaction clarity **5/10**—automatic companionship is underexplained. Cohesion **7/10**—shared visual grammar is consistent. Accessibility **4/10**—contrast and focus failures persist. Fidelity **6/10**—core actions survive, but information is suppressed. Sustained-use suitability **5/10**—small text and overlays impede prolonged work. AI-native distinctiveness **6/10**—shared context and revision provenance provide meaningful differentiation.
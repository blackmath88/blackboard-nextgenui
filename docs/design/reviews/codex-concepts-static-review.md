I read the brief and all three HTML/CSS files; PLAN.md is absent. No files changed or rendering/network used. **A is the strongest foundation; C contributes the best object interaction model.** Dimensions below are CSS calculations; text-fit risks remain font-dependent.

| Concept / columns, left → right | 1280×800 | 1440×900 | 1920×1080 |
|---|---:|---:|---:|
| A: navigation / conversation / workspace | 216 / 420 / 644 | 216 / 440 / 784 | 216 / 440 / 1264 |
| A: workspace panes | 644 | 784 | 632 / 632 |
| B: workspace / conversation | 900 / 380 | 1000 / 440 | 1460 / 460 |
| B: workspace tracks | 900 | 1000 | 920 / 540 |
| C: activity / explorer / workspace / conversation | 44 / hidden / 896 / 340 | 44 / 208 / 828 / 360 | 44 / 208 / 1268 / 400 |
| C: alternatives / divider / map | 519.75 / 5 / 371.25 | 448.91 / 5 / 374.09 | 688.91 / 5 / 574.09 |

These apply in both themes, before scrollbar deductions. Sources: A [`.app`, `.wbody`](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/a-precision.html:96), B [`.main`](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/b-canvas.html:116), C [`.editor`](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/c-workbench.html:104) and [breakpoints](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/c-workbench.html:345).

**Contrast:** calculated using sRGB relative luminance, `(Llighter+.05)/(Ldarker+.05)`. Ratios below use each theme’s workspace background; normal text needs 4.5:1.

| Tokens, in order | Light | Dark |
|---|---|---|
| A: `text / text-body / text-2 / muted / faint` | 17.72 / 14.07 / 8.78 / 4.98 / **2.50** | 15.31 / 12.12 / 8.78 / 5.37 / **2.70** |
| B: `ink / ink-2 / ink-3 / ink-4` | 15.62 / 8.26 / **4.10 / 2.25** | 15.74 / 9.84 / 5.59 / **3.04** |
| C: `fg / fg-2 / fg-muted / fg-faint` | 17.01 / 10.80 / 5.37 / **2.80** | 13.32 / 9.37 / 5.06 / **2.76** |

Token definitions: [A:14](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/a-precision.html:14), [B:14](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/b-canvas.html:14), [C:14](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/c-workbench.html:14). B’s conversation metadata improves to 4.51/5.16, but its placeholder remains 2.48/2.81. C’s conversation muted text passes at 5.19/5.28. All three misuse faint tokens for meaningful hints or placeholders.

**A — 7/10.** `.msg` is 14px/21.7px; navigation 13px, metadata mostly 11.5–12.5px, matrix rows 34px. Dense but reasonably sustainable; the conversation has approximately 371/391/391px usable width. `.thread` anchors the latest answer, while `.pscroll` scrolls workspace content independently ([158–165](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/a-precision.html:158)). At 1920, splitting actually narrows Alternatives below its 1280 width. The ≤700px container rule hides its purpose and human-edit label; the nonwrapping action bar squeezes the selected-object name ([271](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/a-precision.html:271), [377](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/a-precision.html:377)).

Selection coherently spans `.opt.sel`, `.selc`, `.ref.sel`, composer context and docked actions. Produced rows and revision history establish continuity. Scenario scores, weights, **47/38/23**, dialogue and map metrics are correct; diagram edges and both trust boundaries are present. However, `.seg` supplies decorative five-segment spans instead of the requested sliders ([659](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/a-precision.html:659)). No card stacks; functional context tokens are justified. Repeated status, keyboard boxes and provenance create unnecessary chrome. **Not higher: faint-text readability; cramped controls and reduced explanatory content after splitting.**

**B — 5/10.** Best reading typography: conversation 15px/24px, workspace 14px/21px, heading 22px. But `.page{max-width:860px}` produces external margins of **20/70/30px per side**, with internal content only **796/780/780px**. At 1920 the map gets approximately 475px; the principal working surface stops growing ([197](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/b-canvas.html:197), [333](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/b-canvas.html:333)). Large spacing pushes weights below the initial viewport. `.thread` starts at the oldest turn, leaving the current comparison below view.

`.opt.is-sel`, matching B markers and composer context communicate selection well; actual fragment links strengthen navigation. However, the dashed “connection” is clipped by `.canvas{overflow-x:hidden}` and cannot track a scrolling mention. Its nonwrapping `.cluster` risks horizontal clipping ([237–259](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/b-canvas.html:237)). All matrix data, native sliders and map topology match. Navigation exists inside closed `<details>`; “kein Modell” disappears at 1280. Rounded user bubbles, shadowed action clusters and decorative representation thumbnails weaken the restrained brief. **Not higher: capped, wasteful workspace; weak current-turn continuity compounded by light-theme metadata failure.**

**C — 6/10.** Conversation 13.5px/20.9px, explorer rows 22px, workspace details 12px: highest cognitive density. Reintroducing the explorer makes **1440 worse than 1280**. `.bc` combines nonwrapping breadcrumbs and revision text without truncation, risking overlap into the adjacent pane ([117](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/c-workbench.html:117)). At 800px height, option descriptions explicitly truncate. Map subtitles shrink to roughly 9px on smaller screens. At 1920, the 236px bottom panel adds useful work, but `.tb{overflow:hidden}` clips “Ereignisschema” into its roughly 82px task bar ([253–270](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/c-workbench.html:253)).

Selection links tree, option, matrix, inspector, references and composer. “Erwähnt in” and weighted differences make objects inspectable, not merely viewable. Totals, derived −9, board ownership and timeline dates match. The map incorrectly omits the model trust boundary: only artifact nodes have `.tb` ([634–643](/home/nuc/projects/bb-desktop-studio-01b/docs/design/concepts/c-workbench.html:634)). IDE chrome is excessive; `.card` itself is merely a hairline row, not a rounded-card anti-pattern. **Not higher: crowding/clipping; tiny text and excessive navigation hierarchy.**

**Combined direction:** A handles a long day and scales to 1920 best; C most strongly makes the workspace a conversational counterpart; B feels most like a document viewer.

- **Keep A:** stable conversation width, latest-turn anchoring, produced/revision rows. **Drop:** duplicate status chrome, faint hints, segmented pseudo-sliders.
- **Keep B:** larger reading type, native sliders, direct object anchors, matching B markers. **Drop:** capped page, floating shadows, dashed tether.
- **Keep C:** inspector, reverse mention links, weighted deltas, optional timeline. **Drop:** mandatory split panes, activity-plus-explorer duplication, nonwrapping breadcrumbs.
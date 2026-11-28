# Three desktop concepts — evaluation and decision

Three static prototypes of the same scenario (`BRIEF.md`), each built by a separate worker from a different
thesis. **None has been rendered**: browser execution was not authorised in this session, so this evaluation
is a static one — the coordinator's reading of the builders' reports and an independent, read-only Codex
review of the HTML/CSS ([../reviews/codex-concepts-static-review.md](../reviews/codex-concepts-static-review.md)).
Open the files locally to judge them visually; that judgement is still owed.

| | A · Precision workspace | B · Conversational canvas | C · Professional workbench |
| --- | --- | --- | --- |
| File | `a-precision.html` | `b-canvas.html` | `c-workbench.html` |
| Thesis | A tool for people who live in it all day | The thing you think about gets the middle | Representations are documents you arrange |
| Columns at 1440 | rail 216 · thread 440 · workspace 784 | canvas 1000 · thread 440 | activity 44 · tree 208 · panes 449 + 374 · thread 360 |
| At 1920 | two panes, 632 each | page capped at 860; map in a 540 margin | panes 689 + 574, bottom timeline panel |
| Type | 14 / 13 / 12 | 15 / 14 / 12–13 | 13.5 / 13 / 12 |
| Selection | row rule + wash, matrix column, docked command bar, composer token | tinted band, in-row action cluster, matching "B" markers, dashed tether | lit in tree, list, matrix, references, composer; inspector with backlinks |
| Codex (static) | 7 / 10 | 5 / 10 | 6 / 10 |

## After rendering (round 2)

The concepts were rendered at 1280 / 1440 / 1920 in both themes (`../evidence/concepts/`). Seen, they rank
differently from the code-only review: **B is the strongest composition** — its artifact reads as the subject of
the screen, with a real title block and actions beside the selected object; **A** is solid but busy with
shortcut hints and repeated status; **C** is visibly cluttered (its breadcrumb overlaps the revision text) and is
the one that most resembles an IDE. The implementation consequently moved toward B in iteration 3 (title block,
calmer hierarchy, wider thread) while keeping A's shell. Codex, shown the renders, reached the same reading.

## Strengths and weaknesses

**A.** Strongest foundation: stable thread width, thread anchored at the latest turn, "produced" rows and
revision cues give continuity without chrome, and it scales to 1920 by adding a pane instead of margins.
Weak: faint tokens used for real text (2.5:1), status repeated in three places, weight controls drawn as
segmented imitations instead of sliders, and the 1920 split narrows the focused pane below its 1280 width.

**B.** Best reading typography and the most direct "one object, two places" cues (matching markers, real
anchors, actions attached to the selected row). Weak where it matters most: the 860 px page cap means the
workspace stops growing — at 1920 it is a document viewer with margins; navigation hidden in popovers;
rounded user blocks, shadowed clusters and thumbnails drift back toward the generic look; the dashed tether
is clipped and cannot follow a scrolling mention.

**C.** Best object model: the inspector (weighted gaps to the leader, "Erwähnt in Antwort 1, 2") makes
objects inspectable rather than merely viewable, and the bottom timeline panel is real use of 1920. Weak:
activity bar plus explorer duplicates navigation and makes 1440 *more* cramped than 1280; mandatory split
squeezes both panes; text down to ~9–10 px in the map; breadcrumbs that cannot truncate.

## Decision — "Precision canvas": A's shell, B's centre of gravity, C's object model

Not one winner; a deliberate combination, recorded in [`../DESIGN-LANGUAGE.md`](../DESIGN-LANGUAGE.md).

| Kept | From | Why |
| --- | --- | --- |
| Rail 216 · fixed thread column · workspace takes the rest · title bar · status bar | A | Only layout that is stable at 1280 and gains real work area at 1920. |
| No bubbles, "Sie" rule, produced rows, editor tabs with pin / edited marks, one-row pane header | A | Continuity cues without badges. |
| Workspace as the visual centre; actions where the selection is; larger thread type (14.5) | B | The Blackboard is the counterpart of the conversation, not a side panel. |
| Native sliders for human-owned values | B | A's segmented imitation loses the affordance. |
| Second pane beside the first, only when there is room, focused pane keeps the larger share | C (and A) | C's mandatory split starves both panes. |
| Hairline diagram bands, hatched risk in the timeline (no second colour) | C | One accent stays one accent. |

| Rejected | From | Why |
| --- | --- | --- |
| 860 px page cap, popover-only navigation, thumbnails, dashed tether, shadowed clusters | B | Wastes 1920; decorative; tether cannot be correct while scrolling. |
| Activity bar + explorer tree, mandatory split, bottom panel | C | Three navigation layers for five representations; cramped at 1440. |
| Faint text tokens, repeated status, segmented weight controls | A | Contrast failure; duplicate chrome; lost affordance. |
| Object inspector with backlinks ("Erwähnt in …") | C | **Not rejected — deferred.** It needs a small model addition (reverse reference index); recommended as the next slice. |

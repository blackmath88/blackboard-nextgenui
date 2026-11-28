# Blackboard studio backlog

Open findings carried out of the build sessions. Nothing here is scheduled. The dedicated mobile round closed at `1a7a23e`; no further review scores are being pursued. Each item names where it was found, so the evidence can be looked up.

Sources: R1–R3 = session 01.5 desktop reviews, R4–R5 = phone reviews, R6 = final mobile review, J = journey checks, C = closure record on `codex/studio-ux-polish-01` (`3786f7b`), P = Session 02 preparation.

## Mobile and tablet

| # | Finding | Source |
| --- | --- | --- |
| M1 | Chat and Blackboard are never visible together on a phone, so chat ↔ Blackboard highlighting is lost. The only cue that the Blackboard changed is a small dot. | R6 |
| M2 | At 360 px the matrix is below the fold when its pane opens. | R6 |
| M3 | Timeline bars are 20 px high on phones, under the 32 px floor used elsewhere. The undersized targets are listed in `evidence/mobile-round/journeys.json`. | J |
| M4 | Long option names hyphenate in the pinned matrix header at 360 px. | R5, R6 |
| M5 | The dark segmented Chat/Blackboard switch barely distinguishes the active side. | R6 |
| M6 | Tabs cannot be reordered by touch (desktop: drag, Alt+←/→). | J |
| M7 | Moving a plan card is select-then-choose on touch: clearer than the old arrows, one tap slower. | R6 |
| M8 | The selection bar's clear control is a bare "×". | R6 |
| M9 | Compact graph nodes omit the sublabels that the desktop diagram shows; they are in the inspector and outline. | R6 |
| M10 | Mobile pane headers spend much height on description, pin/close and revision rows. | C |
| M11 | Large empty area above the empty state on tall phones; dead space under short panes. | R6 |
| M12 | A keyboard hint ("⇧↵ neue Zeile") still shows on a touch tablet when the composer holds context. | R6 |

## Accessibility and legibility

| # | Finding | Source |
| --- | --- | --- |
| A1 | Secondary greys, weight marks ("×3") and score dots are faint, more so in dark. axe passes; the reviewer still found them hard to see. | R6 |
| A2 | Hover correspondence is pointer-only; keyboard focus does not light the counterpart. | R3 |
| A3 | No screen-reader pass (VoiceOver, TalkBack) has ever been run. | C, R6 |
| A4 | The horizontal-scroll cue on mobile code blocks is weak. | C |

## Chat

| # | Finding | Source |
| --- | --- | --- |
| C1 | "Liste aufs Blackboard" appears under every answer that contains a list; the "Wiedergabe" label sits alone on its line. | R6 |
| C2 | A filled conversation can keep the title "Neues Gespräch" (replay path). | R6 |
| C3 | The "Wieder geöffnet" banner can clip a message at 1440 px. | R6 |
| C4 | No syntax highlighting; no maths rendering on this branch (`3786f7b` has KaTeX → MathML). | C, P |

## Blackboard

| # | Finding | Source |
| --- | --- | --- |
| B1 | Objects fade in as one composition, not built up piece by piece. | R3 |
| B2 | The arrival animation replays when returning to a pane the latest answer produced. | R3 |
| B3 | The split view has no handle of its own between its two panes (`3786f7b` has a draggable, keyboard-operable divider). | R2, P |
| B4 | The simulator chart's direct labels can touch the curves at some widths; its security copy is prominent. | R3, C |
| B5 | An "Überblick" tab can be cut at the strip's edge on desktop; the menu reaches it. | R6 |

## Verification gaps

| # | Gap | Source |
| --- | --- | --- |
| V1 | No WebKit or Safari run. No WebKit build is installed here; installing one needs approval. | J |
| V2 | No real device, on-screen keyboard or safe-area check. | J, C |
| V3 | No person has used any build. All quality judgements are model reviews plus automated checks. | all |
| V4 | Browser checks on this branch ran on macOS outside the bubblewrap sandbox that `3786f7b` defines (Linux only). See the Session 02 preparation, "Isolation". | P |
| V5 | Motion is recorded as frames, never watched as video; no ffmpeg build for Playwright video. | R2 |
| V6 | The legacy `pilot/app` regression suite has no green repository-wide run; its earlier failures stand. | C |

## Contract findings for Session 02

These were found while preparing the evaluation offline. They are requirements for the live transport, not UI polish.

| # | Finding | Source |
| --- | --- | --- |
| S1 | `decodePatch` checks shape only. A patch can decode and still have dangling edges, lanes, scores, bindings or out-of-range sliders. `eval/semantic.ts` now finds these; the studio's commit path does not call it yet. | C, P |
| S2 | `buildPacket` clips the request to 600 characters. Four of the five journey openings are longer. The full question must travel as the user turn; the packet copy is state only. | P |
| S3 | The 6,000-character packet bound only drops recent messages and can still be exceeded. | C |
| S4 | Selections are resolved by the first matching object id across panes; a pinned successor can repeat ids. Selection needs its pane and revision. | C |
| S5 | There is no request generation counter, so a stale, duplicate or other-conversation completion cannot be told apart. | C |
| S6 | Human-owned slider values are keyed by id across the workspace. Two representations that reuse a slider id would share one value. | P |

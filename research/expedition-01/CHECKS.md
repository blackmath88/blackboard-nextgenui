# Review evidence

These are implementation checks and design judgements, with no user testing or owner approval. Local replies are deterministic. The shared sketches never call a model.

## Visual passes

1. Rendered the first six layouts, comparison, profile and journey pages at desktop, tablet and phone widths. The narrow Beside layout placed the decision log before the comparison and the journey route fell through to an empty frame. Moved the comparison first on phones and restored the journey renderer.
2. Reduced the editorial title size, removed a stray main focus border while preserving control focus, and gave the index a miniature plan per composition. An independent reviewer found that moving a slider dropped unsent text. Drafts now survive edits per thread. The canvas gained mirrored mobile controls, visible results and a pan hint. Restored records surface in the empty conversation.
3. Rechecked the manual interaction and reload on 1440 and 360 px in Chromium, Firefox and WebKit. The priority map exposes 15 selectable nonzero pairs, with the current pair distinguished from keyboard focus. The review saves locally and the downloaded JSON excludes project notes. An independent keyboard pass selected all 15 valid pairs at 360, 390, 768 and 1280 px. Chart transitions use a bounded 180 ms retarget. Reduced-motion and reading modes update instantly.

## What ran

- Node 25.8, five local contract tests including invalid data, all nearest vectors, withheld context, stale requests and a restricted CLI packet.
- Chromium 161.0.8219.4, Firefox 155.0 and WebKit 26.6 on the same Mac. Two viewport journeys per engine with keyboard edits, long input, a 2× CSS zoom probe, reaction download, context withholding, malformed storage recovery and reload. CSS zoom is only a layout stress test.
- axe-core 4.13.0 WCAG 2 A/AA and 2.1 A/AA rules on 13 core routes. No reported violations in that run. No claim of conformance or physical phone or screen reader testing.
- Six-width capture harness via `SHOTS=/tmp/study node browser.mjs`. Use `BROWSER=firefox` or `BROWSER=webkit` with matching Playwright binaries. Independent iframe runs use `languages.mjs`.

## How to decide

For each dimension, 2 indicates a clear working path, 1 a visible trade-off and 0 an absent path. These are ordinal reviewer judgements. Accessibility reflects keyboard and equivalent content only. Feasibility reflects the likely effort to reuse existing modules. Do not total the columns into an adoption decision.

| Study | Clarity | Utility | Direct editing | Conversation | Identity | Density | Discovery | Accessibility | Mobile | Feasibility |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Beside | 2 | 2 | 2 | 2 | 1 | 2 | 2 | 2 | 1 | 2 |
| Surround | 2 | 2 | 2 | 2 | 2 | 1 | 1 | 1 | 1 | 2 |
| Inline | 2 | 2 | 2 | 2 | 1 | 2 | 2 | 2 | 2 | 2 |
| Canvas | 1 | 1 | 2 | 1 | 2 | 1 | 1 | 1 | 1 | 1 |
| Living document | 2 | 2 | 2 | 2 | 2 | 2 | 1 | 2 | 1 | 1 |
| Project room | 1 | 2 | 2 | 2 | 1 | 1 | 1 | 1 | 1 | 2 |

Start with the living document for a decision brief. Test Inline against Beside for everyday conversation. Surround retains the established spatial convention but needs space. Project room makes a decision visible across two threads without sharing private notes in replies. Canvas earns its extra movement only when the evidence relationships matter.

## Known limits

Preferences and local decisions are browser examples. Switching studies shares a draft in the six compositions. Independent language studies and companion laboratories use separate examples. History is single-browser, with no conflict handling across simultaneous tabs. The canvas can overlap sheets deliberately, has a fixed extent and uses Arrange for recovery. In the living brief a reader must scroll back to see both figures on a phone. Speech input, authentic provider interpretation, advanced selection, arbitrary document generation and simultaneous users remain unverified.

## Second design pass

Keeping ratings and priorities identical served as the comparison control. This table records reviewer observations, with no inferred user preferences.

| Task | Neutral | Editorial | Shared study |
| --- | --- | --- | --- |
| Identify the current leader | Large paired scores and a smaller adjacent explanation. At phone width the conversation and sheet are on separate tabs. | The first sentence gives the winner before the graphic. Dragging a marker updates both. | Inline puts a live chart directly below a fixed opening turn. The original answer and current scores must be read separately. |
| Explain a reversal | The plot makes the threshold visible. A preset follow-up originally suggested a tie as the smallest change. It now requires a strict winner. | Clicking the claim exposes the arithmetic. A rounded threshold could be false at an exact tie. It now uses integer fractions. | The living brief enumerates the 15 nonzero pairs. The upper chart shows the total, while the second figure exposes all alternatives. |
| Keep and recover a decision | Approve, change and restore within the page. Reset clears the approval and Undo can recover it. | Approve, change, withdraw and restore within the article. Reset changes the draft only. | Beside and Project room share saved decisions after reload. Production can inspect a decision while newer changes remain provisional. |
| Preserve continuity | The conversation stays alongside the comparison at desktop width. | Print view strips the controls. At phone width the current reading and the follow-up are far apart. | Surround keeps a bottom-aligned composer and can pin an instrument while discussing timing. Canvas labels survey columns and mirrors the winner by the phone controls. |

Added a short guided route through the brief, comparison, production thread, languages and review export. A manual narrow-width render revealed that miniature composition icons shifted the text onto a single-character column. A selector now addresses the description by element type. Regression checks bound the title height and verify all six links. Another pass fixed a second Undo oscillating between two states, made canvas relationships move during a drag, and added per-criterion reasons to the local replies.

## Independent checks

- Five contract tests include every one of the 625 possible four-rating fixtures at all 16 priority pairs. A breadth-first reference walk found the same complete nearest set in all 10,000 cases. A disposable winner-inversion mutation caused three tests to fail.
- The independently generated Neutral and Editorial HTML studies ran in restricted frames and as full pages. In each engine, at 1440 and 360 px, 64 DOM-driven combinations per study covered baseline, fractional threshold, dominance and identical ratings, including zero total weight. Six-width journeys exercised approval, edits, confirmation of the earlier result, undo and keyboard controls. Both have direct links back to the study index. The browser harness checks that saving a review leaves the frame intact.
- Three Chromium print jobs from the standalone editorial study each produced one A4 page. This checks pagination only. No physical printing, screen reader or accessible-PDF validation was performed.

## Final language integration

The mixer keeps its ratings fixed. Its vertical faders work best for rapidly comparing priority ratios. The swap question recalculates from the current settings, including ties and zero weights. For editing a rating, use Neutral or Editorial. We added a phone shortcut to the deck, a route back to the language index and an immediate disabled state on pointer-down to cover a drag that starts without moving. A cancelled drag must not commit even if the initial pointer position leaves the draft unchanged.

At six widths in Chromium, Firefox and WebKit the three independent designs passed their local browser journeys, including navigation back to the index. At 360 and 1440 px the mixer additionally covered all 16 priority pairs and a pointer drag interrupted with Escape. Approval remained available through further changes. The two other languages now use a compact return link in Neutral, a shortcut to edit priorities and separate claim sentences on narrow Editorial screens. The final axe run found no reported violations on the 13 local routes and three standalone language pages. This is automated browser evidence only.

Assembly was exercised against synthetic placeholder assets in an isolated test directory, including missing and symlinked negative fixtures, a file outside the allowlist and a repeated destination. Full lab verification requires the companion branch. No hosted service, account or real project is part of this branch.

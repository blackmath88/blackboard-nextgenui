# Review evidence

These are implementation checks and design judgements, with no user testing or owner approval. Local replies are deterministic. The shared sketches never call a model.

## Visual passes

1. Rendered the first six layouts, comparison, profile and journey pages at desktop, tablet and phone widths. The narrow Beside layout placed the decision log before the comparison and the journey route fell through to an empty frame. Moved the comparison first on phones and restored the journey renderer.
2. Reduced the editorial title size, removed a stray main focus border while preserving control focus, and gave the index a miniature plan per composition. An independent reviewer found that moving a slider dropped unsent text. Drafts now survive edits per thread. The canvas gained mirrored mobile controls, visible results and a pan hint. Restored records surface in the empty conversation.
3. Rechecked the manual interaction and reload on 1440 and 360 px in Chromium, Firefox and WebKit. The priority map exposes 15 selectable nonzero pairs, with the current pair distinguished from keyboard focus. The review saves locally and the downloaded JSON excludes project notes. An independent keyboard pass selected all 15 valid pairs at 360, 390, 768 and 1280 px. Chart transitions use a bounded 180 ms retarget. Reduced-motion and reading modes update instantly.

## What ran

- Node 25.8, four local contract tests including invalid data, all nearest vectors, withheld context, stale requests and a restricted CLI packet.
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

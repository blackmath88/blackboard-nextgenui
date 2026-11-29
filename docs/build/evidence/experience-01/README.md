# Experience 01 evidence

Every browser result here comes from the approved fail-closed mechanism on linuc. `scripts/verify/run-export.py` exports the **committed** revision into a disposable directory and runs `sandbox.sh` (bubblewrap, a private network namespace with loopback only, a clean environment, and read-only dependencies). Inside, `runner.mjs` runs guards first, then proves server ownership by socket inode before any harness starts. A systemd unit with `RuntimeMaxSec` and `KillMode=control-group` supervises each run.

Runs came from my own clone, `~/Projects/mcp/.lab/blackboard-experience-01`; no other worktree was used. Dependencies are the existing read-only `node_modules` of `blackboard-studio-ux-polish-01`, whose `package-lock.json` hash `67bf09e4…` is identical to this branch's. No new dependency was added.

No model, provider, UniBas or network route was used. Content is synthetic; the design answers are replays.

## Runs, in order (failures kept)

| Unit | Revision | Harnesses | Result |
| --- | --- | --- | --- |
| `blackboard-exp01-14db371` | `14db371` | experience, acceptance, … | **Stopped by me after dev.** Dev experience **failed** 4 checks: replay routing (design fallback answered the PostgreSQL question); a rail check sampled once; axe `scrollable-region-focusable` on the packet `<pre>`. The first render also showed the rule crossing the Raster headline. Dev acceptance passed. Superseded by fixes, so the remaining stages were not waited for. |
| `blackboard-exp01-40703d6` | `40703d6` | experience, acceptance, ux, journeys, shots | Guards, check (typecheck, units, build) pass. Experience **killed at the 420 s harness limit**: an unbounded in-page wait in the latency sampler. Acceptance **72/72** dev and prod. Journeys **164/164** dev and prod. Shots pass. UX **94/95** dev and prod — the inherited check below. Outer exit 1. |
| `blackboard-exp01-5ab4c30` | `5ab4c30` | experience | Experience **64/69** dev and prod (harness defects: markup comparison, scroll precondition, a clamped scale sample). |
| `blackboard-exp01-676e6b1` | `676e6b1` | experience, shots | Experience **64/69**. The new failure detail showed the "before" snapshot still contained the closing split companion; the surface itself was unchanged. |
| **`blackboard-exp01-901de2a`** | **`901de2a`** | experience, shots | **Experience 69/69 on dev and on prod**; shots pass; owned servers stopped; **outer exit 0**. Receipts: [run-901de2a/](run-901de2a/) (`source.json` with 253 file hashes, `outer.json`, `summary.json`, per-mode reports and logs, `unit.log`). |
| **`blackboard-exp01-901de2a-regression`** | **`901de2a`** | acceptance, ux, journeys | Guards and check pass. Acceptance **72/72** dev and prod; journeys **164/164** dev and prod; UX **95/95 dev**, **94/95 prod** (only the inherited check below). Outer exit 1, solely from that check. This is the same pattern as the baseline `2d146c2` run. Receipts: [run-901de2a-regression/](run-901de2a-regression/). |

**Inherited, not caused by this slice:** "scroll anchoring: the control returns to the newest message and hides" (`{"gap":0,"away":false}`).

- It failed in the baseline `2d146c2` production run (receipt `/tmp/bb-export-evidence.01rohy74`, unrecorded in PR #20), and here on dev and prod.
- The scroll position is correct. The clause that fails reads the jump button's computed opacity 200 ms after a CSS fade starts.
- The flow is the budget conversation, which this slice does not touch. The existing suite was left unchanged.

Unit tests in the sandbox: **144/144** (10 files) — 115 existing plus 29 Experience 01 tests (`src/studio/experience.test.ts`, one existing assertion changed from 4 to 5 starters). Typecheck clean.

## What the experience harness asserts (`scripts/studio-experience.mjs`)

**Desktop 1440, light — the full conversation:**

- A design starter exists. The answer is labelled Wiedergabe.
- The specimen appears inline and on the Blackboard, as one tab, and both presentations agree.
- An inline swatch edit updates the Blackboard with no answer started, and the edit is marked as the human's.
- Keyboard: arrow keys move the colour radio and focus stays in the group; the inline preview follows; the slider steps; composition switches; focus is visible.
- Input-to-paint is sampled 24 + 24 times with no misses.
- Pin → rail entry. Two more surfaces open. The source answer is scrolled out of view, the specimen is reopened from the rail, and the values are intact.
- The follow-up answer names the human accent. The revision opens beside the pinned version, strong and keeping the accent, with "Fassung 2". The revising answer carries `.v2` inline; the first answer still shows the calm pinned version.
- "Was die KI sieht" contains `surface`, `"revision": 1`, `"owner": "human"` and Ultramarin.
- Split shows the pinned version and the revision together.
- Stale, unsafe-colour and truncated answers are refused, and the surface is unchanged: artboards, readouts, Fassung line and tabs are compared, with detail on mismatch.
- A stopped answer leaves the Blackboard as it was.
- After reload, both versions, the pin and the accent are back.
- A second design conversation starts from the proposal; switching back finds the first unchanged.
- Reduced motion: specimen transition and pane animation are 1 ms.
- No page errors. Axe is clean in every scanned state, including the packet sheet.

**Desktop 1920, and 1440 dark:** opening, edit, pin, revision keeps the accent; no overflow; axe clean.

**Phones 390 and 320** (touch emulation):

- The specimen is visible in the answer, and an inline tap edits it.
- "Öffnen" switches to the Blackboard with the same state.
- Colour targets are at least 24 px. The revision keeps the accent.
- No overflow; axe clean.

## Measurements

Headless Chromium on linuc inside the sandbox, `901de2a`. These are **deterministic replay pacing, not model latency**: a 28 ms stream tick, a 14-tick "thinking" hold, then paced words. They say nothing about live generation speed and must not be compared with ChatGPT.

| Measure (pointer-down → two animation frames after the DOM change) | dev | prod |
| --- | ---: | ---: |
| First visible text of the answer, 1440 | 504 ms | 489 ms |
| First accepted surface on the Blackboard, 1440 | 2654 ms | 2672 ms |
| Completed answer (text and inline surface), 1440 | 2654 ms | 2673 ms |
| Same three, 1920 | 507 / 2674 / 2674 ms | 491 / 2660 / 2660 ms |
| Same three, 1440 dark | 491 / 2658 / 2658 ms | 492 / 2659 / 2659 ms |
| Local colour edit, DOM committed, median (n = 24) | 22.5 ms | 22.3 ms |
| Local colour edit, painted, median / p95 | 50.0 / 50.1 ms | 50.0 / 50.2 ms |
| Local scale edit, DOM committed, median (n = 24) | 20.5 ms | 20.2 ms |
| Local scale edit, painted, median / p95 | 50.0 / 50.2 ms | 50.0 / 50.1 ms |

Notes:

- The accepted surface coincides with completion by contract. A patch is validated when the turn starts, but committed atomically only after the text has streamed; during streaming the Blackboard shows the arriving title as a ghost tab.
- "Painted" is quantised by headless Chromium's frame cadence (the two frames after the DOM change); the DOM figure is the more precise one.
- Parse + validate of a full specimen reply (Node, vitest, n = 200) is logged by `experience.test.ts` and asserted below 16 ms. It is well under 1 ms on the Mac builder; it is a pure-code figure, not a browser figure.

## Screenshots (production preview, `901de2a`)

| | |
| --- | --- |
| ![opened](screenshots/desktop-1440-01-opened.png) Opened: text, inline specimen, the same surface on the Blackboard | ![edited](screenshots/desktop-1440-02-edited.png) Local edits: colour, scale, Raster; "Ihr Wert" |
| ![other](screenshots/desktop-1440-03-other-surface.png) Pinned; another surface takes the focus | ![reopened](screenshots/desktop-1440-04-reopened.png) Reopened from the rail, values intact |
| ![packet](screenshots/desktop-1440-05-packet.png) What the follow-up received | ![beside](screenshots/desktop-1440-06-revision-beside-pinned.png) Fassung 2 (strong) above the pinned Fassung 1 |
| ![refused](screenshots/desktop-1440-07-refused.png) Stale, unsafe, truncated: refused, surface intact | ![reloaded](screenshots/desktop-1440-08-reloaded.png) After reload |
| ![1920](screenshots/desktop-1920-02-revision.png) 1920, strong revision | ![dark](screenshots/desktop-1440-dark-02-revision.png) 1440 dark |
| ![390 chat](screenshots/phone-390-01-chat-inline.png) 390: specimen in the answer | ![390 board](screenshots/phone-390-02-board.png) 390: Blackboard |
| ![320 board](screenshots/phone-320-02-board.png) 320: Blackboard | ![320 revision](screenshots/phone-320-03-revision.png) 320: revision |

## Before / after the existing interface

`compare/` holds the same `studio-shots.mjs` captures from the baseline `2d146c2` production run (`before-*`) and from `901de2a` (`after-*`).

- The budget board at 1440 and 1920 is **byte-identical**; existing surfaces are unaffected.
- The empty state gains the fifth starter, "Gestaltung vergleichen".
- The 390 budget board differs by 28 bytes in JPEG output with no visible change.

## Design self-assessment (builder's own, not independent)

**Works:**

- The Blackboard is the centre of gravity, and the expressive material lives inside a quiet shell.
- The artboards are original: Swiss-style grotesk type, a single signal, a disc, a rule and a visible module grid in Raster.
- The strong hierarchy genuinely separates first and second reading.
- Contrast readouts give an immediate consequence of every colour choice.

**Weak:**

- At `901de2a`, the 1440 split stacked and cropped both artboards. This is addressed by the compact comparison (see the follow-up section at the end).
- Meta lines inside the artboards are tiny at inline size.
- The Raster figure "01" sits mid-module rather than on a strong grid line.
- The sandbox renders with a substitute sans; the intended SF/Inter faces were not seen.

Owner taste review is still required.

## Review dispositions

The Codex reviewer is unavailable on the builder host. A same-provider, fresh-context reviewer read `14db371` (advisory):

| Finding | Disposition |
| --- | --- |
| High: successor edits resolved against the pinned predecessor (wrong proposal; value could snap back) | Fixed `40703d6`: `findInPane`; tests |
| High: revising a pinned original again overwrote its successor | Fixed `40703d6`: evolve the unpinned successor with history, skip pinned ones; tests |
| Medium: restored revision kept the reviser's `turnId` | Fixed `40703d6`; test |
| Medium: colour question re-opened and reset the specimen | Fixed `40703d6`: open only when none exists; test |
| Low: nested successor ids could exceed 64 characters and make restore refuse the saved state | Fixed `40703d6`: base-id successors; test includes restore |
| Low: `basis` not tied to upserted ids | Open; documented in [EXPERIENCE-01.md](../../EXPERIENCE-01.md) |
| Harness: length-only comparison; fixed sleeps; split-button throw | Fixed `40703d6`–`901de2a` |
| A11y: slider's visible label is a toggle button, so its name relies on `aria-label` | Open (same pattern as existing assumption sliders) |

## Follow-up: compact version comparison — run `blackboard-exp01-18909cb`

| Unit | Revision | Harnesses | Result |
| --- | --- | --- | --- |
| `blackboard-exp01-c5700e8` | `c5700e8` | full set | **Stopped by me after dev experience 82/86.** At 1440 (light and dark) artboards overflowed the board: sized from a height cap with `width: auto`. |
| `blackboard-exp01-71d8f36` | `71d8f36` | full set | **Stopped by me after dev experience 82/86.** The screenshot showed Fassung 2 clipped; the comparison's implicit grid column had grown to its content. |
| **`blackboard-exp01-18909cb`** | **`18909cb`** | experience, acceptance, ux, journeys, shots | **All pass, outer exit 0.** Experience **86/86** on dev and prod; acceptance **72/72**; UX **95/95**; journeys **164/164** (each on dev and prod); units **147/147**. Receipts: [run-18909cb/](run-18909cb/). |

New experience checks, at 1440 light, 1920 and 1440 dark:

- Two version columns, oldest first.
- Each variant row holds both versions at one size and aligned.
- No artboard is cropped: it lies within the board and the window, keeps its 4:5 aspect, and is at least 160 px wide.
- The diff names the change, and the human values are stated as applying to both.
- At 1440, one edit in the comparison repaints all four artboards.
- Axe is clean and there is no page overflow.

Measured minimum artboard widths: 331 px at 1440, 397 px at 1920, 308 px at 1440 dark.

**Inherited scroll-anchoring check:** it passed on both dev and prod in this run. It failed in the baseline `2d146c2` and at `40703d6`/`901de2a`, so it is **intermittent**, not fixed by this slice.

| | |
| --- | --- |
| ![1440 compare](run-18909cb/screenshots/desktop-1440-06-revision-beside-pinned.png) 1440: aligned, whole | ![1920 compare](run-18909cb/screenshots/desktop-1920-03-compare.png) 1920 |
| ![1440 dark compare](run-18909cb/screenshots/desktop-1440-dark-03-compare.png) 1440 dark | |

Builder observation: at 1920 the comparison is capped at 860 px and left-aligned, leaving an empty band on wide boards. That needs owner taste review.

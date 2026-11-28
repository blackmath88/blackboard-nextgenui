# Session 01.5 — independent review

Reviewed by parent Codex and three bounded fresh-context Codex reviewers against `4279278`. Claude implemented the repairs. Review covered source, before/after screenshots, Markdown probes and reported regression evidence. No code was edited by reviewers. No unresolved source-level blocker was identified after the repairs; final tablet visual verification remains open.

## Resolved findings

[FIX] pilot/foldkit-workbench/src/studio/markdown.ts:101 — Resolved literal-code corruption: code spans retain entities instead of decoding them; unit-tested.
[FIX] pilot/foldkit-workbench/src/studio/view.ts:97 — Resolved ordered-list renumbering: the parsed start attribute is rendered; unit-tested.
[FIX] pilot/foldkit-workbench/src/studio/derive.ts:80 — Resolved promotion loss of nested content, task state and ordinary continuation lines at both nesting levels; unit-tested.
[FIX] pilot/foldkit-workbench/src/studio/studio.css:276 — Resolved composer/navigation class collision using `.autogrow`; regenerated screenshots inspected.
[FIX] pilot/foldkit-workbench/src/studio/derive.ts:186 — Resolved false acceptance implication: overview uses `Entscheidungen`, preserves proposed badges, and names proposals in next-step hints.
[FIX] pilot/foldkit-workbench/src/studio/studio.css:714 — Resolved narrow split badge overlap; regenerated `06-split-dark.jpg` inspected.
[CHECK] pilot/foldkit-workbench/src/studio/mount.ts:62 — Verified geometry-aware following and preservation of older-message position in the recorded UX checks; resize uses an observer and distinguishes layout changes from reader scrolling.

## Remaining verification

[CHECK] pilot/foldkit-workbench/src/studio/studio.css:582 — Tablet navigation-open grid previously allocated 1043px at a 1024px viewport. Static repair caps the board to the available 452px. Four rectangle-based browser assertions were added but NOT run; the independent Chromium escalation returned `Rejected("rejected by user")`. No alternate browser route was used after that denial. Screenshots and 47/47 browser reports predate this final CSS repair.
[CHECK] pilot/app/scripts/verify-all.sh:1 — Repository-wide regression is not green: unchanged v12/v13 Linux browser navigation assertions fail, and a v0.6 shell check uses BSD sed syntax. See `docs/build/SESSION-015-LEGACY-CHECKS.md`, including the disclosed test-isolation incident.

Baseline IME concern was retracted: Foldkit 0.170.0 already guards composition events and keyCode 229. The browser regression verifies this inherited behavior. Raw HTML/unsafe-link probes stayed inert; sandbox CSP, sender validation, message bounds, stable IDs, human-edit/pin merge logic and the Session 02 handoff remain intact.

Final recorded checks: 71 unit tests and typecheck pass. The build passed after the continuation repair; subsequent CSS-only tablet correction was not rebuilt. Earlier studio acceptance 47/47 and dev/production UX 47/47 passed, with axe clean in six/nine states. Current UX harness has 51 assertions, not yet all executed. No claim of Safari, real-device, screen-reader or live-model verification.

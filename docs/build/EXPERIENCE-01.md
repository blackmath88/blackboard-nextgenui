# Experience 01 — persistent generative design conversation

Date: 2026-11-29. Branch `fable/persistent-experience-01`. Builder: Claude (Fable role). Status: draft for owner review; no merge.

Vision: [persistent intelligent UI and design studio](../persistent-intelligent-ui-and-design-studio.md) §3, §6–§9. This slice proves one lifecycle end to end. It is not a new framework.

## Baseline and why

| | |
| --- | --- |
| Baseline | `codex/studio-integration-02@2b61100` (PR #20), studio source frozen at `2d146c2` |
| Implementation | `14db371` slice → `9f9691b` first-render fixes → `40703d6` review fixes → `5ab4c30`, `676e6b1`, `901de2a` harness repairs (application source final at `901de2a`) → documentation and evidence commit |
| Verified | `901de2a`: isolated experience 69/69 on dev and prod, outer exit 0; regression suites in [evidence](evidence/experience-01/README.md) |

PR #20 is the integrated candidate: PR #18's studio and mobile work, plus PR #19's precision-canvas desktop, plus the isolation harness. Its handoff left the final `2d146c2` verification "pending". I found that run's receipt on linuc (`blackboard-int02-studio-2d146`, finished 10:33 CET, never recorded in the PR):

- Passing: guards, typecheck, units, build; dev acceptance, UX, journeys and shots; prod acceptance, journeys and shots.
- Failing: prod UX, one check — "scroll anchoring: the control returns to the newest message and hides" (`{"gap":0,"away":false}`). The same check passed on dev.

That is the most coherent, nearly verified checkpoint, so I built on it rather than on main or on the older `cc638f0`. The prod-only scroll-anchor failure is inherited and not touched here.

Ownership: the integration-02 worktree on linuc carries uncommitted harness edits from its own follow-up (`pilot/app/dev/browser-check.js`). It was left untouched. All my work is in a fresh clone, `~/Projects/mcp/.lab/blackboard-experience-01` on linuc and `~/Developer/blackboard-exp01` on the Mac. `blackboard.service` (the private Pilot preview) was not touched.

## The experience

Starter **Gestaltung vergleichen** → "Vergleiche eine klare weisse Komposition mit einer starken Signalfarbe."

1. The answer streams useful text: two attitudes, a rule of thumb, references to the variants and parameters. It ends with the live specimen **Signal und Grund**, two original artboards ("Klarer weisser Grund" / "Starke Signalfarbe").
   - The same surface opens on the Blackboard, with contrast readouts per variant.
   - The answer is labelled **Wiedergabe**.
2. Signalfarbe, Typografische Skala and Komposition (Achse / Raster / Feld) belong to the human.
   - Changing them inline or on the Blackboard repaints both presentations at once. No turn starts and no model is involved.
   - The edit is marked "Ihr Wert · vorgeschlagen …".
3. **Anheften**: the surface appears in the rail under Angeheftet. Asking another question opens another surface; the specimen's message scrolls away. Reopening from the rail shows every value intact.
4. "Mach die Hierarchie stärker, aber behalte meinen Akzent."
   - The turn's packet carries the surface, its revision, the pin and each parameter's owner ("Was die KI sieht").
   - The replayed answer names the human accent.
   - The pinned Fassung 1 stays frozen; Fassung 2 (strong hierarchy) opens beside it with the human values applied. Split view compares them.
5. Failure cases leave the surface exactly as it was, each visibly reported in the thread: a stale reply, an unsafe colour, a truncated workspace JSON, and Esc mid-stream.
6. Reload restores both versions, the pin and the values. A second design conversation starts from the proposal, and switching back finds the first unchanged.

## Architecture decisions

- **One new leaf, no new runtime.** `specimen` joins the Effect Schema catalogue (`spec.ts`). It has typed copy (headline lines, kicker, figure, meta), 1–3 variants with a closed `ground` vocabulary, a `hierarchy` of calm/strong, and up to six parameters with a closed `role`. Colours must match `^#[0-9A-Fa-f]{6}$`; nothing else reaches CSS.
  - Geometry, contrast and ink choice are host rules (`specimen.ts`, pure). The model proposes, the host composes.
  - No themes were rebuilt and no HTML/JS execution was added.
- **One surface, two presentations.** The inline preview is not a copy. An assistant message's `touched` ids point at a pane; while that pane's `turnId` is the message, the answer renders the pane live with the same renderer (`view-specimen.ts`). Every control in either place dispatches the existing `ChangedAssumption` message with the pane id.
  - Once a later answer or a restore has taken over the pane, the old answer keeps only its produced row, marked "inzwischen Fassung n". It never shows a frozen snapshot as if it were live.
- **Human values reuse the existing store.** Parameters live in `conversation.assumptions`, keyed by stable parameter id beside the representation. Interaction records, the "Auswirkungen besprechen" tray, the packet's `humanEdits` and persistence all came for free.
  - *Decision:* a human value belongs to the object across versions, so it applies to the pinned predecessor and the successor alike. An unedited parameter shows each version's own proposal. A pin freezes the model's proposal, not the human's values.
  - Independent forks are the separately planned snapshot/fork lifecycle (§6).
- **Revision-checked patches.** `WorkspacePatch.basis` (optional, additive) names the pane revisions a proposal was composed from. The host refuses the whole patch twice: at decode if a basis revision is not current, and again at commit, in case the human restored or closed the surface while it streamed.
- **Correct successor placement.** `placePatch` returns the ids a patch actually landed in. Before, a pinned pane's produced row opened the frozen original.
  - Revising a pinned original evolves its unpinned successor (with history) and skips pinned ones.
  - Successor ids derive from the base id (`design.specimen.v3`, never `.v2.v3`), which avoids exceeding the 64-character id bound that would make restore refuse the whole saved state.
- **Bounded context.** The packet gains `surface`: the interaction's, selection's or focused pane, with revision, pin, variants and per-parameter value/proposal/owner/choice. The bound is now measured in UTF-8 bytes (`MaxPacketBytes = 6000`), not UTF-16 units; conversation lines are dropped first.
- **Replay transport, honestly.** `replay-design.ts` is a deterministic stand-in that composes the raw model-format string (Markdown, `<workspace>`, JSON) from the packet alone. `director.fromRaw` hands it to the same `parseModelReply` and `decodePatch` path as every replay. Unparseable JSON is now refused instead of throwing.
  - A unit test proves the reply is a pure function of the serialised packet.
  - Prompts that exercise refusal: "Teste eine veraltete Antwort auf die Probe.", "Teste eine unzulässige Farbangabe.", "Teste eine abgebrochene Darstellung."
- **Motion.** Parameter changes paint instantly; a control moved many times a minute gets no transition (Emil: frequency decides). Arrival of a new Fassung keeps the existing short fade/wash. Under reduced motion every transition collapses (verified).
- **Keyboard.** Colour and composition are native radio groups. Arrow keys move the choice and focus, and focus is visible on the swatch. Group names are scoped `mode/pane/param`, so inline and pane groups never merge. Scale is a native range input with `aria-valuetext`.

Separation, as asked: transport (`replay-design.ts`, `director.fromRaw`) · parsing and validation (`catalogue.parseModelReply`, `spec.decodePatch`, `update.staleBasis`) · rendering (`view-specimen.ts`, `specimen.ts`) · local interaction (`ChangedAssumption` → pure update) · persistence (unchanged `Persisted` v1; additive schema).

## Follow-up: compact version comparison (`c5700e8` → `18909cb`)

The split used to stack a pinned specimen and its successor vertically at ≤ 1440, cropping both. It now switches to one aligned comparison when both panes in the split belong to the same specimen family (`familyOf` strips `.vN`):

- Versions are columns, oldest first, with "Fassung n · angeheftet/aktuell · stark/ruhig · Headline n".
- Variants are rows, so each artboard sits beside its counterpart at the same size and the differences read straight across.
- `specimenDiff` lists what the newer *proposal* changed (hierarchy, proposed values, headline, variants).
- The human values are shown once, as applying to both, and the shared controls sit beneath: one edit repaints both versions.
- Split pairs that are not one specimen family keep the existing behaviour.

Two isolated runs caught layout defects before the final pass:

- `c5700e8`: artboards sized from a height cap with `width: auto` overflowed at 1440.
- `71d8f36`: the comparison's implicit grid column grew to its content (860 px in a 712 px pane).

Both are fixed, and the harness now requires every artboard to be whole within both the board and the window, with intact aspect and at least 160 px wide.

## Verification

See [evidence/experience-01/README.md](evidence/experience-01/README.md) for the exact runs, receipts, screenshots and metrics.

## Review

- **Independent Codex review: pending.** The Codex CLI is not installed on the builder host; the Happier execution run refused (`Codex CLI (codex) is not available`). No other provider was substituted.
- A fresh-context **same-provider** reviewer (Claude subagent, given the diff only) reviewed `14db371`. This is advisory and not independent review. It verified two high-severity bugs in the pinned predecessor/successor path, plus medium and low findings. All are fixed in `40703d6` with regression tests (see the evidence README for dispositions).

## Gaps and limitations

- Replay timings show deterministic pacing (28 ms ticks), not model latency. "First accepted surface" coincides with stream completion by contract: a patch commits atomically only after the text completes. No staged inert preview was built.
- Human values are per conversation and per parameter id across versions. Forking a pinned version with independent values is not implemented.
- `basis` is not yet required, and is not tied to the upserted ids: a patch may cite one pane and upsert another (low; documented).
- Contrast readouts use WCAG relative luminance on flat colours only; there is no perceptual or print evaluation.
- Headless Chromium only: no Safari, no real phones, no screen-reader pass. Fonts fall back to the sandbox's system sans.
- The inherited prod-only scroll-anchoring UX failure and the PR #20 legacy gaps remain as recorded there.
- No live model, credentials, UniBas, deployment or new dependency.

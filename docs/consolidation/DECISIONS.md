# What belongs on main

> **Historical proposal checkpoint.** See [Consolidation 02](02/REPORT.md) for the current implementation and branch record.

Proposed on 19 December 2026. The [inventory](INVENTORY.md) gives the exact source commits. The [operator plan](CLEANUP-PLAN.md) separates review from permission to remove a branch. All five changes target main. None needs a merge of the intermediate stacks.

## One application path

Keep main's [vision](../../VISION.md), [Genesis](../../GENESIS.md), [01C brief](../../DYNAMIC-WORKSPACE.md) and agent guidance. The root vision and brief agree with the implementation checkpoint. Main has later orientation material. The direct #35-to-main merge conflicts in the parent Wasteboard README. Four matching patches and already shared ancestry make replaying all 44 commits unnecessary.

**#37** takes the product subtree and [functional module research](../software-as-an-activity/README.md) from #35 at `f7fe1e1`. This is a selective snapshot with source attribution. It avoids importing machine-specific history. Compare file contents, not ancestry, to review the transfer. The three parallel assignments share one commit, then NIGHT-01 → NIGHT-02 → Effect UI spike → #35 is an ancestor chain. The spike demonstrates two modules. The later host composes seven around one journal. Keep the spike pin for the earlier host and the working [Foldkit version](../../pilot/teenage-wasteboard/README.md) for behavioral comparison.

**#33** branches at NIGHT-02. Its single patch is absent from #35. Foldkit gains the equal-weight comparison, visible signed deltas and a regression fixture. Effect UI already showed deltas. Both use the same scoring function now. A change from default TEACH to 3 moves Lumen from 70 to 80. Scores stay in the accessible name, with rank and delta available as a description. The local follow-up at `729ff51` informed the accessibility changes. Its checkout and separate history remain intact.

**Design standard** · Keep [Surround 16](../../research/surround-16/README.md) and the [NIGHT-02 captures](../../pilot/teenage-wasteboard/docs-shots/N2/) as the visual references. The current guided host opens on a light conversation and shifts to a split workspace. Its behavior is useful, but graphite, hierarchy and the focus of the bright central conversation still need visual review. Treat the A–E scoring variants as comparative research. No variant was promoted to a framework.

**Retired 01B** · Follow [the retirement record](../../pilot/teenage-wasteboard/spike-effect-ui/research/retired-01b/RETIRED.md). Keep test type checking, the isolated slot helper, partial-name recognition and disclosure of omitted context. The meeting experiment and second evaluation stay parked. Explicit test paths keep the unfinished acceptance fixtures out of normal checks.

## Active dependency

[Draft #38](https://github.com/blackmath88/blackboard-nextgenui/pull/38) arrived during review on top of #35. Its head advanced from `72f07a9` to `304dbf1`. The latter adds unseen-journey evidence and fixes for framing, ratings, withheld edits and unwanted remounts. Across four commits, 83 files differ from the #37 source. This work changes the default route to open conversation. The assistant still uses local rules. The author's evaluation notes unresolved paraphrases and edit events consumed by unrelated turns. No new independent score is claimed.

Keep #35, its spike base and #38 in place. After the owner confirms a checkpoint, bring only the **#35 → #38 delta** onto integrated main in a new review. A normal merge would reintroduce history intentionally omitted here. Recheck the whole delta for local notes, transcripts and captures before publishing. A three-way rehearsal using #35 as the explicit base found the following under `pilot/teenage-wasteboard/spike-effect-ui/`.

| Path | Proposed reconciliation |
|---|---|
| `README.md` | Describe open default, guided entry and limits from #38. Keep sanitized setup and evidence from #37. |
| `src/workspace/Workspace.ts` | Retain #38's feedback controls and heading. Verify focus, labels and placement on phone. |
| `tests/workspace.scene.test.ts` | Match the new controls, preserving heading and scene coverage. |
| `src/bridge/engine.ts`, `src/style.css`, `tests/journey.test.ts` | Auto-merged. Verify shared scores, contrast and prior journal behavior. |

The disposable trial used #38's versions of the first three files and pointed #37's browser test at `?experience=technology-selection`. [Results](VERIFICATION.md) are separate from the proposed product. No active branch was updated.

## Security and provider boundaries

**#23** stands alone. The Pilot server still exists. Before this patch a synthetic foreign-origin POST wrote a chat turn. Exact loopback Host and configured port checks now precede routes, and POST accepts only a local Origin when supplied. Missing Origin remains valid for CLI use. This is browser request filtering, not caller authentication. Keep the loopback bind. Review identity and CSRF before any remote use. The reference change fixes only how the v0.6 test edits its consent fixture on Linux.

**#36** consolidates the optional Observatory as a separate command and entry point. No change starts it with Workbench, Studio or Wasteboard.

| Source | Kept | Excluded or deferred |
|---|---|---|
| #24 on main | Session ownership, cookie and CSRF checks, delegated auth code, transport interface, deterministic fixture, inspector and themes | Private operating instructions, captures and persistent-cache workflow. No live validation. |
| #25 on #24 | Typed Foldkit panel, port messages, six fixture cases and run history | Session-local timings are not provider benchmarks. |
| #26 on #25 | Visible fixture attribution in conversation and evaluation, theme layout | No claim of actual Copilot responses. |
| Pi fork of #24 | Selected auth, request body, status handling, stream parsing and tests | Separate coding runtime, Graph trial, login tools, local diagnostics and run evidence. Keep source pending owner review. |

Fixture mode fails closed on a mismatched inherited profile. The server rejects persistent token caches and foreign session creation. The retained adapter depends on delegated scopes, tenant and account checks, redirect validation, state, nonce and PKCE. Streaming tests exercise incomplete frames, redirects, retry limits and unexpected 202/206 responses. A Graph conversation snapshot measures delivery, not token generation. Revisit session exhaustion, cache cleanup after crashes, provider metadata and telemetry before considering any live profile. Review the **original public histories** separately for exposure and rotate any confirmed secret through its owner. Deleting a branch cannot retract published data.

**Context** · The guided bridge filters excluded atom and focus IDs after resolution and size trimming. Tests assert packet exclusions, stale reply refusal, approval and project boundaries. Derived values and recent text need a separate disclosure review before connecting a model. In #38 hiding an edit event can leave current values visible. Neither mechanism establishes complete redaction. Keep synthetic data only.

## Navigation and research

Reuse **#30**. Its two-file change merges cleanly and records daily, knowledge and shared method-specific workspaces as proposals. The final reference change keeps the [matrix study](../../research/surround-16/matrix-proof/README.md) runnable, labels the [panel-canvas brief](../../pilot/panel-canvas/MISSION.md) historical and retires the [parallel dispatch instructions](../../pilot/teenage-wasteboard/T3.md). Preserve all existing archive tags. The [root index](../../README.md) describes the assembled tree after its predecessors land. Do not close issues on the strength of a demo.

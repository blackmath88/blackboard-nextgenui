# Session 01.5 integration candidate — verified studio, not merge-ready

Status: **not merge-ready repository-wide**. Codex is the primary builder by the owner's explicit instruction to conserve Claude allowance. No merge, deployment, PR #18 modification, institutional route or application inference is authorised or executed by this work.

## Provenance and strategy

- Accepted implementation closure: `3786f7b5a9b91efb77963996174baecaa9af7f4f`, branch `codex/studio-ux-polish-01`.
- PR #18 head inspected/fetched for integration: `f14c8030d691ff0add38931058c077f3457221d6`, `claude/generative-experience-01` (draft).
- Common base: `4279278ae5d03a42635c2bf50b61b3626df51c96`.
- Separate local worktree: `/home/nuc/Projects/mcp/.lab/blackboard-studio-integration-01`; branch `codex/studio-integration-01`, created from the PR head. The Mac worktree was not accessed.
- Strategy: selective reconciliation on the newer PR product base, not a merge or whole-file overwrite. Preserve the dedicated Session 02 handoff byte-for-byte. Historical evidence imported from closure is labelled historical, not evidence of this candidate.

### PR movement during verification

PR #18 advanced to `1a7a23e1e2b2b139415be3c9b4c7d339e617a1f0` (mobile experience round) while the initial candidate was being verified. The branch remains based on `f14c803`; the newer revision is reconciled by exact context hunks and explicit semantic resolutions, without merging or writing PR #18. Upstream `mobile-round` evidence/screenshots and its build-record additions are imported verbatim as **upstream evidence**, not our execution receipts.

The second reconciliation retains the mobile graph overview/outline, touch card lane actions, docked conversation context, matrix totals and representation chooser. Rich Markdown's numeric heading base remains separate from the new recursive code-copy key; nested code keys cannot collide. Clipboard feedback still waits for success. The docked tray counts all pending conversation edits because its action consumes that same scope. Timeline status follows the current card lane, clearing stale completed/in-progress tones after reopening. Menu focus/keyboard navigation and navigation cleanup receive explicit checks. The new journeys script must pass guarded startup and missing-proof refusal before running. No Fable proposal is imported.

A further read found PR head `e0c85c8469e6b5f64d288e67930054c22037fd0f`: eleven additive offline Session 02 preparation files, including the frozen evaluation JSON. They are preserved without runtime wiring or provider implementation. The sandbox export includes only that specific synthetic JSON fixture in addition to the existing product paths. Independent review classifies the evaluator as experimental: removed-ID semantic references, manual action fidelity, continuity denominator, failed-call reservation and timeout/cancellation remain gaps. The preparation's older base recommendation and proposed prices are not adopted as current facts; its 19-step set does not replace the historical 21-turn plan. Proposed “fixed contracts” are explicitly an evaluation baseline, not restrictions on the independent Fable missions.

Fourteen paths changed on both sides: README, acceptance harness, and `src/studio/{artifact,derive,markdown,message,model,mount,replay,studio,subscriptions,update,view}` (with `studio.css` and `studio.test.ts` as separate files). Their overlap is substantial; a clean textual application would not establish semantic compatibility.

| Area | Overlap / incompatible assumption | Integration decision |
| --- | --- | --- |
| View and CSS | Both restyle the same layout; closure expects an adjacent tablet rail, PR uses an overlay. | Keep PR visual composition, phone matrix/diagram reflow, navigation scrim and tab/unseen state. Verify overlay geometry explicitly. |
| Streaming | Closure's “show all now” commits a pending patch; PR's Stop cancels and preserves the workspace. | Keep Stop, retry/edit and PR deterministic pacing. Add structure-aware cuts and reduced-motion blocks. Fix a closing-bold-marker bug discovered by the combined tests. |
| Markdown | Closure introduces a typed rich parser, mathematical rendering and matching promotion; PR has the simpler parser. | Integrate parser/render/promotion together, retaining safe literal HTML and closed vocabulary. Use marked/KaTeX from closure lockfile. |
| Scrolling/composer | Both implement growth/following; PR restores hidden phone transcripts; closure distinguishes layout reflow from reading intent. | Combine those behaviors. Use instant jump-to-latest to avoid intermediate scroll positions cancelling follow. Keep one handler per responsibility. |
| Object references | State names and highlight classes differ; tests would silently target no object. | Keep PR `hover`/`linked` behavior and neutral typography; expose stable diagnostic data attributes. No interaction protocol change. |
| Split | PR widens the board and stacks at a container breakpoint; closure adds a drag/keyboard ratio. | Add ratio to both orientations; derive separator orientation from actual layout. Ratio remains ephemeral. |
| Revisions | Both compute changed IDs and animate arrivals. Closure tests assume a risk disappears when work starts. | Keep PR change presentation and corrected risk semantics. Exercise completion of the card before expecting the risk recolor. Do not duplicate a second revision renderer. |
| Überblick | Both derive sections from local state; PR adds real unresolved-object links and effective warnings. | Keep PR overview and human values. Tests require meaningful next steps when state supplies them, not empty universal sections. |
| Artifact | Both improve DPR, theme and sizing. | Keep PR artifact design, add canvas image semantics; retain opaque origin, CSP and event allow-list. |
| Clipboard | PR reports copied optimistically; closure waits for success. | Report success only after clipboard write; show a German refusal notice on failure and clear success later. |
| Verification | PR scripts start a browser directly; closure requires ownership proof. | Guard every studio evidence entrypoint before launch. Add separately isolated legacy runner, never reuse existing servers. |

The integration does not add a provider, new architecture, data source or speculative Fable design. The unused closure browser-launch helper is not adopted; guarded entrypoints use the fail-closed launcher.

## Isolation and safety evidence

All executable harnesses run in disposable exports under Bubblewrap: separate user/network/PID namespaces, loopback only and no external routes; clear environment, private HOME/profile and synthetic Chromium policy; no host home/runtime sockets; read-only dependencies. Every run records namespace and socket ownership. A strict occupied port refuses rather than selecting a fallback or contacting a pre-existing listener.

Legacy Node/curl/CDP clients require a run token, namespace, canonical script role, PID start time and live listening socket inode. Normal fake-down absence returns connection refusal so the legacy fallback test remains valid. Foreign/replaced ownership or collision creates a persistent fatal sentinel that overrides shell exit codes and printed PASS lines. Canonicalisation resolves relative script paths against the process's actual `/proc/<pid>/cwd`.

Browser request interception and same-origin CSP alone failed a new synthetic preconnect negative: raw Chromium made one TCP connection to the synthetic foreign listener **inside the sandbox**. This is retained as failed evidence, not an external contact. Chromium now uses a private owned HTTP proxy with implicit loopback bypass disabled. The proxy verifies the target before each upstream connection, disables pooling, permits only owned app/probe roles, and refuses CONNECT/Upgrade. External browser background attempts are refused and logged before DNS or target TCP; they are not evidence of remote service contact. Fetch/CDP guards remain additional controls. No claim is made that any one Chromium flag or managed policy caused the measured protection.

The final legacy gate requires fresh non-browser and browser negative suites before each runtime case. Direct proxy tests cover owned success, forged/replaced/dead owner, wrong role, CONNECT and Upgrade. Browser tests include owned positive navigation, foreign fetch/image/WebSocket/preconnect, actual JavaScript and CDP navigation, second-tab navigation and zero foreign TCP after idle/teardown. Earlier failures stopped execution; no denied approval was bypassed.

The studio and matrix processes have external systemd RuntimeMaxSec/KillMode supervisors in addition to per-case timeouts and sandbox parent-death cleanup. A missing final summary is a failure, not an inferred pass.

## Legacy scope and comparison

`pilot/app` is byte-identical at baseline, accepted closure and PR head: tree `3a4983924d68ab060499a8a8a3f9f490699984ac`. It is not edited in the integration worktree. Runtime comparison uses paired fresh exports with the same verification overlay and synthetic fixtures. The overlay changes the disposable browser driver only (ownership-gated CDP, request checks, same-origin test CSP); its before/after hashes are recorded. This limits the claim to behavior under that documented overlay, not an unrestricted browser environment.

Matrix scope: P0/P1/P2, v0.3–v0.13 shell suites (14), browser `all` (P1/P2), and a separately labelled v0.6 GNU-sed portability rerun. The raw v0.6 BSD `sed -i ''` failure must remain visible. No legacy product repairs are part of this task. Verdicts require final completion markers, actual assertions/browser coverage, no safety sentinel, and exit status; P0 instead verifies six synthetic transcript entries, two frontier answers, the morrow fallback and restart state.

## Raw paired legacy results

Each row ran in fresh private namespaces with mandatory41 Node/proxy and6 raw-browser controls. Product tree is unchanged; these are observed results under the recorded verification overlay, not unrestricted legacy execution. Raw failures are retained even when a later diagnostic/portable variant passes.

| Case | Baseline | Candidate | Interpretation |
| --- | --- | --- | --- |
| p0 | PASS (0 pass lines) | PASS (0 pass lines) | Transcript/fallback/restart assertions passed. |
| p1 | PASS (17 pass lines) | PASS (17 pass lines) | 17 assertions each. |
| p2 | PASS (24 pass lines) | FAIL (23 pass lines) | Candidate initial seeding assertion failed. Readiness-controlled diagnostic later passes24/24 on both; pre-wait files were already identical, so timing remains an inference. |
| v0.3 | PASS (51 pass lines) | PASS (51 pass lines) | 51 assertions each. |
| v0.4 | PASS (90 pass lines) | PASS (90 pass lines) | 90 assertions each. |
| v0.5 | FAIL (62 pass lines) | FAIL (62 pass lines) | Same broken-state SSE assertion fails; cause unresolved in this environment. |
| v0.6 | FAIL (76 pass lines) | FAIL (76 pass lines) | Same GNU/BSD sed incompatibility. Separate portable rerun passes77/77 each. |
| v0.7 | PASS (57 pass lines) | PASS (57 pass lines) | 57 assertions each. |
| v0.8 | PASS (68 pass lines) | FAIL (41 pass lines) | Candidate stale-owner4815 refusal during restart; later demo failures follow poisoned gate. |
| v0.9 | FAIL (62 pass lines) | FAIL (62 pass lines) | Git-only fixture assertion cannot run without metadata; independent seven-file SHA comparison is unchanged on both. |
| v0.10 | FAIL (44 pass lines) | FAIL (94 pass lines) | Baseline stale-owner4830 refusal; candidate reaches Git-only fixture assertion. |
| v0.11 | FAIL (80 pass lines) | FAIL (80 pass lines) | Git-only assertions and missing external CLI schema in initial export; portable variants below close these export gaps. |
| v0.12 | FAIL (94 pass lines) | FAIL (94 pass lines) | Both reproduce the820px drawer failure plus Git-only fixture assertion. |
| v0.13 | FAIL (42 pass lines) | FAIL (68 pass lines) | Baseline stale-owner4865 refusal; candidate reproduces four historical collapse/drawer assertions. |
| browser-all | PASS (25 pass lines) | PASS (25 pass lines) | 25 assertions each, P1/P2 browser scenarios. |
| v0.6-portable | PASS (77 pass lines) | PASS (77 pass lines) | Only exact BSD→GNU sed test substitution; all77 assertions including browser pass. |

P0 emits no PASS lines; its six-row synthetic transcript and restart/fallback state are validated separately by the runner. All raw cases completed; repository-wide regression is **not green**. A refusal is not a product pass or a waiver. Guard-publication timing is a suspected cause of restart refusals, not conclusively established by the current receipts.

## Product verification and review

Final product source is `bbd35b2`, tree `5664117fdb1ba67108fd2f911f120bb24933c9da`; verification-only commit `5088096` leaves that tree unchanged. The complete isolated run at 20:13:19–20:30:36 UTC completed with inner `ok:true`, outer exit0 and both owned servers stopped. [Final receipt](evidence/session-015-integration/final-studio-bbd35b2/summary.json), source hashes and outer log are committed.

- Typecheck, **108 unit tests**, production build and 11 studio Node guard cases plus the raw-browser guard test pass.
- Development and production each pass **71 acceptance checks**, **93 UX checks** and **152 journey checks**. Axe is clean in eight acceptance, 21 UX and 12 journey scans per environment; scans can overlap and are not distinct accessibility guarantees.
- Responsive journeys cover360/430/820/1440px; screenshots cover390/1024/1440 light/dark plus dedicated820px navigation and360px interaction states. Before images are a completed isolated `f14c803` run. Imported upstream mobile-round images remain separately attributed.
- Each environment captures six actual timestamped CDP motion sequences: streaming/arrival, selection/correspondence, recalculation, revision, phone switching and dark Stop/retry. Independent review sampled actual frames; it did not continuously play every sequence.
- Final expanded coverage found a real phone pinned-split `scrollable-region-focusable` violation in both themes. `bbd35b2` gives the labelled scroll region keyboard focus and an inset focus ring; PageDown and axe checks now pass. The failed6602649 receipts remain visible.

Independent native Codex reviewers reviewed product code/brief, safety code/receipts and fresh-context final production frames. Product review found no remaining source blocker in the final accessibility change; visual review found no blocking regression in the inspected phone split/artifact states. Earlier Stop, clipboard, copy-key, timeline, menu and dock findings were repaired and tested. Safety review caught a fixture-map `__proto__` omission and executable-bit ambiguity before execution; both now have negative tests. Review is advisory and does not imply independently executed harnesses. See [review receipts](evidence/session-015-integration/review-receipts.json).

### Completed legacy diagnostics and portable variants

All32 raw cases, two P2 diagnostics, six unchanged refusal repeats and eight additional portable cases completed. Every legacy case ran mandatory41 Node/proxy and six raw-browser controls first. Portable variants additionally pass nine fixture-helper controls. Source comparison confirms all16 raw pairs execute identical app/dependency/guard files (2087 files); all four portable pairs also have equal complete export manifests and the pinned CLI schema.

P2 diagnostics retain the original assertion and add only bounded owned-process readiness observation. Both pass24; files were already identical before waiting, so the original cause is unresolved. Fresh unchanged v0.8 repeats pass68 each; v0.10 reaches94 plus the Git-only failure on both. v0.13 repeats retain four collapse/drawer failures on both, with three additional baseline-only new-chat/task/reload failures. Source equality does not explain that asymmetry.

| Portable case | Baseline | Candidate |
| --- | --- | --- |
| v0.9 | Refused unregistered listener4820 | PASS63 |
| v0.10 | PASS95 | PASS95 |
| v0.11 | PASS82 | PASS82 |
| v0.12 | 95 pass; drawer/browser failure | Same |

These variants replace exact Git fixture-content assertions with recorded path/SHA/owner-executable comparisons and include the unchanged pinned CLI schema. All resulting fixture-integrity checks are true. They do not claim Git index semantics or erase raw failures. Missing paths, edits, additions (including `__proto__`), deletion, executable changes and symlinks fail closed.

A listener can become observable before its ownership proof is published, causing an unregistered/stale-owner refusal. Publication timing is a plausible explanation, not proven by current timestamps. The refusal remains fatal and forbids unverified contact. A deny-only pending-registration protocol is a **future proposal**, not implemented or waived here. v0.5 SSE and v0.12/v0.13 UI failures remain outside this task's repair scope.

## Integration verdict and recommendation

**Verified studio candidate; not repository-wide merge-ready.** The combined synthetic conversation → workspace → local interaction → explicit conversation loop passes the recorded checks. Legacy runtime coverage is closed as an evidence task, not as a green regression claim. Keep this separate branch reviewable; do not merge PR #18 from this verdict. Resolve or explicitly disposition the paired legacy failures, intermittent strict ownership-publication refusals and remaining asymmetric assertions before a repository-wide merge decision.

Real Safari/devices, screen readers, continuous motion playback and actual model quality remain unverified. This continuation contacted no existing Pilot, production service or application model API; the older incident's uncertainty is preserved. The [evidence index](evidence/session-015-integration/README.md) distinguishes failures, superseded runs and final receipts.

## Session 02 readiness

The [updated implementation brief](SESSION-02-IMPLEMENTATION-BRIEF.md) prioritises the complete question → persistent workspace → local interaction → explicit conversation → revised workspace loop. Existing fixtures demonstrate that interaction contract, not open-ended generative quality.

Proposed next gate: implement and verify an entirely offline streamed transport stub, pane-qualified identity/current-structure packets with an actual byte cap, semantic patch validation and atomic completion. Prove cancellation/staleness, human edits during streaming, pinned successors and text-only answers before considering a live route. Preserve PR Stop/retry/edit and phone navigation throughout.

Live Session 02 remains **not authorised/not ready**: owner decisions A1–A6, route/account/model, data/retention, enforced budget/deadline and frozen evaluation remain unresolved. No model availability, price or allowance is inferred here. Fable Desktop Design Studio and Generative UI Research Lab remain independent planned explorations; their briefs/results are absent. Later adoption requires a separate bounded proposal, not automatic integration.

# Session 01.5 integration candidate — verification in progress

Status: **not yet merge-ready**. Codex is the primary builder by the owner's explicit instruction to conserve Claude allowance. No merge, deployment, PR #18 modification, institutional route or application inference is authorised or executed by this work.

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

## Product verification and review

Final run receipts, before/after comparison, motion/geometry evidence, independent reviewer outcomes and the merge-readiness verdict will be filled from completed runs. Earlier successful checks are not substituted for a final combined-candidate run.

## Session 02 readiness

The [updated implementation brief](SESSION-02-IMPLEMENTATION-BRIEF.md) prioritises the complete question → persistent workspace → local interaction → explicit conversation → revised workspace loop. Existing fixtures demonstrate that interaction contract, not open-ended generative quality.

Proposed next gate: implement and verify an entirely offline streamed transport stub, pane-qualified identity/current-structure packets with an actual byte cap, semantic patch validation and atomic completion. Prove cancellation/staleness, human edits during streaming, pinned successors and text-only answers before considering a live route. Preserve PR Stop/retry/edit and phone navigation throughout.

Live Session 02 remains **not authorised/not ready**: owner decisions A1–A6, route/account/model, data/retention, enforced budget/deadline and frozen evaluation remain unresolved. No model availability, price or allowance is inferred here. Fable Desktop Design Studio and Generative UI Research Lab remain independent planned explorations; their briefs/results are absent. Later adoption requires a separate bounded proposal, not automatic integration.

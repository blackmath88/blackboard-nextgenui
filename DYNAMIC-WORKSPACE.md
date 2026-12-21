# Mission 01C · Make the board listen both ways

> **Historical mission brief.** Start current work from `main`. See the [current workspace](pilot/teenage-wasteboard/spike-effect-ui/README.md) and the [integration record](docs/consolidation/02/REPORT.md). The branch names below describe the original dispatch.

## Original Claude Code launch prompt

Read VISION.md first. Build the dynamic conversation experience in Teenage Wasteboard. Use up to four hours, finish early if verified, and reserve the final 30 minutes for evidence. Prioritize one working unscripted loop over new modules, new research pages or a redesign of the catalogue.

### Establish the base

1. Inspect git status, the current head of [PR #35](https://github.com/blackmath88/blackboard-nextgenui/pull/35) and any newer related branches. The known working starting point is claude/wasteboard-composable-workspace, originally at 766a24a. Fetch and include the latest vision docs. If the current worktree contains newer work, preserve it. Use a clean worktree and a new branch claude/wasteboard-two-way-chat from the latest compatible implementation. Avoid overwriting another session.
2. Read the [current study README](https://github.com/blackmath88/blackboard-nextgenui/blob/766a24a05a20de92beba2f9e15f3fd6383b87b06/pilot/teenage-wasteboard/spike-effect-ui/README.md) and FINDINGS.md beside it. Inspect the actual journal, derive, validator, actions, Ask, store, catalogue, assistant adapters, context packet and engine bridge. Follow the code when docs disagree. Keep the existing Effect 4.1/4.2 boundary unless a test demonstrates a need to change it.
3. Run the current checks and capture initial screenshots. Compare the NIGHT-02 reference in VISION.md with shots/02-comparison-timeline.png, 04-project-workspace.png and 13-mobile-compact-in-chat.png. The current spike has valuable behaviour. Its grey split-screen layout is not the visual target.

### First vertical slice

- A fresh user sees an inviting empty conversation. Make guided examples and research routes optional. A non-task question must be able to remain plain chat. Keep the previous guided journeys working as regression tests.
- Support one genuinely new comparison with user-supplied fictional options and criteria. Ask for missing values or use explicitly labelled illustrative values. Never rank invented facts as evidence. Handle a late correction and a change of subject without forcing the original learning-platform story.
- Let a model propose an appropriate known instrument through a closed, validated contract. Preserve the existing engine’s deterministic scoring, accepted journal and approval rules. Inspect whether the live adapter can actually propose each claimed operation. State which choices are model-generated and which are deterministic policy. No model-authored executable UI.
- A person moves a fader or selects a different alternative. Commit the meaningful change once. Show immediate deterministic consequences and record origin, referenced item IDs, old and new values and revision. Do not call a model on every drag. Supply the next user turn with the permitted state change, current ranking and relevant source identifiers. Respect the packet budget. Exclude withheld data before deriving a summary. Identify missing context rather than guessing.
- Ask “Why did that move?” Verify the answer against the board's calculation. Repeat the same prior conversation and same follow-up with a different manual edit. The answer must reflect the different result. If the ranking did not move, say so. A model claiming a change cannot create that change.
- Let the person pin, dismiss, compact and restore an instrument. Never evict a pinned item implicitly. Do not reopen a dismissed item on the next unrelated turn. Allow an explicit request to bring it back. Accepted decisions survive closing the instrument. Show why a module appeared without filling the conversation with debugging output.
- Restore Surround's layout and instrument quality as part of this slice. Hold the centre steady when panels join. Use one reachable focused surface at phone width. Verify keyboard navigation, accessible names, contrast, focus return, reduced motion and no horizontal page overflow.

### Prove it under variation

Write deterministic tests before fixing failures. Keep a separate set of unseen, naturally phrased turns for model evaluation. Use isolated profiles and synthetic examples. Test at least two unfamiliar domains, two turn orders, an ambiguous pronoun, an irrelevant question, an unsupported request, a rejected suggestion, a stale reply after manual intervention, a revoked permission and an out-of-scope context item. Record the observed outcomes, including failures. Do not hard-code test phrases into the experience.

Use a documented, already authorized local model through the existing proxy if available. No paid requests, credential discovery, personal browser, private records or remote deployments. Validate the whole request and response path. Inspect the sanitized outbound projection and compare actual replies with deterministic board facts. If no local provider is available, finish the integration and use replay and fault fixtures. Mark live adaptation unverified, identify the exact blocker and give a reproducible local commissioning command without secrets. Never show fixture output as live.

### Evidence and handoff

Run the existing spike check from pilot/teenage-wasteboard with `npm --prefix spike-effect-ui run check` after installing the parent and spike dependencies according to their lockfiles. Test the parent where changed. Typecheck new test code. Run browser journeys and axe if available. Include 390, 768 and 1440 px captures and a short reproducible before/after interaction trace. Keep evidence synthetic. Record checks skipped or unavailable.

Return a runnable local demo, a short reviewer journey, a paired example showing how a single manual edit changed the next answer, screenshots, file-level changes and outstanding problems. Separate proof of UI composition, proof of context transport and proof of live language understanding. Update the evidence ledger and handoff. Commit on the new branch and open a draft PR against the implementation base if authorized. No merge or deployment.

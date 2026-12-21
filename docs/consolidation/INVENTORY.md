# Branch and review inventory

> **Historical proposal checkpoint.** See [Consolidation 02](02/REPORT.md) for the current implementation and branch record.

GitHub · 19 December 2026 · public repository. Initial fetch found **18 remote heads, 7 open drafts, 21 closed PRs, 7 open issues and 31 tags**. The active 01C branch and draft #38 appeared later. Its first observed head was `72f07a9f57b392833e60aa480f6764f87537f7a7`. The updated pin below includes the evaluation fixes. No prior local checkout was used for writes. Source evidence came from Git, GitHub and direct inspection. Blackboard has no root PLAN.md or current Observatory snapshot.

## Remote heads

Counts show commits behind/ahead of the original main. File counts use the merge base. Draft status establishes a dependency, not a running process. Inactivity is inferred from history, local checkout state and PR relationships. Recheck before any change. All source SHA values are immutable pins.

| Branch | Head SHA | Tip date · behind/ahead · files | Purpose and relationship | Status and proposal |
|---|---|---|---|---|
| `main` | `2439850a44b14ca2cf67f418326e01519b95ec27` | 2026-12-19 · 0/0 · 0 | Canonical product direction and older applications | Active · retain. Includes Genesis, vision, #31 and #32. |
| `ccr-b1a3f832-swajra` | `f742dde96ea66d9bdaafbefdefc1b301df7594cd` | 2026-12-04 · 15/3 · 30 | Child of #25 with fixture attribution and theme width · #26 | Draft · #36 retains the disclosure. Retire first in stack. |
| `claude/wasteboard-composable-workspace` | `f7fe1e1931929b25b5d67058e04bebc748bc5fcf` | 2026-12-19 · 11/44 · 300 | Journal, apps, catalogue, governance, A–E and retired 01B · #35, parent of 01C | Active dependency · keep. Sanitized checkpoint in #37. |
| `claude/wasteboard-two-way-chat` | `304dbf1b2c8f383fc0973f5195627374a1ea1e8e` | 2026-12-19 · 11/48 · 352 | Mission 01C · #38 on #35. Open conversation, interaction feedback, /open and evaluated journeys | Active · appeared during preparation. Keep separate. See reconciliation in DECISIONS. |
| `codex/wasteboard-comparison-instrument` | `23119ad5b07e599dbfcdc2aac67d151108ae7ade` | 2026-12-17 · 11/30 · 141 | One child of NIGHT-02 · equal-weight deltas and regression test · #33 | Draft · #37 adapts scoring and accessibility. Retire after comparison review and local owner check. |
| `docs/wasteboard-contextual-views` | `92672a47b8e45384999e3758d4712649e95409ad` | 2026-12-14 · 11/2 · 2 | Daily, knowledge and shared method workspaces · #30 | Draft · two files, clean on main. Merge independently, then retire. |
| `experiment/surround-16-matrix` | `68db2bfe76995725d17dcbe317c1ca181a2702ce` | 2026-12-12 · 14/1 · 8 | Standalone typed scoring, weighting and context preview · no PR | No observed activity · eight files imported in reference PR. Retire after build and evidence review. |
| `feat/copilot-observatory` | `bbacb4d7d6aae677d19d22c01b04f1346516611a` | 2026-12-03 · 15/1 · 26 | Loopback session, delegated auth, transport and inspector · #24, base of #25 and fork point for Pi | Draft base · use #36 after privacy review. Retire last in stack. |
| `feat/day3-foldkit-experiments` | `b6839c0b7ed155bf76b8f0713ee09d355d62b8ae` | 2026-12-03 · 15/2 · 30 | Child of #24 with typed Foldkit experiment panel and case history · #25, base of #26 | Draft base · #36 retains the panel. Retire after #26. |
| `feat/pi-m365-coding` | `30c642a2172216111cc7f86fcf73defad83a9c1f` | 2026-12-14 · 15/6 · 39 | Five additional commits after #24. Pi runtime, trial, sign-in, stream handling and diagnostics · no PR | Activity uncertain · keep. Only selected auth and provider changes in #36. Operator review for the rest. |
| `grimoire-pointer` | `c42701802c453411bf2b048a257f6864c567b22b` | 2026-12-16 · 7/0 · 0 | Programme context pointer · #32 | Inactive · exact ancestor of main. Eligible once references are rechecked. |
| `integration/blackboard-consolidation` | `effc61ab277a20a71ea3a13c5e7638a77c507b77` | 2026-12-19 · 0/1 · 296 | Selected implementation and scoring on main · #37 | Active review · retire after reviewed merge and 01C coordination. |
| `integration/observatory-fixtures` | `31bf429d402cf94249fa39f9fe390a7d6dd787d5` | 2026-12-19 · 0/1 · 25 | Filtered provider and fixture stack on main · #36 | Active review · retire after reviewed merge. |
| `pilot/panel-canvas` | `a43e0e3ce9cf4c51603ef7f5fcdaa4f6efc390ae` | 2026-12-12 · 15/2 · 1 | Two commits, only a single-object canvas brief · no PR | No observed activity · archive as an inactive brief in reference PR, then retire. |
| `security/host-origin-checks` | `8672254fc10e7168f960c34d8232dfdab7ff58bf` | 2026-12-02 · 15/1 · 3 | Pilot Host/Origin validation and negative tests · #23 | Draft · merge separately, then retire. Three Pilot files differ. |
| `teenage-wasteboard/effect-ui-spike` | `609944927f5f15cfba305371a82a330563abdca8` | 2026-12-19 · 11/31 · 168 | First comparison and timeline modules after NIGHT-02 · base of #35 | Active base · keep. The first host is accessible at this pin. |
| `teenage-wasteboard/integration` | `712b086d34ea7554c8cedf2f7e5e8813c491d94f` | 2026-12-12 · 13/1 · 15 | Same guided Foldkit checkpoint, no separate commits · no PR | Inactive · ancestor of NIGHT-01. Retire after #37 and dispatch-note update. |
| `teenage-wasteboard/interaction` | `712b086d34ea7554c8cedf2f7e5e8813c491d94f` | 2026-12-12 · 13/1 · 15 | Same guided Foldkit checkpoint, no separate commits · no PR | Inactive · ancestor of NIGHT-01. Retire after #37 and dispatch-note update. |
| `teenage-wasteboard/night-01` | `d1ce81dbd5de4d1908d0e82475f34618ebc25d4f` | 2026-12-13 · 11/11 · 79 | Engine, validation, project and fixtures · ancestor of NIGHT-02 · no PR | Checked out locally · keep despite containment. |
| `teenage-wasteboard/night-02` | `f888749773bc25493aaaeb042ef6a1cd33a01111` | 2026-12-13 · 11/29 · 141 | Proxy, evaluations, gestures and original captures · ancestor of Effect UI, base of #33 | Draft base · after #33 retirement and screenshot check, eligible. |
| `teenage-wasteboard/provider` | `712b086d34ea7554c8cedf2f7e5e8813c491d94f` | 2026-12-12 · 13/1 · 15 | Same guided Foldkit checkpoint, no separate commits · no PR | Inactive · ancestor of NIGHT-01. Retire after #37 and dispatch-note update. |
| `integration/blackboard-references` | `54947c1ba89e75624c0ada08935f8682453fb85f` · [final report pin](CLEANUP-PLAN.md#head-pins) | 2026-12-19 · 0/4 · 21 at checkpoint | #39 on main · documentation, studies, portable Pilot check and evidence | Active review. Retire after merge. |

### Merge bases with original main

- `2439850a44b14ca2cf67f418326e01519b95ec27` — `main`, `integration/blackboard-consolidation`, `integration/observatory-fixtures`, `integration/blackboard-references`
- `17c76077b56d639ecc067a5b2ea62e07c076caf0` — `ccr-b1a3f832-swajra`, `feat/copilot-observatory`, `feat/day3-foldkit-experiments`, `feat/pi-m365-coding`, `pilot/panel-canvas`, `security/host-origin-checks`
- `dbad60b86111681f03f162c729c63d6e3046d9b3` — `claude/wasteboard-composable-workspace`, `claude/wasteboard-two-way-chat`, `codex/wasteboard-comparison-instrument`, `docs/wasteboard-contextual-views`, `teenage-wasteboard/effect-ui-spike`, `teenage-wasteboard/night-01`, `teenage-wasteboard/night-02`
- `74e6793a58cd78233f53d0ff4b5561d556751ad7` — `experiment/surround-16-matrix`
- `c42701802c453411bf2b048a257f6864c567b22b` — `grimoire-pointer`
- `8e85c1766520b26defa9612f9f836383ac100748` — `teenage-wasteboard/integration`, `teenage-wasteboard/interaction`, `teenage-wasteboard/provider`

Compared complete merge-base diffs and tip trees, `git cherry`, `git log --left-right --cherry-mark` and `git range-diff f888749..23119ad f888749..f7fe1e1`. Four #35 patches match main (vision, builder brief, Claude guidance and README). The final root agent notes also match despite different patch histories. No patch matches #33 in #35. Equal-weight display already existed in Effect UI with a separate calculation. No other source tip beyond the programme pointer was fully contained in main. No whole divergent tree was classified as squash-equivalent. Remaining mentions of the old three-way dispatch and NIGHT branches occur in briefs, run logs, the dated handoff and the research discussion. Treat them as chronology. The matrix and earlier panel-canvas links in the design notes already use commit pins. The three identical heads are not three separate implementations.

## GitHub controls and work queue

All seven original PRs were drafts. #23, #24 and #30 target main. #26 → #25 → #24 is the dependency order from child to parent. #33 targets NIGHT-02. #38 targets #35. All three integration drafts target main. Together with #38 they bring the review queue to eleven on 22 remote heads. GitHub reported clean merges against their actual bases, including #30. #35 targets the spike, not main. The conflicting direct comparison is documented in [Decisions](DECISIONS.md). No main protection (404, “Branch not protected”), applicable branch rules, repository rulesets, required checks, check runs on the seven heads, Actions workflows or prior workflow runs were returned. No deployment workflow was found. Pages is disabled and automatic branch deletion is off. Do not infer acceptance from an empty checks list.

- [#34](https://github.com/blackmath88/blackboard-nextgenui/issues/34) · Prove a decision pane can be removed without losing its project record (open)
- [#29](https://github.com/blackmath88/blackboard-nextgenui/issues/29) · Teenage Wasteboard · Contextual views, shared project workspaces and HERMES / PRINCE2 studies (open)
- [#28](https://github.com/blackmath88/blackboard-nextgenui/issues/28) · Teenage Wasteboard · Keep documents, decisions and project history in sync as the board changes (open)
- [#27](https://github.com/blackmath88/blackboard-nextgenui/issues/27) · Teenage Wasteboard · Run the full Surround 16 experience in Foldkit (open)
- [#15](https://github.com/blackmath88/blackboard-nextgenui/issues/15) · Concept: make execution context and AI-to-AI consultation visible on the workspace (open)
- [#13](https://github.com/blackmath88/blackboard-nextgenui/issues/13) · Experiment: Blackboard vertical slice with Foldkit + Effect + Alchemy (study Hazel Chat) (open)
- [#11](https://github.com/blackmath88/blackboard-nextgenui/issues/11) · Open-source readiness: license, public-release audit and ChatGPT plan sign-in eligibility (open)

### Closed reviews

Keep closed. “Contained” means the head is reachable from the starting main, including local integrations that GitHub lists as closed without merge. A named archive is a recovery point, not product approval.

| PR | Source | Head | Disposition |
|---|---|---|---|
| #32 | `grimoire-pointer` | `c42701802c453411bf2b048a257f6864c567b22b` | Merged · contained |
| #31 | `docs/genesis-paratext` | `c66ccd641ee68fb13f50527be95c02590b54aaf6` | Merged · contained |
| #22 | `fable/generative-ui-research-01` | `52febc1263a0539e74a90bf0e4d11179ace6440d` | Merged · contained · `archive/fable/generative-ui-research-01` |
| #21 | `fable/persistent-experience-01` | `f31dfa30acf8c84296c4e4dc43d35a578b41ac52` | Closed · contained · `archive/fable/persistent-experience-01` |
| #20 | `codex/studio-integration-02` | `2b6110079678c5510209ac59e00ebf21c1f1b9a7` | Closed · contained · `archive/codex/studio-integration-02` |
| #19 | `fable/desktop-design-studio-01b` | `f4a42c69773dcf440aea7b711dd7f8235607a8f9` | Closed · preserve history · `archive/fable/desktop-design-studio-01b` |
| #18 | `claude/generative-experience-01` | `e0c85c8469e6b5f64d288e67930054c22037fd0f` | Closed · preserve history · `archive/claude/generative-experience-01` |
| #17 | `codex/blackboard-vision-bruh-runbook-20261128` | `510931030874fe179a9ade2c462f2cb6796435bb` | Closed · preserve history · `archive/codex/blackboard-vision-bruh-runbook-20261128` |
| #16 | `concept/context-aware-execution` | `fd7f9eacd405431294115c111217f1c6dce2ab15` | Closed · preserve history · `archive/concept/context-aware-execution` |
| #14 | `docs/foldkit-dynamic-workbench-concept` | `8c3dac163e4e069783e63464cae712cafb2da532` | Closed · preserve history · `archive/docs/foldkit-dynamic-workbench-concept` |
| #12 | `docs/chat-ui-host-mcp-apps-research-20261117` | `6d7ca9a299278f9fc633798b9014391f29100486` | Closed · preserve history · `archive/docs/chat-ui-host-mcp-apps-research-20261117` |
| #10 | `codex/accepted-state-loop-20261103` | `ac02cff0d5491f412ef55c4e761e55acdd6b1657` | Closed · preserve history · `archive/codex/accepted-state-loop-20261103` |
| #9 | `feat/workspace-knowledge-slice` | `82314f04f75172f3de4a8b4667793b56416a3029` | Closed · preserve history · `archive/feat/workspace-knowledge-slice` |
| #8 | `docs/workspace-ui-protocol-plan` | `a955c541f9e38e5b0cfc7bd0a7d91049b2670733` | Closed · preserve history · `archive/docs/workspace-ui-protocol-plan` |
| #7 | `blackmath88/pilot-cloud-c1` | `19fa095eda83d87574d5d03063db340e3b785d71` | Closed · preserve history · `archive/blackmath88/pilot-cloud-c1` |
| #6 | `plan/pilot-cloudflare-personal` | `09834baa67cbde6dac6a5121316cec78ee6ff784` | Closed · preserve history · `archive/plan/pilot-cloudflare-personal` |
| #5 | `pilot/v012-integration` | `27598b314660670bc9e38f59dd28af42fec47347` | Closed · preserve history · `archive/pilot/v012-integration` |
| #4 | `pilot/w0-data-safety` | `3de2eaf38298298851809c27dd915c0f89fdf574` | Closed · preserve history · `archive/pilot/w0-data-safety` |
| #3 | `plan/pilot-workspace-v011` | `9fc39e87bca859eae075f70fce2846057f00bec9` | Closed · preserve history · `archive/plan/pilot-workspace-v011` |
| #2 | `claude/blackboard-nextgenui-assessment-w4dy5r` | `8dd4dcafa4cc217ba061067a363490e461a86062` | Merged · preserve history · `archive/claude/blackboard-nextgenui-assessment-w4dy5r` |
| #1 | `claude/sleepy-meitner-h43xnh` | `12ae0ed18877afae07a08395830a31b7ec53a899` | Closed · early explainer layout, preserved in the private bundle at `refs/audit/closed/1` |

## Local branches and worktrees

Read-only inspection found 23 local heads across four working repositories, 17 worktrees (two detached), and a historical bare audit store without branch heads. Three trees had changes. Counts below cover tracked and untracked paths, not ignored files. Host paths and dirty contents stay local. **Keep every pre-existing local branch and tree.** The bundle covers Git objects from the remote, never uncommitted files.

| Checkout | Branch or detached HEAD | Commit | Observed state | Evidence and purpose |
|---|---|---|---|---|
| 1 | `codex/foundry-accessibility` | `729ff5114652e948fb2d32789f372b8604e560cc` | Checked out, clean | Local child of #33, accessibility follow-up  |
| 1 | `codex/wasteboard-comparison-instrument` | `23119ad5b07e599dbfcdc2aac67d151108ae7ade` | Local ref only | Matches remote branch pin #33 |
| 1 | `fable/desktop-design-studio-01` | `f14c8030d691ff0add38931058c077f3457221d6` | 4 changes | Earlier Studio fit work, contained  |
| 1 | `fable/desktop-design-studio-01b` | `f4a42c69773dcf440aea7b711dd7f8235607a8f9` | Checked out, clean | Matches archive/fable/desktop-design-studio-01b #19 |
| 1 | `feat/workspace-knowledge-slice` | `82314f04f75172f3de4a8b4667793b56416a3029` | Checked out, clean | Matches archive/feat/workspace-knowledge-slice #9 |
| 1 | `main` | `7234e628db5a0dff2802493e5b7f5ca0a9561e25` | Checked out, clean | Earlier main, contained  |
| 1 | `teenage-wasteboard/night-01` | `d1ce81dbd5de4d1908d0e82475f34618ebc25d4f` | Checked out, clean | Matches remote branch pin  |
| 2 | `codex/studio-integration-01` | `cc638f067d8cf19887484b8ce7d57818137ad9e1` | Checked out, clean | Matches archive/codex/studio-integration-01  |
| 2 | `codex/studio-integration-02` | `2b6110079678c5510209ac59e00ebf21c1f1b9a7` | 2 changes | Matches archive/codex/studio-integration-02 #20 |
| 2 | `codex/studio-ux-polish-01` | `3786f7b5a9b91efb77963996174baecaa9af7f4f` | Checked out, clean | Matches archive/codex/studio-ux-polish-01  |
| 2 | `main` | `8be222715d8db677c1d56ccd1120ffe3460b53ad` | 1 changes | Earlier main, contained  |
| 3 | `fable/persistent-experience-01` | `18909cb6fdcc5854a40821d28968e4394ea4bf03` | Checked out, clean | Studio continuity, contained #21 |
| 3 | `main` | `46f4ea0a1e99c3c63e6a347e5e85ea9a2d8254ba` | Local ref only | Earlier main, contained  |
| 4 | `blackmath88/pilot-cloud-c1` | `19fa095eda83d87574d5d03063db340e3b785d71` | Checked out, clean | Matches archive/blackmath88/pilot-cloud-c1 #7 |
| 4 | `blackmath88/pilot-cloud-c1-review` | `b87fff3bdc7940193ae2c226d16ba84166951c58` | Local ref only | Separate cloud review snapshot  |
| 4 | `blackmath88/pilot-v012-m1-mistral` | `3de2eaf38298298851809c27dd915c0f89fdf574` | Local ref only | Matches archive/pilot/w0-data-safety #4 |
| 4 | `blackmath88/pilot-w0-data-safety` | `7234e628db5a0dff2802493e5b7f5ca0a9561e25` | Local ref only | Earlier main checkpoint, contained  |
| 4 | `blackmath88/pilot-w0-verify` | `5fab6891e0a635d85ef8de29a0ee0ecc16c454db` | Local ref only | Local safety fixture follow-up  |
| 4 | `main` | `7234e628db5a0dff2802493e5b7f5ca0a9561e25` | Checked out, clean | Earlier main, contained  |
| 4 | `pilot/v012-integration` | `27598b314660670bc9e38f59dd28af42fec47347` | Checked out, clean | Matches archive/pilot/v012-integration #5 |
| 4 | `pilot/v012-m1-mistral` | `349c8bf7c54703a76d578a0dcb0e6afb8ad68946` | Local ref only | Matches archive/pilot/v012-m1-mistral  |
| 4 | `pilot/w0-data-safety` | `3de2eaf38298298851809c27dd915c0f89fdf574` | Checked out, clean | Matches archive/pilot/w0-data-safety #4 |
| 4 | `plan/pilot-workspace-v011` | `9fc39e87bca859eae075f70fce2846057f00bec9` | Local ref only | Matches archive/plan/pilot-workspace-v011 #3 |
| 4 | `detached` | `c425726f9ab512edc96bd7305f0d2a0d716f40a4` | Checked out, clean | Read-only Pilot review snapshot  |
| 4 | `detached` | `3de2eaf38298298851809c27dd915c0f89fdf574` | Checked out, clean | Read-only Pilot review snapshot #4 |

A second read found identical pre-existing heads, registered worktrees and status entries. The integration clone added local main and the three dedicated review branches above. Its detached disposable checkouts are isolated from these four repositories. Full local paths and run logs are excluded from the public handoff.

## Tag recovery map

All 23 archive tags and eight Pilot version tags remain untouched. SHA values below are peeled commits.

| Tag | Commit |
|---|---|
| `pilot-v0.10` | `244dd87462248397c64dac5e5dd20e6e2239c915` |
| `pilot-v0.9` | `ec1181d049e64d3df74a94076cfc14959ac3d476` |
| `pilot-v0.8` | `4c756a5ce9770f587368d3284b5f6af261f993d5` |
| `pilot-v0.7` | `aaf2f65679150e290420366a4f7e32fe7d9ccfcf` |
| `pilot-v0.6` | `9cf9c555366db02a337e89a86c18b4e1c0e039ee` |
| `pilot-v0.5` | `c3f70e6365cefebfd0e088bab189274c5ba862ac` |
| `pilot-v0.4` | `1fc9ccc20d01db91c230d79189f25108077569a4` |
| `pilot-v0.3` | `9b94fd02de031a51c582d6ad9d7e203d9550002a` |
| `archive/plan/pilot-workspace-v011` | `9fc39e87bca859eae075f70fce2846057f00bec9` |
| `archive/plan/pilot-cloudflare-personal` | `09834baa67cbde6dac6a5121316cec78ee6ff784` |
| `archive/pilot/w0-data-safety` | `3de2eaf38298298851809c27dd915c0f89fdf574` |
| `archive/pilot/v012-m1-mistral` | `349c8bf7c54703a76d578a0dcb0e6afb8ad68946` |
| `archive/pilot/v012-integration` | `27598b314660670bc9e38f59dd28af42fec47347` |
| `archive/pilot-mistral` | `4c2dd983b3bf13378091ac81e63cb8909e9ea6cc` |
| `archive/feat/workspace-knowledge-slice` | `82314f04f75172f3de4a8b4667793b56416a3029` |
| `archive/fable/persistent-experience-01` | `f31dfa30acf8c84296c4e4dc43d35a578b41ac52` |
| `archive/fable/generative-ui-research-01` | `52febc1263a0539e74a90bf0e4d11179ace6440d` |
| `archive/fable/desktop-design-studio-01b` | `f4a42c69773dcf440aea7b711dd7f8235607a8f9` |
| `archive/docs/workspace-ui-protocol-plan` | `a955c541f9e38e5b0cfc7bd0a7d91049b2670733` |
| `archive/docs/knowledge-learning-platform-20261127` | `1f5a5f26bc872f66c0af70709fe79dfaaa7f7338` |
| `archive/docs/foldkit-dynamic-workbench-concept` | `8c3dac163e4e069783e63464cae712cafb2da532` |
| `archive/docs/chat-ui-host-mcp-apps-research-20261117` | `6d7ca9a299278f9fc633798b9014391f29100486` |
| `archive/concept/context-aware-execution` | `fd7f9eacd405431294115c111217f1c6dce2ab15` |
| `archive/codex/studio-ux-polish-01` | `3786f7b5a9b91efb77963996174baecaa9af7f4f` |
| `archive/codex/studio-integration-02` | `2b6110079678c5510209ac59e00ebf21c1f1b9a7` |
| `archive/codex/studio-integration-01` | `cc638f067d8cf19887484b8ce7d57818137ad9e1` |
| `archive/codex/blackboard-vision-bruh-runbook-20261128` | `510931030874fe179a9ade2c462f2cb6796435bb` |
| `archive/codex/accepted-state-loop-20261103` | `ac02cff0d5491f412ef55c4e761e55acdd6b1657` |
| `archive/claude/generative-experience-01` | `e0c85c8469e6b5f64d288e67930054c22037fd0f` |
| `archive/claude/blackboard-nextgenui-assessment-w4dy5r` | `8dd4dcafa4cc217ba061067a363490e461a86062` |
| `archive/blackmath88/pilot-cloud-c1` | `19fa095eda83d87574d5d03063db340e3b785d71` |

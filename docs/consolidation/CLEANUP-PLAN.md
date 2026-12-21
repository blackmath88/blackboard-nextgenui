# Operator cleanup plan

> **Historical proposal checkpoint.** See [Consolidation 02](02/REPORT.md) for the current implementation and branch record.

**Proposal only · 19 December 2026.** No shared branch has been rewritten or removed. No PR has been merged or closed by this work. Start state 18 remote heads and seven open drafts. With active #38 and three preparation drafts the review state is 22 heads and eleven drafts. If all gates pass, five merges, four superseded reviews and sixteen remote deletions leave **six heads and two open drafts**. Keep all tags, local branches and dirty worktrees.

## Review in order

Confirm each owner has released the relevant work, inspect the [changes and conflicts](DECISIONS.md) and [check results](VERIFICATION.md), then obtain separate authorization. Stop on any changed input, new dependency, failed check or missing backup. In particular, PR metadata for #23, #24 and #30 showed older base SHAs. Direct integration used the current main from Git.

| Order | Draft against main | Gate |
|---|---|---|
| 1 | [#23](https://github.com/blackmath88/blackboard-nextgenui/pull/23) | Independent Host and Origin protections. Recheck refusals and no writes. |
| 2 | [#30](https://github.com/blackmath88/blackboard-nextgenui/pull/30) | Accept the two-file contextual study as a proposal. No current conflict. |
| 3 | [#37](https://github.com/blackmath88/blackboard-nextgenui/pull/37) | Approve the pinned #35 snapshot, #33 adaptation and visual comparison. Confirm 01C coordination. |
| 4 | [#36](https://github.com/blackmath88/blackboard-nextgenui/pull/36) | Separate privacy and fixture review. No approval for live adapters. |
| 5 | [#39](https://github.com/blackmath88/blackboard-nextgenui/pull/39) | Reference index, historical studies, portable test and this manifest. Validate links and repeat checks on assembled main. |

Use merge commits, retaining each reviewed head. No automatic branch deletion. Only after all five are on main and owners accept the replacements, request explicit closure of **#33 → #26 → #25 → #24** as superseded. Record #37 on #33 and #36 on each Observatory review. Close children before their bases. Keep **#35 and #38** open. Their bases stay intact. Do not merge #35 directly into main. Its README conflicts. The #38 delta needs three resolutions and a fresh privacy review. No closed review or issue is acted on by this plan.

## Head pins

Each row maps to the exact bundle ref **`refs/remotes/origin/<branch>`** and restored ref **`refs/heads/recovered/<branch>`**. The [inventory](INVENTORY.md) includes merge bases and local ownership. Initial `blackboard.bundle` SHA-256 `1f0bf82c309ca6a3bc20f6b10887a92a622827b92930f061f86d68ea9fa20a85` predates integration. The independently restored `review-tested.bundle` SHA-256 `26ad4e1e2bc081f8763872f01d35e4ffb544cb760365795bfad153118aed62c4` covers all 22 rows at the review checkpoint, all tags and the untagged #1 at `refs/audit/closed/1`.

The #39 row is the exact pre-manifest checkpoint. A tracked file cannot contain its own commit ID. **For #39 require the final commit in the [draft body](https://github.com/blackmath88/blackboard-nextgenui/pull/39) and matching local `review-heads.tsv` and `review-heads.bundle`**. Check that only INVENTORY.md, CLEANUP-PLAN.md and VERIFICATION.md changed after the checkpoint. Use the final bundle and receipt for every deletion. Keep these outside Git and private. Do not derive an expected ID from the live tip.

### Keep

| Branch | Expected SHA | Reason |
|---|---|---|
| `main` | `2439850a44b14ca2cf67f418326e01519b95ec27` | Canonical. This is its starting pin. Record the new SHA after each authorized merge. |
| `teenage-wasteboard/night-01` | `d1ce81dbd5de4d1908d0e82475f34618ebc25d4f` | Existing checkout. Confirm its owner has finished before reconsidering. |
| `teenage-wasteboard/effect-ui-spike` | `609944927f5f15cfba305371a82a330563abdca8` | Base of #35 and a distinct earlier host. |
| `claude/wasteboard-composable-workspace` | `f7fe1e1931929b25b5d67058e04bebc748bc5fcf` | Head of #35 and base of active #38. Do not retarget either review. |
| `claude/wasteboard-two-way-chat` | `304dbf1b2c8f383fc0973f5195627374a1ea1e8e` | Active Mission 01C in #38. Rehearsal only. Check for newer pushes. |
| `feat/pi-m365-coding` | `30c642a2172216111cc7f86fcf73defad83a9c1f` | Unique Pi runtime and provider trial. Human privacy and retention decision required. |

### Conditional remote deletions in order

Even the first row requires separate approval. After the gates above, proceed one row at a time. The snapshot branches have file-level evidence and backups, not new Git ancestry. Preserve the original review history.

| Order | Exact branch | Expected SHA | Recovery and release evidence |
|---|---|---|---|
| 1 | `grimoire-pointer` | `c42701802c453411bf2b048a257f6864c567b22b` | #32 already reachable from initial main. Only original branch already contained. |
| 2 | `teenage-wasteboard/interaction` | `712b086d34ea7554c8cedf2f7e5e8813c491d94f` | Same object as integration. NIGHT-01 replaced this dispatch. |
| 3 | `teenage-wasteboard/provider` | `712b086d34ea7554c8cedf2f7e5e8813c491d94f` | Same object as integration. Proxy and tests preserved in #37. |
| 4 | `teenage-wasteboard/integration` | `712b086d34ea7554c8cedf2f7e5e8813c491d94f` | Common ancestor of both nights. #39 retires the T3 commands. |
| 5 | `security/host-origin-checks` | `8672254fc10e7168f960c34d8232dfdab7ff58bf` | After #23 is reachable and Pilot checks pass. |
| 6 | `docs/wasteboard-contextual-views` | `92672a47b8e45384999e3758d4712649e95409ad` | After #30 is reachable with both docs and working links. |
| 7 | `codex/wasteboard-comparison-instrument` | `23119ad5b07e599dbfcdc2aac67d151108ae7ade` | After #33 closes, #37 score review and local accessibility owner clearance. |
| 8 | `teenage-wasteboard/night-02` | `f888749773bc25493aaaeb042ef6a1cd33a01111` | After #33 closes. Verify the N2 tree and Foldkit walkthrough in #37. |
| 9 | `experiment/surround-16-matrix` | `68db2bfe76995725d17dcbe317c1ca181a2702ce` | #39 retains the eight files, labels and tests the study. |
| 10 | `pilot/panel-canvas` | `a43e0e3ce9cf4c51603ef7f5fcdaa4f6efc390ae` | #39 preserves its sole brief, with historical status. |
| 11 | `ccr-b1a3f832-swajra` | `f742dde96ea66d9bdaafbefdefc1b301df7594cd` | #26 closed after disclosure and layout accepted in #36. |
| 12 | `feat/day3-foldkit-experiments` | `b6839c0b7ed155bf76b8f0713ee09d355d62b8ae` | #25 and child #26 closed after panel and history acceptance. |
| 13 | `feat/copilot-observatory` | `bbacb4d7d6aae677d19d22c01b04f1346516611a` | #24–26 closed. #36 accepted. Pi owner must confirm no dependency on this ref. |
| 14 | `integration/blackboard-consolidation` | `effc61ab277a20a71ea3a13c5e7638a77c507b77` | #37 reachable. Confirm 01C owner no longer needs this review branch. |
| 15 | `integration/observatory-fixtures` | `31bf429d402cf94249fa39f9fe390a7d6dd787d5` | #36 reachable with offline guards and fixture attribution. |
| 16 | `integration/blackboard-references` | `54947c1ba89e75624c0ada08935f8682453fb85f` (checkpoint only, see #39 rule) | #39 reachable. Archive the final operator receipt first. |

## Operator commands

Illustrative Bash for the separately authorized operator. Use a clean disposable clone with `origin` pointing to this repository. First compare the signed-off receipt with the PRs, current worktree list, open reviews and fetched heads. Set `backup` to the absolute private backup directory. The tab-separated file has SHA first and full remote head name second.

```bash
set -euo pipefail
repo=blackmath88/blackboard-nextgenui
: "${backup:?provide the verified private backup directory}"
(cd "$backup" && sha256sum -c review-heads.sha256)
git bundle verify "$backup/review-heads.bundle"
git fetch origin --tags
git worktree list
git ls-remote --heads origin | LC_ALL=C sort -k2 | diff - "$backup/review-heads.tsv"
gh pr list --repo "$repo" --state open --limit 100 --json number,headRefName,headRefOid,baseRefName,isDraft
pin() { awk -v ref="refs/heads/$1" '$2==ref {print $1}' "$backup/review-heads.tsv"; }
restore=$(mktemp -d)
git init --bare "$restore"
git -C "$restore" fetch "$backup/review-heads.bundle" 'refs/remotes/origin/*:refs/heads/recovered/*'
git -C "$restore" fsck --full
```

Only after review and marking the corresponding draft ready, run one line, fetch main, inspect the merge parents and repeat the applicable checks before advancing. Recheck that the PR still targets main. The expected branch for each line is fixed.

```bash
gh pr merge 23 --repo "$repo" --merge --match-head-commit "$(pin security/host-origin-checks)"
gh pr merge 30 --repo "$repo" --merge --match-head-commit "$(pin docs/wasteboard-contextual-views)"
gh pr merge 37 --repo "$repo" --merge --match-head-commit "$(pin integration/blackboard-consolidation)"
gh pr merge 36 --repo "$repo" --merge --match-head-commit "$(pin integration/observatory-fixtures)"
gh pr merge 39 --repo "$repo" --merge --match-head-commit "$(pin integration/blackboard-references)"
```

For each approved superseded review use `gh pr close "$number" --repo "$repo"` only after verifying its head against the table. Do not use the delete option. Verify all five merged commits remain reachable and compare main's tree with the receipt before proceeding. Re-inventory if there has been intervening work.

For deletion, set `branch` manually to one approved row. Reconfirm no agent or checkout depends on the ref and pause concurrent writes during the check. Check both head and base uses. Do not automate the table or substitute a force push.

```bash
: "${branch:?choose one approved deletion row}"
case "$branch" in
  main|teenage-wasteboard/night-01|teenage-wasteboard/effect-ui-spike|claude/wasteboard-composable-workspace|claude/wasteboard-two-way-chat|feat/pi-m365-coding) exit 1 ;;
esac
expected=$(pin "$branch")
test "${#expected}" -eq 40
test "$(git -C "$restore" rev-parse "refs/heads/recovered/$branch")" = "$expected"
git fetch origin main
test "$(git rev-parse 'origin/main^{tree}')" = "${reviewed_tree:?supply the assembled tree from the receipt}"
for source in security/host-origin-checks docs/wasteboard-contextual-views integration/blackboard-consolidation integration/observatory-fixtures integration/blackboard-references; do
  git merge-base --is-ancestor "$(pin "$source")" origin/main
done
for role in head base; do
  test "$(gh pr list --repo "$repo" --state open "--$role" "$branch" --json number)" = '[]'
done
test "$(git ls-remote --heads origin "refs/heads/$branch" | cut -f1)" = "$expected"
git push origin --delete "refs/heads/$branch"
```

Recovery stays local unless separately authorized. Inspect `git -C "$restore" log -1 "refs/heads/recovered/$branch"`. To create a local review branch, use `git fetch "$restore" "refs/heads/recovered/$branch:refs/heads/review-recovery/$branch"`. Never overwrite an existing branch. If any gate fails, keep the source and its PR.

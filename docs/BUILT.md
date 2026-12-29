# Built

What each build of [the roadmap](ROADMAP.md) delivered, and how it was measured.

## Readiness

**NOT READY** for the plan as written. Checked on 29 December 2026 on the Mac mini, at `0ba3e1f`. No features were built, no Perplexity job was started and Mistral was not called.

Three things block it:

1. The Mistral key file is missing.
2. The Perplexity launcher `fb.mjs` can't choose a model, so the roles in section 6 can't be assigned.
3. macOS may install updates and restart by itself overnight.

### Checks

| Check | Result |
|---|---|
| Branch | `build/surround` was at the expected commit. New worktree, nothing else touched |
| Node | 25.8.2. The app asks for 24 or newer, the README says 24 |
| Install from the lockfiles | Works in both folders, no known vulnerabilities |
| `spike-effect-ui` check | 162 of 162 tests pass, builds |
| Parent check | 214 of 214 tests pass, builds |
| Browser tests | `browser.py` and `decision_browser.py` pass in Chromium, with Playwright 1.63.0 in a separate environment |
| App | Started on port 4391, answered, and was stopped |
| Chrome 159, Firefox 155, WebKit 26.6 | All three driven by script on the running app. All three have `document.startViewTransition` |
| Recording | Playwright recorded the app as video in all three. Recording the whole desktop was not tested |
| Sleep | System sleep is off, on mains power. Automatic macOS updates are on |
| Mistral key file | Missing, folder included |
| Tester | Claude Sonnet 5.6 starts as a separate T3 task and reported its model. The built-in subagent's "sonnet" is 5.5, so it can't be used for this role |
| Codex | Works. Its sandbox refused a test write. Its GitHub connector is outside that sandbox, so judges should run with `--disable apps` |
| Other work on the Effect UI app | None found running. Draft PR 53 also changes its comparison |
| Other missions | All seven unfinished managed Firebringer missions are paused. Outside them, `fb.mjs` was already running two jobs for another thread, one of them a standalone Blackboard instrument study. Both were left alone |

### Perplexity launcher

| Needed | `fb.mjs` |
|---|---|
| Model and effort | **No.** It passes neither, and the events of its finished runs don't name the model that answered |
| Time limit | Yes, `--minutes`, one value for each start |
| Cloud | Yes, always |
| Returned files | Yes, saved to `runs/<name>/files` |
| Commit ID in a brief | Conflicts with the rule it adds to every brief: "No network" |

The command line tool itself accepts `--model` and `--effort`. Under section 6, without a model choice the substitutes apply.

### Models

| Role | Planned | If `fb.mjs` can set the model | As it is now |
|---|---|---|---|
| Lead | Claude Opus 5.6 | Same | Same |
| Module builder | GPT-6.2 Sol | GPT-6.2 Sol | The lead |
| Case writer | Kimi K3 | Kimi K3 | The tester, marked "not independent" |
| Case checker | GLM 5.3 | GLM 5.3 | None |
| Judge 1 | Gemini 4 Carbon, not offered | Gemini 4 Neon, `xhigh` | Codex, read-only |
| Judge 2 | Gemini 4 Neon | Gemini 4 Neon | Codex, read-only |
| Judge 3 | GPT-6.1 Sol, not offered | Open: the plan names no substitute | Open |
| Rescue | GPT-6.3 Astra | GPT-6.3 Astra | None |
| Tester | Claude Sonnet 5.6 | Same | Same |
| Product voice | Mistral Large 4 | Needs the key file | Not measured |

Exact names: `pplx_asi_gpt_6_2_sol`, `pplx_asi_kimi_k3`, `pplx_asi_glm_5_3`, `pplx_asi_gemini_neon`, `pplx_asi_gpt_6_3_astra`.

### Problems in the plan for Build 1

Worst first. Paths are relative to `pilot/teenage-wasteboard/spike-effect-ui/`. The roadmap was not changed.

1. **Old answers would vanish.** The journal keeps the model's raw replies and checks them again on every replay (`src/workspace/derive.ts:310`). Making `figure` required on `frame` turned the answer in the version 1 fixture into "refused", with no text. The choice survived. Decision H has no step for old replies.
2. **`rate`, `weigh`, `choose` and `drop` have no figure.** The contract table adds it only to `frame` and `plan` (`src/open/protocol.ts:18-24`). The same option name in two figures would be ambiguous. It is also undefined how a rating in the same reply refers to a figure that is still `new`.
3. **Kept decisions have no figure.** The record has no field for it (`src/workspace/journal.ts:94`), and a choice is compared with the last one made anywhere (`src/workspace/derive.ts:171`). Choosing a restaurant would mark the house as "Changed to Noma" (`src/workspace/props.ts:113`).
4. **The other panels can't stay as they are.** Section 3A says tasks, summary, evidence and decisions are not reworked. They read the one shared board and plan (`src/workspace/props.ts:67-94`, `125-137`), and so does Established (`src/workspace/Workspace.ts:277-292`).
5. **Nothing places a figure in Build 1.** The model loses `mount` for comparisons, but `placeFigure` only arrives in Build 2. Today a second comparison is refused (`src/workspace/validate.ts:43`). Build 1 needs a simple placement rule of its own.
6. **Version 3 would change twice.** Build 1 writes it and turns weeks into days, but the calculation in days comes in Build 3. The board can only hold weeks until then (`src/open/frame.ts:99`, `src/workspace/journal.ts:69`).
7. **Withholding is undefined for two figures.** One withheld edit now hides the whole board and plan from the model (`src/workspace/actions.ts:81-94`).
8. **The replay target needs more than step 6.** 600 mixed edits take 50 ms here, so the target is four times faster. Keeping only the latest weight gave 26 ms, about twice as fast, with the same final ranking and all 162 tests passing.
9. **A file is missing from the contract table.** The proxy sends the model its own reply schema, `../proxy/open.schema.json`. It must change together with `protocol.ts`.
10. **40 Mistral calls are tight.** Twelve conversations with two topics need at least 24, so a second full run after a prompt change doesn't fit.

Later builds: Build 4 puts a button at the link that Build 2 creates, so it doesn't depend on Build 1 alone. The app has no icon file, which Chrome reported as a 404. Build 5 asks for no console errors.

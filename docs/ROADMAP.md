# Blackboard: build plan

For `pilot/teenage-wasteboard/spike-effect-ui`, planned against commit `38c6bb4` (PR 60) and `VISION.md` (PR 61).
The first plan ([PR 59](https://github.com/blackmath88/blackboard-nextgenui/pull/59)) is finished work. This one follows it. All paths below are relative to the app folder unless they start with `docs/`.

## 1. What exists when this is done

One person plans one trip, in one conversation, over two days:

| # | The person does | The screen shows | Today |
|---|---|---|---|
| 1 | "Three places to stay: Cabin, Farmhouse, Loft. Quiet and price matter." | A comparison **inside that answer** | Opens in the right column |
| 2 | Rates them, drags *quiet* to ×2, asks "why did that move?" | The comparison glides to the right side. A link "Comparison: places to stay" stays in the answer. The answer explains the move | The explanation works. The movement and link don't exist |
| 3 | "And for dinner: Noma or Barr, by food." | A **second** comparison. The first is untouched | Restaurants are added to the list of houses |
| 4 | Chooses Cabin. "3 days in the city, then 4 days by the sea." | A timeline in days, labelled "for Cabin" | Offers 3 **weeks** and 4 **weeks** |
| 5 | Drags the sea to 6 days. "What does that change?" | "The trip now ends two days later, on day 9." | The timeline can't be edited |
| 6 | "This isn't a comparison, I'm just thinking aloud." | The figure leaves and stays away | Only hides the panel. The model may set it up again |
| 7 | Closes the laptop, returns tomorrow | Same conversation, figures, places and decisions | Works for what exists, but entries carry invented dates |

## 2. What the code can and can't carry

Checked by running the app and its replay code at `38c6bb4`. 162 tests pass.

| Finding | Evidence | Consequence |
|---|---|---|
| The journal with replay is a sound base | Everything on screen is rebuilt from it, and each change is re-checked | Keep it as the only authority |
| **One board per conversation** | Houses and restaurants merged into one list of four options with both sets of criteria | Biggest structural gap. Fix first |
| A figure has no lasting identity | Closing and reopening turns `comparison-1` into `comparison-2` | No link can point to it |
| A figure isn't tied to its answer | Inline figures all sit in one slot under the last message | Rework the conversation view |
| Moving a figure rebuilds it | New DOM node. Keyboard focus falls back to the page. The typed draft survives | Restore focus on purpose |
| Smooth movement is possible | The browser's View Transitions API carried the comparison from right to centre in 420 ms, in Chrome | No new layout engine needed |
| The model picks position and size | One answer changed the layout three times | The app must decide, not the model |
| Plans only know whole weeks | "3 days" passed the check as 3 weeks | New schedule calculation |
| Plans need a deadline | Without one there is no timeline, and the message says "Select an option" | Same |
| Plans start on an invented date | Fixed start, 4 January 2027 | Same |
| Replay slows down with mixed edits | 600 alternating edits: 162 ms. 1,000 weight edits: 37 ms | Fix while touching replay |

## 3. Architecture decisions

**A. Figures become first-class.** Options weighed:

| Option | Verdict |
|---|---|
| Add a link to today's panels | Smallest change, but the second topic still breaks. Rejected |
| **Give each comparison and timeline its own identity, data and place** | Fixes identity, links, second topic and refusal together. **Chosen** |
| Let the model compose any component | Breaks the checks that make this trustworthy. Rejected |

```ts
type Place = 'inline' | 'beside' | 'compact' | 'dormant' | 'removed'
interface Figure {
  id: string                      // f1, f2 … never reused
  kind: 'comparison' | 'timeline'
  title: string                   // "places to stay", in the person's words
  born: string                    // requestId of the answer it appeared in
  place: Place
  pinned: boolean
  placedBy: 'app' | 'you'
  touched: boolean                // edited by hand at least once
  about: { figure: string; option: string } | null   // timeline: which choice it is for
}
```

Each comparison has its own frame, ratings and engine state. The other panels keep their look but read figures instead of one shared board:

| Panel | Shows |
|---|---|
| Established, decisions, summary | Every figure, grouped by title |
| Evidence | The **current** comparison: the one last created or edited, with its title in the header |
| Tasks | The current timeline, same rule |

**B. The app places figures, the model only creates them.** Build 1 creates the function with one simple rule, Build 2 fills in the table. One pure function, `placeFigure(figures, event, width)`, holds every rule:

| Event | Result |
|---|---|
| Figure is created | `inline`, in the answer that created it |
| Next question is sent, figure is `touched` and inline, window ≥ 1181 px, fewer than two figures beside | `beside`. Never moves during a drag |
| Lift / Back to answer / Compact | That place, `placedBy: 'you'` |
| × | `dormant`: only the link in the answer remains. Clicking it returns the figure to its last place |
| Remove, or "this isn't a comparison" | `removed`: accepted decisions stay in Established. Undo restores it |
| Figure is pinned or `placedBy: 'you'` | The app never moves it |
| Any second automatic change in one answer | Shown as an offer, not applied |

"Expanded" is a temporary large view kept in the view's memory, not the journal. With `beside`, `pinned` and the four other places it completes the vision's seven states. Below 1181 px a figure is inline or expanded, never beside.

**C. The conversation splits in two.** `Conversation.ts` has one fixed slot, so it can't hold a figure per answer. Replace it with `Turn.ts` (one per answer, with its own `figure` slot) and `Composer.ts` (draft and send). Try this first. If the framework refuses it, fall back to four named slots and state the limit.

**D. Movement uses View Transitions,** with the figure's ID as the transition name. Afterwards, focus returns to the same control by a stable `data-focus` key. Without support, or with reduced motion: immediate placement and a short announcement.

**E. Open plans get their own calculation,** `src/open/schedule.ts`: pure, in days. The old engine keeps scoring comparisons and is not patched. Rebuilding its week-and-deadline model would touch the older app that shares it.

- A task has `days`, `gapBefore` and the unit the person used.
- No date given: show "Day 1–3". Never invent a date. A deadline is optional.
- The number **and unit** must appear together in the person's words.

**F. A hand-made change to a plan is recorded like a weight change,** with finish, margin and every task's start before and after. The explanation is computed from that record. The model phrases it.

**G. If the choice changes, the plan doesn't rewrite itself.** It shows "Made for Cabin. You have since chosen Loft." with Keep and Ask to update.

**H. Saved data moves from version 2 to 3.** An old comparison becomes `f1`, an old plan becomes a timeline figure, weeks become 7 days. Take old records from the current tests as fixtures. The version 2 record is kept untouched under its old key.

- Old comparison entries always belong to `f1`, old plan entries always to `f2`. New figures in such a conversation start at `f3`, in a fresh one at `f1`.
- **Saved model replies are never rewritten.** Replay checks them again on every load, so today's reply format stays in the code, frozen, as `open/protocol-v1.ts`. A reply entry without `protocol: 2` is read with the old format and then converted in memory. Otherwise every old answer would turn into "refused".
- Version 3 is written once, in its final form. Plans are stored in days from the start, which is why the schedule calculation belongs to Build 1.

**I. Every board operation names its figure.** Names alone are ambiguous once two comparisons share an option.

- In a reply, `figure` is an existing ID or `'new'`. One reply can create at most one comparison and one timeline. Every later operation in that reply that says `'new'` means that figure: `plan` the new timeline, all others the new comparison.
- The app assigns the real ID when it records the reply, not when the person accepts a proposal. An accepted rating therefore always finds its figure.
- A kept decision carries its figure, and is compared only with earlier choices in the same conversation and figure. Choosing Noma must not mark Cabin as "Changed to Noma". Old kept decisions belong to `f1`.

**J. Withholding works per figure.** A withheld edit hides that figure's content and events from the model from then on, and every figure linked to it through `about`. Other figures stay visible. The model's own later answers are left out of the transcript as today, because they may mention the hidden edit. The request says how many figures are hidden, not which.

### Contract changes

| Where | Change |
|---|---|
| `workspace/journal.ts` | `figure` on `human`, `drop`, `frame`, `plan` and `KeptDecision`. `protocol` on `reply`. New entries: `place`, `plan-edit`, `refused`. `SnapshotV3` |
| `open/protocol-v1.ts` | New: today's reply format, frozen, only for old replies |
| `open/protocol.ts` | `frame`, `rate`, `weigh`, `choose`, `drop` and `plan` require `figure: 'new' \| id`. `revert` needs none, its event names the figure. `plan` tasks use `{label, length, unit}`; `start`, `deadline` and `for` (an option) are optional. New op `retract {figure}`. The model can no longer `mount` or `present` a comparison or timeline |
| `../proxy/open.schema.json` | The model sees this file. Regenerate it with `proxy/gen-schema.ts` or its equivalent for the open format whenever `protocol.ts` changes. A test fails if they differ |
| Request to the model | `figures[]` (id, kind, title, place, content) replaces the single `board` and `plan`. Events carry `figure`. Kind `schedule` is new |
| `open/validate.ts` | Unknown figure: refuse. Number without its unit: refuse. `for` must be an existing option |
| `workspace/actions.ts` | Undo also covers framing, plan edits and placement |

## 4. The five builds

Order: 1 first. Then 2, 3 and 4, which depend only on 1. Then 5. If one of 2–4 gets stuck, the others continue.

### Build 1: Two topics, two figures

*You see:* houses and restaurants as separate comparisons, each with its own weights and choice.

Two pull requests, in this order.

**1A, the days** (the module builder can start at once):

1. New `open/schedule.ts` with tests: days, weeks, gaps, no deadline, no date, late.
2. Lengths and dates in English and German: "3 days", "drei Tage", "eine Woche", "12 March", "12. März".

**1B, the figures:**

3. Write the fixtures and the failing tests first: version 1 and 2 records with old replies, two topics, the same option name in both figures.
4. `workspace/journal.ts`, `store.ts`, `open/protocol-v1.ts`: version 3 in its final form, migration, old replies.
5. New `workspace/figures.ts`: figure type and replay per figure. Move that logic out of `derive.ts`.
6. `open/protocol.ts`, `validate.ts`, `rules.ts`, `actions.ts`, `props.ts`, `Workspace.ts` and the proxy's schema: address everything by figure ID, including the panels in decision A.
7. New `workspace/place.ts` with one rule for now: a new figure opens `beside`, under the ones already there. Inline comes in Build 2.
8. The timeline shows days, and appears without a deadline or a chosen option.
9. The prompt: when to extend a figure and when to start a new one.
10. Replay: apply only the latest value of each weight when rebuilding. Add a site icon, so the console stays clean.

**Pass:**
- Editing f2 leaves every value of f1 identical, also when both have an option of the same name.
- All old fixtures open with the same answers, choices, weights and scores. No old answer turns into "refused".
- Choosing in f2 changes nothing in f1's kept decision.
- Withholding an edit in f1 hides f1 from the request and leaves f2 visible.
- "3 days" can never become 3 weeks, in either language.
- 600 mixed edits replay in under 30 ms on the Mac mini (50 ms before).
- Mistral, 12 invented second-topic conversations, half German: at least 11 keep the topics apart.

### Build 2: The figure moves

*You see:* it appears in the answer, glides aside when you continue, and its link always brings it back.

1. `Turn.ts` and `Composer.ts` replace `Conversation.ts` (decision C). Keep its existing tests' behaviour.
2. `workspace/place.ts`: the whole table in decision B, one test per row. New figures now start inline.
3. New `workspace/motion.ts`: transition, focus return, reduced motion.
4. The link in the answer: title, current place, one click to go there or bring it back.
5. Expanded view with "Back to answer", also for phones.

**Pass,** in a real browser at 1440 and 390 px, by mouse and by keyboard only:
- One script takes a figure through all seven states and back.
- Weights, ratings, choice, draft and scroll position are identical after each move. Focus is on the same control, or on the link once the figure is closed.
- Two figures from two answers each return to their own answer.
- 20 scripted answers: never more than one automatic change, never a moved pinned figure.
- Chrome and Firefox run the script. Safari is checked on the Mac, or reported as not checked.

### Build 3: A plan you can move

*You see:* a trip in days. Drag a stage longer, ask what it changes, get the right answer.

1. `Timeline.ts`: drag the end for length, drag the bar for a gap, buttons for earlier and later. Arrow keys do the same. One change is recorded on release.
2. `plan-edit`, the `schedule` event, `explainSchedule()` and undo.
3. The link to the chosen option (decision G).
4. The prompt: explain the newest change of either kind. Never state a motive.

**Pass:**
- For 20 scripted edits, the recorded before and after match an independent calculation in the test.
- Mistral, 20 unseen "why" or "what changed" questions, half German, half about plans: at least 18 right, and no wrong number or direction in any.

### Build 4: It knows when to stay away

*You see:* ordinary talk stays ordinary. Say "this isn't a comparison" and the figure leaves for good.

1. Measure today's behaviour on the 20 practice conversations first, and record it.
2. `retract`, the `refused` entry and a "Not what I meant" button in the figure's own header, so this build doesn't need Build 2.
3. A refused topic isn't sent to the model as a board again. A new figure for the same options is blocked until the person asks for one.
4. Improve the prompt on the practice set, at most three rounds.
5. Run the 40 final conversations once.

**Pass,** on the 40 final conversations (14 need no figure, 13 a comparison, 13 a plan, half German):
- At most 2 of 14 open a figure.
- At least 21 of 26 open the right one.
- After a refusal, 10 of 10 stay away for the next three turns, and come back when asked for.

### Build 5: The Copenhagen run

*You see:* section 1, start to finish, recorded.

1. New entries carry the real time. Order still comes from the journal. Tests inject a clock.
2. Run section 1 as one script: once with the offline rules, three times with Mistral.
3. Close the browser, move the clock one day, reopen, continue.
4. Fix only what breaks the run. List everything else.

**Pass:** all seven rows work in 3 of 3 Mistral runs, no value is lost overnight, and there are no console errors.

**Only if the owner has moved Neutral to Now in `VISION.md`:** move the colours, radii and shadows of `style.css` and `surround.css` into one set of tokens, then add Neutral beside graphite, chosen by `?style=neutral`. Build 2's script passes in both.

## 5. Not in this plan

New instruments (including the ones from the Firebringer queue), maps or live search, suggestions the person didn't name, several conversations or projects, accounts, sync, a server, Weavr, a style picker, semantic zoom.

## 6. Who does what

Three rules shape the orchestration:

1. **The lead orchestrates, not Perplexity.** Every Perplexity job is one task, one named model, one result. Perplexity's Multiagent mode is not used: it costs the most and doesn't show which model checked which.
2. **The judge is never from the lab that wrote the code.**
3. **Tests decide, models attack.** A judge's finding blocks a build only if it comes with steps that reproduce it. A judge's praise passes nothing.

### Roles and models

| Role | Model | Runs in | Does |
|---|---|---|---|
| Lead and integrator | Claude Opus 5.6 | Claude Code, Mac mini | Contracts, journal and replay, the app itself, all merging. The only one that writes to the repo |
| Module builder | GPT-6.2 Sol | Perplexity | Isolated files with a fixed contract: `schedule.ts`, date parsing, the full `placeFigure` table, the timeline view |
| Case writer | Kimi K3 | Perplexity | Test conversations in English and German |
| Case checker | GLM 5.3 | Perplexity | Labels the same conversations without seeing Kimi's labels. Where they disagree, the case is dropped |
| **Judge 1: code attacker** | Gemini 4 Neon, effort `xhigh` | Perplexity | Tries to lose data, corrupt a record, confuse two figures. Returns failing tests |
| **Judge 2: experience attacker** | Gemini 4 Neon | Perplexity | Gets the recording, the screenshots and section 1, not the code. Says where a person gets lost |
| **Judge 3: answer checker** | GPT-6.2 Sol | Perplexity | Reads Mistral's answers for invented motives and unsupported claims. Numbers and directions are checked by code, not by a model |
| Rescue | GPT-6.3 Astra | Perplexity | At most one call per build, when a bug survives two fix rounds |
| Tester | Claude Sonnet 5.6, fresh context | Separate T3 task (the built-in subagent only offers 5.5) | Fresh checkout, runs every pass line, holds the hidden cases, reproduces the judges' findings |
| The product's own voice | Mistral Large 4 | App proxy | The model being tested. Never judges |

The three authors come from Anthropic, OpenAI and Moonshot. The judges of code and screen come from Google.

Checked on the Mac mini on 29 December. Gemini 4 Carbon and GPT-6.1 Sol aren't offered there, so they are already replaced above. Names for `--model`: `pplx_asi_gpt_6_2_sol`, `pplx_asi_kimi_k3`, `pplx_asi_glm_5_3`, `pplx_asi_gemini_neon`, `pplx_asi_gpt_6_3_astra`.

| Missing | Use instead |
|---|---|
| Gemini 4 Neon | Codex, read-only, with `--disable apps` |
| GPT-6.2 Sol | The lead writes the module. The tester takes over judge 3 |
| Kimi K3 or GLM 5.3 | Any other model, but two different labs |
| Perplexity as a whole | Codex as judge 1 and 2. The tester writes the cases and takes over judge 3, marked "not independent" |

The command line tool doesn't report which model answered. Record the model as **requested**, not confirmed. A job started without an explicit model never counts as independent.

### The loop for each build

```text
1 LEAD      writes the contract and the failing tests
2 BUILDER   isolated module            ─┐ at the same time
  CASES     Kimi writes, GLM labels    ─┘
3 LEAD      reads the returned files, integrates, all tests pass
4 JUDGE 1   attacks the code           ─┐ at the same time,
  JUDGE 2   attacks the experience     ─┘ neither sees the other
5 TESTER    reproduces each finding: confirmed, or dropped
6 LEAD      turns each confirmed finding into a test, then fixes it
7 JUDGE 1   attacks only the fix. At most two rounds, then the stop rule
8 TESTER    runs all pass lines on a fresh checkout → merge, or stop
```

### What each judge must try

| Build | Code attacker | Experience attacker |
|---|---|---|
| 1 Two figures | Damaged and half-written old records, the same option name in both figures, a late answer after a switch | Can you always tell which comparison an answer is about? |
| 2 Movement | Close during a transition, two quick moves, move during a drag, reload halfway | Do you know where the figure went and how to get it back? |
| 3 Plan | "3 days" as weeks, leap day, year change, drag to zero, undo after the choice changed | Is it clear what you changed and what followed from it? |
| 4 Staying away | Refuse, then rephrase the same options, or refuse in German | Does it ever feel pushy? |
| 5 Copenhagen | Storage full, two tabs open, clock moved back | Would you come back tomorrow? What would stop you? |

Each finding has the same form: `what breaks · exact steps or test · expected · actual`. No scores, no general advice, at most five findings, worst first.

**Check the judges once.** Before Build 1's review, the tester plants three known bugs in a throwaway copy: one lost weight, one swapped figure ID, one wrong unit. Judge 1 must find at least two. If it doesn't, use the substitute and record it.

### Perplexity jobs

- Launch only through `fb.mjs` on the Mac mini, the single launcher until 3 January. Don't start a second one.
- **Before the first job, add three options to `fb.mjs`:** `--model`, `--effort` and `--repo-access`. Without them it must behave exactly as today, because other threads use it. `--repo-access` replaces its "No network" rule for that job with: only this public repo at the given commit, and the npm registry. Keep a backup, test it with a stand-in for `perplexity`, and replace the file only while no `fb.mjs` process is running. If that takes more than two rounds, restore the backup and use the substitutes.
- One new session per job. A resumed session keeps its model, so a judge is never a continuation of a builder.
- Run in Perplexity's cloud, not on the Mac: a session on the Mac can read anything that user can, including the key file. The repo is public, so give judge 1 and the module builder a commit ID and `--repo-access`. All other jobs get their material in the brief. Never attach keys, private files or real conversations.
- Set a time limit: 20 minutes for cases, 30 for judges, 45 for modules.
- Returned code is untrusted. The lead reads it before running it, and it adds no dependencies.
- After an unclear ending, never send the same job again. Check its session first.

**Budget.** At most 43 jobs: 6 modules, 8 for cases, 15 for judge 1, 8 for judge 2, 2 for judge 3, 4 rescues. Proposed ceiling: **12,000 credits**, taken from the 45,000 already planned for Blackboard, not added to it. This is an estimate, about 280 per job. Measure after the first three jobs. If they average more than 400, drop judge 2 for builds 1 and 4 and all rescues. Never fill the budget with extra work.

**Time window.** The weekly reset is on 1 January at 15:50 CET, and new Perplexity work stops on 2 January at 18:00 CET. So bring forward what needs Perplexity: write all cases and all modules during Build 1. Builds after the window use the substitutes.

## 7. Working rules

**Branches.** `build/surround` holds PR 60, PR 61 and this plan. Each build starts from it on `build/<n>` and becomes a pull request into `build/surround`, merged there once the tester passes it. Nothing goes to `main` without the owner.

**Hidden cases.** The tester launches the case jobs and keeps the 40 final conversations outside the repo. Only their checksum is committed until Build 4 has run. The lead never opens them.

**After each build,** update `docs/BUILT.md`. This is what the owner reads:
- what you can do now that you couldn't before, in three sentences
- a recording of the real app under 60 seconds, plus desktop and phone screenshots
- one command to try it
- each pass line with its measured result
- what the judges found: confirmed, dropped, fixed, and by which model
- credits used, and what doesn't work

**Stop rules**
- A build fails after two rounds of fixes: record it in `BUILT.md` and go on to a build that doesn't depend on it.
- A decision in section 3 turns out wrong: stop that build and write down the evidence and the alternative. Don't redesign quietly.
- Don't lower a pass number or edit a test case to pass.

**Mistral.** At most 420 calls: 80, 0, 100, 180 and 60 for builds 1 to 5. The last run cost about $0.17 for 53 calls, so expect roughly $1.35. Invented data only. The key is in `~/.config/blackboard/mistral.env`: load it only into the process that starts the proxy, and never open, print, copy or commit it. If the file is missing, finish everything else and mark those lines "not measured".

**No** deployment, purchases, credit top-ups, new services or new runtime dependencies.

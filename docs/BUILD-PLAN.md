# Build plan · the next 72 hours

29 December 2026 · base `main` at `0e88297` · for [#56](https://github.com/blackmath88/blackboard-nextgenui/issues/56)

**The goal.** I change something by hand and ask "Why did that move?" A real model answers about my actual change, in English or German. An unrelated question leaves the board alone. My decision is still there tomorrow.

## Where we are

**Works today (I ran it)**
- The pilot (`pilot/teenage-wasteboard/spike-effect-ui`) opens an empty conversation, builds a comparison and explains a weight change with the right numbers. English only, and only some phrasings.
- Every request already carries the value and ranking before and after the change, also on German boards.
- Choice, ratings and weights survive a reload.

**Only simulated**
- The live route. Browser, proxy and Mistral adapter work together against a fake local server. I found no record of a real call through this adapter.
- The pilot's answers come from fixed rules, not a model. They met 15 of 170 goals on unseen conversations.

**Missing**
- German replies: the rules understand none, and some host checks know only English words.
- A test for our goal. The existing evaluation leaves many boards unranked, and its number check ignores 0–6, which covers every weight.
- Safe storage. An unreadable save is overwritten by the next edit, "New conversation…" deletes the decision, and dates are artificial.

## Decision: build on the Effect UI pilot

It already sends what changed. `surround-02` sends only current values, handles one fixed venue question, and opens its panel when asked for a book-club birthday card.

| | What |
|---|---|
| **Bring over** | A decision that keeps its original weights and scores. The warning when another tab changed the record. |
| **Pause** | Second chat, survey revisions, reversal plot, PRs #51–#55, the 42 Firebringer jobs. The goal needs none. |
| **Retire** | `surround-02` as a candidate app; keep it as a reference. This plan replaces Lane 2 of `TRIAL.md`, and `docs/briefs/` replaces `INBOX.md`. |

**What would change my mind**
- After step 3, the model still misreads the change although the request contains it, and a plain chat given the same facts does not.
- In step 6, you resume just as well from plain chat. Then neither prototype is the answer.

## Steps

S is under 100 changed lines, M is 100–300. Paths start at `pilot/teenage-wasteboard/`; `ui/` means `spike-effect-ui/`.

### 1 · A real model answers one "why" · S
- **You see:** the pilot labelled `live · mistral/mistral-large-4`. You move a weight, ask why in both languages, and get real answers.
- **Why it needs code:** Mistral's docs say this model always reasons, at `high` effort unless told otherwise. The adapter sets no effort, and the proxy stops at 30 seconds and 4,096 output tokens. Expect slow or cut-off replies.
- **Files:** `proxy/adapters/mistral.mjs`, `proxy/adapters/chat.mjs`, `proxy/server.mjs`, `tests/provider/`.
- **Proof:** offline tests for the effort setting, chunked replies and cut-off output. Then at most 10 real calls, recording time, tokens and schema acceptance.
- **Depends on:** `MISTRAL_API_KEY` in the proxy's environment.
- **Stop:** after 10 calls, or if the key or model is refused. No silent fallback to the rules.

### 2 · A test for the goal, frozen first · M
- **You see:** one table, rules against Mistral, English against German.
- **Files:** new `ui/research/eval-goal/` with 16 cases on ready-rated boards: 8 "why", 4 asked one turn later, 4 unrelated. Half are German.
- **Proof:** the checker rejects deliberately wrong replies: wrong direction, wrong old value, a tie called a win. It checks that unrelated turns change nothing. Whoever builds it reads for invented motives. Then one live baseline.
- **Depends on:** step 1, for the live column only.
- **Stop:** at 40 calls. Do not edit cases after the baseline.

### 3 · Answers that are right about the change · S
- **You see:** the control, its old and new value, and the effect. No guessed motive.
- **Files:** `proxy/open-prompt.md`: reply in the person's language, name the change, state no motive. Only if needed, `ui/src/modules/conversation/Conversation.ts`.
- **Proof:** all 12 "why" cases are correct, with no invented motive.
- **Depends on:** step 2.
- **Stop:** after three prompt attempts or 60 calls. Then show the board's own calculated explanation beside the reply, labelled as such.

### 4 · Quiet when unrelated, usable in German · M
- **You see:** a birthday card request gets a card, and the board stays put. German comparisons work.
- **Files:** `proxy/open-prompt.md`, `ui/src/open/validate.ts`, `ui/src/open/frame.ts`, `ui/tests/`.
- **Known gaps:** "drei Wochen" is refused where "three weeks" passes. "Alter Speicher" is refused if you typed "dem Alten Speicher". Have the model copy your exact words; do not loosen the check.
- **Proof:** the 4 unrelated cases leave the board and layout revisions unchanged. New German tests fail before and pass after.
- **Depends on:** step 2.
- **Stop:** at 40 calls, or if a fix would let the model add options you never named.

### 5 · The decision is there tomorrow · M
- **You see:** your choice, its date, and the weights and scores behind it, even after later edits or a new conversation.
- **Files:** `ui/src/workspace/store.ts`, `journal.ts`, `derive.ts`, `Workspace.ts`, `ui/src/modules/summary/Summary.ts`, `ui/tests/`.
- **Proof:** a record saved by today's version still opens. A damaged record is kept, not overwritten. A failed save is visible. "New conversation…" keeps past decisions. Browser test: decide, edit, close, reopen.
- **Depends on:** nothing.
- **Stop:** if old records cannot be read unchanged.

### 6 · You try it · no code
- **You see:** your own question through the whole goal. Next morning, reopen it.
- **Proof:** you mark each goal sentence yes or no, then try a matching question in plain Mistral chat.
- **Depends on:** steps 3, 4 and 5.
- **Stop:** if an answer is wrong about your change, return to step 3.

## Order, and who is needed

Day 1: steps 1 and 2, with step 5 alongside in its own worktree. Day 2: steps 3 and 4, then start step 6. Day 3: reopen, fix, decide.

| Runs without you | Needs you |
|---|---|
| All of step 5 | Approving paid calls: up to 10, 40, 60 and 40 |
| Offline parts of steps 1–4 | A spending limit in the Mistral console |
| Live parts, once approved | Whether real questions may go to Mistral; until then, invented data only |
| | Step 6 |

At the listed price I expect about $1–2 for all 150 calls; reasoning tokens are the unknown.

## Biggest risks

1. **Too slow to feel like a conversation.** In October, another pilot's Mistral calls took up to 18 seconds. Step 1 measures this.
2. **Fluent but wrong.** A model can name the right winner but the wrong cause. Hence the frozen test and the board's own explanation.
3. **Losing your decision while improving storage.** Hence the old-record test before any format change.

## Not now

- Firebringer jobs, new instruments, new styles
- Projects, several chats, profiles, sync, Weavr
- Comparing models, local models
- Improving the rules or chasing the 170-goal score: 13 of its 16 conversations open as a choice between options
- Merging or deploying

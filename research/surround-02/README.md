# Surround 02 · Keep the decision when the evidence changes

Built for [#56](https://github.com/blackmath88/blackboard-nextgenui/issues/56). This first Neutral study has one named project, two chats and a shared venue survey. It is a research branch from main. Owner review and a separate reviewer verdict remain open. The product and original studies stay unchanged.

![The first chat accepted Old Mill on R1. The second chat sees Harbour Hall ahead on R2.](evidence/desktop.png)

[Ask the on-device model](local/README.md) for an optional live run on supported Macs. On the tested machine it named Old Mill first and Harbour Hall after the applied priorities reversed. The deterministic comparison supplies the leader. After withdrawal the model pauses and the draft remains editable.

## Five minutes

From this directory, serve only the static files on loopback. ES modules need an HTTP origin.

```sh
python3 -m http.server --bind 127.0.0.1 --directory site 43867
```

Open [the venue study](http://127.0.0.1:43867/). Use synthetic data. This entry runs entirely scripted replies.

1. **Ask.** Name the project. Choose the suggestion, then Send. Old Mill leads 80 to 60. Its price rating is 5 and quiet rating is 2. Higher is better. The right side shows both venues and exact weighted totals.
2. **Challenge.** Set Price to 1, leaving Quiet at 1. A 70–70 tie disables acceptance. Increase Quiet to 2 and Apply. Close the comparison, ask “Why?” and read the new leader. Reopen it from the first answer. Undo restores 2 and 1. Expand “What would reverse the result?” and try a pair. Discard it.
3. **Keep.** Accept Old Mill. Close the figure and leave a draft in Venue planning. Pick Logistics in the notebook. On a phone use Project. Send the suggested question. Find the decision and unresolved step-free access objection. The first chat's messages and draft stay in the first chat.
4. **Revisit.** Choose Review evidence. Scroll down and update to R2. Harbour Hall's price rating changes from 2 to 4. The same priorities produce 80 and 87. The R1 decision remains identifiable. Withdraw R2. The current ranking disappears and new acceptance stops.
5. **Recover.** Reload and close the drawer with Escape. Reopen Venue planning to find the draft. Reset asks before clearing this study. Closing a figure unpins it. Pin keeps it open across desktop chat changes. A phone uses a single focus view.

[Phone comparison](evidence/phone.png) · [After withdrawing R2](evidence/withdrawn.png)

## Evidence and limits

**Provenance.** The BB01-N Perplexity session was cancelled. A complete candidate was recovered from its session export and inspected before use. Its own core assertions passed locally. The original still allowed acceptance with a blank weight, left evidence visible after withdrawal and lost phone focus on opening. Local integration retained the candidate's survey, replay, controls, chat and decision flow. It separated the scripts and styles, guarded invalid input and storage, revised the layout, added the explicit model boundary and fixed those defects. No raw transcript or account data is included.

The [#54](https://github.com/blackmath88/blackboard-nextgenui/pull/54) field study at `2ca6f9c` supplies the two-priority reversal search and the earlier Perplexity Neutral crossover, adapted as a read-only plot with keyboard-operable preview choices. [#55](https://github.com/blackmath88/blackboard-nextgenui/pull/55) at `8cb679a` supplies the independent R1 model in the tests. Both studies were staged together before extraction. [#53](https://github.com/blackmath88/blackboard-nextgenui/pull/53) is an independent worker trial. None is a branch dependency.

**Measurement.** On arm64 macOS 27.2.1 with Node 25.8.2, all 17 core tests pass. The R1 companion and an independent R2 margin check cover all 16 priority pairs each. The initial nearest strict reversals are (0,1), (1,2) and (2,3). Replacing the revised price rating with the old value in a disposable copy caused two failures. The deliberate change is excluded.

Run in this directory. Browser checks use Playwright 1.63.0 and axe-core 4.13.0. Existing installations may be supplied through `PLAYWRIGHT_PATH` and `AXE_PATH`. For an isolated install use a temporary directory.

```sh
node --test tests/core.test.mjs
deps=$(mktemp -d)
npm install --prefix "$deps" --ignore-scripts playwright@1.63.0 axe-core@4.13.0
"$deps/node_modules/.bin/playwright" install chromium firefox webkit
export PLAYWRIGHT_PATH="$deps/node_modules/playwright"
export AXE_PATH="$deps/node_modules/axe-core"
for browser in chromium firefox webkit; do
  BROWSER="$browser" SHOTS="$deps/shots" node tests/browser.mjs || exit 1
done
```

On `f325982` all 18 browser journeys passed on Chromium 153.0.8010.12, Firefox 155.0 and WebKit 26.6 at 1440, 960, 959, 720, 360 and 320 CSS pixels. Checks include keyboard submission, return focus, normal and reduced motion, long labels, scripts rendered as text, preview, undo, decision, cross-chat review, withdrawal and reload. Each engine also passed simulated storage interruption, malformed data, a stale write, storage denial, scroll recovery and mocked model transport. The working view had no serious or critical axe findings at 1440 and 360. Playwright WebKit used direct focus before activating Send. A 720 × 450 viewport approximates reduced space only. Actual browser zoom, physical phones and screen reader behavior remain unmeasured.

**Three rendered passes.** The first restored the stationary white centre and dotted surround from [16](../surround-16/DESIGN.md). The next shortened the instrument controls, gave the phone access to acceptance sooner and removed a stray null label. The last checked the R1/R2 contrast, drawer focus, the crossover's scroll position, and keyboard recovery after acceptance. The full survey comparison still requires scrolling on a small phone.

**Trust and scope.** The chat split is a browser presentation boundary. Anyone with access to this origin's local storage can read both chats and stored decisions. Withdrawal suppresses derived evidence in the interface and redacts relevant replies. Accepted snapshots stay stored and user-entered text stays intact. A single key keeps each update together. Stale writes fail closed on detected differences, without transactional multi-tab coordination. Storage denial starts a labelled temporary study. A damaged record is kept until explicit reset.

On an equipped loopback host, `?local=1` offers an explicit Ask Mac action. The same-origin answer handler receives the current question, the board and a bounded part of the current chat. The board means the applied survey, recorded changes, up to three accepted decisions, whether the latest one still fits, and the open objection.

**What the model receives.** The newest three turns come first, then older turns on the same subject, then whatever still fits in six turns and 2,400 characters. Long turns are shortened and marked. The board says when older turns are missing. “What this Mac receives” shows the exact input before you ask, and one function prepares both. Any turn can be left out. “Ask without history” sends no earlier turns, survives a reload and keeps those exchanges out of later requests too. They stay visible in the chat. Other chats, drafts, project names, other projects and unapplied priorities are never sent. The page cannot recognise personal details inside a turn you wrote in the same chat, so check the list. Turns based on withdrawn evidence are dropped.

A chat saved by the earlier version keeps its “no history” promise until you choose to include its turns, separately for each chat. New projects start with history on and say so before the first question. Projects are separate records in this browser with their own chats, survey and decisions. The default static command provides no answer endpoint. The browser test uses a fake response, including failure and interruption. No automated action follows model text. The host opens the venue view through a narrow question rule. A failed inference keeps the draft and never substitutes a scripted answer.

**Next failing case.** An unfamiliar question outside the venue pattern cannot summon a suitable registered figure. This first integration has no generic selection engine, alternative visual languages, bicycle, large chat corpus or portable preferences. Continue the instrument contract and blind evaluation separately. Owner review precedes any Effect UI port. Keep the branch through review and retire it only with owner approval.

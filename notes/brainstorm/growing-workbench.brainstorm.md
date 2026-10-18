# The growing workbench

Written by Claude from the conversation summaries, the explainers and the CLI Pilot plan. Reviewed by Miro: pending review.

## Problem

- Chat is a good place to start work and a bad place to keep it.
- Every era of interfaces solved a piece of the problem, but an interface that grows with the work itself is still rare.
- Growing is the easy half: a threshold fires, the controller asks, a pane appears. Shrinking is harder, because the signal is an absence.

## Evidence

- Teletype and shell, 1960s: one line in, one line out, and the conversation is the interface. Chat today is exactly this, with nicer fonts.
- Christopher Alexander's Oregon Experiment, 1975: good places grow in small steps, decided by the people who use them, not in one master plan.
- Carroll and Carrithers' training wheels, 1984: beginners whose advanced functions were blocked learned faster. Complexity can be introduced, not just shown.
- Norton Commander, 1986: two panels, still pure text. The terminal learned that real work needs more than one view at a time.
- Turbo Vision, 1990: Borland drew windows, menus and dialogs in characters, a whole workbench without leaving text mode.
- Stewart Brand's How Buildings Learn, 1994: buildings adapt by adding rooms and by letting unused ones go. Growth includes shrinking.
- Eclipse perspectives, 2001: panel arrangements per task, and before switching the IDE asked whether to open the perspective now.
- Coding agents, 2025: the terminal returns, as text-mode chats with one line in and one line out.
- The growing-workbench explainer replays the real conversation, condensed to 26 messages, with four visible thresholds: an index at 10 messages, a reasoning map at 4 decisions, a kanban at 4 tasks, and a sources shelf at 5 sources.
- Cradle's release notes say plainly that chat is for exploration. Its workspace became a workbench with panels that follow the workspace lifecycle, but the user opens them. — github.com/wibus-wee/cradle-app
- Flowstate turns a meeting transcript into a workspace of decisions, tasks and risks with confidence scores and source quotes, in a single extraction. — github.com/lazarbukejlovic/flowstate
- veritas-kanban keeps extracted candidates pending, with attribution, confidence and rationale, and prevents duplicates after retries. — github.com/BradGroux/veritas-kanban
- Toad is a unified terminal UI for coding agents over the Agent Client Protocol and can serve the same TUI in a browser, but it does not grow panes from project state. — github.com/batrachianai/toad
- As far as the prior-art search found, no project combines all four: a chat that grows panes on visible thresholds, asks before each one, keeps state in hand-editable files, and marks every item's author.

## Decisions

- Start as a chat and let panels grow as the project grows, diachronically, with a CLI look and pixel graphics.
- Growth is proposed, never imposed: a deterministic controller watches visible thresholds and asks before it adds a pane.
- Model output enters as a proposal and becomes state only after the person confirms it.
- Every frame says whose it is: every item carries its author, you or the model with your confirmation.
- The v1 controller is deterministic, to see whether visible thresholds alone produce good growth before model judgement is added (decision D4).
- The choice of model is per role and can change at runtime, because privacy, cost and quality differ by topic and task (decision D5).
- The pilot is a fake terminal in the browser, not a real TUI, because morphing panes and pixel sprites need a browser and a local server keeps keys away from the page (decision D1).
- The pilot uses Node with no framework and plain HTML, CSS and JavaScript for the page, prototype-sized and without a build step (decision D2).
- The page gets changes from the server through Server-Sent Events, because a one-way push over plain HTTP is all it needs (decision D7).
- Fixed CSS grid layouts for one to four panes, and no docking library, because the diachronic idea is to avoid overwhelm (decision D8).
- The pilot is not a shell, not an agent, not multi-user and not an IDE. The goal is the fewest panes that help, not the most.

## Assumptions

- Visible thresholds alone may produce good growth. CLI Pilot v1 tests this before any model judges when a pane is needed.
- Fixed grid templates are enough to test growth. A docking library comes in only if you want to rearrange panes by hand more than once a day.
- One week on one real project is enough to prove the pilot.

## Directions

- CLI Pilot v1 is a local page that looks and behaves like a terminal, starts with one chat pane and nothing else, and is served by a small local server that talks to the models and owns the files.
- CLI Pilot v1 has a controller with four editable rules that proposes new panes, and three possible panes: index, reasoning map and kanban.
- Let an unused pane fade like Brand's storage rooms: it shrinks to a tab and comes back when touched.
- If the thresholds misfire in ways a rule cannot express, a small model may propose growth, still behind consent.
- Success in one sentence: after a week you would rather open the pilot than a plain chat for this project, and nothing in it ever appeared or changed without your yes.

## Tensions

- Removing an unused pane keeps the screen tidy until the day you need the board and it is gone. A disappearing pane is a surprise, and surprises cost trust.
- Asking before removing a pane is honest, but every question is an interruption. Ask too often and the controller becomes the thing you want to remove.
- Letting a pane fade to a tab is gentler, but someone still has to decide when "storage" becomes "gone".

## Open questions

- How do panes go away again: remove them, ask, or let them fade into a tab?
- Should a model propose growth, or should the controller stay deterministic?
- Which further panes earn a place, such as a sources shelf, open questions or a timeline, once a real need shows up in the metrics or the notes?
- When should Observstory and Weavr come into the loop, so that the pilot's decisions become Weavr intents?
- Should a second frontend, such as Toad or an editor, see the same state through ACP or AG-UI adapters?

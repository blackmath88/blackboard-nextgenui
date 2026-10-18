# Shared state and listening

Written by Claude from the conversation summaries, the explainers and the CLI Pilot plan. Reviewed by Miro: pending review.

## Problem

- If the UI is to be working state the model can see, the truth must live outside the HTML, as data: files, a schema, a change signal and a revision.
- A language model does not listen. It runs only when it is called.
- AI UI protocols already have the pipes and the visibility, but they lack governance: a path where a model's proposal waits until a human confirms it.

## Evidence

- Hearsay-II (Carnegie Mellon, 1971 to 1976) was the first blackboard system. Independent knowledge sources write hypotheses to a shared board, and islands of certainty grow outward from the surest spot.
- In the blackboard explainer, a mumbled "and" is missed by the word recogniser and found again only by a prediction from above.
- The blackboard explainer is invented in its syllables, ratings and grammar, but its architecture follows Erman, Hayes-Roth, Lesser and Reddy (1980).
- In Hearsay-II the real intelligence sat in the agenda, which decides which knowledge source may write next.
- On the same data, the opportunistic strategy takes the most credible activation first at any level, while the layer-by-layer strategy is thorough but blind to context and reads every weak syllable.
- In 1985 Barbara Hayes-Roth's BB1 made control itself a blackboard problem: control knowledge sources write strategies to a board of their own.
- br-ai-nstorm is the same architecture fifty years later: the board is the shared problem store, a hypothesis is a contribution or proposal with endorsement, and a knowledge source is a curator, deterministic first and then a language model. — https://github.com/blackmath88/br-ai-nstorm
- br-ai-nstorm still lacks an agenda, because curation runs on every contribution.
- Interrupts, Kubernetes reconcile loops and the blackboard agenda all let a cheap watcher decide when to wake the expensive part.
- Prior art for a view derived from state: spreadsheets, the Elm architecture, and Redux with typed actions and a replayable log.
- Prior art for concurrent writers: Google Docs with operational transformation, Yjs and Automerge with CRDTs, and Figma, which is server-authoritative with last write wins per property.
- Prior art for desired versus actual state: Terraform's plan and apply, and Kubernetes reconcile loops.
- Prior art for files as the truth: local-first software from Ink & Switch, and the Linear sync engine.
- AG-UI and CopilotKit share state in both directions with STATE_SNAPSHOT and STATE_DELTA events as JSON Patch, and leave conflicts to the implementer. — https://docs.ag-ui.com/concepts/state and https://docs.copilotkit.ai/built-in-agent/shared-state
- MCP Apps (spec of 26 January 2026) has ui/update-model-context: the UI tells the model its state, overwriting the previous one, and the update waits for the next user message. — https://apps.extensions.modelcontextprotocol.io/api/interfaces/app.McpUiUpdateModelContextRequest.html
- ChatGPT's Intelligent UI is one-way, except for issueNewTurn.
- Claude artifacts have a shared artifact database that Claude can read and write.

## Decisions

- The pattern is a blackboard architecture, with VS Code as the reference picture.
- Files are the shared state. The editor, the live view and the chat agent are modules that read, render and write them.
- The language model is one module, not the owner. It is a semantic language server that watches and contributes, like a language server in LSP.
- Against the "agent owns everything" paradigm: the language model is one module in a multi-module architecture, used only where semantic intelligence is needed, as in Weavr.
- MCP Apps is the wrong center for this, because it makes the chat the owner and the state a guest. MCP belongs at the edge, as an adapter.
- The loop runs both ways: state.json is rendered, the user changes something, and a typed update goes back to state.json. The UI never owns hidden truth.
- Shared state needs storage as files under git version control.
- Shared state needs a schema, so that every module gives the data the same meaning.
- Shared state needs a change signal, such as a file watcher.
- Shared state needs a revision and an identity: who wrote what, on which version.
- Shared state needs write permissions that separate proposing from declaring.
- For the prototype, the conflict rule is last write wins per field, plus a revision counter, as in Figma.
- Listening is a trigger policy: a cheap watcher decides when to wake the model.
- In the CLI Pilot, files are the truth: JSONL for history and JSON for state, because both are hand-editable, diffable and git-friendly (decision D3).

## Assumptions

- Plain files with a revision counter are enough for one person. The CLI Pilot moves to SQLite with a JSON export only if a week of real use produces write conflicts that the revision cannot handle (decision D3).

## Directions

- Make the agenda a small local model. It chooses from a closed list and never writes to the board itself.
- A small local controller (Morrow, running Qwen) decides for every signal whether to ignore it, note it or wake a larger model.
- First experiment candidate: the build-plan tracker, which already has a state object and a JSON export, plus a small local server (POST writes state.json, a watcher pushes to the page) and a revision counter.
- In the north star, br-ai-nstorm supplies state in files, proposal and confirmation, and provenance.
- In the north star, Observstory supplies observation of the repository and evidence.
- In the north star, a frontier model proposes frames, and Weavr holds commits, rules and human authority.
- In the north star, a codex renderer compiles frames, morphs them and shows where each one came from.

## Tensions

- Visibility is not governance: protocols such as AG-UI and MCP Apps let a UI and a model see each other's state, but none of them makes a model's change wait for a human confirmation.
- MCP Apps puts the chat at the center with the state as a guest, while the blackboard puts the files at the center with every module, the model included, as a guest.
- The model has to notice things, yet it only runs when called. Whatever decides when to wake it holds the real control, as the agenda did in Hearsay-II.

## Open questions

- What wakes a language model: the next human message, a watcher rule, or a schedule?
- Can trigger rules be deterministic code that decides when semantic intelligence is needed?
- Across devices, for example a Mac mini over Tailscale, should the change signal travel by git sync or through a small relay server?
- Should state be kept as meaningful items, such as decisions, statuses and notes, rather than as raw events?
- Where does the controller run when the project spans more than one device?

# Generative vs compiled

Written by Claude from the conversation summaries, the explainers and the CLI Pilot plan. Reviewed by Miro: pending review.

## Problem

- Chat became the default interface for working with language models. It is good for curiosity and bad for ongoing work.
- In chat, decisions scroll away, state lives nowhere you can point to, and every reload starts from a blank line.
- OpenAI's Intelligent UI lets the model choose the form of its own answers. That raises three questions: who decides the form, where the state lives, and who holds authority over it.
- Today Intelligent UI is mostly frame selection among about 70 components. It looks nicer, but it brings little AI benefit yet.

## Evidence

- Intelligent UI launched with GPT-6 on 7 October 2026, on paid tiers first and on Free and Go a day later, in the ChatGPT Chat tab only. — https://openai.com/index/gpt-6-for-everyone/
- OpenAI describes Intelligent UI as a library of native streamable components plus a compiler that renders progressively, with a model trained to judge layout.
- Secondary sources report no public API or SDK for Intelligent UI.
- Thesys reverse-engineered Intelligent UI, unconfirmed by OpenAI: the model writes DIL (Markdown, JSX-like tags and JavaScript state), and the server recompiles the whole program about every 250 ms, repairs partial output and validates props against a catalog. — https://www.openui.com/blog/how-chatgpt-intelligent-ui-works
- According to the Thesys analysis, the client runs the program in a sandboxed iframe and a locked-down worker, and the native renderer accepts only known component types.
- According to the Thesys analysis, data such as images, products, citations and tool results is resolved on the server, so the model never retypes values.
- According to the Thesys analysis, the only path from the UI back to the model is issueNewTurn, a plain user message. The model cannot see UI state, and the state is lost on reload.
- According to the Thesys analysis, AppBlock is an open-ended HTML escape hatch that runs in a sandboxed iframe.
- Thesys also publishes a generative UI benchmark. — https://github.com/thesysdev/generative-ui-bench
- Observstory compiles project state deterministically: observations are derived into a typed snapshot, a map compiler turns the snapshot into a scene of zones, groups, nodes and edges without coordinates, and a renderer draws the scene. — https://github.com/blackmath88/observstory
- Observstory adapts to the project's state and shape, such as lanes, overlap, waiting and freeze, at build time. It does not adapt to the viewer or the question, and it is not live.
- Observstory's interface evolved from a radar that was read as a dashboard, to a Project Map with a scene contract, a draw-once rule, a mission rail above the map, and renderer-only density fixes.
- The Rolle und Kodex explainer runs OpenAI's Intelligent UI, the open-source OpenUI and a workspace whose state belongs to the project side by side through one eight-step scenario.
- In Rolle und Kodex every statement carries its kind of evidence: an OpenAI announcement, the Thesys analysis, the host app, or the project's own draft. Everything in it is simulated.

## Decisions

- For repository state, deterministic and not live is preferred.
- Semantic UI compilation is underused in app and web development.
- The language model supplies content and intent. A deterministic compiler supplies the form.
- State belongs to the project. Form belongs to the projection.
- The interesting part is interaction, not looks: the UI as working state that the model can see.
- Answer-shaped UI wins for curiosity. Workspace-shaped UI wins for ongoing work, such as projects, operations, governance and collaboration.
- Chat is a scroll. It is good enough for curiosity, but work needs a codex.

## Assumptions

- The real leap for generative UI needs three things it lacks today: UI state the model can see, persistence, and stable schemas.
- A workspace-shaped interface needs a domain model before it can be used, while an answer-shaped one is usable at once without preparation.

## Directions

- Take content from the language model, but compile it into a known UI component library instead of letting the model generate the form.
- The north star of Rolle und Kodex is a workbench that thinks along without deciding along.
- The proof is not another explainer but two weeks of real work: a real project, the build plan, runs on a codex instead of in a chat.
- Proposed acceptance threshold "notices": at least five hints nobody asked for, at least half of them useful, measured as in Observstory.
- Proposed acceptance threshold "calm": the local controller wakes the large model at most on every fifth signal, and the rest is noted or ignored.
- Proposed acceptance threshold "faithful": not a single state change without your commit, and every frame carries its origin.
- Proposed acceptance threshold "continuity": you no longer have to explain the state of the project in any chat.
- Kill criterion: if after two weeks you reach for the chat again for status questions, the codex has lost. Then the scroll is good enough for this work, and that is a result too.
- The scroll explores and the codex adopts what proves itself ("pave the cowpaths").

## Tensions

- A deterministic compiler needs the ontology up front, as known shapes. Generative UI guesses the shape per question and can write ad-hoc logic, which is both its value and its risk of silent logic errors.
- In the Rolle und Kodex scenario no architecture wins everything: the scroll wins the last step, an entirely new form, and the codex has to adopt what the scroll explored.
- The answer shape is usable at once without preparation, while only the workspace shape notices, remembers and holds authority.

## Open questions

- When content does not fit the component catalog, should the escape hatch be an AppBlock-style sandbox or a text fallback?
- How does a frame feel that is not yours but helps you, given that this cannot be simulated and has to be used?
- Does a workspace-shaped interface work on real work, not just in a simulation?

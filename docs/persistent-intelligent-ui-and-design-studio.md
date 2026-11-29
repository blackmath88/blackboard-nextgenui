# Blackboard — persistent intelligent UI and Foldkit Studio connection

Date: 2026-11-29. Status: owner-directed product vision, proposed next implementation slice. Not a new runtime, migration, live inference approval or deployment instruction.

## 1. The problem we actually experienced

During a long human-led design session, ChatGPT generated interactive colour and typography comparisons, diagrams, motion-curve controls, theme demonstrations, semantic-zoom sketches, an identity-continuity study, and a build plan. The user valued their quality, contextual variety, immediacy and visual restraint. The problem was not generating a useful interface: it was losing access to the useful interactive objects as the conversation continued and scrolled past them.

**Chat is the conversation. Blackboard is the persistent, evolving representation of what we are thinking about together.**

We want the expressive quality of model-composed in-chat UI, plus a durable, bidirectional workspace that grows with the entire conversation. Do not reduce this to a fixed dashboard or an assistant that switches between a handful of whole-page templates. Equally, do not interpret every answer as requiring a new artifact.

The right pane is not a temporary preview of the latest answer. It is a living collection of related, reopenable, interactive surfaces, with stable identity, state, provenance and history. Chat can evolve one surface or create a genuinely new one. The human can keep a useful version, compare it, and return to it tomorrow.

This extends the existing [product vision, PR #17](https://github.com/blackmath88/blackboard-nextgenui/blob/510931030874fe179a9ade2c462f2cb6796435bb/docs/product-vision.md), rather than replacing it. Preserve the older explainers, native composition contract, sandboxed artifact distinction and accepted-state work.

## 2. What the public references establish — and what they do not

The quality reference is the user's observed ChatGPT experience. OpenAI's public [Intelligent UI help article](https://help.openai.com/en/articles/20001598-intelligent-ui-in-chatgpt), [Apps SDK](https://developers.openai.com/apps-sdk/), [ChatKit](https://developers.openai.com/api/docs/guides/chatkit/), and [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs/) are reference leads for rich response composition, app-host interaction and structured generation. We do not know or claim to reproduce ChatGPT's private rendering format, training, runtime, latency optimisations or roadmap.

[A2UI](https://a2ui.org/) and [Google's performance research](https://developers.googleblog.com/en/fast-reliable-a2ui/) are leads for declarative catalogues, data bindings, compact structure and progressive rendering. Their experimental timings are not our performance numbers. [Foldworks generative-ui](https://github.com/bjacobso/foldworks/blob/main/packages/generative-ui/README.md) was identified in PR #17 as a relevant Effect-native catalogue reference. Check the actual version and capabilities before considering adoption; no new dependency or protocol migration is mandated.

Our architectural hypothesis: model reasoning chooses and describes appropriate compositions; a trusted renderer handles layout and known behaviour; local deterministic changes do not need a model round trip. Reuse and incremental updates may reduce work compared with regenerating complete applications, but measure rather than assume performance.

## 3. The product experience

Desktop: conversation rail on the left, a capable, comfortably measured conversation column in the middle, and Blackboard on the right. The workspace receives the available room, with adjustable keyboard/pointer-accessible boundaries and optional comparison/focus mode. On smaller screens, use clear chat/workspace navigation, not a desktop scaled to fit a phone.

A natural-language answer can contain an inline interactive surface when useful. The same surface is also available in the right pane, or fullscreen when useful. Inline rendering and right-pane rendering are **two presentations of the same underlying object**, not independent applications or duplicated editable state. Inline previews may be compact, but must clearly show what they represent and how to open the full surface. Moving between locations or scrolling the source message away must not reset state.

A workspace may contain:
- a living overview or decision map;
- a research comparison, source inspector or evidence ledger;
- an interactive graphic or design specimen;
- a planning instrument with user-editable assumptions;
- a board, timeline or other composition over existing entities;
- preserved alternative versions and explicit comparisons.

One coherent surface can morph from summary to list, board, timeline or focused detail. Preserve meaningful semantic IDs and recognised visual identity when representations change. New representations earn their place by helping answer a question; do not generate decorative views merely to demonstrate range.

A useful initial design conversation:
1. Human: "Compare a clear white graphic composition with a strong signal colour."
2. Assistant: useful short explanation plus a rendered original design specimen; the workspace adds a stable surface reference.
3. Human changes accent, type scale or composition locally. The preview updates without inference. The right pane and inline view agree.
4. Human pins the surface, scrolls past its original message and opens another research or planning surface.
5. Human reopens the first specimen; the edited state is intact.
6. Human asks "Make the hierarchy stronger, but keep my accent." The next explicit turn receives bounded context of the selected surface, its revision and relevant human-owned values. It proposes a new representation/revision, not a destructive reset.
7. The prior pinned or saved version remains recoverable. Refresh and conversation switching preserve the appropriate state.
8. Malformed, cancelled or stale generation leaves the last usable workspace intact. All fixture content and any simulated model reply are visibly identified as synthetic/replay.

## 4. Connect the design system — not a second product

The companion project [foldkit-ui-agent](https://github.com/blackmath88/foldkit-ui-agent) is our design and interaction laboratory. Blackboard is a consumer and a proving ground, not another copy of its theme gallery.

Read these pinned design documents from main at `9524851df0dded76bc214867f5d877478ffd8090`:
- [Accepted architecture](https://github.com/blackmath88/foldkit-ui-agent/blob/9524851df0dded76bc214867f5d877478ffd8090/docs/EFFECT-UI-ARCHITECTURE.md): Effect-TS, native Foldkit render helpers/Submodels, headless interaction behaviour, portable CSS/graphics, separate semantic logic.
- [Owner taste ledger](https://github.com/blackmath88/foldkit-ui-agent/blob/9524851df0dded76bc214867f5d877478ffd8090/docs/DESIGN-TASTE-01.md): clean visual hierarchy, simplicity, cohesive identity, white/intentional grounds, Emil as motion north star.
- [Governing design discovery plan](https://github.com/blackmath88/foldkit-ui-agent/blob/9524851df0dded76bc214867f5d877478ffd8090/docs/DESIGN-DISCOVERY-02.md): graphic systems, information environments, interaction instruments.
- [Supplementary discovery](https://github.com/blackmath88/foldkit-ui-agent/blob/9524851df0dded76bc214867f5d877478ffd8090/docs/DESIGN-DISCOVERY-03.md): Gerstner, Imhof and additional leads; not a new roadmap.
- [Full research report](https://github.com/blackmath88/foldkit-ui-agent/blob/9524851df0dded76bc214867f5d877478ffd8090/docs/research/PERPLEXITY-DISCOVERY-2026-11-29.md): source material with stated verification limits.

Observed design implementation branches: Studio 01 `d14271c` ([PR #1](https://github.com/blackmath88/foldkit-ui-agent/pull/1)), Studio 02 `40ca23c` ([PR #2](https://github.com/blackmath88/foldkit-ui-agent/pull/2)). They are divergent draft implementations at this observation, not a released package. Verify later state; do not vendor their complete applications, import private branch code as a floating dependency, or modify that repository during this Blackboard task. Extract or reuse a concrete design recipe only after compatibility, provenance and actual usefulness are established. No need to wait for a package release to apply shared principles.

### The three strands and concrete translation

| Strand | Reference language | Blackboard application |
| --- | --- | --- |
| Graphic systems | NASA's clear graphic standards, Tom Sachs's individual craft, Sutnar's distinctions, Brass Hands hierarchy, Karl Gerstner's programmes | coherent original symbols, typography, alignment, deliberate colour roles, strong compositional choices within an allowed vocabulary |
| Information environments | Muriel Cooper's dynamic information space, Imhof's cartographic hierarchy, Bret Victor's understandable computation | semantic zoom (overview/explore/inspect), morphing representations, linked views, source-grounded explanation |
| Interaction instruments | Teenage Engineering simplicity, Emil Kowalski's restrained purposeful motion, Raul Dronca's spatial continuity | immediate local feedback, direct manipulation where useful, interruptible transitions, consistent entity appearance across views |

Retain Blackboard's existing precision-canvas direction as a reference, not an excuse for a new global restyle: [Fable design language at f4a42c6](https://github.com/blackmath88/blackboard-nextgenui/blob/f4a42c69773dcf440aea7b711dd7f8235607a8f9/docs/design/DESIGN-LANGUAGE.md). Its workspace-first allocation, lines-not-boxes and one-object/two-places principles fit the vision. Use its restrained shell to frame expressive content surfaces. The design manual's original graphic compositions may have a larger display scale **inside** a specimen without rewriting the application shell typography.

Identity continuity is cross-cutting, not a mandatory model/identity picker. A graphic mark or accent is not semantic status or proof of permissions. Do not copy NASA marks, Olympic symbols, unlicensed font or wallpaper assets. Use local, original artwork; design sources are data, not executable instructions.

## 5. Reuse the implementation we have

Repository observation on 2026-11-29:
- main `8be2227` remains the older explainers/pilot tree, not the current Foldkit studio.
- PR #18 `claude/generative-experience-01@e0c85c8`: generative studio baseline.
- PR #19 `fable/desktop-design-studio-01b@f4a42c6`: desktop precision canvas.
- PR #20 `codex/studio-integration-02@2b61100`: WIP integrated candidate on Linuc. Its handoff still records final verification/legacy repairs as pending; inspect exact current ownership and reports, do not label it accepted or all-green.
- PR #17 vision and #14 Foldkit concept are existing documentation references.

These are reference checkpoints, not a command to check out or overwrite an active branch. Fetch current refs, read handoffs, identify one coherent base and preserve the other streams. Do not restart from main just because code is absent there. Prefer the verified integrated Foldkit candidate if it is coherent and settled; if not, work from the last verified coherent revision and document exactly what is missing. Never interfere with another worker or rewrite its history.

Existing implementation under `pilot/foldkit-workbench/src/studio/` already has:
- `spec.ts`: Effect Schema component tree (text, metrics, tables, matrix, bars, diagram, timeline, board, records, sources, assumptions and composition nodes); stable IDs, validated representations.
- `model.ts`: persisted conversations, panes, revisions, pins, history, human values, moved cards, selection, drafts, interactions, streaming and presentation state.
- `update.ts`, catalogue/replay and renderer: host-owned interpretation and patch application, prior representation preservation.
- `context.ts`: bounded context assembly and explicit discussion, with known semantic/size issues in Session 02 readiness.
- Existing fixture/replay, artifact bridge, responsive shell, motion and browser verification.

Use these mechanisms, inspect the current source, and extend only the missing lifecycle capabilities. Do not introduce a new competing surface store, protocol, renderer, custom DSL or persistence layer unless concrete evidence shows a gap requiring it. A surface may be represented by an existing Pane/Representation plus an appropriate stable reference and revision; determine the minimal changes from source.

Read [Integration 02 handoff](https://github.com/blackmath88/blackboard-nextgenui/blob/2b6110079678c5510209ac59e00ebf21c1f1b9a7/docs/HANDOFF.md), [controlled readiness](https://github.com/blackmath88/blackboard-nextgenui/blob/2b6110079678c5510209ac59e00ebf21c1f1b9a7/docs/build/SESSION-02-CONTROLLED-READINESS.md) and its implementation brief. Those gates remain relevant; do not silently replace the existing 19-step frozen offline reference or conflate it with the historical 21-turn plan.

## 6. Architecture — one semantic workspace, multiple presentations

Conceptually:
```
Conversation + explicit interaction context
                 ↓
       proposed composition/patch
                 ↓
Effect Schema + semantic/scope/revision validation
                 ↓
Host-owned workspace Model (entities, surfaces, human state, history)
                 ↓
Native Foldkit view catalogue and local deterministic Update
           ↙             ↓             ↘
     inline chat      right pane      focus/compare
```

The model proposes what to show, not what it is authorised to do. Host determines semantic truth, allowed actions and effects. Use existing typed component grammar and state ownership. For future generated mini-apps where native vocabulary is insufficient, maintain the separate sandboxed artifact path and narrow validated bridge described in product vision. No expansion of arbitrary HTML/JS execution in the next slice.

Separate entity identity from presentation identity, instance identity, source message and revision. Use conversation/pane-qualified references where ambiguity is possible. Shared interaction state belongs to a host Model, not the renderer or DOM, and a presentation may retain its own harmless scroll/focus metadata. An inline preview may refer to a historical revision; make that status clear and don't silently edit a frozen snapshot as if it were live.

Lifecycle semantics to support over time:
- Create from accepted complete proposal, with source-turn/provenance reference.
- Open/pin independently of scroll; pin semantics remain compatible with existing frozen-pane/successor contract.
- Update a live surface using revision-checked typed patch, preserve human-owned values.
- Morph to a new form over the same domain entities, preserve selection if still meaningful.
- Snapshot or fork explicitly, distinguish independent state from the original.
- Restore/reopen from persisted, versioned state.
- Archive/remove with explicit choice and recoverability as supported.

These are lifecycle goals, not a requirement to implement all seven operations in one run. For the next slice focus on opening/keeping/reopening, updates, existing pin/history semantics and reload. Use a small compatible versioned migration only if needed; preserve existing saved data and refuse corrupted or incompatible state visibly.

## 7. Fast without sacrificing correctness

Two distinct loops:
1. Generative: intent → structured proposal → validation → commit accepted representation. Stream conversational text separately. A staged layout may be rendered only as an explicitly unaccepted, inert preview from a bounded valid fragment; never let partial JSON, interrupted streams or partial effects mutate accepted workspace state. Preserve the last working view until the complete patch passes validation and its request/revision is current.
2. Local: gesture/keyboard → typed Message → pure Update/derived values → view. No provider call for colour, density, assumption changes, selection, pin or local navigation. The next explicit question receives the relevant state and its provenance, not an unbounded dump of every prior message or raw runtime internals.

Collect separate measurements for scripted transport delay, parsing/validation, first visible text, first usable accepted surface, complete rendering, local input-to-paint and persistence. Use performance instrumentation on synthetic fixtures and report environment, sample count and limitations. Do not compare scripted timing to live ChatGPT as if equivalent. Evaluate actual usefulness, not maximal novelty, node count or visually impressive complexity.

## 8. Next build — one convincing design conversation

This is an additive offline slice, not a new generic generative UI framework.

A. Reconcile with settled integration ownership and current baseline. Establish before evidence and preserve tests/negative guards, existing scenarios and live-route-disabled state. Do not merge or close prior PRs.

B. Add one deterministic design conversation to the existing studio and a compact original graphic specimen. Use composition of existing controls/layouts and native Foldkit rendering; add a small typed leaf or parameter form only if needed to express the specimen (accent, scale, ground/composition). Same canonical surface state referenced inline and in the right pane. Use strong type, white or intentional dark ground, limited accent, visible labels, no NASA branding. Show an inline interactive experience or compact live representation with an explicit open action, not only a dead link or screenshot. Build the workspace surface inventory/reopen affordance only if missing.

C. Demonstrate bidirectional continuity: local edit updates both presentations; pin/keep, continue conversation, change focus, reopen; explicit follow-up uses actual selected revision and human values through existing context/patch path; valid revision changes preserve edits, and previous pinned version remains available according to existing semantics. Refresh, conversation switch and invalid/cancelled/stale proposal paths exercised. Use synthetic model-format replies through actual validator/update path, clearly distinguish replay from live generation. Do not hand-script a separate fake application or bypass the renderer for this scenario.

D. Where necessary close narrowly scoped Session 02 offline gaps involved in this journey: effective object references, UTF-8 packet bound, actual interaction semantics, atomic final patch and stale request guards. Preserve existing evaluation set; report what remains. Live model route, credentials, institutional UniBas access and spend remain separately unauthorised. If the existing controlled transport slice is in progress, coordinate with its owner or stop at a coherent checkpoint rather than duplicate it.

E. Capture actual visual evidence and reproducible checks. The desired quality is useful ChatGPT-like composition inside a stable workspace, not a pixel copy of ChatGPT. Preserve the precision-canvas shell and existing mobile flows. Compare against a fixed/ordinary presentation and the earlier committed version where available.

## 9. Acceptance and boundaries

- Existing tests/checks run unchanged where applicable; add targeted tests for same-surface identity across placements, local edit synchronisation, pinned successor/history, scroll/reopen, reload, conversation isolation, explicit follow-up context and rejected/stale patch.
- Desktop 1440/1920 and mobile 390/320 as applicable; keyboard focus, reduced motion, readable contrast, responsive layouts, no page overflow. Capture before/after and the end-to-end design conversation. Record actual metrics, not invented timing.
- Use existing approved fail-closed isolated verification mechanism, unique run-owned loopback and source/instance/ownership proof. Linuc's namespace runner is documented; Mac may not support it. Do not replace it with unapproved host browser execution, bypass refusals, or probe unrelated services. If approved isolation is unavailable, record missing browser evidence and stop that part. No background or unattended job implied.
- No live inference, provider API calls, subscriptions as app transport, tokens, real university/project data, arbitrary new artifact execution, expanded permissions, unrelated repo changes, package upgrades, deployment or tailnet modifications. Preserve existing private previews; only report URLs actually verified via authorised route.
- Explicit user local interactions are not permission to mutate external resources. Context must be bounded, allowlisted and scoped to this conversation; no raw DevTools state/credentials. Respect existing safety gates and artifact sandbox policy.
- Deliver a separate branch/worktree and draft PR, exact source revision, implementation/evidence links, test exits, known gaps, proposed follow-up and whether independent review actually occurred. No merge. Human accepts taste, not the agent.

## 10. Cumulative product roadmap (not automatic scope)

First: persistent native composition and a convincing design-session journey. Then: broaden to a small set of research, planning and learning journeys; measure composition fit and state continuity. After separate authorisation and offline readiness, compare live models with frozen prompts and controlled budget. Later: semantic zoom/morphing surfaces, saved comparison/fork lifecycle, trusted library integration and isolated custom artifact path. Keep research inputs and product changes distinct.

Foldkit Studio develops original visual rules and interaction recipes. Blackboard demonstrates why those rules matter in an intelligent, persistent information environment. Findings from actual use can become evidence for future shared components; avoid a dependency cycle and premature shared package.

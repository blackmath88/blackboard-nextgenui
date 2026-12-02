# Failed experiments and rejected approaches

## Things that went wrong in this session

1. **Dependency resolution.** `npm install` with `foldkit@0.170.0` + `effect@4.1.4` failed: npm resolved `@effect/platform-browser@4.1.7`, which needs `effect ^4.1.7`. It was fixed by pinning `@effect/platform-browser@4.1.4`, matching the studio. Lesson: Foldkit's peer ranges (`~4.1.0`) admit combinations that do not install.

2. **Wrong critical path, then a tuned fixture.** I hand-computed the synthetic plan's end as week 33; the host's `schedule` query says 35, and it is right. With the deadline at week 34 the baseline would already be late. I moved the deadline to week 36. That is a legitimate *fixture* choice (the story is "on time, but fragile"), but it was made after seeing the result, so it is recorded here.

3. **A plausible-but-wrong expression.** The first synthesis count was `len(pick(pick(/findings,'strength'),'0'))`. It validated, rendered and showed a number that meant nothing. I replaced it with `count(/findings,'status','gestützt')` and added `count` and `unique`.
   - **Lesson:** an expression language lets a composition be well-formed and wrong.
   - **Mitigations:**
     - prefer named host queries for anything that is a claim;
     - mark literal figures as unsourced (done);
     - consider marking computed figures with their derivation on hover;
     - test whether models produce such errors (Phase 1).

4. **A catalogue gap found by authoring.** The `cost` specimen failed `shape` because `slider.unit` was literal-only while I bound it to the fact's unit. Unit became an expression. Authoring real specimens found 6 gaps of this kind (listed in `05-schema.md`). A model would hit the same walls and either refuse or work around them.

5. **The incremental patch that wasn't.** The "objections" turn was meant to send only changed nodes. Flattening the authored subtree re-emitted unchanged descendants: 9 nodes against a 7-node surface. It was fixed by filtering, and the test now asserts that exactly `root` and `lead` are resent.
   - **Lesson:** hand-authored minimal patches are fragile; expect models to be worse.
   - **Recommendation:** let models resend whole surfaces and have the host diff by id.

6. **A misleading refusal reason.** The "Übergriff" fault was meant to fail on the unregistered `mail.send`. It failed first on a missing child (`lead`), because graph errors stop validation before the contract stage. The reason a model would be told is the less useful one. Recommendation: validate independent stages and return all errors.

7. **A string-matching security test.** The first "no sinks" renderer test regex-matched `"src"` and flagged fact ids like `src.survey`. It was replaced with a structural walk over vnode attributes, properties and tags. Security assertions must be structural.

8. **The recursion I meant to remove is still there.** The flat node list removes recursion from the tree, but the expression union is recursive, and the generated JSON Schema contains `$ref`. Against Anthropic strict mode and llama.cpp grammars, the lab contract is no better than the studio's until `Expr` is unrolled for the provider schema.

9. **A larger contract.** The lab's JSON Schema is about 21k characters against the studio's about 11.8k. The flexibility costs prompt tokens on every turn, and with smaller models, likely also adherence. Unmeasured.

10. **Two primitives never used.** `dots` and `divider` are in the catalogue but in no specimen. `dots` was designed for a likelihood × impact risk plot that I then chose to show differently. Unused primitives are a smell: either a specimen needs them or they go.

11. **Tooling.** The first measurement script was outside vitest's include path and silently ran nothing. It was redone inside `src/`. This is a trivial failure, recorded because "ran without errors" was briefly mistaken for "ran".

## Approaches considered and rejected

| Approach | Why rejected |
|---|---|
| Adopt A2UI as the internal contract | No external consumer (the repo's own rule). Its data model carries facts with the surface, so a model could fabricate the numbers it displays. It has no typed state reconciliation. Kept as an export target. |
| A custom DSL (OpenUI Lang style) | Vendor-reported token savings of about 50%, but it cannot be enforced by provider strict modes and is unfamiliar to small models. |
| RFC 6902 JSON Patch as the wire format (json-render, AG-UI deltas) | Path-addressed ops into nested arrays are fragile for models, and indices shift. Node upserts by id are simpler and order-independent. |
| A nested tree on the wire | Recursion limits across providers, no node-wise streaming, and no patch-by-id. |
| Tool-per-component (AI SDK, CopilotKit) | Selection, not composition: approach A by another name. |
| Model-written HTML as the default (Gemini, Claude artifacts) | Opaque to reconciliation, state feedback and accessibility; minute-scale latency for full pages per Google's own study; a heavy isolation burden. Kept only as registered artifacts. |
| An expression language with free functions or lambdas | Anything beyond a closed operation set makes validation and budgeting impossible. Complex logic goes into host queries. |
| Colours, sizes or CSS in the vocabulary | Breaks consistency and opens styling-based spoofing (fake chrome). Tones and gaps only; the host maps them. |
| Foldkit Submodel per surface | Plausible, but a pure data host with a step function makes replay, persistence and tests trivial. Revisit if surfaces need their own Commands. |
| Running the browser to check the gallery | Not authorised (the repo requires the isolated runner with approval). Not done. |
| Live model generation | Not authorised. Not done. The UniBas route was not touched. |

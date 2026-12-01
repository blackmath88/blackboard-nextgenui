# Generative interface pattern catalogue

Twenty-four patterns. Each was derived from at least one of: documented ChatGPT behaviour (Appendix A), a protocol or library mechanism (Appendices B–D), or a specimen built in this lab. "Lab" names the specimen or test that exercises it. Where a pattern is only a hypothesis, it says so.

**State** describes what the host must keep. Three kinds recur:
- **local**: lives only in the host, such as an open tab or a disclosure.
- **shared**: sent with the next turn's context packet.
- **effect**: a pending or confirmed consequential action.

---

### 1. Prose first, no surface
- **Use when:** the answer is one fact, a definition, a yes/no, or a short argument. ChatGPT's own Intelligent UI documentation says it falls back to text "when that works best" (A1).
- **Avoid when:** the user will compare, adjust or come back to the answer.
- **State:** none.
- **Blackboard:** a turn may carry no stream at all. In the lab, "Wer entscheidet eigentlich?" yields prose and leaves the workspace untouched (`loop.test.ts`, "prose stays prose").

### 2. Lead sentence plus figure
- **Use when:** one or two numbers carry the answer, and the sentence states how to read them.
- **Avoid when:** the numbers are uncertain and the figure would imply false precision.
- **State:** none, or bound to shared state when the figure is derived.
- **Blackboard:** `prose(size: lead)` above `metric(size: large)`. Lab: `summary.signals`.

### 3. Executive summary with signals
- **Use when:** a sponsor needs the situation in under a minute: status, the next decision, the top risks.
- **Avoid when:** the reader must check the reasoning; use 12 instead.
- **State:** local (the "basis" disclosure).
- **Blackboard:** a metric strip, open decisions, the top-3 risks by computed exposure, and evidence behind a disclosure. Lab: `summary.signals`.

### 4. The same facts as a brief
- **Use when:** the reader is going to forward or quote the text.
- **Avoid when:** values will change interactively, since a brief hides the levers.
- **State:** none of its own, but it reads the same shared state as 3.
- **Blackboard:** Lab: `summary.brief` reads the same weights and delays. If the human changed weights in `compare`, the brief's recommendation follows. Persistent workspace state is visible across compositions.

### 5. Weighted comparison matrix
- **Use when:** there are 2–6 options, 3–8 criteria, and the weights are a matter of judgement.
- **Avoid when:** one criterion dominates (use 7), or the scores themselves are disputed (use 12).
- **State:** shared `weights` (numbers by criterion), shared selected option and criterion.
- **Blackboard:** `matrix` + `bars` (ranking via host query) + `slider` per criterion. Lab: `compare.matrix`.

### 6. Options as reading columns
- **Use when:** the options differ in kind and each needs its own narrative before any scoring.
- **Avoid when:** there are more than three options; the columns get too narrow.
- **State:** shared selection; the weights stay behind a disclosure.
- **Blackboard:** `each(layout: grid)` over the options. Lab: `compare.columns`. Same facts as 5, different information architecture.

### 7. Verdict first, table on demand
- **Use when:** the user asked "which one?" and wants the answer and the two levers that matter.
- **Avoid when:** the user is auditing the scoring.
- **State:** shared weights (only two exposed), local table toggle.
- **Blackboard:** Lab: `compare.verdict`. This is progressive disclosure through *selection of levers*, not just collapsing.

### 8. Dependency network
- **Use when:** the question is "what blocks what?" and order matters more than dates.
- **Avoid when:** there are more than about 25 nodes, which become a hairball; filter first (17).
- **State:** shared selected node. Focus dims unrelated nodes locally.
- **Blackboard:** `graph`, laid out by host-computed depth, with the critical chain in critical tone. Lab: `plan.graph`.

### 9. Timeline with critical path and what-if delays
- **Use when:** there is a deadline, durations are uncertain, and the user asks "do we make it?".
- **Avoid when:** dates are fixed commitments rather than estimates. Sliders then invite fiction.
- **State:** shared `extra` (added weeks per task) and the selected task.
- **Blackboard:** `gantt` + a deadline rule + sliders bound to a host `schedule` query. A conditional callout appears only when the deadline is overrun. Lab: `plan.timeline`.

### 10. Ledger sorted by what matters
- **Use when:** the user will act item by item ("where is the least slack?").
- **Avoid when:** the structure between the items is the point (use 8).
- **State:** shared selection.
- **Blackboard:** `table` sorted by a computed field. Lab: `plan.ledger`.

### 11. Decision workspace with gated commitment
- **Use when:** a choice must be recorded and its reasons must stay attached.
- **Avoid when:** nothing will be recorded; a "decide" button that records nothing is a fabricated control (see 23).
- **State:**
  - shared pick;
  - local tab;
  - **effect**: the pending `decision.record`, which only host chrome can confirm.
- **Blackboard:** `choice` → `tabs` (for / against / open) → `button(invoke decision.record)`. The press yields a host-drawn approval with the host's title and the resolved arguments. Lab: `decision`, and `spoof.harmless-label-on-consequential`.

### 12. Evidence explorer
- **Use when:** the user asks "what is this based on?" or wants to test a claim.
- **Avoid when:** there is no source structure; never invent one.
- **State:** shared selected finding and filters.
- **Blackboard:** a claims table with strength meters on one side, and the selected claim's sources with excerpts and reliability on the other. Provenance (`cite`) is resolved by the host from the fact document, never from the surface. Lab: `evidence`.

### 13. Synthesis with tabs by lens
- **Use when:** many findings must be read in several orders: by theme, by strength, by gap.
- **Avoid when:** there are fewer than about five findings; use prose.
- **State:** a local tab index (`share: false`, so the model is not told which tab is open).
- **Blackboard:** Lab: `synthesis`. Counts come from expressions over the facts (`count`, `unique`), not from literals.

### 14. Adjustable scenario calculator
- **Use when:** the result depends on a few assumptions that the human owns.
- **Avoid when:** the model would have to invent the formula. Formulas belong in host queries.
- **State:** shared assumptions, kept through every revision.
- **Blackboard:** sliders bound to declared state. Totals come from a host `cost` query; the verdict sentence is an expression. Lab: `cost`.

### 15. Interactive technical explanation
- **Use when:** a process has stages and the learner benefits from stepping and seeing what each stage risks. This is documented ChatGPT behaviour for explanations: "change an input to see what happens", "step through" (A1).
- **Avoid when:** the process is linear and short; numbered prose is enough.
- **State:** the current step and a toggle (both shared, because the next question is usually about the current step).
- **Blackboard:** `steps` + a split of explanation and quantitative view. Lab: `explain`.

### 16. Conversational planning board
- **Use when:** a plan is being built over several turns and each phase is discussed in turn.
- **Avoid when:** the plan is final; use 9 or 10.
- **State:** shared current phase, so the next turn knows which phase "this" refers to.
- **Blackboard:** Lab: `planning`. Its suggested question interpolates the current phase.

### 17. Multi-dimensional filter
- **Use when:** the user narrows a set along several independent dimensions.
- **Avoid when:** there is only one dimension; use a sort.
- **State:** shared filters (the next turn often asks about "these").
- **Blackboard:** `search` + multi-`choice` + `segmented` + `toggle`, combined in one `where` expression. Lab: `worklist`.

### 18. Tipping map (sensitivity field)
- **Use when:** the question is "how robust is this decision?". This cannot be answered by any single view of the current weights.
- **Avoid when:** there are more than two parameters that matter; a 2-D field hides the rest.
- **State:** shared weights and plan numbers. Clicking a cell writes both axes.
- **Blackboard:** `field` evaluates a host query at each cell with the axis state substituted. Two fields side by side (value vs cost) show where they disagree. Lab: `tipping`. It is the most expensive specimen (about 13.6 ms per render, estimated work 11,652). None of the studio's predefined views can express it.

### 19. Embedded custom surface
- **Use when:** the interaction is genuinely free-form (spatial arrangement, drawing) and no primitive fits.
- **Avoid when:** a catalogue composition could do it. Custom surfaces cost isolation, theming fidelity and accessibility.
- **State:** the surface's own state is opaque. Only contract-checked events (`picked`, `moved`) reach the host log.
- **Blackboard:** `custom(artifact: id)` places a *registered* surface in a sandboxed iframe beside native primitives. Lab: `tension`.

### 20. Inline preview, persistent object
- **Use when:** always, when a surface is produced. The chat shows that something was produced; the workspace owns it.
- **Avoid when:** —
- **State:** pane identity and revision.
- **Blackboard:** already decided in the repo ("two presentations of the same underlying object"). In the lab, the loop thread shows "→ Fassung n auf dem Blackboard".

### 21. Evolve, don't replace
- **Use when:** a follow-up refines the same object.
- **Avoid when:** the task changed so much that keeping nodes would mislead. Recompose under the same id, which keeps the human's state but changes the structure.
- **State:** revision and human-touched state, reconciled by name and kind.
- **Blackboard:** the lab's second turn resends only `root` and `lead` among the existing nodes and adds the objections region. Sliders and ranking are untouched and keep their values (`loop.test.ts` step 7).

### 22. Question from the surface
- **Use when:** a natural next question is tied to the current selection ("What speaks against *this*?").
- **Avoid when:** the button would perform an action. Asking and doing must look different.
- **State:** none. It starts a visible user turn marked "from the surface".
- **Blackboard:** `button(do: ask)`. The host appends "fragt im Gespräch" so the kind of control is stated by the host, not the label.

### 23. Honest controls
- **Use when:** always. A control's label may not promise an effect it does not have.
- **Avoid when:** —
- **State:** —
- **Blackboard:** the validator refuses a "save/send/record" label on a non-invoke control (`spoof.label-promises-effect`). A consequential action shows "mit Bestätigung". Some cases cannot be fully checked statically (see `06-security.md`).

### 24. Streaming skeleton
- **Use when:** a surface takes more than a few hundred milliseconds to arrive. ChatGPT documents progressive appearance of interactive content (A1/A2: "can now begin appearing while it is still being created").
- **Avoid when:** the preview would let the user act on half a surface.
- **State:** a draft that is never accepted until `done` validates.
- **Blackboard:** JSONL; the preview paints from the first `root` line with placeholders for missing children, and it is **inert**. Lab: `streaming` tests show monotone growth under any chunking.

---

## What decides between prose and a surface

There is no documented rule set from OpenAI (A1). From the specimens, a working heuristic for Blackboard. Propose a surface only when at least one holds:
1. the human will **adjust** something (an assumption, a weight, a filter);
2. the human will **compare** more than two things on more than two dimensions;
3. the answer has **structure** that prose would linearise badly (a graph, a timeline);
4. the object will be **revisited** in later turns.

Otherwise answer in prose. This is a hypothesis to test against human judgement in the 19-step evaluation set, not a finding.

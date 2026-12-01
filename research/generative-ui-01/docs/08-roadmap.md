# Phased implementation roadmap

Each phase ends with a decision the owner makes on evidence. No phase merges anything because it scored well.

## Phase 0 — Look at it (no new code; needs one approval)
- One approved, isolated browser run of the lab's `dist/` at 1440 and 1024, light and dark, using the existing sandbox runner.
- A human looks at the 17 specimens and the 4 same-facts families. Kill, keep or change each primitive.
- **Decision:** is the primitive-shaped catalogue visually at least as good as the studio's view-shaped one?

## Phase 1 — Measure with a model (needs live-inference approval, gates A1–A6)
- Record model replies for the frozen 19-step evaluation set under **two** contracts: the studio's (`<workspace>` + nested patch) and this lab's (JSONL ops). Same model and packet content; one small and one frontier model.
- Before running, unroll `Expr` to depth 3 in the provider schema for strict modes without recursion.
- Measure:
  - parse and validation rate, with the first-failing stage;
  - novelty and linkage (`eval/composition.ts`);
  - tokens and latency;
  - human fit ratings.
- The lab renders recorded replies offline: `step(host, {_tag:'Stream', text})`.
- **Decision:** which contract a model actually composes better with.

## Phase 2 — Bring composition into the studio, additively
- Add one studio leaf, `composition` (a validated `Surface`), next to the existing leaves. The studio keeps `applyPatch`, pins, history and `basis`.
- Move the renderer and validator into `pilot/foldkit-workbench/src/compose/`. Keep the host as plain data with a pure step function.
- Put semantic validation on the commit path (studio BACKLOG S1 — the lab validator already does graph, bindings and contract).
- Return **all** independent validation errors, not the first stage's.
- **Decision:** retire view-shaped leaves one by one as compositions replace them; keep `gantt`, `graph`, `field` as primitives.

## Phase 3 — Host-side diffing and streaming in the studio
- Accept whole surfaces from the model; the host diffs by id. Patches become an optimisation.
- Show the inert streaming preview in the pane, with placeholders.
- Reconcile human state per surface (name + kind), replacing the global `assumptions` and `cards` maps (fixes BACKLOG S6, id collision).

## Phase 4 — Actions and approvals
- An action registry with typed argument contracts checked against records.
- Host-chrome approvals for consequential actions, outside any pane, with the host's title for the effect.
- Every confirmed effect becomes an accepted-state record with provenance (the repo's accepted-state loop, PR #10).

## Phase 5 — Registered custom surfaces on a separate origin
- An artifact registry (content-hashed); artifacts are reviewed like code.
- A separate-origin sandbox proxy, MCP Apps style, with header CSP and a Connection Allowlist where available.
- Optionally accept MCP Apps `ui://` resources from external servers through the same proxy.

## Phase 6 — Interop, only on demand
- A2UI export of a surface plus a facts snapshot, when an external A2UI consumer exists.
- An AG-UI adapter for remote agents.

## Explicit non-goals for now
- Model-written code surfaces inline in compositions.
- A custom DSL wire format.
- Replacing Foldkit, or adopting CopilotKit or any React layer.

# How little would change the winner?

References #49 · research only · based on main 0e88297. Retire this branch after owner review. No production conversation or journal wiring.

## Reproduce

From research/engine-01 use Node 25, Rust 1.101 with wasm32-unknown-unknown, and Chromium via Playwright.

    npm ci --ignore-scripts
    npm test
    npm run build
    npm run preview
    # in another terminal, same folder
    node bench.mjs
    node review.mjs

At localhost:44801 choose Compare all, preview each reversal, discard one, adopt another and reload. Edit a weight and repeat. Change to 10 criteria and cancel ROOC. Scores show exact contributions before normalization. A local synthetic owner controls the journal. It is a rehearsal with localStorage and no cross-tab synchronization or authenticated permissions. The isolated HTML inspector uses an Effect service, not a production Effect UI port. Direct synchronous computation cannot be interrupted by clicking during a blocked main thread. Workers terminate on cancellation. A request generation invalidates stale answers.

## Acceptance

nearestReversal v1 requires a nonnegative safe revision, one to ten criteria with nonblank unique IDs, integer ratings a,b in 1–5 and w in 0–3. Output order follows sorted IDs. Display rounding never determines a winner. Zero and tied baselines, cancellation, limits, infeasibility and strict improvements are distinct. The guided fixture yields 80/60 and distance 2 with [0,1], [1,2], [2,3]. No ranking under zero weights. No missing-value coercion.

Local oracle, 100 generated cases, rejection checks, stale/repeated/unauthorized adoption, reload, worker cancellation and browser equivalence passed. A disposable mutation admitting ties failed. Both external TypeScript submissions initially rejected reordered input under the ambiguous sorted-ID instruction. Both passed after local canonical sorting. Astra provided engine.ts and kernel.rs, Opus provided the alternative opus.ts. Local changes corrected Rust baseline ties versus multiple optimal solutions. Only engine.ts participates in matched timings. Local code owns all wrappers, solver, tests and inspector. Rust mutable state is confined to a single worker instance.

## Evidence and recommendation

Target declared before measurement was warm p95 under 100 ms with worker timer delay below 50 ms. See timings.json for macOS arm64 M-series host, Chromium version, 3 and 10 criteria, no-win variants and ping overhead. Nine warm calls after one primer, median and nearest-rank p95 (maximum). Cold means new worker with browser caches possible, TS already loaded. Timer delay is a zero-timeout probe, not human input latency. Fresh workers in the UI trade reuse for simple cancellation.

10 criteria, reversible, median / p95 ms: direct TS 21.8 / 22.3, TS worker 18 / 19.5, Rust 7.5 / 7.7, ROOC plus exhaustive verification 334 / 345.9. Near-zero values are timer resolution. Wasm memory reported separately, no reliable whole-browser memory figure. rustc took 0.55 s and Vite about 0.15 s locally. Rust adds 592 kB raw / 134 kB gzip with debug metadata and a fixed 4 MiB result buffer. The worker JS was about 2.7 kB raw.

ROOC @specy/rooc 4.0.2 (MPL-2.0, https://github.com/Specy/rooc) ran in a Vite worker after correcting the fluent constraint calls. It minimizes bounded absolute differences, requires positive weight and at least one unit of reverse advantage. Verify its optimum against exact enumeration of all vectors including every distance tie. An infeasibility diagnostic also requires exact confirmation. This conservative trial does not accelerate tie enumeration. It adds 1.83 MB Wasm (692 kB gzip), ~108 kB JS and a Wasm build plugin. No editor code redistributed. Review MPL obligations before shipping.

**ADOPT CANDIDATE** for the TS worker only. It clears both thresholds without an extra compiler. Park ROOC and keep Rust experimental until larger real workloads warrant the distribution and maintenance costs. Owner decides. Remaining gaps include production host integration, real device traces and a separately bounded solver enumeration.

## Verification follow-up

The second run (verification.json) adds worker limits 0, 14 and 2^35, including incomplete searches that must withhold the minimum. The host now recomputes the nearest set before accepting a choice, rejects a fabricated witness and withholds preview on disagreement. The original timings remain the first measurement series. Both used nine warm repetitions. No solver result is trusted as an adoption command.

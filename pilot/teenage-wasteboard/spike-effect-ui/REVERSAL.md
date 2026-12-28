# How little would have to change?

Research on #49. Based on main 0e88297. Reuses the TypeScript enumerator from #51 at d1f00cd (two non-null assertions for this workspace’s stricter array indexing). No dependency on the other branch at runtime. No default scoring change. Discard this draft and its isolated branch after owner review if the added control is unhelpful.

## Try it

Install the two lockfiles per the workspace README. From this directory run `npm run check`, then `npm run dev`. In an empty conversation ask “Help me choose between the Old Mill and Harbour Hall based on price and noise.” Rate Old Mill 5 and 2, Harbour Hall 2 and 5. Give price weight 2, leave noise at 1. As in #49 the second criterion scores the *desirability* of noise conditions. Higher is always better.

Ask “What would change the result?” and choose **Find reversal** under Established. The offline rule points to the human-operated search. A dedicated Worker receives only an ordered list of assumption IDs, integer weights and rating pairs plus a journal position. The preview lists every equally close strict reversal. A tie or all-zero priority has no unique incumbent. Stop terminates the worker. A timeout, error or incomplete enumeration provides no proposal. A changed journal disables application, even for unrelated layout changes. A search ticket and interruption guard against late delivery after reset.

Choose **Apply price ×1 · noise ×2**. The host checks permission, revision, vector and exact reversal before recording the changed assumptions as ordinary human journal entries. The board’s own scoring and undo still operate per entry. No venue is selected on the person’s behalf. Reload to check recovery. Searching and discarding leave no journal entries.

## Evidence

Node 25.8, Apple silicon, Chromium 161.0.8219.4 headless. Existing check passed 101 tests before edits and 102 after. The new test checks missing data, all nearest vectors, cancellation, a cap, malformed vectors, stale and duplicate requests and replay. For the independent browser run use a disposable Playwright installation with Chromium and set PLAYWRIGHT_PATH to the absolute path of its playwright package. Run `node tests/reversal.browser.mjs` after the build. The script serves only the built application and an isolated benchmark reference through Playwright routing. It passed real rating and weight edits, a follow-up question, three proposals, discard, cancellation and stale rejection with artificially delayed worker loading, apply and reload.

The following measurements were made in the open application tab with an alternating order, ten trials per condition, a new worker per search and a direct import of the stripped kernel. Both checked every nonzero vector against the same dominated synthetic pair. A 1 ms interval counted main-thread callbacks during each operation. Times include Playwright request interception for worker startup and can vary substantially under load. The benchmark exercises the kernel and built worker within the tab, excluding UI dispatch and journal updates.

| Criteria | Vectors | Direct median / max ms | Worker median / max ms | Direct / worker callbacks |
| --- | ---: | ---: | ---: | ---: |
| 8 | 65,535 | 2.6 / 6.6 | 28.15 / 41.7 | 0 / 6–12 |
| 10 | 1,048,575 | 22.2 / 43.2 | 45 / 57.9 | 0 / 10–16 |

The open-session validator caps inputs at eight criteria. Ten is a stress workload only. Moving computation off-thread allowed the event loop to run while the request was outstanding, at a higher total latency. These samples do not establish a perceptible interaction benefit at eight. Keep the operation experimental. Retest with a warm worker and real interaction latency before adoption. Rust/Wasm remains independently reviewable in #51. The startup cost here and the current input ceiling provide little justification for bundling a second runtime.

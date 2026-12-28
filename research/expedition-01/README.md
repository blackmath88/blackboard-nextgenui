# Living figures and an ordered project

Disposable HTML reference studies based on Blackboard main 0e88297. No application imports or changes to the current Effect UI workspace. The separate review application assembles these static files. Only site/ belongs in a synthetic preview. Never deploy project.js or the test harness.

## Reproduce

Run `npm ci --ignore-scripts` here on Node 25.8.2, install Chromium with `npx playwright install chromium` if necessary. Run `npm test` for the local Durable Object, `node check.mjs` for living figures and `node benchmark.mjs` for drawing costs. Use `python3 -m http.server 43921 --bind 127.0.0.1 --directory site` and open /visualization/#report, /durable/ or /motion/. Back links require the integrated review build.

## What belongs to one authority?

The test sends real requests via Miniflare to a local workerd instance with SQLite-backed object storage. The Worker routes two synthetic project names. The object owns ordering within one project. It records a bounded event journal and reduces it to a snapshot on each read. One project avoids contention across unrelated rooms and keeps revocation in the same ordering domain. One workspace object would serialize unrelated projects. A shared instrument deserves its own object only when transport or exclusive ownership requires different timing. Keep large immutable artifacts in separate scoped storage referenced by revision.

A browser owns offline drafts, layout and the last observed revision. A new desired comparison is a proposal until a host accepts it. Reading again is sufficient to show the observed state here. A 409 preserves the server record. Reconcile locally before resubmission. A future WebSocket would need authorization on connect, update, revoke and reconnect. Automerge may help with parallel paragraph edits. It cannot supply identity, approve or reinstate access.

This is a stand-alone synthetic journal. In a Weavr3 project the existing host owns access, decisions, source pins and verification. Either route accepted events through that host or use a read-only projection, never let both logs independently accept the same action. A real host must bind authenticated principals. Lab headers are controlled by the harness and are forgeable. The public walkthrough is static. Revocation cannot erase previously seen data.

Tests cover two clients, disconnection by withholding requests, polling, stale write rejection, denied guest adoption, invalid weights, adoption, restart with the same local directory, one-of-two concurrent edits, project separation and revoked reads and writes. A reviewer filled the log and found revocation failed. One final slot is now reserved for the only guest's revocation. The demo stops accepting ordinary edits at 64. A real implementation still needs compaction and request deduplication. No cloud persistence, network outage, live physical device or production identity was tested.

## View contracts

The existing workspace catalogue and journal split capabilities from host authority. Here the versioned snapshot and pure calculations are independent of selection and representation. A stale base or invalid edit fails before changing state. Switching a view retains selection, current task, ratings, source references and edits. Undo creates another revision. Reset clears the whole study. Nothing writes to accepted history. Data and history provide a text equivalent with a local plain-text export. The map is schematic. Journey delay is a ten-minute illustration. Project progress is a deterministic simulation. These four studies do not read the surrounding conversation or survive a hard reload. A port would need the host's permitted projection, a specific revision and a typed request for each edit.

SVG permits element selection, labels and vector scaling without a layout dependency. HTML buttons and ranges mirror the chart actions. The benchmark redraws the same 30 rectangles 50 times per batch for 31 batches per renderer. It compares decoded screenshot channels and times JS submission, excluding completed paint, input latency and assistive technology. Canvas needs custom hit testing and a parallel semantic surface. Revisit it for dense plots. Neither technology alone provides reading order. Native SVG remains the simplest candidate at this scale. The source size excludes test dependencies.

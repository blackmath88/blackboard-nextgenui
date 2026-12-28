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

## What changes when a message arrives?

Open /motion/ or deep-link to #restart, #reconnect, #conflict or #withdrawal. These are finite, locally simulated state machines. Play, pause halfway through a message, drop it, recover, then step forward. Select a different input for a fresh sequence. In Conflict, a human must choose the merged value. The inspector and transcript separate the current state from possible later events.

Perplexity supplied the single-file motion study. Local review added navigation and addressed a WebKit resize loop, narrow-screen geometry and a premature claim that an in-flight update was stored. A solid node means active, outline means inactive, blue records durable state or transit, red marks failure. Geometry stays fixed within each scene. A full interactive laboratory and a static transcript work together here. For inline use, keep the stage with one current caption and a link to the laboratory. A compact embed remains a proposal.

Run `node motion-check.mjs` with Chromium, WebKit and Firefox installed via Playwright. Optional OTHER_BROWSERS points to a compatible Playwright package for WebKit and Firefox. Local observations used Chromium 161 (Playwright 1.66.1) and Firefox 155 / WebKit 26.6 (1.63.0). Each ran all four reduced-motion scenes, failure, recovery and before/after inspection at 360, 390, 768, 1024, 1280 and 1440 pixels. Normal playback tests include pausing a message and dropping a pending setting. No physical phone or screen reader tested.

## Project figures and final checks

The project inspector adds a timeline, dependency diagram, machine lanes and verification matrix. Perplexity supplied views.js. The local host owns the task fixture, current day, cross-selection, keyboard dispatch and focus restoration. Only the four fixed project tasks are accepted from this host. The SVG component expects valid rows and is not a validator or an authorization boundary. A separate resize correction schedules redraw only on changed widths.

Run `node project-check.mjs` with the same browser setup as motion. All three engines exercised a second diamond-shaped graph with markup-like labels, keyboard focus and status changes at three viewport widths. `node check.mjs` also checks the four chapters at six widths, exact tie, changed selection, export, undo and reset. The suite observed 24 view configurations. No claim that all are equally mature. Report contributions, priority map, claim trace, project dependencies, machine lanes and journey map warrant visual comparison. The chart set is synthetic. A real report would need timestamps, provenance links and independent validation of the narrative.

The first phone render showed label collisions on evidence and journey connectors, two overlaid scores for ties and a redundant no-score caption. The second pass introduced label clearance, one shared tie endpoint, a shorter phone figure and compact reading order. Final browser checks passed after the resize correction. See draw.json for 31 submission batches. In this run, median submission for 50 redraws was 1.8 ms SVG and 0.1 ms Canvas, zero differing channels in the final image. This is a tiny bar benchmark, not an application speed claim.

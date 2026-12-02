# Integration evidence index

Final product: bbd35b2, source tree5664117fdb1ba67108fd2f911f120bb24933c9da. Later5088096 changes verification helpers only. This evidence supports a verified studio candidate, not an all-green legacy or merge verdict. See ../../SESSION-015-INTEGRATION.md for exact counts and limitations.

- `final-studio-bbd35b2/`: completed dev/prod combined candidate, source manifest, outer log,108 units/build, acceptance/UX/journeys, screenshots and actual timestamped motion frames. Summary and outer exit must both pass. Production captures are complete; development reports and motion metadata retained.
- `before-f14/`: separately executed PR baseline screenshots with completed receipt; compares integrated UX against earlier PR design, not later upstream screenshots.
- `phone-split-finding-6602649/`: retained accessibility failure that final product repairs.
- `studio-9b06d73/`: earlier complete green run, superseded by broader phone split checks and evaluator units.
- `superseded-535/`: inner green, outer127; explicitly NOT a successful end-to-end run. Frozen wrapper repair follows. `superseded-mobile/` retains earlier test failure.
- `guard-history/`: initial raw-browser preconnect failure inside private namespace and repaired strict-proxy controls. No external target was involved.
- `legacy/summary.json` or `legacy/matrix.json`:32 raw paired cases; `coverage.json` maps all14 historical shell suites plus browser-all and portablev06; `executed-source-comparison.json` proves equality for2087 relevant files across16 pairs. UI changes are excluded because legacy cases do not execute them.
- `legacy/p2-diagnostic/`, `legacy/stale-repeat/`: separately labelled bounded diagnostic/repeat results; originals remain authoritative observations.
- `legacy/portable/`:8 completed runs, immutable source/outer receipts, nine fixture-helper controls each, exact test-only overlays and schema hashes. Complete export manifests match each pair. Git-content replacement is not Git-index verification. baselinev09 ownership refusal remains a failure.
- `review-receipts.json`: independent advisory source/visual assessments, not independent execution. `environment.json`: observed runtime and source identities. `pr18-remote.json`: observed remote revision/draft status.
- `SHA256.json`: artifact integrity manifest, excluding itself. Synthetic receipt tokens have no provider authority. No credentials or real user data were used.

Reproduction: inspect `pilot/foldkit-workbench/scripts/verify/README.md` and the committed `run-export.py` first. Use a fresh plain-file export of the pinned revision, immutable installed dependencies and approved Bubblewrap namespace mechanism under an external deadline. Never run a harness directly against a host URL, reuse an existing listener, weaken a refusal or infer success from printed PASS lines. Per-case source and outer receipts name exact revision/mode; portable orchestrators retained here document ordering, not authority to execute. Browser execution remains subject to approval.

Motion review sampled timestamped frames; no continuous-playback, Safari, real-device, screen-reader or live-generation claim. Upstream mobile-round assets elsewhere in the repository are imported evidence, not these executions.

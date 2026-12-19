# Mission 01B "The Disappearing Application" — RETIRED (aborted)

The operator retired this mission on 2026-12-19, part-way through, in favour of Mission 01C ("Make Blackboard come
alive"). Nothing here is claimed as finished.

## Landed in the app (kept, tested)
- Test files are now typechecked (`tsconfig.tests.json`, `@types/node`). This found missing `mode` props in three tests.
- The slot type escape is isolated in `src/workspace/slot.ts`: one typed helper, with the reason documented. A hidden
  cast in `derive.ts` was removed.
- Option recognition by part of a name (`mentionedOption` in the bridge). Measured late in a discovery journey, "the
  lending shelf" used to send 0 of 7 of that option's claims in the 6000-byte packet; it now sends 6 of 7, the same as
  the exact name (`tests/packet.test.ts`, `research/probes/packet.probe.ts`).
- Explicit context-omission line per turn: items sent, items left out by the size limit, items left out by you.

## Parked here, not wired in, not built by `check`
- `eval-r2/`: post-freeze change requests from an independent evaluator subagent, with acceptance tests (CR1 ties
  and "not scored", CR2 slider value text + leader announcer, CR3 embedded-only override policy). Red on the frozen
  variants (100 pass / 165 fail as designed). **No implementations were made**, so there are no results.
- `meeting/`: a meeting-record contract, fixture and review module from a subagent that was stopped mid-work. Its
  tests do not typecheck. Integration with Trustcript was not attempted.

## Not started
Module Workshop, Decision Studio, embedding, the new scale demo, mid-session revocation, concurrent-write tests,
undo, the accessibility scan, and the visual review.

## Model availability (checked)
No local model was reachable: Ollama was not installed or running on this Mac (127.0.0.1:11434 refused), and the
documented tailnet host `nebuchadnezzar` (Morrow) was not on the tailnet.

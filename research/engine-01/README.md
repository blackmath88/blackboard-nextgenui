# Can the decision travel as an image?

References #50 · independent main 0e88297 branch. No changes to the board or journal. Retire after owner review.

From research/engine-01 run npm ci --ignore-scripts, then uv run --no-project --with fonttools --with brotli python font.py to unpack the local Inter regular face from @fontsource/inter 6.0.1. Run npm run build and npm run preview. Visit localhost:44805, switch size and toggle tie. In another terminal run npm test (Node 25, Playwright Chromium installed).

Sonnet supplied export.mjs. Local work aligned font weights, embedded the face at raster time, supplied the Wasm path, review surface, negative probes and decoded comparisons. Input is a typed preview with matching revision and current revision, never an arbitrary SVG. Fixed dimensions, printable ASCII only, escaped labels, no external resources or writes. The stored SVG refers to Inter. The harness provides the same local font bytes for both engines. Do not ship a repackaged font without its licence. Text files retain untruncated names. Width fitting is conservative and heuristic.

## Evidence

On macOS arm64 Chromium 161, six repeated renders per mode were pixel-identical within each engine. Between engines 9,420 of 432,000 normal pixels differed, primarily around glyphs. Inspect samples/compact-native.png and compact-resvg.png, the diff, and corresponding text. Reviewed 80/60, weights 2/1, revision 19. Tested ties, XML metacharacters, long W/M strings against an eight-pixel margin, unsupported emoji rejection, invalid dimensions, all-zero weights, stale revision and nonfinite input.

Normal median warm duration 4.75 ms native vs 5.05 ms resvg. Timings include native decode and readback versus resvg construction through pixel copy, excluding PNG encoding. Wasm init 137 ms, binary 2,478,606 bytes. See samples/*.json. No browser-native bindings or upload. No cross-browser claim.

**PARK** @resvg/resvg-wasm 2.6.2 (MPL-2.0, https://github.com/thx/resvg-js). Prefer browser rasterization for local sharing. Reopen for a proven cross-runtime consistency requirement with a wider glyph corpus. Owner decides.

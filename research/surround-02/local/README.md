# Optional on-device answer check

Run this study only on a Mac with Apple Foundation Models already available. No models are installed. Use Node 25, the existing Wasteboard Vite runtime and the macOS Swift toolchain. From this directory, after installing the pilot's locked dependencies:

```sh
out=$(mktemp -d)
swiftc -parse-as-library Answer.swift -o "$out/answer"
BOARD_ANSWER="$out/answer" ../../../pilot/teenage-wasteboard/node_modules/.bin/vite --config vite.config.mjs
```

Open http://127.0.0.1:43863/?local=1 on that Mac. Without the query the same page runs the scripted study. Stop Vite with Ctrl-C when finished. Do not publish the dev port or proxy it to another origin. The browser origin check is not authentication against other local processes.

In a separate terminal, run `node check.mjs` here for offline negative cases. `node check.mjs --live` also sends two synthetic turns. With Playwright and Chromium installed, `node journey.mjs` drives the visible application, sends five questions and checks the actual winner, three follow-ups that depend on earlier turns, and the input received. Optionally set PLAYWRIGHT_PATH to an installed playwright package directory and SHOTS to an existing output folder.

## Observed on a Mac mini

An explicit question asking for the winner returned Old Mill. After changing Price to 1 and Quiet to 2 and pressing Apply, the same question returned Harbour Hall. The board supplied the computed leader each time. This demonstrates grounding in the updated comparison, not independent model arithmetic. A separate question asking for scores elicited only the winning side's score. Check numbers against the table. Output wording can change.

Only one inference runs at a time. Each request uses a fresh session and sends exactly what the page lists under “What this Mac receives”: the question, the board projection and at most six earlier turns of the same chat, up to 2,400 characters. The host rejects any other field. There is no remote fallback or authority to invoke actions. Rebuild the helper after updating this branch. An older binary ignores the earlier turns. A local timeout or disconnect kills the helper. In our runs “that one”, “the previous option” and “why did we change our mind?” resolved correctly. “What changed since we decided?” still repeated an earlier answer. Model availability and output depend on the Mac. The system API identifies the model family, not a pinned revision. Use synthetic questions only. Clearing a survey cannot revoke information someone already saw.

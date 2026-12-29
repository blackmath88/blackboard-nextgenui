# Optional on-device answer check

Run this study only on a Mac with Apple Foundation Models already available. No models are installed. Use Node 25, the existing Wasteboard Vite runtime and the macOS Swift toolchain. From this directory, after installing the pilot's locked dependencies:

```sh
out=$(mktemp -d)
swiftc -parse-as-library Answer.swift -o "$out/answer"
BOARD_ANSWER="$out/answer" ../../../pilot/teenage-wasteboard/node_modules/.bin/vite --config vite.config.mjs
```

Open http://127.0.0.1:43863/?local=1 on that Mac. Without the query the same page runs the scripted study. Stop Vite with Ctrl-C when finished. Do not publish the dev port or proxy it to another origin. The browser origin check is not authentication against other local processes.

In a separate terminal, run `node check.mjs` here for offline negative cases. `node check.mjs --live` also sends two synthetic turns. With Playwright and Chromium installed, `node journey.mjs` drives the visible application, sends two questions and checks the actual winner in both responses and the context received. Optionally set PLAYWRIGHT_PATH to an installed playwright package directory and SHOTS to an existing output folder.

## Observed on a Mac mini

An explicit question asking for the winner returned Old Mill. After changing Price to 1 and Quiet to 2 and pressing Apply, the same question returned Harbour Hall. The browser captured only two submissions across both turns and reload. The board supplied the computed leader each time. This demonstrates grounding in the updated comparison, not independent model arithmetic. A separate question asking for scores elicited only the winning side's score. Check numbers against the table. Output wording can change.

Only one inference runs at a time. Each request uses a fresh session and sends the question and the board projection shown by the study to the default system language model. There is no transcript replay, remote fallback or authority to invoke actions. A local timeout or disconnect kills the helper. Model availability and output depend on the Mac. The system API identifies the model family, not a pinned revision. Use synthetic questions only. Clearing a survey cannot revoke information someone already saw.

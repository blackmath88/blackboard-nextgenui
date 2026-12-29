# Blackboard with an on-device model

From this directory on a Mac where Apple Intelligence and Swift Foundation Models are available, run `node server.mjs` and open http://127.0.0.1:43864/. Tested with Node 25 and Swift 6.3. The first start compiles the Swift adapter in a private temporary directory. Ctrl+C stops the server. Opening the HTML directly cannot run the model.

[Desktop conversation](local1440.png) · [Phone instrument](local390.png)

## Where the words go

The browser saves the workspace in localStorage for this origin. New clears this study's current conversation and board. Each send posts the message, the six most recent messages (350 characters each), and the current instrument's data and calculated headline to a loopback-only Node server. It makes one fresh Apple SystemLanguageModel.default call via standard input, adapted from the Surround 02 local adapter at ed6d483. No account, external provider, browser key, analytics, prompt file or server transcript is needed. Other local programs are inside the trust boundary. Do not expose the port.

Apple generates structured data under a runtime schema. The browser checks the exact fields, instrument allowlist, lengths and types before use. It creates its own identifiers and discards names and criteria absent from the message. Numeric and date parsing happens after instrument selection. Compare can preserve earlier options when priorities change. For missing inputs the board can ask a clarification instead of displaying an unsupported suggestion. Only the Accept button records a decision or evidence. Invalid responses, busy or unavailable models and timeouts show an error. No keyword router or cloud retry runs.

## Limits

- The model can choose the wrong tool, repeat the question or give a wrong answer. Treat model replies as unverified suggestions. Names are matched literally and multi-turn extraction is incomplete.
- The editable baselines and neutral scores are assumed. The old example datasets remain calculation fixtures. Blank evidence has no sources. A computed result is conditional on the board inputs.
- Time handles calendar days and explicit ISO deadlines. It cannot schedule by the hour. Uncertainty models an independent sum, not cash flow over several months. Space is a sketch, not a packing solver.
- A different suggestion may replace the current instrument's inputs. Undo restores the earlier board. Closed instruments stay on the shelf. Pinned ones remain available as tabs.
- Long contexts can exceed the local model limit. Changing the board mid-request discards the stale result. The app does not perform external research or verify facts.

## Checks

Run `node test.js` for deterministic calculations, model output rejection, quoted labels and default state checks. With the server running, `node live.mjs` sends the 17 questions in questions.txt and prints raw model proposals. The first three form a conversation. Others start independently. The browser applies additional clarification and display checks. Replies can vary by OS and model version.

[Review the 17 live results and limitations](RESULTS.md).

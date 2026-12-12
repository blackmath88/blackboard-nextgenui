# Teenage Wasteboard · Integration checkpoint

[Milestone](README.md) · [T3 assignments](T3.md) · [Tracker](https://github.com/blackmath88/blackboard-nextgenui/issues/27)

## Run

Use Node 24 from this directory. Run `npm ci --ignore-scripts`, then `npm run check` and `npm run dev`. Open http://127.0.0.1:4341/. Select the suggested questions in order. Use fictional input only. The transcript, snapshots, changes and board persist in this browser's local storage. Start over clears this demo's state. Drafts and pending replies are temporary.

For the optional offline browser suite, use a Python environment with Playwright and Chromium installed. After building, run `python tests/browser.py`. Set `CHROMIUM` to a local Chromium executable if needed. The suite serves the built files through an offline route and rejects external requests.

## What works

- Native Foldkit views for summary, comparison, evidence, timeline, decision map and tasks. Vite takes CSS only from the immutable HTML. Inline previews become references when the revision lands. Use the instrument title to expand or collapse, the question mark for rationale and the turn number to return to the conversation.
- Follow the five-turn script. Weight TEACH at 3, select Lumen, inspect the disputed claim, drag the pilot four weeks and accept parallel training. Move the sandbox task to Done. Pick Harbor on the compact strip, reload and check that the completed task still belongs to Lumen. Numbered snapshots show the board at each answer, before subsequent edits.
- The pure update handles typed messages. Foldkit commands perform storage, navigation and delayed completion. The fixture uses the request assembled at send time. Sharing off removes the board and chips. Turns requiring context then stop before submission. Changes remain local until the next accepted turn.
- Six Node tests cover ranking, withholding, stale replies, dates, task identity and invalid data. The offline Chromium suite exercises all five turns at 1440 × 900, including cancel, reopening, proposal undo, pointer and keyboard movement, preview and reload. It checks final horizontal fit at 1920, 1440, 1280 and 390 px with reduced motion. This is a layout smoke test. Full visual and accessibility review remains open.

## Still open

- A · Match the reference's lift trajectory, sound, dot display, linked highlighting, precise spacing and compact transitions. The current entrance is a CSS approximation. The decision map is a simple branching layout. Below 1300 px the board wraps below chat. Review phone navigation and focus across all stages.
- B · Answers use the step number and local state. Arbitrary questions advance the same script. There is no streaming inference, model request or live endpoint. Add the mock transport and validate responses before integration. Keep the provider independent from the UI. The current request includes the full board when enabled. Individual context removal needs a real redaction policy before service use.
- Coordinator · Wire the transport, previews and approval boundary. Preserve accepted schedule and decision identity separately when adopting a new scenario. Today preview changes derived dates while tasks keep their original platform. Cover updates without a new instrument and an unfamiliar domain. Check visual parity and independent review before closing #27. Alchemy remains optional. No infrastructure is provisioned.

No T3 worker state is inferred from the presence of these branches. Record verified starts and results separately.

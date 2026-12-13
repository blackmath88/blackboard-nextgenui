# RUN-LOG · NIGHT-02

Builder: Claude Opus 5.5 (main thread + subagents). Judge: Codex (`codex exec -s read-only`).
Clock: START 11:59 CET (2026-12-13). Building stops 15:29. Wrap-up done by 15:49.

## Setup · `date` Sun Dec 13 11:59:23 CET 2026

- Branch `teenage-wasteboard/night-02` @ faceeac (brief commit), tracking origin.
- `npm ci --ignore-scripts`: ok.
- `npm run check`: tsc ok, `node --test` 127/127 pass, vite build ok.
- `npx vite build`: ok.
- `python tests/browser.py`: Python Playwright was missing. Created a venv in the session scratch dir (outside the repo) and ran `pip install playwright` (1.66.0) plus `playwright install chromium-headless-shell` (browser cache in ~/Library/Caches, outside the repo). Result: `Browser walkthrough OK · 0 page errors` (turns 1–5, widths 1920/1440/1280/390, reduced motion, second domain).
- Live access: **no live key**.
  - Decision: per §1, build everything, run evals against the mock and recorded fixtures only, and mark all live results **not run**.
  - The Mistral adapter is tested against a fake local HTTP server only.
- `OPENAI_COMPAT_URL: NONE`, so openai-compat is tested against a fake local server only.
- Codex: `codex-cli 0.174.0-alpha.17` available.

## Decisions
- D1 (setup): no key → offline only; live columns in the eval table read "not run".

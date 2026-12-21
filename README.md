# blackboard-nextgenui

**[Product vision](VISION.md) · [Current implementation brief](DYNAMIC-WORKSPACE.md) · [Effect UI workspace PR](https://github.com/blackmath88/blackboard-nextgenui/pull/35)**

Start with a conversation. Let the right instrument appear when it becomes useful. Move a control and ask “Why did that change?” The answer should reflect the edit. Close the instrument and keep the decision. This two-way interaction is the product goal. Guided replay is one test of it.

## Origins

Four explainers and one build plan from a single human–AI design conversation about interfaces for language models: Miro ([blackmath88](https://github.com/blackmath88)) with Claude.

Chat became the default interface for working with language models. It is good for curiosity and bad for ongoing work. This collection asks who decides an interface's form, where its state lives, and who holds authority over it. Each piece answers one question and hands the next one on.

[The comparison that scrolled away](GENESIS.md) · How the early experiments led to Teenage Wasteboard.

Start with **`index.html`**, the overview.

**[Editorial Instrument Design System](design-system/README.md)** (`design-system/index.html`) is the unified visual token, catalogue, and perceptual/stability validator system on `main`. **[Blackboard Surround · 16](research/surround-16/README.md)** is the immutable interaction reference (original standalone HTML, design notes, morphology atlas, and Foldkit assessment).

`pilot/foldkit-workbench/` is the runnable Studio on `main`, while **[Teenage Wasteboard](pilot/teenage-wasteboard/README.md)** on Effect UI is the active product direction ([PR #35](https://github.com/blackmath88/blackboard-nextgenui/pull/35)–#40; earlier Foldkit workstreams in [T3.md](pilot/teenage-wasteboard/T3.md) · [#27](https://github.com/blackmath88/blackboard-nextgenui/issues/27)).

## Folder map

```
index.html                       overview page (English)
assets/                          overview stylesheet and icon
design-system/                   unified Editorial Instrument tokens, 37-primitive catalogue, perceptual linter & static showcase
explainers/
  01-blackboard/                 Hearsay-II rebuilt: how does an LLM listen? (German)
  02-morph/                      can the UI reshape itself? (German)
  03-rolle-und-kodex/            answer-shaped vs workspace-shaped UI (German)
  04-growing-workbench/          grow panes by consent (English)
pilot/
  cli-pilot-v1/                  concept and build plan for the first real build
  app/                           the build (local Node server, tagged iterations v0.3–v0.13)
  foldkit-workbench/             runnable Foldkit workbench + Blackboard studio (studio.html) on main
  teenage-wasteboard/            Teenage Wasteboard brief, reviews & historical Foldkit milestone (active Effect UI direction in PR #35–#40)
research/
  generative-ui-01/              generative UI research lab (compositions, validator, gallery)
  surround-16/                   immutable Surround 16 HTML reference, design notes, morphology atlas & engine audit
docs/                            handoff, assessments, vision, build session records
notes/
  summaries/
    generative-ui-shared-state-summary.json   the conversation's session summary
```

Each explainer keeps its own `README.md` with its acts, structure and sources. The explainers and the plan are kept as they were delivered. The only change to the explainers is a small "← Overview" link at the top of each page.

The pilot build lives in `pilot/app/` and grows in tagged iterations (`pilot-v0.3` to `pilot-v0.13`; see `pilot/app/CHANGELOG.md` and `pilot/app/REPORT.md`). Run any of them with `cd pilot/app && npm run demo -- v0.N`, or a tag with `bash pilot/app/scripts/try.sh pilot-v0.N`.

## Run it (for a real work case)

`main` is the single source of truth. Everything is runnable from a fresh clone:

```sh
# Editorial Instrument design system & unified catalogue (zero dependencies)
cd design-system && npm run check                     # tokens + catalogue + perceptual/stability validator tests
npm run dev                                           # static showcase at http://127.0.0.1:4345/

# Pilot app: local Node server with board + accepted records
cd pilot/app && npm ci && npm start          # npm run verify = all version checks

# Foldkit workbench + studio (runnable Studio on main)
cd pilot/foldkit-workbench && npm ci && npm run dev   # http://127.0.0.1:4320, studio at /studio.html
npm run check                                         # typecheck + tests + build

# Generative UI lab
cd research/generative-ui-01/lab && npm ci && npm run check
```

Older experiment branches were archived as `archive/<branch-name>` tags on 2026-12-02 (for example `git checkout archive/codex/studio-ux-polish-01`). New work: branch from `main`, merge back.

## How to open the explainers

- Double-click `index.html`. Everything works from `file://`: no build, no server, no dependencies. The pages load Google Fonts if they are online and fall back to system fonts if not.
- Or serve the folder, for example `python3 -m http.server` in the repo root, then open <http://localhost:8000/>.

## GitHub Pages

Settings → Pages → Deploy from a branch → `main`, folder `/ (root)`. The overview is served at the site root and the explainers at `explainers/<name>/`.

## Authorship

Written with AI (Claude, Anthropic) in conversation with Miro, and reviewed by a human. The explainers simulate model behaviour deterministically and say so.

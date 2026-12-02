# Integration 02 evidence

Baseline only at this checkpoint. No final integration result is claimed.

`baseline/studio-source.json` pins tested revision `cc638f067d8cf19887484b8ce7d57818137ad9e1` and every exported file hash. `baseline/studio-outer.json` records exit 0; `baseline/studio/summary.json` records guard, check, production harness and server-stop outcomes. The supervisor was observed inactive/dead with MainPID 0 and ExecMainStatus 0. The legacy supervisor completed with MainPID 0 and exit 1, correctly reflecting test failures.

- Studio: 108 unit tests, typecheck/build, 71 acceptance, 93 UX and 152 journey checks pass. Axe failures fail the harness; the run uses synthetic state and the reviewed private-network namespace.
- Legacy v0.5: passes in this fresh run. Earlier SSE failures remain historical evidence; the source reviewer found a stale-readiness race, not a reliably green harness.
- Legacy v0.12 portable: 95 pass lines, failed 820px closed-drawer assertion plus aggregate browser verdict. The portable fixture overlay is recorded in its summary; it is not a claim about Git-index semantics.
- Legacy v0.13: 65 pass lines, seven failed browser assertions plus aggregate browser verdict. Collapse/drawer failures and chat-switch/task/reload failures are preserved verbatim.
- Each legacy runtime case passed its mandatory fresh ownership and browser negative controls before product checks; no final fatal sentinel or browser skip. The logs and final summaries are under `baseline/legacy/<case>/`.

## Baseline screenshots

These are newly rendered from the baseline commit in the isolated production run, not final integration images.

![Desktop comparison selection](baseline/screenshots/desktop-1440-05-selection.png)
![Desktop budget](baseline/screenshots/1440-light-2-budget-board.jpg)
![Phone budget](baseline/screenshots/390-light-2-budget-board.jpg)

Additional dark, tablet navigation and phone-loop captures are in `baseline/screenshots/`. Raw complete screenshot matrices remain at the receipt's `/tmp` evidence path. Reports and selected images are retained in Git; source/outer receipts distinguish source revision from subsequent documentation edits. No live model inference was run.

# Blackboard field studies

References #44 and #49. Based on main 0e88297. Disposable HTML research for owner review. The question is whether a useful visual instrument can grow out of a conversation, change the next reply and leave the accepted work recoverable.

## Review in five minutes

1. Open **Living document**. Lower Price to 1, raise Quiet to 2 and ask why. Preview a reversal and discard it. Select a square in the second figure and observe the text above.
2. Accept a winner. In **Project room**, switch to Production. Add a private note, then inspect the reply context under Architecture. Reload and check the decision.
3. Compare **Beside**, **Surround**, **Inline** and **Canvas** on the same draft. Switch language, then inspect the independent language studies on fresh values. Withhold the draft in the empty conversation and ask about the venues.
4. Change the journey time and inspect the excluded alternatives. Use Review on any study to keep local reactions. Evaluation exports only the reactions.

## Reproduce

Node 25.8 was used. The static site needs no dependencies. Run these commands from this directory. The browser harness uses a disposable Playwright installation. Set PLAYWRIGHT_PATH to its absolute package path if it isn't already resolvable. Set AXE_PATH to the corresponding axe-core package for automated checks.

```sh
node --test test.mjs assembly.test.mjs
node browser.mjs
node accessibility.mjs neutral editorial instruments
node languages.mjs neutral editorial instruments
printf '%s\n' '{"question":"What would change the winner?","revision":8,"comparison":[2,1,5,2,2,5]}' | node local.mjs
python3 -m http.server 41792 --bind 127.0.0.1 --directory site
```

Open [the review](http://127.0.0.1:41792/#start). The six shared layouts, scenarios and preference study run from this checkout. The independent visualization, motion and durable links require the companion branch `research/blackboard-expedition-01-figures`. Assemble the two sets of static assets using a fresh destination. The laboratory links will not resolve on a standalone server until the companion artifacts are present. Stop the first server before reusing its port.

```sh
node assemble.mjs /path/to/figures/research/expedition-01/site /path/to/new-review
python3 -m http.server 41792 --bind 127.0.0.1 --directory /path/to/new-review
```

Assembly copies only the seven study files and seven companion files listed in assemble.mjs. Missing or linked assets abort staging. Run the automated test with disposable fixtures before trying the complete build. The activity of copying files does not validate their contents. Inspect companion sources before publishing.

The CLI positional array is Price weight, Quiet weight, Old Mill price and quiet ratings, then Harbour Hall price and quiet ratings. Omit the array to withhold context. Replies are synthetic and stateless. The site stores draft, accepted decisions, notes, threads and review feedback in browser local storage. Use invented content. Anyone with access to the browser can inspect or modify it. There is no login, hosted project or live assistant.

See [design and integration](DESIGN.md) and [verification](CHECKS.md). Keep the established application intact. Owner review should choose the first composition to port. Retire the branch and isolated preview after preserving any desired feedback and approved references. No adoption, deployment to production, or changes to existing previews are implied.

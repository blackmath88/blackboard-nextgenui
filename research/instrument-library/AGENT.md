# Next session · Instrument Studio 03

Continue the Instrument Studio PR in blackmath88/blackboard-nextgenui (#42, branch codex/instrument-studio-01). Check its head, main and related PRs first. Read AGENTS.md, VISION.md, this folder's README (especially *Effect UI mapping* and *Triage*) and PLAN.md phase 03.

Triage the pasted review notes first, by reference. Reproduce each one from its link and snapshot. Record accepted or deferred with a reason in the PR. Then start phase 03 with Basic Tasks as a native Effect UI module. Reuse effect/ui/kit controls (Select, Checkbox, SortableGroup) with the basics.css anatomy from effect-ui PR #2. Project host state into controlled props. Emit RequestedMove and let the host check the mandate and journal the transition. Keep gestures and focus local. Reuse the HTML fixture IDs (venue-*, task-*, turn-*) and the transitions that check.cjs asserts. Do not port studio.js's h/patch layer. Compare HTML and native side by side with identical data.

Keep public/ runnable without a build. Leave public/01.html, the pilot and the reference studies untouched. Run check.cjs. Inspect 390 and 1440 px. Use only the intended authenticated account for a named Worker preview, publish only public/ and verify the URL. No merge or production deployment.

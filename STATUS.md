# Status: product work is paused

**Since 30 December 2026, by the owner.** Reason: several builds and visual directions ran in parallel. The owner picks one look first. Building continues after that.

## Until the owner lifts the pause

- Don't build, launch paid runs, merge, or start another visual direction.
- Don't continue any branch below, even if its own documents say "next".
- Allowed when asked: answer questions, read code, push existing local work to its own branch so it isn't lost.
- Only the owner lifts the pause. Whoever acts on that decision updates this file first.

## The open decision

Which look? One invented trip, five moments, three looks, working controls: [research/looks-01/index.html](research/looks-01/index.html). Open it in a browser. "Mein Urteil" copies the answer as text.

| Look | Taken from |
|---|---|
| A Surround | [Surround 16](research/surround-16/16-blackboard-surround.html) with instruments in the style of Mission 06 (in PR #67) |
| B Baukasten | "Project around the chat", `around-the-chat/pages/08-project.html` in the private repo `foldkit-teenage-wasteland` |
| C Ruhig | A lighter take on `prototypes/17-hermes-surround.html` in the same repo, plus the "Neutral" style from the vision |

**No verdict yet.** Mixing is allowed, for example B's page with A's instruments. PR #67 describes only A as binding and doesn't mention B, so it is **not settled** either.

![The three looks, A to C from top to bottom](research/looks-01/looks.jpg)

## Where everything is

Nothing below is merged. `main` is still the last accepted app.

| Line | Branch, PR | State |
|---|---|---|
| Vision | `docs/one-vision`, #61 | Draft. Included in the Build line and in #67 |
| Behaviour, the "Build line" | `build/surround` #62 → `build/1a` #64 → `build/1b` #65 → `build/2` → `build/3` | Stacked, `build/3` (`463f9a5`) contains all of them. Build 1 **failed** its acceptance test: 10 of 12 hidden conversations, 11 needed. Builds 2 and 3 are not accepted |
| Look, "One Blackboard" | `build/one-blackboard`, #66 (`3a92739`) | First slice in look A. Starts from `main`, **without** the Build line. Both change nine of the same source files |
| Visual rules | `docs/visual-direction`, #67 | Draft, waits for the look decision |
| Ten instruments | `research/instruments-01`, #63 | Look rejected. Only its on-device model connection is worth reusing |
| Older studies | #48, #54, #55, #57 to #60 | #60 is included in the Build line. The rest is reference |

**Only on the owner's build machine, as reported on 29 December and not checked here:** a partial Build 4, and the evaluation sets A to D (92 curated cases). Set D is hidden from builders. Never commit it here, this repository is public.

## Known faults in Build 1

1. Days and weeks get mixed up in one remaining case.
2. An earlier decision gets lost.

## Goal, unchanged

One Copenhagen trip works from the first question to the next morning, in one conversation: compare places, change a weight by hand, ask why, plan in days, let the tool leave when it isn't needed, come back tomorrow and find everything. Details: `VISION.md` in #61 and `docs/ROADMAP.md` on `build/3`.

## Proposed next steps, not approved

1. The owner chooses the look. One final prototype becomes the only visual reference, and #67 is changed to match.
2. Fix the two faults on `build/1b` and retest with cases the builder hasn't seen.
3. Bring the chosen look onto the Build line piece by piece. Reuse from #66 what fits, then close it.
4. Continue with Builds 4 and 5.

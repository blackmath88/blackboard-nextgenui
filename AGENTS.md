# Agent notes · blackboard-nextgenui

Programme context: read https://github.com/blackmath88/grimoire-effect-foldkit-alchemy/blob/main/AGENT-BRIEF.md first.

Role in the programme: interface research — human–AI interface explainers, the Surround 16 reference and the Teenage Wasteboard pilot.

## Product direction for every Blackboard and Wasteboard change

Before planning, coding or reviewing, read [VISION.md](VISION.md) for the intended experience and [BLACKBOARD.md](BLACKBOARD.md) for the implementation, research and open questions. Check the relevant source, tests and active PRs before assuming a feature exists or starting a parallel implementation.

The conversation stays central. Instruments appear, change and recede with the task. A manual edit must inform the next answer. Accepted work outlives its panel.

The [Effect UI workspace](pilot/teenage-wasteboard/spike-effect-ui/README.md) is the current application. Use [Prototype 16 · Surround](research/surround-16/16-blackboard-surround.html) as the experience north star. Before proposing a new layout, review the [spatial contract](VISION.md#spatial-contract). For interface changes, show how the chat keeps its place as a visual moves from a turn into the workspace and back. NIGHT-02 informs the Instruments style. Report guided replay, synthetic provider tests and actual model evidence separately.

## Leave the next agent an accurate starting point

- In the handoff, identify the existing behaviour you built on, what changed for the person using Blackboard, what you checked and what remains unproven.
- When a change alters capabilities, evidence or the current application path, update [BLACKBOARD.md](BLACKBOARD.md) and the relevant run instructions in the same PR. Link to the supporting code, test or finding. Keep proposals labelled until accepted.
- Change [VISION.md](VISION.md) when product direction changes. Keep individual mission steps in their own briefs.

## Branch lifecycle

- Start ordinary missions from current `main`, the canonical accepted implementation.
- Use one short-lived, descriptively named branch per mission. Declare the base dependency and retirement plan in every stacked PR.
- Put historical visual studies in the repository's research or reference directories. Use tags for meaningful preserved milestones when appropriate.
- Report remaining branches, worktrees and PR dispositions at the end of each mission. Confirm preservation and ownership before retiring a ref. Protect active work and other agents' checkouts.

[DYNAMIC-WORKSPACE.md](DYNAMIC-WORKSPACE.md) is a historical brief. Use the current [README](README.md) to find the application, acceptance evidence and research.

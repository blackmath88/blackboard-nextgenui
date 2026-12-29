# Agent notes · blackboard-nextgenui

Programme context: read https://github.com/blackmath88/grimoire-effect-foldkit-alchemy/blob/main/AGENT-BRIEF.md first.

Role in the programme: interface research — human–AI interface explainers, the Surround 16 reference and the Teenage Wasteboard pilot.


## Product direction for every Blackboard and Wasteboard change

Read [VISION.md](VISION.md) before designing, coding or reviewing. It says what Blackboard is, and what is Now, Later or Hypothesis. If documents disagree, VISION.md wins. Agents may propose changes to it, but only the owner approves them.

The [Effect UI workspace](pilot/teenage-wasteboard/spike-effect-ui/README.md) is the current application. [docs/ROADMAP.md](docs/ROADMAP.md) is the current build plan: what to build, in which order, who does what and when to stop.

## Drift check

Every PR that changes the product answers:

1. Which Now item does this serve?
2. Does the conversation stay in the centre?
3. Does the next answer know what the person changed by hand?
4. Does accepted work survive when the figure closes?
5. What was deliberately left out?

If a change serves no Now item, stop and ask the owner. The [PR template](.github/pull_request_template.md) carries the same questions.

## Branch lifecycle

- Start ordinary missions from current `main`, the canonical accepted implementation.
- Use one short-lived, descriptively named branch per mission. Declare the base dependency and retirement plan in every stacked PR.
- Put historical visual studies in the repository's research or reference directories. Use tags for meaningful preserved milestones when appropriate.
- Report remaining branches, worktrees and PR dispositions at the end of each mission. Confirm preservation and ownership before retiring a ref. Protect active work and other agents' checkouts.

[DYNAMIC-WORKSPACE.md](DYNAMIC-WORKSPACE.md) is a historical brief. Use the current [README](README.md) to find the application, acceptance evidence and research.

# Local br-ai-nstorm room (Level 2)

A local room for this repository's five problem spaces, so you can relate, dispute and curate the imported units. It runs from a br-ai-nstorm v0.4 checkout next to this repo, on your machine only. Nothing here is deployed, and no model is called.

## Where things are

| What | Where |
|---|---|
| br-ai-nstorm checkout | `/Users/achim/dev/gitclone/br-ai-nstorm` (v0.4.0, unchanged) |
| Room data (event log) | `/Users/achim/dev/gitclone/br-ai-nstorm-rooms/blackboard-nextgenui.json`, outside both repos |
| Room API | http://localhost:8797/api (health: http://localhost:8797/health) |
| Room UI | http://localhost:5183/ |

Ports 8797 and 5183 are used because 8787 and 5173 (br-ai-nstorm's defaults) may be taken by other dev servers.

## Start the room

Two terminals, both in the br-ai-nstorm checkout:

```sh
cd /Users/achim/dev/gitclone/br-ai-nstorm
env -u OPENAI_API_KEY -u OPENAI_MODEL -u BRAINSTORM_DEFAULT_ORCHESTRATION PORT=8797 \
  BRAINSTORM_DATA_FILE=/Users/achim/dev/gitclone/br-ai-nstorm-rooms/blackboard-nextgenui.json \
  npx tsx server/http/server.ts
```

```sh
cd /Users/achim/dev/gitclone/br-ai-nstorm
BRAINSTORM_API=http://localhost:8797 npx vite --port 5183 --strictPort
```

`env -u OPENAI_API_KEY` keeps the server's AI curator off, so nothing spends money, and unsetting `BRAINSTORM_DEFAULT_ORCHESTRATION` keeps a curation default in your shell from applying to the imported spaces. `/health` should say `"aiCurator": false`. Open the UI and pick a participant under "Acting as".

## Token handling

The room uses br-ai-nstorm's prototype sign-in: `POST /api/auth/session {participantId}` returns a bearer token for that participant. The token lives only in your shell's environment for the session and is never written to a file. Get a fresh one whenever the server restarts:

```sh
export BRAINSTORM_TOKEN=$(curl -s -XPOST localhost:8797/api/auth/session \
  -H 'content-type: application/json' -d '{"participantId":"person:achim"}' \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>process.stdout.write(JSON.parse(s).token))')
```

`GET /api/participants` lists the seeded participants. Imports run as the participant whose token you use (`submittedBy`), while the author of every imported unit is the repository (`repo:blackmath88/blackboard-nextgenui`).

## Replay the five phases

The five `brainstorm(reconstruction):` commits each add one problem space. Replaying them in order lets the room grow phase by phase. This uses a throwaway detached worktree, so your branch stays where it is:

```sh
REPO=/Users/achim/orca/workspaces/blackboard-nextgenui/brainstorm-adoption
TMP=$(mktemp -d)/replay
git -C "$REPO" worktree add -q --detach "$TMP" 7234e62
cd /Users/achim/dev/gitclone/br-ai-nstorm
for c in $(git -C "$REPO" log --reverse --format=%H --grep='^brainstorm(reconstruction):' 7234e62..brainstorm/adoption); do
  git -C "$TMP" checkout -q --detach "$c"
  git -C "$TMP" log -1 --format='%h %s'
  npm run -s brainstorm -- push "$TMP" --url http://localhost:8797
done
git -C "$REPO" worktree remove --force "$TMP"
```

`push` reads `BRAINSTORM_TOKEN` from the environment. Replaying into a room that already holds the units is a no-op: unchanged units are skipped. To replay into an empty room, stop the API, delete the data file, and start again. The seeded demo problems come back, and the five spaces are added fresh.

After the sources change, a normal update is one push of the current branch:

```sh
npm run -s brainstorm -- preview /Users/achim/orca/workspaces/blackboard-nextgenui/brainstorm-adoption --url http://localhost:8797
npm run -s brainstorm -- push /Users/achim/orca/workspaces/blackboard-nextgenui/brainstorm-adoption --url http://localhost:8797
```

## Rebuild the static view (Level 1)

```sh
cd /Users/achim/dev/gitclone/br-ai-nstorm
W=/Users/achim/orca/workspaces/blackboard-nextgenui/brainstorm-adoption
npm run brainstorm -- build "$W" --out "$W/explainers/05-brainstorm"
```

Pass an absolute `--out`: a relative one resolves against the br-ai-nstorm checkout, not the repo. A rebuild overwrites `brainstorm.html`, so add the "← Overview" link again afterwards: `<a class="home" href="../../index.html">← Overview</a>` right after `<div class="wrap">`, plus its `.home` style.

## What the replay showed (2026-10-18)

| Phase commit | Space added | Units |
|---|---|---|
| `ad3f53e` discovery: generative vs compiled | generative-vs-compiled | +43 |
| `6a0c679` shared state and listening | shared-state-and-listening | +51 (43 unchanged) |
| `709cb41` the Enter key | enter-key | +23 |
| `74761e1` morphing and authority | morphing-and-authority | +35 |
| `348cee1` growing workbench and the CLI Pilot | growing-workbench | +45 |

No relations, conflicts or curation were added. That part is yours.

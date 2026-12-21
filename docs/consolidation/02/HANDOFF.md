# Current implementation and recovery

Use Node 24 with the two existing npm lockfiles.

```sh
cd pilot/teenage-wasteboard
npm ci --ignore-scripts
npm --prefix spike-effect-ui ci --ignore-scripts
npm --prefix spike-effect-ui run dev
```

Open [Blackboard locally](http://127.0.0.1:4342/). See the [application README](../../../pilot/teenage-wasteboard/spike-effect-ui/README.md) for the offline comparison, guided examples and optional adapter setup. Start ordinary missions from current main. The [root index](../../../README.md) links the Foldkit reference, research and historical briefs.

## Recovery

The operator retains the initial ref manifest, checksummed Git bundle, independently verified restore and per-ref execution receipts privately. The bundle covers all 24 frozen branch heads, 31 tags and the closed #1 review head. For recovery, verify its checksum, run `git bundle verify` in an empty bare repository, import the bundle refs and compare every object ID against the manifest. Fetch the required pinned head from the restored copy into a fresh local recovery branch. Keep secrets and archived operator material out of public recovery branches.

To roll back the 01C/01D integration, review a revert of its merge commit against the first parent through a normal PR. That preserves the prepared consolidation under it. Use the five merge boundaries and recorded trees to isolate a prepared regression. No force push is needed.

## Retention decisions

Keep Pi/M365 isolated pending a separate owner decision. Its Pi runtime, coding experiment and Graph trial warrant review in an owner-controlled private repository after metadata redaction. Keep NIGHT-01 and the comparison study while earlier checkout release is unconfirmed. Studio #42 is active independent work. See [the branch record](BRANCHES.md) for all pins and preservation paths.

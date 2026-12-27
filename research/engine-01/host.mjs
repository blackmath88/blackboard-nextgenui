import { nearestReversal } from "./engine.ts";
export function adopt(snapshot, preview, actor, journal) {
  if (
    actor !== "owner" ||
    preview.revision !== snapshot.revision ||
    preview.status !== "ok" ||
    journal.some((e) => e.revision >= preview.revision)
  )
    throw Error("Unauthorized, stale or repeated");
  if (
    !nearestReversal(snapshot).vectors.some(
      (v) => JSON.stringify(v) === JSON.stringify(preview.choice),
    )
  )
    throw Error("Unknown choice");
  return [
    ...journal,
    { actor, revision: snapshot.revision, weights: [...preview.choice] },
  ];
}

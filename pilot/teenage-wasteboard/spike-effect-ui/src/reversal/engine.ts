export type Criterion = { id: string; w: number; a: number; b: number };
export type Snapshot = { revision: number; criteria: readonly Criterion[] };
export type Budget = { limit?: number; cancel?: () => boolean };
export type Result = {
  revision: number;
  status: "ok" | "none" | "zero" | "tie" | "cancelled" | "incomplete";
  checked: number;
  distance: number | null;
  vectors: number[][];
};

const record = (x: unknown) =>
  typeof x === "object" && x !== null && !Array.isArray(x);
const integer = (x: number, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(x) && x >= min && x <= max;

export function nearestReversal(
  snapshot: Snapshot,
  budget: Budget = {},
): Result {
  if (!record(snapshot) || !record(budget))
    throw new TypeError("Invalid input");
  const { revision, criteria } = snapshot;
  const { limit = Number.MAX_SAFE_INTEGER, cancel } = budget;
  if (
    !integer(revision) ||
    !Array.isArray(criteria) ||
    !integer(criteria.length, 1, 10)
  )
    throw new TypeError("Invalid snapshot");
  if (!integer(limit) || (cancel !== undefined && typeof cancel !== "function"))
    throw new TypeError("Invalid budget");

  const start: number[] = [],
    delta: number[] = [];
  let previous = "",
    total = 0,
    baseline = 0;
  for (const c of [...criteria].sort((x, y) =>
    x.id < y.id ? -1 : x.id > y.id ? 1 : 0,
  )) {
    if (!record(c)) throw new TypeError("Invalid criterion");
    const { id, w, a, b } = c;
    if (
      typeof id !== "string" ||
      !id.trim() ||
      id <= previous ||
      !integer(w, 0, 3) ||
      !integer(a, 1, 5) ||
      !integer(b, 1, 5)
    )
      throw new TypeError("Invalid criterion or ID order");
    previous = id;
    start.push(w);
    delta.push(a - b);
    total += w;
    baseline += w * (a - b);
  }

  let checked = 0;
  const empty = (status: Result["status"]): Result => ({
    revision,
    status,
    checked,
    distance: null,
    vectors: [],
  });
  if (total === 0) return empty("zero");
  if (baseline === 0) return empty("tie");

  const n = start.length,
    end = 4 ** n;
  const vector = new Array<number>(n);
  const vectors: number[][] = [];
  let distance = Infinity;
  for (let code = 1; code < end; code++) {
    if (checked === limit) return empty("incomplete");
    if (cancel?.()) return empty("cancelled");
    let digits = code,
      margin = 0,
      cost = 0;
    // Fixed-width base 4: the last criterion changes fastest.
    for (let i = n - 1; i >= 0; i--) {
      const w = digits & 3;
      digits >>>= 2;
      vector[i] = w;
      margin += w * delta[i]!;
      cost += Math.abs(w - start[i]!);
    }
    checked++;
    if (margin * baseline < 0) {
      if (cost < distance) {
        distance = cost;
        vectors.length = 0;
      }
      if (cost === distance) vectors.push(vector.slice());
    }
  }
  if (!vectors.length) return empty("none");
  return { revision, status: "ok", checked, distance, vectors };
}

export interface Criterion {
  id: string;
  w: number;
  a: number;
  b: number;
}
export interface Snapshot {
  revision: number;
  criteria: Criterion[];
}
export interface Budget {
  limit?: number;
  cancel?: () => boolean;
}
export type Status =
  "ok" | "none" | "zero" | "tie" | "cancelled" | "incomplete";
export interface Result {
  revision: number;
  status: Status;
  checked: number;
  distance: number | null;
  vectors: number[][];
}

const isInt = (x: unknown, lo: number, hi: number): x is number =>
  Number.isSafeInteger(x) && (x as number) >= lo && (x as number) <= hi;

function need(ok: boolean, message: string): asserts ok {
  if (!ok) throw new TypeError(message);
}

/** Validates and copies, so later caller mutation cannot affect the search. */
function read(snapshot: Snapshot): Snapshot {
  need(
    typeof snapshot === "object" && snapshot !== null,
    "snapshot must be an object",
  );
  const { revision, criteria } = snapshot;
  need(
    isInt(revision, 0, Number.MAX_SAFE_INTEGER),
    "revision must be a safe nonnegative integer",
  );
  need(
    Array.isArray(criteria) && criteria.length >= 1 && criteria.length <= 10,
    "criteria must have 1..10 items",
  );
  let previous = "";
  const copy = Array.from(
    [...criteria].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    (c: Criterion, i) => {
      need(
        typeof c === "object" && c !== null,
        `criteria[${i}] must be an object`,
      );
      const { id, w, a, b } = c;
      need(
        typeof id === "string" && id.trim() !== "",
        `criteria[${i}].id must be a nonblank string`,
      );
      need(
        i === 0 || previous < id,
        `criteria[${i}].id must be unique and in ascending order`,
      );
      need(isInt(w, 0, 3), `criteria[${i}].w must be an integer 0..3`);
      need(
        isInt(a, 1, 5) && isInt(b, 1, 5),
        `criteria[${i}] ratings must be integers 1..5`,
      );
      previous = id;
      return { id, w, a, b };
    },
  );
  return { revision, criteria: copy };
}

/** Finds every weight vector nearest (L1) to the current one that strictly flips the winner. */
export function nearestReversal(
  snapshot: Snapshot,
  budget: Budget = {},
): Result {
  const { revision, criteria } = read(snapshot);
  need(
    typeof budget === "object" && budget !== null,
    "budget must be an object",
  );
  const { limit, cancel } = budget;
  need(
    limit === undefined || isInt(limit, 0, Number.MAX_SAFE_INTEGER),
    "limit must be a safe nonnegative integer",
  );
  need(
    cancel === undefined || typeof cancel === "function",
    "cancel must be a function",
  );

  const n = criteria.length;
  const start = criteria.map((c) => c.w);
  /** Sign of the exact integer score difference: 1 = a wins, -1 = b wins, 0 = tie. */
  const winner = (v: number[]): number => {
    let a = 0,
      b = 0;
    for (let i = 0; i < n; i++) {
      a += v[i]! * criteria[i]!.a;
      b += v[i]! * criteria[i]!.b;
    }
    return Math.sign(a - b);
  };
  let checked = 0;
  const stop = (status: Status): Result => ({
    revision,
    status,
    checked,
    distance: null,
    vectors: [],
  });

  if (start.every((w) => w === 0)) return stop("zero");
  const baseline = winner(start);
  if (baseline === 0) return stop("tie");

  const total = 4 ** n - 1;
  const v: number[] = new Array<number>(n).fill(0);
  let distance = Infinity;
  let vectors: number[][] = [];
  while (checked < total) {
    if (limit !== undefined && checked >= limit) return stop("incomplete");
    if (cancel !== undefined && cancel.call(budget)) return stop("cancelled");
    let k = n - 1; // Base-4 increment, last criterion fastest: lexicographic order.
    while (v[k] === 3) v[k--] = 0;
    v[k]!++;
    checked++;
    if (winner(v) !== -baseline) continue;
    let d = 0;
    for (let i = 0; i < n; i++) d += Math.abs(v[i]! - start[i]!);
    if (d < distance) {
      distance = d;
      vectors = [];
    }
    if (d === distance) vectors.push(v.slice());
  }
  return vectors.length === 0
    ? stop("none")
    : { revision, status: "ok", checked, distance, vectors };
}

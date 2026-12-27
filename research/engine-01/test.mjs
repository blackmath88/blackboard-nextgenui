import assert from "node:assert/strict";
import { nearestReversal as run } from "./engine.ts";
const c = [
  { id: "p", a: 5, b: 2, w: 2 },
  { id: "q", a: 2, b: 5, w: 1 },
];
const snap = (criteria = c) => ({ criteria, revision: 7 });
const result = run(snap());
assert.deepEqual(result.vectors, [
  [0, 1],
  [1, 2],
  [2, 3],
]);
assert.equal(result.distance, 2);
assert.deepEqual(run(snap([...c].reverse())), result);
for (const patch of [
  { id: "" },
  { id: "p" },
  { id: undefined },
  { a: 0 },
  { a: 6 },
  { a: null },
  { b: 1.1 },
  { a: NaN },
  { w: Infinity },
  { w: "" },
  { w: 4 },
  { w: -1 },
])
  assert.throws(() => run(snap([c[0], { ...c[1], ...patch }])));
for (const [budget, status] of [
  [{ limit: 14 }, "incomplete"],
  [{ cancel: () => true }, "cancelled"],
]) {
  const r = run(snap(), budget);
  assert.equal(r.status, status);
  assert.equal(r.distance, null);
  assert.deepEqual(r.vectors, []);
}
for (let n = 0; n < 100; n++) {
  const a = c.map((x, i) => ({
    ...x,
    w: (n >> (2 * i)) % 4,
    a: 1 + ((n + 3 * i) % 5),
    b: 1 + ((n * 3 + i) % 5),
  }));
  const r = run(snap(a));
  const score = (x, y) => x * (a[0].a - a[0].b) + y * (a[1].a - a[1].b);
  const [u, v] = a.map((x) => x.w),
    s = score(u, v);
  const all = [];
  for (let i = 3; i >= 0; i--)
    for (let j = 3; j >= 0; j--)
      if (score(i, j) * s < 0)
        all.push([Math.abs(i - u) + Math.abs(j - v), i, j]);
  const d = Math.min(...all.map((x) => x[0]));
  assert.equal(
    r.status,
    !u && !v ? "zero" : !s ? "tie" : all.length ? "ok" : "none",
  );
  assert.deepEqual(
    r.vectors,
    all
      .filter((x) => x[0] === d)
      .map((x) => x.slice(1))
      .reverse(),
  );
}
console.log("100 oracle cases + validation passed");
import { adopt } from "./host.mjs";
const preview = { ...result, choice: result.vectors[0] };
const j = adopt(snap(), preview, "owner", []);
assert.throws(() => adopt(snap(), preview, "owner", j));
assert.throws(() => adopt(snap(), preview, "peer", []));
assert.throws(() => adopt({ ...snap(), revision: 8 }, preview, "owner", []));
assert.deepEqual(JSON.parse(JSON.stringify(j))[0].weights, [0, 1]);

assert.throws(() =>
  adopt(snap(), { ...preview, choice: [1, 1], vectors: [[1, 1]] }, "owner", []),
);

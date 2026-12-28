import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
const dir = mkdtempSync(tmpdir() + "/exp-object-");
const start = () =>
  new Miniflare({
    ...convertV4MiniflareOptions({
      modules: true,
      scriptPath: "project.js",
      compatibilityDate: "2026-05-01",
      durableObjects: { PROJECT: { className: "Project", useSQLite: true } },
      host: "127.0.0.1",
    }),
    cf: false,
    resourcePersistencePath: dir,
  });
let m = start();
const call = (who, body, path = "venue") =>
  m.dispatchFetch("http://local/" + path, {
    headers: { "X-Lab-Client": who },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
  });
const read = async (w, p) => (await call(w, null, p)).json();
const put = (who, base, weights, kind = "draft") =>
  call(who, { kind, base, weights, accepted: true }).then((r) => r.status);
try {
  const a = "owner",
    b = "guest";
  assert.deepEqual(await read(a), await read(b));
  assert.equal(await put(a, 0, [1, 2]), 200);
  assert.deepEqual((await read(b)).state.draft, [1, 2]);
  const offline = await read(b);
  assert.equal(offline.state.rev, 1);
  assert.equal(offline.state.accepted, null);
  assert.equal(await put(a, 1, [0, 1]), 200);
  assert.equal(await put(b, offline.state.rev, [1, 1]), 409);
  assert.equal(await put(b, 2, null, "adopt"), 403);
  assert.equal(await put(b, 2, [0, 0]), 422);
  assert.equal(await put(a, 2, null, "adopt"), 200);
  const saved = await read(a);
  await m.dispose();
  m = start();
  assert.deepEqual(await read(a), saved);
  assert.deepEqual(saved.state.accepted, [0, 1]);
  assert.deepEqual(
    (await Promise.all([put(a, 3, [1, 3]), put(b, 3, [2, 1])])).sort(),
    [200, 409],
  );
  assert.equal(await put(a, 4, null, "revoke"), 200);
  assert.equal((await call(b)).status, 403);
  assert.equal(await put(b, 3, [1, 1]), 403);
  assert.equal(await put(b, 5, [1, 1]), 403);
  assert.equal((await read(b, "other")).state.rev, 0);
  assert.equal((await call("unknown")).status, 403);
  for (let i = 0; i < 64; i++)
    assert.equal(
      (await call(b, { kind: "draft", base: i, weights: [1, 2] }, "other"))
        .status,
      200,
    );
  assert.equal(
    (await call(b, { kind: "draft", base: 64, weights: [1, 2] }, "other"))
      .status,
    507,
  );
  assert.equal(
    (await call(a, { kind: "revoke", base: 64 }, "other")).status,
    200,
  );
  assert.equal((await call(b, null, "other")).status, 403);
  assert.equal(
    (await call(a, { kind: "revoke", base: 65 }, "other")).status,
    409,
  );
  console.log(
    "Local workerd • persisted replay, stale draft, race, revoke and isolation passed",
    await read(a),
  );
} finally {
  await m.dispose();
  rmSync(dir, { recursive: true });
}

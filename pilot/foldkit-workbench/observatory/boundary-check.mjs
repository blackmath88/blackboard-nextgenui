import http from "node:http";
import assert from "node:assert/strict";
const origin = "http://127.0.0.1:" + (process.env.OBSERVATORY_PORT ?? 4327);
async function session() {
  const r = await fetch(origin + "/session");
  const b = await r.json();
  assert.equal(b.mode, "fixture");
  return {
    cookie: r.headers.getSetCookie()[0].split(";")[0],
    origin,
    "content-type": "application/json",
    "x-csrf-token": b.csrf,
  };
}
const post = (path, headers, body = {}) =>
  fetch(origin + path, { method: "POST", headers, body: JSON.stringify(body) });
for (const headers of [{ "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" }, { origin: "null" }]) {
  const response = await fetch(origin + "/session", { headers });
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("set-cookie"), null);
}
const a = await session(),
  b = await session();
const { key } = await (await post("/conversation", a)).json();
assert.ok(key);
assert.equal((await post("/chat", b, { key, text: "synthetic" })).status, 404);
assert.equal((await post("/conversation", { ...a, origin: "http://invalid.test" })).status, 403);
assert.equal((await post("/conversation", { ...a, "x-csrf-token": "" })).status, 403);
assert.equal((await post("/conversation", { ...a, cookie: "" })).status, 401);
const foreignHost = await new Promise((resolve, reject) => {
  const req = http.request(
    origin + "/conversation",
    { method: "POST", headers: { ...a, host: "invalid.test" } },
    (res) => {
      res.resume();
      resolve(res.statusCode);
    },
  );
  req.on("error", reject);
  req.end("{}");
});
assert.equal(foreignHost, 403);
assert.equal((await post("/logout", a)).status, 200);
assert.equal((await post("/chat", a, { key, text: "synthetic" })).status, 401);
await post("/logout", b);
console.log("Session ownership, Origin, CSRF, cookie, Host and sign-out checks passed");

import test from "node:test";
import assert from "node:assert/strict";
import { Effect } from "effect";
import { makeProvider, scopes, Copilot, providerLayer } from "./provider/index.ts";
import { identity, liveSettings } from "./auth.mjs";
import { runCases } from "./evaluation.mjs";

const config = (transport) => ({
  timeZone: "Europe/Zurich",
  token: async () => "synthetic",
  transport,
});
test("create through the Effect layer, bounded retry only on explicit throttling", async () => {
  let calls = 0;
  const options = config(async (url, init) => {
    assert.equal(url, "https://graph.microsoft.com/beta/copilot/conversations");
    assert.equal(init.body, "{}");
    return ++calls === 1
      ? new Response(null, { status: 429, headers: { "retry-after": "0" } })
      : Response.json({ id: "fixture" });
  });
  const program = Effect.flatMap(Copilot, (p) => p.create()).pipe(
    Effect.provide(providerLayer(options)),
  );
  const r = await Effect.runPromise(program);
  assert.equal(r.metrics.retries, 1);
  assert.equal(r.metrics.timestampIntervalMs, null);
});
for (const [name, response, kind] of [
  ["invalid schema", () => Response.json({ id: 12 }), "schema"],
  ["unknown conversation", () => Response.json({ id: "wrong", messages: [] }), "schema"],
  [
    "unbounded delay",
    () => new Response(null, { status: 429, headers: { "retry-after": "60" } }),
    "http",
  ],
  [
    "ambiguous delivery",
    () => {
      throw Error("arbitrary upstream content");
    },
    "transport",
  ],
]) {
  test(name, async () => {
    let calls = 0;
    const p = makeProvider(
      config(async () => {
        calls++;
        return response();
      }),
    );
    const result = await Effect.runPromise(Effect.result(p.chat("fixture", "test")));
    assert.equal(result.failure.kind, kind);
    assert.equal(calls, 1);
    assert.ok(!JSON.stringify(result.failure).includes("arbitrary"));
  });
}
test("schema projects card metadata without content or URLs", async () => {
  const m = {
    text: "private",
    attributions: [{ attributionType: "citation", seeMoreWebUrl: "private" }],
    adaptiveCards: [{ content: "private" }],
  };
  const p = makeProvider(config(async () => Response.json({ id: "fixture", messages: [m, m] })));
  const r = await Effect.runPromise(p.chat("fixture", "test"));
  assert.equal(r.metrics.attributions, 1);
  assert.ok(!JSON.stringify(r.inspector).includes("private"));
  assert.equal(r.inspector.messages[1].classification, "Unknown");
});
test("fixture outcomes and streaming capability are explicit", async () => {
  const r = await runCases(new AbortController().signal);
  assert.equal(r.results.filter((x) => x.includes("· Pass ·")).length, 6);
  assert.match(r.results.at(-1), /fixture SSE/);
});
test("invalid directory configuration fails closed", () => assert.throws(() => liveSettings({})));
for (const issue of ["none", "state", "tenant", "account", "scope", "nonce"]) {
  test("authorization code flow validates " + issue, async () => {
    const settings = { tenant: "business", account: "owner", clientId: "client" };
    let request,
      exchanges = 0,
      cleared = false;
    const token = () => ({
      accessToken: "synthetic",
      tenantId: issue === "tenant" ? "wrong" : "business",
      account: { localAccountId: issue === "account" ? "wrong" : "owner", username: "operator" },
      scopes: issue === "scope" ? [] : scopes,
      idTokenClaims: { nonce: issue === "nonce" ? "wrong" : request.nonce },
    });
    const client = {
      getAuthCodeUrl: (r) => {
        request = r;
        return "synthetic";
      },
      acquireTokenByCode: () => {
        exchanges++;
        return token();
      },
      acquireTokenSilent: () => token(),
      getTokenCache: () => ({ serialize: () => "" }),
      clearCache: () => {
        cleared = true;
      },
    };
    const auth = identity(settings, "http://127.0.0.1/callback", client);
    await auth.begin();
    assert.equal(request.codeChallengeMethod, "S256");
    const finish = () => auth.finish("fixture", issue === "state" ? "mismatch" : request.state);
    if (issue === "none") {
      await finish();
      assert.equal(await auth.token(), "synthetic");
      assert.equal(auth.summary().authenticated, true);
    } else {
      await assert.rejects(finish);
      assert.equal(auth.summary().authenticated, false);
    }
    if (issue === "state") assert.equal(exchanges, 0);
    await assert.rejects(finish);
    await auth.clear();
    assert.ok(cleared);
    assert.equal(auth.summary().authenticated, false);
  });
}

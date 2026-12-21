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
test("Graph Explorer cannot be selected as the business app", () => {
  assert.throws(() => liveSettings({
    BUSINESS_TENANT_ID: "00000000-0000-4000-8000-000000000001",
    BUSINESS_ACCOUNT_OBJECT_ID: "00000000-0000-4000-8000-000000000002",
    COPILOT_CLIENT_ID: "DE8BC8B5-D9F9-48B1-A8AD-B748DA725064",
  }), /business-app-required/);
});
test("sign-out clears the session cache even when MSAL cleanup fails", async () => {
  let clears = 0;
  const auth = identity({}, "http://127.0.0.1/callback", {
    async clearCache() { throw Error("Synthetic cleanup failure"); },
  }, {
    async clear() { clears++; },
  });
  await assert.rejects(auth.clear(), /Synthetic cleanup failure/);
  assert.equal(clears, 1);
  assert.equal(auth.summary().authenticated, false);
});
for (const issue of ["none", "denied-consent", "state", "tenant", "account", "scope", "nonce", "empty-token", "empty-refresh", "cache-write"]) {
  test("authorization code flow validates " + issue, async () => {
    const settings = { tenant: "business", account: "owner", clientId: "client" };
    let request,
      exchanges = 0,
      cleared = false;
    const token = () => ({
      accessToken: issue === "empty-token" ? "" : "synthetic",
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
      acquireTokenSilent: () => issue === "empty-refresh" ? { ...token(), accessToken: " " } : token(),
      getTokenCache: () => ({ serialize: () => "" }),
      clearCache: () => {
        cleared = true;
      },
    };
    const cache = issue === "cache-write" ? {
      async save() { throw Error("Synthetic cache failure"); },
      async clear() {},
    } : undefined;
    const auth = identity(settings, "http://127.0.0.1/callback", client, cache);
    await auth.begin();
    assert.equal(request.codeChallengeMethod, "S256");
    const finish = () => auth.finish(issue === "denied-consent" ? null : "fixture", issue === "state" ? "mismatch" : request.state);
    if (issue === "none") {
      await finish();
      assert.equal(await auth.token(), "synthetic");
      assert.equal(auth.summary().authenticated, true);
    } else if (issue === "empty-refresh") {
      await finish();
      await assert.rejects(auth.token(), /Sign in again/);
      assert.equal(auth.summary().authenticated, false);
    } else {
      await assert.rejects(finish);
      assert.equal(auth.summary().authenticated, false);
    }
    if (issue === "cache-write") await assert.rejects(auth.token(), /Sign in required/);
    if (issue === "state" || issue === "denied-consent") assert.equal(exchanges, 0);
    await assert.rejects(finish);
    await auth.clear();
    assert.ok(cleared);
    assert.equal(auth.summary().authenticated, false);
  });
}

test("sign-out during a silent refresh discards the late credential and clears both caches", async () => {
  const started = Promise.withResolvers();
  const refresh = Promise.withResolvers();
  let request, saved, msalEntry;
  const credential = () => ({
    accessToken: "synthetic", tenantId: "business", account: { localAccountId: "owner" },
    scopes, idTokenClaims: { nonce: request.nonce },
  });
  const client = {
    getAuthCodeUrl(options) { request = options; return "synthetic"; },
    acquireTokenByCode: credential,
    async acquireTokenSilent() {
      started.resolve();
      await refresh.promise;
      msalEntry = "refreshed";
      return credential();
    },
    getTokenCache: () => ({ serialize: () => "fixture" }),
    clearCache() { msalEntry = undefined; },
  };
  const auth = identity({ tenant: "business", account: "owner" }, "http://127.0.0.1/callback", client, {
    load() {}, save(value) { saved = value; }, clear() { saved = undefined; },
  });
  await auth.begin();
  await auth.finish("fixture", request.state);
  const pendingToken = auth.token();
  await started.promise;
  const cleanup = auth.clear();
  assert.equal(auth.summary().authenticated, false);
  refresh.resolve();
  await assert.rejects(pendingToken);
  await cleanup;
  await assert.rejects(auth.token());
  assert.equal(auth.summary().authenticated, false);
  assert.equal(saved, undefined);
  assert.equal(msalEntry, undefined);
});

test("an inherited live profile cannot start the fixture command", async () => {
  const { spawnSync } = await import("node:child_process");
  const result = spawnSync(process.execPath, ["observatory/server.mjs"], {
    env: { COPILOT_MODE: "live" }, encoding: "utf8", timeout: 10000,
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Profile mismatch/);
});

for (const status of [202, 206]) {
  test("partial or pending chat is never a complete reply: " + status, async () => {
    const provider = makeProvider(config(async () => Response.json({
      id: "fixture", messages: [{ text: "question" }, { text: "answer" }],
    }, { status })));
    const result = await Effect.runPromise(Effect.result(provider.chat("fixture", "question")));
    assert.equal(result.failure.kind, "http");
    assert.equal(result.failure.status, status);
  });
}

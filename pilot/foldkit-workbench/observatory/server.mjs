import http from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes, randomUUID } from "node:crypto";
import { Effect } from "effect";
import { makeProvider, capabilities } from "./provider/index.ts";
import { identity, liveSettings } from "./auth.mjs";
import { fixtureTransport } from "./fixture.mjs";

const mode = process.env.COPILOT_MODE ?? "fixture";
// An inherited environment variable must never turn a fixture run into a tenant session.
if (mode !== (process.argv.includes("--live") ? "live" : "fixture"))
  throw Error("Profile mismatch. This experiment defaults to offline fixtures.");
if ((process.env.COPILOT_CACHE ?? "memory") !== "memory")
  throw Error("This research server supports in-memory sessions only.");
const port = Number(process.env.OBSERVATORY_PORT ?? 4327);
const origin = "http://127.0.0.1:" + port;
const settings = mode === "live" ? liveSettings(process.env) : null;
const sessions = new Map();
const assets = new Map([
  ["/", ["index.html", "text/html"]],
  ["/evaluation.js", ["generated/evaluation.js", "text/javascript"]],
  ["/app.js", ["app.js", "text/javascript"]],
  ["/style.css", ["style.css", "text/css"]],
  ["/identities.css", ["identities.css", "text/css"]],
]);
function session() {
  const auth = settings ? identity(settings, origin + "/callback") : null;
  return {
    auth,
    csrf: randomBytes(24).toString("hex"),
    rooms: new Map(),
    history: [],
    failures: { authentication: 0, http: 0 },
    busy: false,
    seen: Date.now(),
    provider: makeProvider({
      transport: auth ? fetch : fixtureTransport(),
      token: auth ? auth.token : async () => "fixture",
      timeZone: "Europe/Zurich",
    }),
  };
}
const cookie = (id) => "observatory=" + id + "; Path=/; HttpOnly; SameSite=Lax";
const fail = (status, message) => Object.assign(Error(message), { status });
async function body(req) {
  const chunks = [];
  let n = 0;
  for await (const chunk of req) {
    n += chunk.length;
    if (n > 20000) throw fail(413, "Message too large");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString() || "{}");
  } catch {
    throw fail(400, "Invalid JSON");
  }
}
async function execute(effect, signal) {
  const r = await Effect.runPromise(Effect.result(effect), { signal });
  if (r._tag === "Failure") {
    const e = r.failure;
    throw fail(
      e.kind === "authentication" ? 401 : e.status === 429 ? 429 : 502,
      "Provider " + e.kind + (e.status ? " (HTTP " + e.status + ")" : ""),
    );
  }
  return r.success;
}
const server = http.createServer(async (req, res) => {
  res.setHeaders(
    new Headers({
      "cache-control": "no-store",
      "referrer-policy": "no-referrer",
      "x-content-type-options": "nosniff",
      "content-security-policy":
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    }),
  );
  const json = (value, status = 200) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(value));
  };
  try {
    if (req.headers.host !== new URL(origin).host) throw fail(403, "Unrecognised host");
    const u = new URL(req.url, origin);
    const path = u.pathname;
    if (req.method === "GET" && assets.has(path)) {
      const [file, mime] = assets.get(path);
      const bytes = await readFile(new URL("./public/" + file, import.meta.url));
      res.writeHead(200, { "content-type": mime + "; charset=utf-8" });
      res.end(bytes);
      return;
    }
    let id = /\bobservatory=([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie ?? "")?.[1];
    let s = sessions.get(id);
    if (s && Date.now() - s.seen > 1800000) {
      sessions.delete(id);
      await s.auth?.clear();
      s = null;
    }
    if (req.method === "GET" && path === "/session") {
      // Refuse foreign browser requests before allocating a session.
      const site = req.headers["sec-fetch-site"];
      if ((site && site !== "same-origin" && site !== "none") ||
          (req.headers.origin !== undefined && req.headers.origin !== origin))
        throw fail(403, "Cross-origin session refused");
      if (!s) {
        if (sessions.size >= 128) throw fail(503, "Session capacity reached");
        id = randomBytes(32).toString("hex");
        s = session();
        sessions.set(id, s);
        res.setHeader("set-cookie", cookie(id));
      }
      s.seen = Date.now();
      json({
        mode,
        capabilitySnapshot: {
          ...capabilities,
          available: mode === "fixture" ? true : s.lastLatency != null ? true : null,
          authenticationState: s.auth?.summary().authenticated ?? !settings,
          measuredLatencyMs: s.lastLatency ?? null,
          evaluationHistory: s.history,
        },
        csrf: s.csrf,
        identity: s.auth?.summary() ?? { authenticated: true, account: "Synthetic operator" },
        capabilities,
        rooms: (s.auth && !s.auth.summary().authenticated ? [] : [...s.rooms]).map(
          ([key, { title, messages, last }]) => ({
            key,
            title,
            messages,
            last,
          }),
        ),
        history: s.history,
        failures: s.failures,
      });
      return;
    }
    if (!s) throw fail(401, "Open a new session");
    s.seen = Date.now();
    if (path === "/callback" && req.method === "GET" && s.auth) {
      if (s.busy || s.auth.summary().authenticated) throw fail(409, "Sign-in unavailable");
      s.busy = true;
      try {
        await s.auth.finish(u.searchParams.get("code"), u.searchParams.get("state"));
      } catch {
        s.failures.authentication++;
        await s.auth.clear();
        throw fail(401, "Sign-in failed. Check account, tenant and consent.");
      } finally {
        s.busy = false;
      }
      sessions.delete(id);
      id = randomBytes(32).toString("hex");
      sessions.set(id, s);
      res.writeHead(303, { location: "/", "set-cookie": cookie(id) });
      res.end();
      return;
    }
    if (
      req.method !== "POST" ||
      req.headers.origin !== origin ||
      req.headers["x-csrf-token"] !== s.csrf ||
      req.headers["content-type"] !== "application/json"
    )
      throw fail(403, "Session or origin check failed");
    if (s.busy) throw fail(409, "A request is running");
    if (path === "/logout") {
      sessions.delete(id);
      await s.auth?.clear();
      res.setHeader("set-cookie", cookie("") + "; Max-Age=0");
      json({});
      return;
    }
    if (path === "/signin" && s.auth) {
      json({ url: await s.auth.begin() });
      return;
    }
    if (s.auth && !s.auth.summary().authenticated)
      throw fail(401, "Sign in to the authorised account");
    const b = await body(req);
    if (sessions.get(id) !== s) throw fail(401, "Session ended");
    if (!b || typeof b !== "object" || Array.isArray(b)) throw fail(400, "Expected a JSON object");
    if (s.busy) throw fail(409, "A request is running");
    s.busy = true;
    try {
      const controller = new AbortController();
      res.on("close", () => {
        if (!res.writableEnded) controller.abort();
      });
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(90000)]);
      if (path === "/evaluation" && mode === "fixture") {
        const { runCases } = await import("./evaluation.mjs");
        const run = await runCases(signal);
        s.history = [...s.history, run].slice(-10);
        json({ history: s.history });
        return;
      }
      if (path === "/conversation") {
        if (s.rooms.size >= 40) throw fail(409, "Session conversation limit reached");
        const result = await execute(s.provider.create(), signal);
        const key = randomUUID();
        s.rooms.set(key, { id: result.id, title: "New conversation", messages: [], last: null });
        json({ key });
        return;
      }
      if (path !== "/chat") throw fail(404, "Unknown operation");
      const room = s.rooms.get(b.key);
      if (!room) throw fail(404, "Unknown conversation");
      if (
        typeof b.text !== "string" ||
        !b.text.trim() ||
        b.text.length > 8000 ||
        (b.context !== undefined && (typeof b.context !== "string" || b.context.length > 4000))
      )
        throw fail(400, "Invalid message or context");
      if (room.messages.length >= 200) throw fail(409, "Start a new conversation");
      const result = await execute(s.provider.chat(room.id, b.text, b.context), signal);
      s.lastLatency = result.metrics.httpMs;
      if (!room.messages.length) room.title = b.text.slice(0, 55);
      room.messages.push({ role: "You", text: b.text }, { role: mode === "fixture" ? "Fixture (not Copilot)" : "Copilot", text: result.reply });
      room.last = {
        metrics: result.metrics,
        inspector: result.inspector,
        state: result.state,
        turns: result.turns,
      };
      json({ title: room.title, messages: room.messages, last: room.last });
      return;
    } catch (e) {
      if (e.status === 401) s.failures.authentication++;
      if (e.status === 429 || e.status === 502) s.failures.http++;
      throw e;
    } finally {
      s.busy = false;
    }
  } catch (e) {
    if (!res.destroyed) json({ error: e.status ? e.message : "Operation failed" }, e.status ?? 500);
  }
});
setInterval(() => {
  for (const [id, s] of sessions)
    if (Date.now() - s.seen > 1800000) {
      sessions.delete(id);
      s.auth?.clear().catch(() => {});
    }
}, 60000).unref();
async function shutdown() {
  server.close();
  await Promise.allSettled([...sessions.values()].map((s) => s.auth?.clear()));
  sessions.clear();
  process.exit(0);
}
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
server.listen(port, "127.0.0.1", () => console.log("Blackboard Copilot " + mode + " at " + origin));

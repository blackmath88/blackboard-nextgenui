import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { identity, liveSettings } from "../auth.mjs";
import { graphClient } from "./graph.mjs";
import { sessionCache } from "../cache.mjs";

const host = "127.0.0.1:4327", origin = "http://" + host;

// Tokens remain inside the adapter configuration. The Pi stream only receives
// a Graph request factory from this scope, never an MSAL result or cache.
export async function login() {
  const settings = liveSettings(process.env);
  const require = createRequire(import.meta.url);
  let dir = dirname(require.resolve("@azure/msal-node"));
  for (;;) {
    let pkg;
    try { pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")); } catch {}
    if (pkg?.name === "@azure/msal-node") {
      if (pkg.version !== "7.2.4") throw Error("locked-msal-required");
      break;
    }
    const parent = dirname(dir);
    if (parent === dir) throw Error("locked-msal-required");
    dir = parent;
  }
  const auth = identity(settings, origin + "/callback", undefined, sessionCache(false));
  let resolveLogin, rejectLogin, started = false, finished = false;
  const authenticated = new Promise((resolve, reject) => { resolveLogin = resolve; rejectLogin = reject; });
  const server = createServer(async (req, res) => {
    res.setHeader("cache-control", "no-store");
    res.setHeader("referrer-policy", "no-referrer");
    res.setHeader("content-security-policy", "default-src 'none'; frame-ancestors 'none'");
    if (req.method !== "GET" || req.headers.host !== host || !req.url?.startsWith("/") || req.url.startsWith("//")) {
      res.writeHead(403).end(); return;
    }
    try {
      const url = new URL(req.url, origin);
      if (req.url === "/login" && !started) {
        started = true;
        res.writeHead(302, { location: await auth.begin() }).end(); return;
      }
      if (url.pathname !== "/callback" || !started || finished) { res.writeHead(404).end(); return; }
      finished = true;
      await auth.finish(url.searchParams.get("code"), url.searchParams.get("state"));
      res.end("Business account verified. Return to the terminal.");
      resolveLogin();
    } catch {
      res.writeHead(403).end("Sign-in failed. Return to the terminal.");
      rejectLogin(Error("authentication"));
    }
  });
  const timer = setTimeout(() => rejectLogin(Error("login-timeout")), 300000);
  server.once("error", () => rejectLogin(Error("loopback-unavailable")));
  try {
    server.listen(4327, "127.0.0.1", () => console.log("Open http://127.0.0.1:4327/login in your local browser."));
    await authenticated;
    return { graph: graphClient({ token: auth.token, transport: fetch, timeZone: "UTC" }), clear: auth.clear };
  } catch (error) { await auth.clear(); throw error; }
  finally { clearTimeout(timer); server.close(); server.closeAllConnections(); }
}

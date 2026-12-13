import { PublicClientApplication, CryptoProvider } from "@azure/msal-node";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { sessionCache } from "./cache.mjs";
import { scopes } from "./provider/index.ts";

export function liveSettings(env) {
  const ids = [env.BUSINESS_TENANT_ID, env.COPILOT_CLIENT_ID, env.BUSINESS_ACCOUNT_OBJECT_ID];
  if (!ids.every((id) => /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id ?? ""))) {
    throw Error("Live mode requires business directory, application and account object GUIDs.");
  }
  if (ids[1].toLowerCase() === "de8bc8b5-d9f9-48b1-a8ad-b748da725064") {
    throw Error("business-app-required");
  }
  return { tenant: ids[0].toLowerCase(), clientId: ids[1], account: ids[2].toLowerCase() };
}
export function identity(
  settings,
  redirectUri,
  client,
  cache = sessionCache(process.env.COPILOT_CACHE === "keychain"),
) {
  const msal =
    client ??
    new PublicClientApplication({
      auth: {
        clientId: settings.clientId,
        authority: "https://login.microsoftonline.com/" + settings.tenant,
      },
    });
  let pending, result;
  function validate(r) {
    if (
      typeof r?.accessToken !== "string" || !r.accessToken.trim() ||
      r?.tenantId?.toLowerCase() !== settings.tenant ||
      r.account?.localAccountId?.toLowerCase() !== settings.account ||
      !scopes.every((scope) => r.scopes.some((s) => s.toLowerCase() === scope.toLowerCase()))
    ) {
      throw Error("Business account, tenant or consent mismatch");
    }
  }
  const operations = {
    async begin() {
      const { verifier, challenge } = await new CryptoProvider().generatePkceCodes();
      const state = randomBytes(32).toString("hex");
      const nonce = randomBytes(32).toString("hex");
      pending = { verifier, state, nonce, expires: Date.now() + 300000 };
      return msal.getAuthCodeUrl({
        scopes,
        redirectUri,
        state,
        nonce,
        codeChallenge: challenge,
        codeChallengeMethod: "S256",
        prompt: "select_account",
      });
    },
    async finish(code, state) {
      const p = pending;
      pending = undefined;
      if (typeof code !== "string" || !code.trim()) throw Error("Missing authorization code");
      if (
        !p ||
        Date.now() > p.expires ||
        state?.length !== 64 ||
        !/^[0-9a-f]+$/.test(state) ||
        !timingSafeEqual(Buffer.from(state), Buffer.from(p.state))
      )
        throw Error("Expired authorization");
      const r = await msal.acquireTokenByCode({
        code,
        redirectUri,
        scopes,
        codeVerifier: p.verifier,
        nonce: p.nonce,
      });
      if (r.idTokenClaims?.nonce !== p.nonce) throw Error("Identity nonce mismatch");
      validate(r);
      await cache.save(msal.getTokenCache().serialize());
      result = r;
    },
    async token() {
      if (!result) throw Error("Sign in required");
      try {
        const saved = await cache.load();
        if (saved) msal.getTokenCache().deserialize(saved);
        const refreshed = await msal.acquireTokenSilent({ scopes, account: result.account });
        validate(refreshed);
        await cache.save(msal.getTokenCache().serialize());
        result = refreshed;
        return refreshed.accessToken;
      } catch {
        result = undefined;
        throw Error("Sign in again");
      }
    },
    async clear() {
      pending = undefined;
      result = undefined;
      try {
        await msal.clearCache();
      } finally {
        await cache.clear();
      }
    },
  };

  // A late MSAL acquisition can write its own cache even after sign-out.
  // Drain earlier work before clearing storage, and immediately revoke its result.
  let tail = Promise.resolve();
  let generation = 0;
  let clearing = 0;
  function enqueue(work) {
    const operation = tail.then(work);
    tail = operation.catch(() => {});
    return operation;
  }
  function current(work) {
    const issued = generation;
    return enqueue(async () => {
      if (issued !== generation) throw Error("Sign in again");
      const value = await work();
      if (issued !== generation) throw Error("Sign in again");
      return value;
    });
  }
  return {
    begin: () => current(operations.begin),
    finish: (code, state) => current(() => operations.finish(code, state)),
    token: () => current(operations.token),
    summary: () =>
      !clearing && result
        ? {
            account: result.account.username,
            tenant: result.tenantId,
            scopes: result.scopes,
            expires: result.expiresOn,
            authenticated: true,
          }
        : { authenticated: false },
    clear() {
      generation++;
      clearing++;
      return enqueue(operations.clear).finally(() => { clearing--; });
    },
  };
}

// MSAL and HTTP headers stay on this side of the Pi extension boundary.
import { Effect } from "effect";
import { CopilotFailure, makeProvider } from "../provider/index.ts";

export function graphClient(config) {
  const allocated = new Set();
  let throttles = 0;
  let authenticationFailed = false;
  function requireAuthentication() {
    if (authenticationFailed) throw new CopilotFailure({ kind: "authentication" });
  }
  return function requestProvider({ onPayload, onResponse, onStreamFrame }) {
    const provider = makeProvider({
      ...config,
      token: async () => {
        requireAuthentication();
        try { return await config.token(); }
        catch (error) { authenticationFailed = true; throw error; }
      },
      requireRequestEcho: true,
      onStreamFrame,
      transport: async (url, init) => {
        const body = JSON.parse(init.body);
        const replacement = await onPayload(body);
        const payload = replacement ?? body;
        // Web grounding is a per-turn setting on both Graph chat routes.
        if (body.message) payload.contextualResources = { webContext: { isWebEnabled: false } };
        init.signal?.throwIfAborted();
        requireAuthentication();
        // Another session may finish its retry while the payload hook is pending.
        if (throttles >= 2) return new Response(null, { status: 429 });
        const response = await config.transport(url, { ...init, body: JSON.stringify(payload) });
        if (response.status === 401 || response.status === 403) authenticationFailed = true;
        if (response.status === 429) throttles++;
        try { await onResponse(response.status); }
        catch (error) { await response.body?.cancel(); throw error; }
        // One explicit short retry across the authenticated run, including resets.
        if (response.status === 429 && throttles >= 2) {
          await response.body?.cancel();
          return new Response(null, { status: 429 });
        }
        return response;
      },
    });
    function stopReason() {
      if (throttles >= 2) return new CopilotFailure({ kind: "http", status: 429 });
      if (authenticationFailed) return new CopilotFailure({ kind: "authentication" });
    }
    const withinBudget = request => Effect.suspend(() => {
      const failure = stopReason();
      if (failure) return Effect.fail(failure);
      return Effect.flatMap(request, result => {
        const stopped = stopReason();
        return stopped ? Effect.fail(stopped) : Effect.succeed(result);
      });
    });
    return {
      ...provider,
      stopReason,
      chat: (...args) => withinBudget(provider.chat(...args)),
      create: () => Effect.flatMap(withinBudget(provider.create()), conversation => {
        if (allocated.has(conversation.id)) return Effect.fail(new CopilotFailure({ kind: "schema" }));
        allocated.add(conversation.id);
        return Effect.succeed(conversation);
      }),
    };
  };
}

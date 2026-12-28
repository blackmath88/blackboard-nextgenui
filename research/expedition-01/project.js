// Synthetic lab identities are injected by the test harness. Never deploy this router.
export default {
  fetch(req, env) {
    const name = new URL(req.url).pathname;
    if (!["/venue", "/other"].includes(name))
      return new Response(null, { status: 404 });
    return env.PROJECT.get(env.PROJECT.idFromName(name)).fetch(req);
  },
};
export class Project {
  constructor(ctx) {
    this.ctx = ctx;
  }
  async fetch(req) {
    const who = req.headers.get("X-Lab-Client");
    if (!["owner", "guest"].includes(who))
      return new Response(null, { status: 403 });
    const change =
      req.method === "POST" ? await req.json().catch(() => null) : null;
    return this.ctx.blockConcurrencyWhile(async () => {
      const store = this.ctx.storage;
      const log = (await store.get("events")) ?? [];
      if (who === "guest" && log.some((x) => x.kind === "revoke"))
        return new Response(null, { status: 403 });
      const snapshot = () =>
        log.reduce(
          (s, e) => ({
            ...s,
            rev: e.rev,
            ...(e.kind === "draft"
              ? { draft: e.weights }
              : e.kind === "adopt"
                ? { accepted: s.draft }
                : { guest: false }),
          }),
          { rev: 0, draft: [2, 1], accepted: null, guest: true },
        );
      if (req.method === "GET")
        return Response.json({ state: snapshot(), log });
      const error = (status) => new Response(null, { status });
      if (!change || !["draft", "adopt", "revoke"].includes(change.kind))
        return error(400);
      const { kind, base, weights } = change;
      if (who !== "owner" && kind !== "draft") return error(403);
      if (base !== log.length) return error(409);
      if (
        kind === "draft" &&
        (!Array.isArray(weights) ||
          weights.length !== 2 ||
          !weights.every((n) => Number.isInteger(n) && n >= 0 && n <= 3) ||
          !weights.some(Boolean))
      )
        return error(422);
      if (kind === "revoke" && !snapshot().guest) return error(409);
      if (log.length >= 64 && kind !== "revoke") return error(507);
      log.push({
        rev: base + 1,
        kind,
        who,
        ...(kind === "draft" ? { weights } : {}),
      });
      await store.put("events", log);
      return Response.json(snapshot());
    });
  }
}

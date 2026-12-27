import { nearestReversal } from "./engine.ts";
let wasm;
onmessage = async ({ data: { s, engine } }) => {
  try {
    let load = 0,
      solve = 0,
      minimum = null;
    let t = performance.now();
    if (engine === "ping") return postMessage({});
    if (
      s.limit !== undefined &&
      (!Number.isSafeInteger(s.limit) || s.limit < 0)
    )
      throw Error("Invalid limit");
    if (engine === "Rust") {
      const c = [...s.criteria].sort((a, b) =>
        a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
      );
      nearestReversal(s, { limit: 0 });
      wasm ??= (
        await WebAssembly.instantiateStreaming(
          fetch(new URL("./kernel.wasm", import.meta.url)),
        )
      ).instance.exports;
      load = performance.now() - t;
      c.forEach(({ w, a, b }, i) => wasm.set(i, w, a, b));
      const d = wasm.run(
        c.length,
        Math.min(s.limit ?? Infinity, 4 ** c.length),
      );
      const vectors = Array.from({ length: wasm.count() }, (_, j) =>
        c.map((_, i) => (wasm.at(j) >> (2 * (c.length - i - 1))) & 3),
      );
      return postMessage({
        load,
        memory: wasm.memory.buffer.byteLength,
        r: {
          revision: s.revision,
          status: d >= 0 ? "ok" : ["none", "tie", "zero", "incomplete"][-d - 1],
          checked: wasm.checked(),
          distance: d >= 0 ? d : null,
          vectors,
        },
      });
    }
    if (engine === "ROOC") {
      nearestReversal(s, { limit: 0 });
      const { ModelBuilder, sum } = await import("@specy/rooc");
      load = performance.now() - t;
      t = performance.now();
      const m = new ModelBuilder(),
        c = s.criteria;
      const sign = Math.sign(c.reduce((v, x) => v + x.w * (x.a - x.b), 0));
      if (sign) {
        const x = c.map((_, i) => m.var("x" + i, m.int(0, 3))),
          d = c.map((_, i) => m.var("d" + i, m.int(0, 3)));
        const constraints = x.flatMap((v, i) => [
          d[i].ge(v.sub(c[i].w)),
          d[i].ge(v.mul(-1).add(c[i].w)),
        ]);
        m.minimize(sum(d));
        for (const constraint of constraints) m.with(constraint);
        try {
          const solution = m
            .with(sum(x).ge(1))
            .with(sum(x.map((v, i) => v.mul(sign * (c[i].b - c[i].a)))).ge(1))
            .solve();
          minimum = d.reduce((n, v) => n + solution.valueOf(v), 0);
        } catch (e) {
          if (!String(e).includes("infeasible")) throw e;
          minimum = -1;
        }
      }
      solve = performance.now() - t;
    }
    const r = nearestReversal(s, { limit: s.limit });
    if (
      r.status !== "incomplete" &&
      minimum !== null &&
      minimum !== (r.distance ?? -1)
    )
      throw Error("unverified minimum");
    postMessage({ r, load, solve });
  } catch (e) {
    postMessage({ error: String(e).slice(0, 180) });
  }
};

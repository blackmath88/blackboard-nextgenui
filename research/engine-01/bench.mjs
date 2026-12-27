import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch(),
  p = await b.newPage();
p.on("pageerror", (e) => console.error(e));
await p.goto("http://localhost:44801");
await p.click("#all");
await p.waitForSelector("#choices button", { timeout: 7000 });
assert.equal(await p.locator("#choices button").count(), 3);
await p.locator("#choices button").first().click();
await p.screenshot({ path: "/tmp/study.png", fullPage: true });
await p.click("#preview button:last-child");
await p.locator("#choices button").last().click();
await p.click("#preview button");
await p.reload();
assert.match(await p.innerText("#score"), /Harbour Hall 76/);
const rows = await p.evaluate(async () => {
  const results = [];
  for (const n of [3, 10])
    for (const dom of [false, true]) {
      const s = lab.sample(n, dom),
        expected = (await lab.run("TS", s)).r;
      for (const engine of ["TS", "Worker", "ROOC", "Rust"]) {
        const cold = await lab.run(engine, s);
        const check = (o) => {
          if (JSON.stringify(o.r) !== JSON.stringify(expected))
            throw Error(engine + JSON.stringify(o));
        };
        check(cold);
        const w = lab.worker(),
          call = (engine) =>
            new Promise((res) => {
              w.onmessage = (e) => res(e.data);
              w.postMessage({ s, engine });
            });
        await call("ping");
        const run = () => (engine === "TS" ? lab.run(engine, s) : call(engine));
        check(await run());
        const times = [],
          transfer = [],
          gap = [];
        for (let i = 0; i < 9; i++) {
          let t = performance.now();
          await call("ping");
          transfer.push(performance.now() - t);
          t = performance.now();
          const tick = new Promise((ok) =>
            setTimeout(() => ok(performance.now() - t), 0),
          );
          const r = await run();
          times.push(performance.now() - t);
          gap.push(await tick);
          check(r);
        }
        const median = (a) => a.sort((a, b) => a - b)[4];
        results.push({
          n,
          dom,
          engine,
          cold: cold.ms,
          load: cold.load,
          solve: cold.solve,
          memory: cold.memory,
          median: median(times),
          tail: times[8],
          ping: median(transfer),
          maxDelay: Math.max(...gap),
        });
        w.terminate();
      }
    }
  for (const engine of ["Worker", "Rust", "ROOC"]) {
    for (const limit of [0, 14, 2 ** 35]) {
      const input = { ...lab.sample(2), limit };
      const expected = (await lab.run("TS", input)).r;
      if (
        JSON.stringify((await lab.run(engine, input)).r) !==
        JSON.stringify(expected)
      )
        throw Error("budget mismatch " + engine);
    }
    const job = lab.run(engine, lab.sample(10));
    lab.stop();
    if ((await job).error !== "cancelled") throw Error("stop");
    for (let i = 0; i < 12; i++) {
      const s = lab.sample(3);
      s.criteria[0].w = i % 4;
      s.criteria[1].w = Math.floor(i / 4);
      const expected = (await lab.run("TS", s)).r;
      if (
        JSON.stringify((await lab.run(engine, s)).r) !==
        JSON.stringify(expected)
      )
        throw Error(engine + i);
    }
  }
  return results;
});
console.log(JSON.stringify({ chromium: b.version(), rows }, null, 2));
await b.close();

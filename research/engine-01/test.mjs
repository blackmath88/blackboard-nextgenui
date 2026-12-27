import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const b = await chromium.launch(),
  p = await b.newPage();
p.on("pageerror", console.error);
await p.goto("http://localhost:44805");
await p.waitForSelector("canvas", { timeout: 5000 });
fs.mkdirSync("samples", { recursive: true });
for (const mode of ["normal", "compact", "mono"]) {
  await p.selectOption("#mode", mode);
  const r = await p.evaluate(async (mode) => {
    const input = { ...lab.defaults, mode };
    const initial = await lab.compare(input);
    const timings = [];
    for (let i = 0; i < 6; i++) {
      const next = await lab.compare(input);
      timings.push(next.stats);
      for (let k = 0; k < 2; k++)
        if (
          !next.images[k].data.every((v, j) => v === initial.images[k].data[j])
        )
          throw Error("pixel instability");
    }
    const png = initial.images.map((im) => {
      const c = document.createElement("canvas");
      c.width = im.width;
      c.height = im.height;
      c.getContext("2d").putImageData(im, 0, 0);
      return c.toDataURL().split(",")[1];
    });
    return { text: initial.text, svg: initial.svg, timings, png };
  }, mode);
  for (const n of ["19", "80", "60", "2", "1"]) assert.ok(r.text.includes(n));
  for (const [k, name] of ["native", "resvg", "diff"].entries())
    fs.writeFileSync(
      "samples/" + mode + "-" + name + ".png",
      Buffer.from(r.png[k], "base64"),
    );
  fs.writeFileSync("samples/" + mode + ".svg", r.svg);
  fs.writeFileSync("samples/" + mode + ".txt", r.text + "\n");
  fs.writeFileSync(
    "samples/" + mode + ".json",
    JSON.stringify(r.timings, null, 2),
  );
}
await p.evaluate(async () => {
  for (const mode of ["normal", "compact", "mono"]) {
    const { images } = await lab.compare({
      ...lab.defaults,
      mode,
      a: "W".repeat(160),
      b: "M".repeat(150),
    });
    for (const { data, width, height } of images.slice(0, 2)) {
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
          if (
            Math.min(x, y, width - x - 1, height - y - 1) < 8 &&
            data[(y * width + x) * 4] !== data[0]
          )
            throw Error("clipping");
    }
  }

  let rejected = false;
  try {
    await lab.native("", 0, 12);
  } catch {
    rejected = true;
  }
  if (!rejected) throw Error("dimensions");
  for (const bad of [
    { revision: 20 },
    { price: NaN },
    { price: 0, quiet: 0 },
    { a: "😬" },
    { mode: "infinite" },
  ]) {
    let failed = false;
    try {
      lab.card({ ...lab.defaults, ...bad });
    } catch {
      failed = true;
    }
    if (!failed) throw Error(JSON.stringify(bad));
  }
  const tie = await lab.compare({
    ...lab.defaults,
    a: "A & <B>".repeat(20),
    price: 1,
  });
  if (!tie.text.includes("70") || tie.svg.includes("<B>"))
    throw Error("tie or escaping");
});
await b.close();

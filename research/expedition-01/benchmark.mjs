// Measure equivalent full reconstructions of the same comparison strip, not FPS.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({
    viewport: { width: 960, height: 600 },
    deviceScaleFactor: 1,
  });
  const result = await p.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 300;
    const ctx = canvas.getContext("2d");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", 800);
    svg.setAttribute("height", 300);
    document.body.append(canvas, svg);
    function drawSVG(rows) {
      const nodes = rows.map((v, i) => {
        const rect = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "rect",
        );
        for (const [name, x] of Object.entries({
          x: 0,
          y: i * 10,
          width: v * 8,
          height: 8,
          fill: "#493fd5",
        }))
          rect.setAttribute(name, x);
        return rect;
      });
      svg.replaceChildren(...nodes);
    }
    function drawCanvas(rows) {
      ctx.clearRect(0, 0, 800, 300);
      ctx.fillStyle = "#493fd5";
      rows.forEach((v, i) => ctx.fillRect(0, i * 10, v * 8, 8));
    }
    const rows = Array.from({ length: 50 }, (_, i) =>
      Array.from({ length: 30 }, (_, j) => (j * 13 + i * 7) % 101),
    );
    const summary = {};
    for (const draw of [drawSVG, drawCanvas]) {
      const t = performance.now();
      draw(rows[0]);
      const cold = performance.now() - t;
      const samples = [];
      for (let i = 0; i < 31; i++) {
        const start = performance.now();
        for (const r of rows) draw(r);
        samples.push(performance.now() - start);
      }
      samples.sort((a, b) => a - b);
      summary[draw.name] = {
        cold,
        median50: samples[15],
        p95_50: samples[29],
        functionBytes: draw.toString().length,
      };
    }
    return summary;
  });
  const a = await p.locator("canvas").screenshot(),
    b = await p.locator("svg").screenshot();
  const differences = await p.evaluate(
    async (src) => {
      const pixels = await Promise.all(
        src.map(async (s) => {
          const img = new Image();
          img.src = "data:image/png;base64," + s;
          await img.decode();
          const c = document.createElement("canvas");
          c.width = 800;
          c.height = 300;
          const ctx = c.getContext("2d");
          ctx.drawImage(img, 0, 0);
          return ctx.getImageData(0, 0, 800, 300).data;
        }),
      );
      return pixels[0].reduce((n, v, i) => n + (v !== pixels[1][i]), 0);
    },
    [a, b].map((v) => v.toString("base64")),
  );
  assert.equal(differences, 0);
  const files = ["model.js", "views.js", "app.js", "style.css", "index.html"];
  const raw = Buffer.concat(
    files.map((f) => readFileSync("site/visualization/" + f)),
  );
  console.log(
    JSON.stringify(
      {
        browser: browser.version(),
        arch: process.arch,
        differences,
        result,
        files,
        bytes: raw.length,
        gzip: gzipSync(raw).length,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}

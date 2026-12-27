import "./style.css";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import wasm from "@resvg/resvg-wasm/index_bg.wasm?url";
import font from "./inter.ttf?url";
import { card, native } from "./export.mjs";
const bytes = new Uint8Array(await (await fetch(font)).arrayBuffer());
const family = await new FontFace("Inter", bytes).load();
document.fonts.add(family);
const embedded =
  "<style>@font-face{font-family:Inter;src:url(data:font/ttf;base64," +
  btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")) +
  ') format("truetype")}</style>';
const start = performance.now();
await initWasm(fetch(wasm));
const init = performance.now() - start;
const defaults = {
  revision: 19,
  current: 19,
  a: "Old Mill",
  b: "Harbour Hall",
  price: 2,
  quiet: 1,
  mode: "normal",
};
async function compare(input) {
  const { width, height, svg, text } = card(input);
  const begin = performance.now();
  const a = await native(
    svg.replace("<desc>", embedded + "<desc>"),
    width,
    height,
  );
  const split = performance.now();
  const instance = new Resvg(svg, {
    font: {
      fontBuffers: [bytes],
      defaultFontFamily: "Inter",
      loadSystemFonts: false,
    },
  });
  const rendered = instance.render();
  const b = new ImageData(
    new Uint8ClampedArray(rendered.pixels),
    width,
    height,
  );
  rendered.free();
  instance.free();
  const finish = performance.now();
  const diff = new ImageData(width, height);
  let changed = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const d = Math.max(
      ...[0, 1, 2, 3].map((k) => Math.abs(a.data[i + k] - b.data[i + k])),
    );
    if (d) changed++;
    diff.data.set([d, d, d, 255], i);
  }
  return {
    text,
    svg,
    images: [a, b, diff],
    stats: {
      init,
      native: split - begin,
      resvg: finish - split,
      changed,
      width,
      height,
    },
  };
}
const $ = (id) => document.getElementById(id);
document.querySelector("main").innerHTML =
  `<small>Blackboard / print proof</small><h1>What travels with the decision?</h1><label>Format <select id=mode><option>normal</option><option>compact</option><option>mono</option></select></label><button id=tie>Toggle tie</button><p id=text></p><section id=plates></section><output id=stats></output>`;
let price = 2;
async function show() {
  const r = await compare({ ...defaults, price, mode: $("mode").value });
  $("text").textContent = r.text;
  $("plates").replaceChildren();
  r.images.forEach((im, i) => {
    const h = document.createElement("h2"),
      c = document.createElement("canvas");
    h.textContent = ["Browser", "resvg", "Pixel differences"][i];
    c.width = im.width;
    c.height = im.height;
    c.getContext("2d").putImageData(im, 0, 0);
    $("plates").append(h, c);
  });
  $("stats").textContent = r.stats.changed + " pixels differ";
}
$("mode").onchange = show;
$("tie").onclick = () => {
  price = price === 1 ? 2 : 1;
  show();
};
window.lab = { card, defaults, compare, native };
await show();

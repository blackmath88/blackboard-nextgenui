import { nearestReversal } from "./engine.ts";
export const sample = (n = 2, dom = false) => ({
  revision: 1,
  criteria: Array.from({ length: n }, (_, i) => ({
    id: String(i),
    a: i === 1 ? 2 : 5,
    b: dom ? 1 : i === 1 ? 5 : 2,
    w: i === 0 ? 2 : i === 1 ? 1 : 0,
  })),
});
let active;
export function stop() {
  active?.();
}
export async function run(engine, s) {
  const t = performance.now();
  const out =
    engine === "TS"
      ? { r: nearestReversal(s, { limit: s.limit }) }
      : await new Promise((resolve, reject) => {
          const w = new Worker(new URL("./worker.js", import.meta.url), {
            type: "module",
          });
          const end = (v) => {
            clearTimeout(timer);
            w.terminate();
            active = null;
            resolve(v);
          };
          active = () => end({ error: "cancelled" });
          const timer = setTimeout(() => end({ error: "timeout" }), 5000);
          w.onmessage = (e) => end(e.data);
          w.onerror = (e) => end({ error: e.message || "worker failure" });
          w.postMessage({ engine, s });
        });
  return { ...out, ms: performance.now() - t };
}
window.lab = {
  sample,
  run,
  stop,
  worker: () =>
    new Worker(new URL("./worker.js", import.meta.url), { type: "module" }),
};
import "./style.css";
import { adopt } from "./host.mjs";
import { Effect, Context } from "effect";
const Engine = Context.Service("research/nearestReversal/v1");
function execute(name, s) {
  return Effect.runPromise(
    Effect.provideService(
      Effect.flatMap(Engine, (f) => Effect.promise(() => f(s))),
      Engine,
      (x) => run(name, x),
    ),
  );
}
const $ = (id) => document.getElementById(id);
const key = "reversal-v1";
let journal = JSON.parse(localStorage.getItem(key) || "[]");
let s = sample(),
  epoch = 0;
if (journal.length) {
  const last = journal.at(-1);
  s = sample(last.weights.length);
  s.revision = last.revision + 1;
  s.criteria.forEach((x, i) => (x.w = last.weights[i]));
}
document.querySelector("main").innerHTML =
  `<small>Blackboard &nbsp; / &nbsp; Priority study &nbsp; 01</small>
<h1>How little would have to change for the other venue to win?</h1>
<section><div class=row><label>Criteria <select id=size><option>2</option><option>3</option><option>10</option></select></label><label>Compute <select id=method><option>TS</option><option>Worker</option><option>ROOC</option><option>Rust</option></select></label></div><div class=row id=weights></div><div id=score></div><output id=explain></output></section>
<section><button class=primary id=find>Find nearest change</button><button id=all>Compare all</button><button id=stop>Cancel</button><p><output aria-live=polite id=report></output></p><div id=choices></div><div id=preview></div></section><details><summary>Adopted weights · local study</summary><pre id=history></pre></details>`;
function scores(v) {
  const total = v.reduce((a, b) => a + b, 0);
  return total
    ? ["a", "b"]
        .map((k, i) => {
          const parts = v.map((w, j) => w * s.criteria[j][k]);
          return (
            (i ? "Harbour Hall" : "Old Mill") +
            "  " +
            +((20 * parts.reduce((a, b) => a + b)) / total).toFixed(2) +
            "  (" +
            parts.join(" + ") +
            ")"
          );
        })
        .join("\n")
    : "No ranking";
}
function reset() {
  epoch++;
  stop();
  for (const k of ["report", "choices", "preview"]) $(k).replaceChildren();
  $("score").textContent = scores(s.criteria.map((x) => x.w));
  $("explain").textContent =
    "Revision " +
    s.revision +
    " · Score = 20 × sum of contributions / total weight. Ties do not reverse the winner.";
  $("history").textContent =
    journal
      .map((x) => "Revision " + x.revision + " → " + x.weights.join(", "))
      .join("\n") || "No changes adopted.";
}
function draw() {
  $("size").value = s.criteria.length;
  $("weights").replaceChildren();
  s.criteria.forEach((x, i) => {
    const l = document.createElement("label");
    l.textContent =
      (["Price", "Quiet"][i] || "Factor " + (i + 1)) +
      " " +
      x.a +
      "/" +
      x.b +
      " ";
    const el = document.createElement("select");
    for (let j = 0; j <= 3; j++) el.add(new Option(j, j));
    el.value = x.w;
    el.onchange = () => {
      x.w = +el.value;
      s.revision++;
      reset();
    };
    l.append(el);
    $("weights").append(l);
  });
  reset();
}
$("size").onchange = (e) => {
  s = { ...sample(+e.target.value), revision: s.revision + 1 };
  draw();
};
$("stop").onclick = () => {
  reset();
  $("report").textContent = "Cancelled · no preview";
};
async function ask(names) {
  reset();
  const request = epoch;
  $("report").textContent = "Searching…\n";
  let result, signature;
  for (const name of names) {
    const out = await execute(name, structuredClone(s));
    if (epoch !== request) return;
    if (name === names[0]) $("report").textContent = "";
    const r = out.r;
    $("report").textContent +=
      name +
      " · " +
      out.ms.toFixed(2) +
      " ms · " +
      (out.error || r.status + " · " + r.checked + " checked") +
      "\n";
    if (!r || (signature && JSON.stringify(r) !== signature)) {
      $("report").textContent += "No verified consensus · preview withheld";
      return;
    }
    signature = JSON.stringify(r);
    if (r.status === "ok") result = r;
  }
  if (!result) return;
  $("choices").textContent =
    "Minimum change " + result.distance + " · Preview\n";
  for (const v of result.vectors) {
    const b = document.createElement("button");
    b.textContent = v.join(" / ");
    b.onclick = () => {
      $("preview").innerHTML =
        "<p></p><button class=primary>Adopt priorities</button><button>Discard</button>";
      $("preview").firstChild.textContent = scores(v) + "\nSelection unchanged";
      $("preview").lastChild.onclick = () => $("preview").replaceChildren();
      $("preview").querySelector("button").onclick = () => {
        try {
          journal = adopt(
            s,
            { ...result, choice: v },
            "owner",
            JSON.parse(localStorage.getItem(key) || "[]"),
          );
        } catch {
          reset();
          $("report").textContent =
            "Stale or invalid preview · reload to check adopted weights";
          return;
        }
        localStorage.setItem(key, JSON.stringify(journal));
        s.criteria.forEach((x, i) => (x.w = v[i]));
        s.revision++;
        draw();
      };
    };
    $("choices").append(b);
  }
}
$("find").onclick = () => ask([$("method").value]);
$("all").onclick = () => ask(["TS", "Worker", "ROOC", "Rust"]);
draw();

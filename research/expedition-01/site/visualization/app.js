import { render as projectRenderer } from "./views.js";
import { initial, venue, chapters, change } from "./model.js";
const $ = (s) => document.querySelector(s);
let s = initial,
  history = [],
  page,
  view = 0,
  selection = {};
const ink = "#18181b",
  muted = "#555560",
  accent = "#493fd5",
  paper = "#f6f6fc",
  grey = "#dedee7";
const fmt = (n) => (n == null ? "—" : String(+n.toFixed(1)));
const houses = [
  ["Beech", 35, 2],
  ["Reed", 55, 4],
  ["Dune", 85, 5],
];
const names = {
  report: ["Old Mill", "Harbour Hall"],
  evidence: ["Survey", "Field note", "Claim"],
  project: ["Collect", "Build", "Check", "Publish"],
  place: houses.map((h) => h[0]),
};
function tasks() {
  return names.project.map((label, i) => ({
    id: String(i),
    label,
    start: [0, 2, 4, 7][i],
    end: [2, 4, 7, 10][i],
    machine: ["Finch", "Wren", "Lark", "Finch"][i],
    depends: i ? [String(i - 1)] : [],
    status:
      s.day >= [2, 4, 7, 10][i]
        ? ["verified", "completed", "verified", "verified"][i]
        : s.day >= [0, 2, 4, 7][i]
          ? "claimed"
          : "blocked",
  }));
}
function edit(k, v) {
  if (s[k] === v) return;
  history.push(s);
  s = change(s, s.rev, k, v);
  draw();
}
function setup() {
  page = Object.hasOwn(chapters, location.hash.slice(1))
    ? location.hash.slice(1)
    : "report";
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.hash === "#" + page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  const [title, lead, views] = chapters[page];
  $("h1").textContent = title;
  $("#lead").textContent = lead;
  $("select").replaceChildren(...views.map(([v], i) => new Option(v, i)));
  view = 0;
  $("#key").replaceChildren(
    ...names[page].map((name, i) => {
      const b = document.createElement("button");
      b.textContent = name;
      b.onclick = () => select(i);
      return b;
    }),
  );
  const ranges = {
    report: [
      ["price", "Price", 0, 3],
      ["quiet", "Quiet", 0, 3],
    ],
    place: [["limit", "Minutes", 30, 100]],
    project: [["day", "Day", 0, 10]],
    evidence: [],
  };
  $("#control").innerHTML = ranges[page]
    .map(
      ([k, label, min, max]) =>
        "<label>" +
        label +
        '<input type="range" name="' +
        k +
        '" min="' +
        min +
        '" max="' +
        max +
        '"><output></output></label>',
    )
    .join("");
  for (const el of document.querySelectorAll("input"))
    el.oninput = () => edit(el.name, +el.value);
  if (page === "evidence") {
    const b = document.createElement("button");
    b.onclick = () => edit("withdrawn", !s.withdrawn);
    $("#control").append(b);
  }
  draw();
}
function select(i) {
  selection[page] = i;
  draw();
}
function draw() {
  const w = $("#figure").clientWidth,
    mid = w / 2;
  const idx = selection[page] ?? 0,
    labels = names[page],
    [title, family] = chapters[page][2][view];
  const { scores, winner } = venue(s),
    jobs = tasks();
  let svg = "",
    data = "",
    caption = "";
  const color = (i) => (i === idx ? accent : muted);
  function tag(name, attrs, t = "") {
    svg += "<" + name + " " + attrs + ">" + t + "</" + name + ">";
  }
  function rect(a, b, c, d, fill = paper) {
    tag(
      "rect",
      'x="' +
        a +
        '" y="' +
        b +
        '" width="' +
        c +
        '" height="' +
        d +
        '" fill="' +
        fill +
        '"',
    );
  }
  function line(a, b, c, d, stroke = grey, r = 1) {
    tag(
      "line",
      'x1="' +
        a +
        '" y1="' +
        b +
        '" x2="' +
        c +
        '" y2="' +
        d +
        '" stroke="' +
        stroke +
        '" stroke-width="' +
        r +
        '"',
    );
  }
  function dot(a, b, i, r = 7) {
    tag(
      "circle",
      'cx="' + a + '" cy="' + b + '" r="' + r + '" fill="' + color(i) + '"',
    );
  }
  function text(a, b, t, fill = ink, anchor = "start", size = 14) {
    tag(
      "text",
      'x="' +
        a +
        '" y="' +
        b +
        '" fill="' +
        fill +
        '" font-size="' +
        size +
        '" text-anchor="' +
        anchor +
        '"',
      t,
    );
  }
  function row(i, fn) {
    svg += '<g data-id="' + i + '">';
    fn();
    svg += "</g>";
  }
  function bar(i, y, name, value, fraction) {
    row(i, () => {
      text(0, y, name, color(i));
      text(w, y, value, color(i), "end", 18);
      rect(0, y + 12, w, 14);
      rect(0, y + 12, w * fraction, 14, color(i));
    });
  }
  const show = (i, a, b, t) => {
    dot(a, b, i);
    text(a, b - 17, t, color(i), "middle");
  };
  if (page === "report") {
    const { price: p, quiet: q } = s;
    data =
      labels
        .map(
          (name, i) =>
            name +
            " · Price " +
            [5, 2][i] +
            " / Quiet " +
            [2, 5][i] +
            " → " +
            fmt(scores[i]),
        )
        .join("\n") +
      "\nPriorities " +
      p +
      " : " +
      q +
      " · Venue notes r1";
    caption =
      !p && !q
        ? "Choose a positive priority to compare venues."
        : (p === q
            ? "Equal priorities leave the venues tied."
            : winner +
              " by " +
              fmt(Math.abs(scores[0] - scores[1])) +
              " points because " +
              (q > p ? "quiet" : "price") +
              " carries more weight.") +
          " Selected score for " +
          labels[idx] +
          ": " +
          fmt(scores[idx]) +
          "/100.";
    if (view === 3) {
      const d = Math.min(50, (w - 60) / 4),
        start = mid - 2 * d + 10;
      text(mid, 16, "Price →   ·   Quiet ↑", muted, "middle");
      for (let a = 0; a < 4; a++)
        for (let b = 0; b < 4; b++) {
          const l = start + a * d,
            y = 26 + (3 - b) * d;
          svg += '<g data-price="' + a + '" data-quiet="' + b + '">';
          rect(
            l,
            y,
            d - 2,
            d - 2,
            a === p && b === q
              ? ink
              : a === b
                ? paper
                : a > b
                  ? "#dedaff"
                  : "#cceae7",
          );
          text(
            l + d / 2,
            y + d / 2 + 4,
            !a && !b ? "–" : a === b ? "=" : a > b ? "M" : "H",
            a === p && b === q ? "white" : ink,
            "middle",
          );
          svg += "</g>";
          if (!a) text(l - 12, y + d / 2 + 4, b, muted, "end");
          if (!b) text(l + d / 2, y + d + 15, a, muted, "middle");
        }
      text(mid, 269, "M  Old Mill     H  Harbour Hall", muted, "middle");
    } else if (view === 7) {
      ["Venue", "Price", "Quiet", "Score"].forEach((v, i) =>
        text([0, w * 0.56, w * 0.78, w][i], 36, v, muted, i ? "end" : "start"),
      );
      labels.forEach((v, i) =>
        row(i, () => {
          line(0, 55 + i * 80, w, 55 + i * 80);
          [v, [5, 2][i], [2, 5][i], fmt(scores[i])].forEach((v, j) =>
            text(
              [0, w * 0.56, w * 0.78, w][j],
              105 + i * 80,
              v,
              color(i),
              j ? "end" : "start",
            ),
          );
        }),
      );
    } else if (view === 1 || view === 5) {
      const rank = view === 1;
      text(14, 25, rank ? "Initial" : "Price");
      text(w - 14, 25, rank ? "Draft" : "Quiet", ink, "end");
      labels.forEach((v, i) =>
        row(i, () => {
          const a = rank ? [80, 60][i] : [100, 40][i],
            b = rank ? scores[i] : [40, 100][i],
            y = (n) => 250 - n * 1.8;
          text(0, y(a) + 5, v, color(i));
          if (b !== null) {
            line(110, y(a), w - 48, y(b), color(i), 3);
            dot(110, y(a), i);
            if (rank && p === q) {
              if (i === 1) {
                dot(w - 48, y(b), idx);
                text(w, y(b) + 5, "70", accent, "end");
              }
            } else {
              dot(w - 48, y(b), i);
              text(w, y(b) + 5, rank ? fmt(b) : b / 20, color(i), "end");
            }
          }
        }),
      );
    } else if (view === 6) {
      text(0, 22, "Quiet priority · Price held at " + p);
      text(2, 52, "100", muted, "start", 12);
      text(2, 222, "40", muted, "start", 12);
      for (let a = 0; a < 4; a++) {
        const X = 36 + ((w - 60) * a) / 3;
        text(X, 257, a, a === q ? accent : muted, "middle");
        line(X, 45, X, 230);
      }
      labels.forEach((v, i) =>
        row(i, () => {
          let prev;
          for (let a = 0; a < 4; a++) {
            const n = venue({ price: p, quiet: a }).scores[i];
            if (n === null) continue;
            const X = 36 + ((w - 60) * a) / 3,
              Y = 300 - n * 2.4;
            if (prev) line(...prev, X, Y, color(i), 2);
            dot(X, Y, i, a === q ? 8 : 4);
            prev = [X, Y];
          }
        }),
      );
    } else
      labels.forEach((v, i) => {
        const y = 35 + i * 105,
          n = scores[i],
          part = p + q ? (20 * p * [5, 2][i]) / (p + q) : 0;
        if (view === 4) {
          row(i, () => {
            text(0, y, v, color(i));
            text(w, y, "40 – 100", muted, "end");
            rect(0.4 * w, y + 21, 0.6 * w, 4, grey);
            if (n !== null) dot(Math.min(w - 7, (n * w) / 100), y + 23, i);
          });
        } else {
          bar(i, y, v, fmt(n), n / 100);
          if (view === 2 && n !== null) {
            rect(0, y + 12, (w * part) / 100, 14, "#08756e");
            text(
              0,
              y + 50,
              "Price " + fmt(part) + "   +   Quiet " + fmt(n - part),
              muted,
            );
          }
        }
      });
  } else if (page === "evidence") {
    const off = s.withdrawn;
    const values = [
      off ? "Withdrawn" : "Supports",
      "Contradicts",
      off ? "Review needed" : "Contested",
    ];
    data =
      "Survey r2 · 14 quiet evenings of 18 · " +
      values[0] +
      "\nField note r3 · late freight train · Contradicts\nClaim r4 · Quiet after 21:00 · " +
      values[2];
    caption =
      (off
        ? "The survey no longer counts. The claim has only contrary evidence."
        : "Fourteen evenings were quiet, but a later note records a freight train.") +
      " " +
      labels[idx] +
      " · " +
      values[idx] +
      ". The accepted record stays unchanged.";
    if ([0, 3].includes(view)) {
      const flip = view === 3;
      for (let i = 0; i < 3; i++)
        row(i, () => {
          const X = i === 2 ? mid : i ? w * 0.75 : w * 0.25,
            Y = (i === 2) !== flip ? 203 : 66;
          if (i < 2)
            line(
              X,
              Y + (flip ? -23 : 42),
              mid,
              flip ? 108 : 166,
              off && !i ? grey : color(i),
              2,
            );
          show(i, X, Y, labels[i]);
          text(X, Y + 30, values[i], color(i), "middle", 13);
        });
    } else
      labels.forEach((name, i) =>
        row(i, () => {
          const Y = 48 + 84 * i;
          if (view === 2) {
            if (i < 2) line(30, Y, 30, Y + 84);
            dot(30, Y, i);
            text(49, Y + 5, "r" + (i + 2) + " · " + name, color(i));
            text(w, Y + 5, values[i], muted, "end", 12);
          }
          if (view === 1) {
            line(mid, Y - 15, mid, Y + 22);
            rect(
              i === 1 ? 0 : mid,
              Y,
              (!i && !off) || i === 1 ? mid : 0,
              12,
              i === 1 ? "#aa4334" : accent,
            );
            text(0, Y - 10, name);
            text(w, Y - 10, values[i], color(i), "end");
          }
          if (view === 4) {
            rect(0, Y - 24, w, 52, i === idx ? "#efedff" : paper);
            text(10, Y + 6, ["01  Acquire", "02  Compare", "03  Decide"][i]);
            text(w - 10, Y + 6, values[i], color(i), "end");
          }
        }),
      );
  } else if (page === "project") {
    data =
      jobs
        .map(
          (t) =>
            t.machine +
            " · " +
            t.label +
            " · days " +
            t.start +
            "–" +
            t.end +
            " · " +
            t.status,
        )
        .join("\n") +
      "\nPlan r1 · day " +
      s.day;
    const t = jobs[idx];
    caption =
      t.machine +
      " · " +
      t.label +
      " is " +
      t.status +
      " on day " +
      s.day +
      ". " +
      (idx ? "Depends on " + labels[idx - 1] + ". " : "Starts the chain. ") +
      jobs.filter((j) => j.status === "verified").length +
      " of 4 tasks verified.";
    jobs.forEach((t, i) =>
      row(i, () => {
        const y = 37 + i * 64;
        if (view === 4) {
          bar(
            i,
            y,
            t.label,
            Math.max(0, t.end - s.day) + " days",
            Math.max(0, t.end - s.day) / 10,
          );
        } else if (view === 5) {
          line(12, y, 12, i === 3 ? y : y + 64);
          dot(12, y, i);
          text(
            34,
            y + 5,
            t.machine + " → " + (jobs[i + 1]?.machine ?? "Owner"),
            color(i),
          );
          text(w, y + 5, t.label, muted, "end");
        }
      }),
    );
  } else {
    const eligible = houses.filter((h) => h[1] <= s.limit);
    data =
      houses
        .map(([n, t, q]) => n + " · " + t + " min · quiet " + q + "/5")
        .join("\n") +
      "\nTimetable r1 · limit " +
      s.limit;
    caption =
      (eligible.length
        ? eligible.at(-1)[0] +
          " is the quietest option within " +
          s.limit +
          " minutes."
        : "No trip meets the time limit.") +
      " " +
      labels[idx] +
      " takes " +
      houses[idx][1] +
      " minutes.";
    if (view === 0) {
      text(5, 249, "Copenhagen");
      dot(16, 217, 4);
      houses.forEach((_, i) =>
        line(
          16,
          217,
          [0.32, 0.83, 0.58][i] * w,
          [145, 111, 45][i],
          color(i),
          2,
        ),
      );
    }
    if (view === 2) {
      text(0, 20, "Quiet ↑");
      text(w, 260, "Minutes →", muted, "end");
      line(
        20 + ((w - 50) * s.limit) / 100,
        30,
        20 + ((w - 50) * s.limit) / 100,
        230,
        accent,
      );
    }
    houses.forEach(([n, t, q], i) =>
      row(i, () => {
        const y = 46 + 80 * i;
        if (view === 0) {
          const X = [0.32, 0.83, 0.58][i] * w,
            Y = [145, 111, 45][i];
          show(i, X, Y, n);
          text(X, Y + 23, t + " min", color(i), "middle");
        }
        if (view === 1) {
          bar(i, y, n, t + " min", t / 100);
          line((s.limit * w) / 100, y + 7, (s.limit * w) / 100, y + 32, ink, 2);
        }
        if (view === 2)
          show(i, 20 + ((w - 50) * t) / 100, 254 - q * 40, n + " · " + q);
        if (view === 3) {
          text(0, y, n, color(i));
          text(w, y, t + "–" + (t + 10) + " min", ink, "end");
          line(0, y + 20, w, y + 20);
          rect((w * t) / 100, y + 14, 0.1 * w, 12, color(i));
        }
        if (view === 4) {
          text(0, y, n);
          text(mid, y, q + "/5", muted, "middle");
          text(w, y, t <= s.limit ? "In range" : "Too far", color(i), "end");
          line(0, y + 16, w, y + 16);
        }
      }),
    );
  }
  $("#number").textContent =
    "Figure " + (Object.keys(chapters).indexOf(page) + 1) + "." + (view + 1);
  $("#rev").textContent = "Draft r" + s.rev;
  $("#family").textContent =
    family + " · " + (view === 0 ? "Reference" : "Experiment");
  const compact = page === "report" && [0, 2, 4].includes(view);
  $("#figure").style.minHeight = compact ? "0" : "240px";
  const focused =
    document.activeElement.closest("#figure [data-id]")?.dataset.id;
  $("#figure").innerHTML =
    '<svg width="' +
    w +
    '" height="' +
    (compact ? 224 : 280) +
    '"  aria-hidden="true">' +
    svg +
    "</svg>";
  if (page === "project" && view < 4)
    $("#figure").replaceChildren(
      projectRenderer(
        ["timeline", "network", "lanes", "matrix"][view],
        jobs,
        String(idx),
        w,
      ),
    );
  if (focused)
    document
      .querySelector('#figure [data-id="' + focused + '"]')
      ?.focus({ preventScroll: true });
  if (page === "report" && view === 3)
    caption += " Pick a cell or adjust both priorities below the map.";
  if (page === "report" && view === 4)
    caption += " Each venue can score from 40 to 100 as priorities vary.";
  if (page === "place" && view === 3)
    caption += " Allow ten extra minutes for a possible delay.";
  $("#caption").textContent = caption;
  $("#source").textContent =
    data +
    "\n\n" +
    (history.length
      ? history
          .map(
            (h) =>
              "r" +
              h.rev +
              " · weights " +
              h.price +
              "/" +
              h.quiet +
              " · survey " +
              (h.withdrawn ? "out" : "in") +
              " · day " +
              h.day +
              " · " +
              h.limit +
              " min",
          )
          .join("\n")
      : "Original synthetic snapshot");
  [...$("#key").children].forEach((b, i) =>
    b.setAttribute("aria-pressed", i === idx),
  );
  for (const el of document.querySelectorAll("input")) {
    el.value = s[el.name];
    el.nextElementSibling.value = el.value;
  }
  if (page === "evidence")
    $("#control button").textContent = s.withdrawn
      ? "Restore survey"
      : "Withdraw survey";
  $("#undo").disabled = !history.length;
}
$("#figure").onkeydown = (e) => {
  const t = e.target.closest("[data-id]");
  if (t && ["Enter", " "].includes(e.key)) {
    e.preventDefault();
    select(Number(t.dataset.id));
  }
};
$("#figure").onclick = (e) => {
  const cell = e.target.closest("[data-price]");
  if (cell) {
    const { price, quiet } = cell.dataset;
    if (s.price !== +price || s.quiet !== +quiet) {
      history.push(s);
      s = { ...s, price: +price, quiet: +quiet, rev: s.rev + 1 };
      draw();
    }
    return;
  }
  const t = e.target.closest("[data-id]");
  if (t) select(Number(t.dataset.id));
};
$("select").onchange = (e) => {
  view = +e.target.value;
  draw();
};
$("#undo").onclick = () => {
  s = { ...history.pop(), rev: s.rev + 1 };
  draw();
};
$("#reset").onclick = () => {
  s = { ...initial, rev: s.rev + 1 };
  selection = {};
  history = [];
  setup();
};
$("#export").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        [
          "Synthetic study",
          $("h1").textContent,
          $("#rev").textContent,
          $("#caption").textContent,
          $("#source").textContent,
        ].join("\n\n"),
      ],
      { type: "text/plain" },
    ),
  );
  a.download = page + ".txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
onhashchange = setup;
setup();
let lastWidth = 0;
new ResizeObserver(([entry]) => {
  const width = entry.contentRect.width;
  if (width !== lastWidth) {
    lastWidth = width;
    requestAnimationFrame(draw);
  }
}).observe($("article"));

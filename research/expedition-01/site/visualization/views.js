/**
 * Four-task SVG views. Pass the host's content width in CSS pixels on resize.
 * Delegate click and Enter/Space to event.target.closest('[data-id]') in the
 * host; preserve focus there if replacing a focused view. No global IDs.
 * Durations span [start, end]; zero-duration tasks are drawn as milestones.
 */
const NS = "http://www.w3.org/2000/svg";
const font = "system-ui, sans-serif";
const ink = "#18181b",
  accent = "#493fd5",
  muted = "#56565f";
const rule = "#d9d9df",
  paper = "#fff";
const states = ["claimed", "verified", "blocked", "completed"];
const titles = new Map([
  ["timeline", "Timeline"],
  ["network", "Dependencies"],
  ["lanes", "Machine lanes"],
  ["matrix", "Verification"],
]);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function add(parent, tag, attrs = {}, value) {
  const el = document.createElementNS(NS, tag);
  for (const [key, val] of Object.entries(attrs))
    el.setAttribute(key, String(val));
  if (value !== undefined) el.textContent = value;
  if (parent) parent.appendChild(el);
  return el;
}

function box(g, x, y, width, height, fill, attrs) {
  return add(g, "rect", { x, y, width, height, fill, ...attrs });
}
function line(g, x1, y1, x2, y2, stroke = rule, weight = 1) {
  return add(g, "line", { x1, y1, x2, y2, stroke, "stroke-width": weight });
}

export function render(kind, rows, selected, width) {
  if (!titles.has(kind)) throw new RangeError("Unknown task view");
  if (!Number.isFinite(width) || width <= 0)
    throw new RangeError("Invalid width");
  const w = Math.max(300, Math.floor(width));
  const pad = w < 480 ? 14 : 22,
    right = w - pad,
    span = right - pad;
  const byId = new Map(rows.map((r) => [r.id, r]));
  const title = titles.get(kind);
  const svg = add(null, "svg", {
    xmlns: NS,
    width: w,
    role: "group",
    "aria-label": title,
    "font-family": font,
    fill: ink,
    "data-view": kind,
  });
  svg.style.display = "block";
  svg.style.maxWidth = "100%";
  svg.style.height = "auto";
  svg.style.fontVariantNumeric = "tabular-nums";
  add(svg, "title", {}, title);
  add(
    svg,
    "desc",
    {},
    kind === "network"
      ? "Arrows point from prerequisites to the tasks that require them."
      : kind === "matrix"
        ? "A check marks the current status in each row."
        : "Time runs from day 0 to day 10. Diamonds indicate milestones.",
  );
  // Static, scoped focus treatment. The native outline remains the fallback.
  svg.setAttribute("data-task-chart", "");
  add(
    svg,
    "style",
    {},
    'svg[data-task-chart] > g[role="button"]:focus-visible {' +
      "outline:2px solid #18181b;outline-offset:2px}",
  );
  box(svg, 0, 0, "100%", "100%", paper);

  // Measure only, never rasterize. The returned SVG need not be mounted.
  const measure = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  const graphemes =
    typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
      : null;
  function length(s, size, weight) {
    if (!measure) return Array.from(s).length * size;
    measure.font = weight + " " + size + "px " + font;
    return measure.measureText(s).width;
  }
  function label(
    g,
    x,
    y,
    value,
    size = 13,
    weight = 400,
    fill = ink,
    max = Infinity,
    anchor = "start",
  ) {
    const raw = String(value).replace(/\s+/gu, " ").trim();
    let s = raw;
    if (length(s, size, weight) > max - 2) {
      const chars = graphemes
        ? Array.from(graphemes.segment(s), (v) => v.segment)
        : Array.from(s);
      let lo = 0,
        hi = chars.length;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (length(chars.slice(0, mid).join("") + "…", size, weight) <= max - 2)
          lo = mid;
        else hi = mid - 1;
      }
      s = chars.slice(0, lo).join("") + "…";
    }
    const el = add(
      g,
      "text",
      {
        x,
        y,
        fill,
        "font-size": size,
        "font-weight": weight,
        "text-anchor": anchor,
        "aria-hidden": "true",
      },
      s,
    );
    if (s !== raw) add(el, "title", {}, raw);
    return el;
  }
  // Prefer a word break when the remainder fits on the second line.
  function lines(value, size, max) {
    const s = String(value).replace(/\s+/gu, " ").trim();
    if (length(s, size, 600) <= max - 2) return [s];
    const chars = graphemes
      ? Array.from(graphemes.segment(s), (v) => v.segment)
      : Array.from(s);
    let split = 0,
      space = 0;
    while (
      split < chars.length &&
      length(chars.slice(0, split + 1).join(""), size, 600) <= max - 2
    ) {
      if (chars[split] === " ") space = split;
      split++;
    }
    if (space && length(chars.slice(space + 1).join(""), size, 600) <= max - 2)
      split = space;
    return [
      chars.slice(0, split).join(""),
      chars.slice(split).join("").trimStart(),
    ];
  }
  const color = (r) => (r.id === selected ? accent : ink);
  const timing = (r) =>
    r.start === r.end
      ? "Day " + r.start
      : "Day " + r.start + " to day " + r.end;
  function task(r, x, y, bw, bh) {
    const deps = r.depends.map((id) => byId.get(id)?.label ?? id);
    const name = [
      r.label,
      cap(r.status),
      "Machine: " + r.machine,
      timing(r),
      deps.length ? "Depends on: " + deps.join(", ") : "No prerequisites",
    ].join(". ");
    const g = add(svg, "g", {
      "data-id": r.id,
      role: "button",
      tabindex: 0,
      "aria-label": name,
      "aria-pressed": r.id === selected,
      cursor: "pointer",
    });
    add(g, "title", {}, name);
    box(g, x, y, bw, bh, "transparent", {
      "pointer-events": "all",
      "data-hit": "",
    });
    if (r.id === selected && kind !== "network")
      box(g, x, y + 4, 3, bh - 8, accent);
    return g;
  }
  function heading(note) {
    label(svg, pad, 30, title, 18, 650);
    label(svg, right, 29, note, 12, 500, muted, span - 148, "end");
  }

  // Leave the scale linear even for subpixel spans; the full row/track is
  // clickable. A hairline center tick makes very short intervals discoverable.
  function scale(x0, x1, top, bottom) {
    const pos = (t) => x0 + ((x1 - x0) * t) / 10;
    const step = x1 - x0 < 340 ? 2 : 1;
    for (let t = 0; t <= 10; t += step) {
      const x = pos(t);
      label(svg, x, top - 10, t, 12, 500, muted, Infinity, "middle");
      line(svg, x, top, x, bottom);
    }
    return pos;
  }
  function interval(g, r, pos, y, h) {
    const x = pos(r.start),
      end = pos(r.end);
    if (r.start === r.end) {
      const cy = y + h / 2;
      add(g, "polygon", {
        points: [x, cy - 5, x + 5, cy, x, cy + 5, x - 5, cy].join(" "),
        fill: color(r),
        "data-milestone": r.start,
      });
    } else {
      box(g, x, y, end - x, h, color(r), { "data-interval": "" });
      if (end - x < 1)
        line(g, (x + end) / 2, y, (x + end) / 2, y + h, color(r));
    }
  }
  // Label exact dates on the plot. Prefer a full, unrounded value outside
  // the bar; if neither side fits, reverse it out of the bar itself.
  function dates(g, r, pos, y) {
    const value = r.start === r.end ? String(r.start) : r.start + "–" + r.end;
    const width = Math.ceil(length(value, 12, 500)) + 6;
    const start = pos(r.start),
      end = pos(r.end);
    const gap = r.start === r.end ? 11 : 6;
    let x,
      fill = muted;
    if (end + gap + width <= pos(10) + 3) x = end + gap;
    else if (start - gap - width >= pos(0) - 3) x = start - gap - width;
    else if (end - start >= width + 8) {
      x = start + (end - start - width) / 2;
      fill = paper;
    } else return; // Full precision remains in the tooltip and accessible name.
    if (fill !== paper) box(g, x, y, width, 18, paper);
    label(g, x + width / 2, y + 13, value, 12, 500, fill, Infinity, "middle");
  }
  function timeline() {
    heading("Days 0–10");
    const stacked = w < 490,
      top = 68;
    const x0 = stacked ? pad + 9 : pad + Math.min(224, Math.round(span * 0.34));
    const available = stacked ? span - 105 : x0 - pad - 24;
    const names = rows.map((r) => lines(r.label, 14, available));
    const extra = names.some((a) => a.length > 1) ? 21 : 0;
    const rowH = (stacked ? 66 : 62) + extra;
    const bottom = top + rowH * rows.length;
    const pos = scale(x0, right - 7, top, bottom);
    if (!stacked) label(svg, pad + 9, top - 10, "Task", 12, 500, muted);
    rows.forEach((r, i) => {
      const y = top + i * rowH,
        c = color(r);
      line(svg, pad, y, right, y);
      const g = task(r, pad, y + 1, span, rowH - 2);
      const offset = (extra - (names[i].length - 1) * 21) / 2;
      const base = y + (stacked ? 23 : 25) + offset;
      if (stacked) box(g, pad + 5, y + 5, span - 5, 26 + extra, paper);
      names[i].forEach((s, n) =>
        label(g, pad + 9, base + n * 21, s, 14, 600, c, available),
      );
      if (stacked)
        label(g, right - 3, base, cap(r.status), 12, 500, muted, 86, "end");
      else
        label(
          g,
          pad + 9,
          base + (names[i].length - 1) * 21 + 20,
          cap(r.status),
          12,
          400,
          muted,
        );
      const barY = y + (stacked ? 37 + extra : (rowH - 18) / 2);
      interval(g, r, pos, barY, 18);
      dates(g, r, pos, barY);
    });
    line(svg, pad, bottom, right, bottom);
    return bottom + 15;
  }

  function lanes() {
    heading("Days 0–10");
    const machines = new Map();
    for (const r of rows) {
      if (!machines.has(r.machine)) machines.set(r.machine, []);
      machines.get(r.machine).push(r);
    }
    const compact = w < 490;
    const x0 = compact ? pad + 9 : pad + Math.min(160, Math.round(span * 0.24));
    const x1 = right - 7,
      top = 68,
      trackH = 50;
    const pos = (t) => x0 + ((x1 - x0) * t) / 10;
    let y = top;
    const groups = [];
    // Pack intervals and their labels together. A lane can grow vertically
    // for simultaneous work, but nearby disjoint work can share a track.
    for (const [machine, list] of machines) {
      const ends = [],
        items = [];
      const base = y + (compact ? 29 : 6);
      for (const r of list.sort((a, b) => a.start - b.start || a.end - b.end)) {
        const size = Math.min(
          x1 - x0,
          Math.max(20, Math.ceil(length(r.label, 13, 600)) + 5),
        );
        const start = pos(r.start),
          end = pos(r.end);
        const tx = Math.min(start, x1 - size);
        const left = Math.min(tx, start) - 7,
          last = Math.max(tx + size, end) + 5;
        let track = ends.findIndex((edge) => edge + 6 <= left);
        if (track < 0) track = ends.length;
        ends[track] = last;
        items.push({ r, tx, size, left, last, ty: base + track * trackH });
      }
      groups.push({ y, machine, items });
      y = base + trackH * ends.length + 6;
    }
    scale(x0, x1, top, y);
    if (!compact) label(svg, pad, top - 10, "Machine", 12, 500, muted);
    for (const group of groups) {
      const gy = group.y;
      if (compact) box(svg, pad, gy, span, 29, paper);
      line(svg, pad, gy, right, gy);
      label(
        svg,
        pad,
        gy + (compact ? 20 : 35),
        group.machine,
        14,
        650,
        ink,
        compact ? span : x0 - pad - 15,
      );
      for (const { r, tx, size, left, last, ty } of group.items) {
        const g = task(r, left, ty, last - left, trackH - 1);
        box(g, tx - 2, ty + 2, size + 2, 20, paper);
        label(g, tx, ty + 17, r.label, 13, 600, color(r), size);
        interval(g, r, pos, ty + 26, 12);
      }
    }
    line(svg, pad, y, right, y);
    return y + 15;
  }

  function matrix() {
    heading("Current status");
    const tilted = span < 525,
      top = tilted ? 126 : 76;
    const gutter = tilted
      ? Math.max(105, Math.floor(span * 0.39))
      : Math.min(240, Math.floor(span * 0.31));
    const names = rows.map((r) => lines(r.label, 13, gutter - 15));
    const rh = names.some((a) => a.length > 1) ? 78 : 58;
    const cw = (span - gutter) / states.length;
    const cx = (i) => pad + gutter + (i + 0.5) * cw;
    label(svg, pad + 9, top - 12, "Task", 12, 500, muted);
    states.forEach((s, i) => {
      const x = cx(i) - (tilted ? 7 : 0),
        y = top - 12;
      const t = label(
        svg,
        x,
        y,
        cap(s),
        12,
        500,
        muted,
        Infinity,
        tilted ? "start" : "middle",
      );
      if (tilted)
        t.setAttribute("transform", "rotate(-68 " + x + " " + y + ")");
      line(svg, x - cw / 2, top, x - cw / 2, top + rows.length * rh);
    });
    rows.forEach((r, j) => {
      const y = top + j * rh,
        c = color(r);
      line(svg, pad, y, right, y);
      const g = task(r, pad, y + 1, span, rh - 2);
      const base = y + rh / 2 - 5 - (names[j].length - 1) * 10;
      names[j].forEach((s, n) =>
        label(g, pad + 9, base + 20 * n, s, 13, 600, c, gutter - 15),
      );
      label(
        g,
        pad + 9,
        base + 20 * (names[j].length - 1) + 19,
        r.machine,
        12,
        400,
        muted,
        gutter - 15,
      );
      states.forEach((s, i) => {
        const x = cx(i),
          mid = y + rh / 2;
        if (r.status !== s) {
          add(g, "circle", { cx: x, cy: mid, r: 2, fill: "#b7b7c0" });
          return;
        }
        add(g, "circle", { cx: x, cy: mid, r: 10, fill: c, "data-status": s });
        add(g, "path", {
          d: "M" + (x - 5) + " " + mid + "l3.5 3.5 6.5 -7",
          stroke: paper,
          "stroke-width": 2,
          fill: "none",
        });
      });
    });
    line(svg, pad, top + rows.length * rh, right, top + rows.length * rh);
    return top + rows.length * rh + 15;
  }

  function network() {
    const edges = [];
    for (const to of rows)
      for (const id of new Set(to.depends)) {
        if (byId.has(id)) edges.push({ from: byId.get(id), to });
      }
    heading(edges.length + (edges.length === 1 ? " link" : " links"));
    const levels = [],
      rank = new Map();
    while (rank.size < rows.length) {
      const next = rows.filter(
        (r) =>
          !rank.has(r) &&
          r.depends.every((id) => !byId.has(id) || rank.has(byId.get(id))),
      );
      if (!next.length) break;
      next.forEach((r) => rank.set(r, levels.length));
      levels.push(next);
    }
    const nodes = new Map(),
      top = 52,
      gap = 36;
    const widest = Math.max(0, ...levels.map((a) => a.length));
    const across =
      widest === 1 && span >= levels.length * 145 + (levels.length - 1) * gap;
    const rail =
      rank.size < rows.length ||
      edges.some((e) => rank.get(e.to) !== rank.get(e.from) + 1) ||
      (edges.length && span < widest * 120 + (widest - 1) * 14);
    let bottom;
    const cols = Math.max(1, Math.floor((span + 14) / 134));
    const count = edges.length ? widest : Math.min(cols, rows.length);
    const nodeWidth = rail
      ? span - 27 - edges.length * 8
      : across
        ? (span - gap * (levels.length - 1)) / levels.length
        : Math.min(248, (span - (count - 1) * 14) / count);
    const names = new Map(
      rows.map((r) => [r, lines(r.label, 14, nodeWidth - 24)]),
    );
    const nh = rows.some((r) => names.get(r).length > 1) ? 84 : 62;
    if (rail) {
      // Bypass intermediate boxes on independent rails, also for back edges.
      const inset = span - nodeWidth;
      const ordered = rank.size === rows.length ? levels.flat() : rows;
      ordered.forEach((r, i) =>
        nodes.set(r, { x: pad + inset, y: top + i * (nh + 12), bw: nodeWidth }),
      );
      // Long links take the outside routes. Short hops hug the boxes.
      const distance = (e) => Math.abs(nodes.get(e.from).y - nodes.get(e.to).y);
      edges.sort((a, b) => distance(b) - distance(a));
      bottom = top + ordered.length * (nh + 12) - 12;
    } else if (across) {
      const bw = nodeWidth;
      levels.forEach(([r], i) =>
        nodes.set(r, { x: pad + i * (bw + gap), y: top, bw }),
      );
      bottom = top + nh;
    } else {
      const bands = edges.length ? levels : [];
      if (!edges.length)
        for (let i = 0; i < rows.length; i += cols)
          bands.push(rows.slice(i, i + cols));
      const space = edges.length ? gap : 14;
      const bw = nodeWidth;
      bands.forEach((band, j) =>
        band.forEach((r, i) => {
          const x =
            (w - band.length * bw - (band.length - 1) * 14) / 2 + i * (bw + 14);
          nodes.set(r, { x, y: top + j * (nh + space), bw });
        }),
      );
      bottom = top + bands.length * (nh + space) - space;
    }
    edges.forEach(({ from, to }, i) => {
      const a = nodes.get(from),
        b = nodes.get(to);
      const stroke =
        from.id === selected || to.id === selected ? accent : muted;
      const link = add(svg, "g", {
        "data-from": from.id,
        "data-to": to.id,
        "aria-hidden": "true",
        "pointer-events": "none",
      });
      const port = (key, r, extent) => {
        const peers = edges.filter((e) => e[key] === r);
        if (rail && key === "to") peers.reverse();
        if (!rail) {
          const other = key === "to" ? "from" : "to";
          peers.sort((a, b) => nodes.get(a[other]).x - nodes.get(b[other]).x);
        }
        return (extent * (peers.indexOf(edges[i]) + 1)) / (peers.length + 1);
      };
      let points,
        x,
        y,
        down = false;
      if (rail) {
        const sx = pad + 2 + i * 8;
        const sy = a.y + nh / 2 - 1 + port("from", from, nh / 2);
        x = b.x;
        y = b.y + 1 + port("to", to, nh / 2);
        points = [a.x, sy, sx, sy, sx, y, x, y];
      } else if (across) {
        x = b.x;
        y = b.y + nh / 2;
        points = [a.x + a.bw, y, x, y];
      } else {
        const sx = a.x + port("from", from, a.bw);
        x = b.x + port("to", to, b.bw);
        y = b.y;
        down = true;
        points = [sx, a.y + nh, x, y - 10, x, y];
      }
      add(link, "polyline", {
        points: points.join(" "),
        fill: "none",
        stroke,
        "stroke-width": 1.5,
      });
      add(link, "path", {
        d: "M" + x + " " + y + (down ? "l-4 -7h8Z" : "l-7 -4v8Z"),
        fill: stroke,
      });
    });
    for (const [r, { x, y, bw }] of nodes) {
      const g = task(r, x, y, bw, nh),
        c = color(r);
      box(g, x, y, bw, nh, paper, {
        stroke: r.id === selected ? accent : "#9999a3",
        "stroke-width": r.id === selected ? 2 : 1,
      });
      if (r.id === selected) box(g, x, y, 4, nh, accent);
      const name = names.get(r);
      const base = y + nh / 2 - 6 - (name.length - 1) * 10.5;
      name.forEach((s, n) =>
        label(g, x + 12, base + n * 21, s, 14, 600, c, bw - 24),
      );
      label(
        g,
        x + 12,
        base + (name.length - 1) * 21 + 20,
        cap(r.status),
        12,
        400,
        muted,
        bw - 24,
      );
    }
    return bottom + 16;
  }

  const h = { timeline, network, lanes, matrix }[kind]();
  svg.setAttribute("height", h);
  svg.setAttribute("viewBox", "0 0 " + w + " " + h);
  return svg;
}

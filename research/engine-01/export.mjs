const SIZES = { normal: [900, 480], compact: [480, 300], mono: [900, 480] };
const RATINGS = [
  [5, 2],
  [2, 5],
]; // [price, quiet] for venue a, venue b
const XML = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};
const esc = (s) => s.replace(/[&<>"']/g, (c) => XML[c]);
const need = (ok, message) => {
  if (!ok) throw new RangeError(message);
};
// Deliberately generous glyph widths (em), so fallback fonts also fit.
const em = (c) =>
  /[MW@%m]/.test(c)
    ? 1.05
    : /[A-Zw#&]/.test(c)
      ? 0.85
      : /[ .,:;'!|ijl]/.test(c)
        ? 0.4
        : 0.66;
function fit(s, size, room) {
  const width = (t) => [...t].reduce((n, c) => n + em(c) * size, 0);
  if (width(s) <= room) return s;
  let out = "";
  for (const c of s) {
    if (width(out + c + "...") > room) break;
    out += c;
  }
  return out.trimEnd() + "...";
}
export function card({ revision, current, a, b, price, quiet, mode } = {}) {
  need(
    Number.isSafeInteger(revision) &&
      revision > 0 &&
      Number.isSafeInteger(current) &&
      current > 0,
    "revision and current must be positive integers",
  );
  need(revision === current, "revision conflict: preview is stale");
  need(Object.hasOwn(SIZES, mode), "mode must be normal, compact or mono");
  for (const name of [a, b])
    need(
      typeof name === "string" && /^[\x20-\x7e]+$/.test(name) && name.trim(),
      "venue names must be non-blank printable ASCII",
    );
  for (const w of [price, quiet])
    need(
      Number.isInteger(w) && w >= 0 && w <= 3,
      "weights must be integers from 0 to 3",
    );
  need(price + quiet > 0, "weights cannot both be zero");
  const [width, height] = SIZES[mode];
  const scores = RATINGS.map(([p, q]) =>
    Math.round((100 * (p * price + q * quiet)) / (5 * (price + quiet))),
  );
  const names = [a, b],
    tie = scores[0] === scores[1],
    lead = scores[0] > scores[1] ? 0 : 1;
  const weights = `Weights: price ${price}, quiet ${quiet}`;
  const result = tie
    ? "Tie: both venues fit equally well."
    : `${names[lead]} leads by ${Math.abs(scores[0] - scores[1])} points.`;
  const text = [
    `Preview, revision ${revision}.`,
    `${a}: ${scores[0]}/100.`,
    `${b}: ${scores[1]}/100.`,
    `${weights}.`,
    result,
  ].join("\n");
  const small = mode === "compact";
  const L = small
    ? {
        x: 36,
        eye: 34,
        title: 68,
        rows: [116, 176],
        foot: 242,
        end: 268,
        t: 26,
        n: 19,
        s: 24,
        m: 13,
        bar: 12,
        room: 280,
      }
    : {
        x: 72,
        eye: 66,
        title: 120,
        rows: [200, 300],
        foot: 402,
        end: 436,
        t: 42,
        n: 30,
        s: 40,
        m: 18,
        bar: 20,
        room: 540,
      };
  const c =
    mode === "mono"
      ? {
          bg: "#ffffff",
          ink: "#111111",
          soft: "#4a4a4a",
          accent: "#222222",
          track: "#dddddd",
        }
      : {
          bg: "#fbf6ee",
          ink: "#2b2520",
          soft: "#675c51",
          accent: "#9a4a2b",
          track: "#eadfd0",
        };
  const right = width - L.x;
  const t = (x, y, size, fill, body, extra = "") =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" xml:space="preserve" ${extra}>${esc(body)}</text>`;
  const rows = names
    .map((name, i) => {
      const y = L.rows[i];
      return (
        t(L.x, y, L.n, c.ink, fit(name, L.n, L.room), 'font-weight="400"') +
        t(
          right,
          y,
          L.s,
          c.ink,
          `${scores[i]}/100`,
          'font-weight="400" text-anchor="end"',
        ) +
        `<rect x="${L.x}" y="${y + L.bar}" width="${right - L.x}" height="6" rx="3" fill="${c.track}"/>` +
        `<rect x="${L.x}" y="${y + L.bar}" width="${((right - L.x) * scores[i]) / 100}" height="6" rx="3" fill="${c.accent}"/>`
      );
    })
    .join("");
  const verdict = tie
    ? result
    : `${fit(names[lead], L.m, right - L.x - L.m * 11)} leads by ${Math.abs(scores[0] - scores[1])} points.`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="'Inter', sans-serif" role="img" aria-label="${esc(text).replace(/\n/g, " ")}">` +
    `<desc>${esc(text)}</desc><rect width="100%" height="100%" fill="${c.bg}"/>` +
    t(
      L.x,
      L.eye,
      L.m,
      c.accent,
      `PREVIEW / REVISION ${revision}`,
      'font-weight="400" letter-spacing="1"',
    ) +
    t(L.x, L.title, L.t, c.ink, "Which venue fits?", 'font-weight="400"') +
    rows +
    t(L.x, L.foot, L.m, c.soft, weights) +
    t(L.x, L.end, L.m, c.ink, verdict, 'font-weight="400"') +
    "</svg>";
  return { svg, text, width, height };
}
export async function native(svg, width, height) {
  need(
    [width, height].every((n) => Number.isInteger(n) && n > 0 && n <= 4096),
    "width and height must be integers from 1 to 4096",
  );
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = Object.assign(document.createElement("canvas"), {
      width,
      height,
    });
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0, width, height);
    return context.getImageData(0, 0, width, height);
  } finally {
    URL.revokeObjectURL(url);
  }
}

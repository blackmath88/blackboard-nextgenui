/** @typedef {{rev:number,price:number,quiet:number,withdrawn:boolean,day:number,limit:number}} Snapshot */
export const initial = {
  rev: 1,
  price: 2,
  quiet: 1,
  withdrawn: false,
  day: 4,
  limit: 60,
};
export function change(s, base, k, v) {
  if (base !== s.rev) throw Error("Stale revision");
  const max = { price: 3, quiet: 3, day: 10, limit: 100 };
  if (
    k === "withdrawn"
      ? typeof v !== "boolean"
      : !Object.hasOwn(max, k) ||
        !Number.isInteger(v) ||
        v < (k === "limit" ? 30 : 0) ||
        v > max[k]
  )
    throw Error("Outside domain");
  return { ...s, [k]: v, rev: s.rev + 1 };
}
export function venue({ price: p, quiet: q }) {
  const sum = p + q,
    raw = [5 * p + 2 * q, 2 * p + 5 * q];
  return {
    scores: raw.map((n) => (sum ? (20 * n) / sum : null)),
    winner: !sum
      ? "Choose a positive priority"
      : p === q
        ? "Tie"
        : p > q
          ? "Old Mill leads"
          : "Harbour Hall leads",
  };
}
export const chapters = {
  report: [
    "Which venue should we book?",
    "Our concert needs both a low price and a quiet room. Move a priority and watch the conclusion change.",
    [
      ["Weighted scores", "Comparison"],
      ["Rank change", "Comparison"],
      ["Contributions", "Explanation"],
      ["Priority map", "Decisions"],
      ["Score range", "Quantitative"],
      ["Trade-off", "Comparison"],
      ["Quiet sweep", "Quantitative"],
      ["Rating table", "Comparison"],
    ],
  ],
  evidence: [
    "Can we still promise quiet?",
    "The survey supports the claim. A later field note disagrees. Withdraw the survey and trace the consequence.",
    [
      ["Source trail", "Relationships"],
      ["Claim balance", "Evidence"],
      ["Revision line", "Time"],
      ["Report anatomy", "Structure"],
      ["Review stages", "Process"],
    ],
  ],
  project: [
    "What can we verify today?",
    "Follow a four-task release across three machines. A completed build still needs a separate verification step.",
    [
      ["Schedule", "Time"],
      ["Dependencies", "Relationships"],
      ["By machine", "Structure"],
      ["Status matrix", "Process"],
      ["Work remaining", "Quantitative"],
      ["Handoffs", "Process"],
    ],
  ],
  place: [
    "How far is quiet enough?",
    "Three fictional summer houses near Copenhagen. Set the longest trip you would take. The map is schematic.",
    [
      ["Journey map", "Spatial"],
      ["Travel time", "Quantitative"],
      ["Quiet vs travel", "Spatial"],
      ["Arrival window", "Time"],
      ["Shortlist", "Decisions"],
    ],
  ],
};

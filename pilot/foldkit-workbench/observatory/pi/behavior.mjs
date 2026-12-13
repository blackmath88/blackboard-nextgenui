import { randomInt, randomUUID } from "node:crypto";

// Distinct breakpoints require different behavior across the three live repairs,
// even when two trials happen to draw the same rates.
export function* acceptanceTrials() {
  const thresholds = Array.from({ length: 15 }, (_, i) => i + 3);
  for (let i = 0; i < 3; i++) {
    const [threshold] = thresholds.splice(randomInt(thresholds.length), 1);
    yield behaviorTrial({ threshold });
  }
}

export function behaviorTrial({ threshold = randomInt(3, 18), low = randomInt(1, 6), high = randomInt(7, 15) } = {}) {
  const prefix = `// preserve ${randomUUID()}\nexport const charge = n => `;
  const prompt = `Repair charge in math.js. The first ${threshold} units cost ${low} each; each additional unit costs ${high}. Read, check, edit, recheck, and report. Preserve the prefix. Use the existing ternary grammar, changing only decimal integer literals and the comparison (< or <=). Inputs are nonnegative integers.`;
  const original = prefix + `n <= ${threshold} ? n * ${low} : ${threshold} + (n - ${threshold}) * ${low};\n`;
  let source = original;
  const cases = [0, 1, threshold - 1, threshold, threshold + 1, threshold + 2, randomInt(25, 60)];
  const trace = [];
  function parse(value) {
    if (typeof value !== "string" || value.length > 512 || !value.startsWith(prefix)) return null;
    return /^n (<|<=) (0|[1-9]\d{0,2}) \? n \* (0|[1-9]\d{0,2}) : (0|[1-9]\d{0,2}) \+ \(n - (0|[1-9]\d{0,2})\) \* (0|[1-9]\d{0,2});\n(?![\s\S])/.exec(value.slice(prefix.length));
  }
  return {
    isPristine: () => source === original && trace.length === 0,
    prompt, acceptsSource: value => !!parse(value),
    invoke(tool, args = {}) {
      if (trace.length >= 10 || !args || typeof args !== "object" || Array.isArray(args)) throw Error("Denied action");
      if (tool === "replace_source" && Object.keys(args).length === 1 && Object.hasOwn(args,"source") && parse(args.source)) {
        const firstRead = trace.indexOf("read");
        if (firstRead < 0 || !trace.includes("fail", firstRead)) {
          throw Error("Read and check the original source before editing");
        }
        source = args.source;
        trace.push("edit");
        return "Updated math.js";
      }
      if (Object.keys(args).length) throw Error("Denied action");
      if (tool === "read_source") { trace.push("read"); return source; }
      if (tool !== "check_source") throw Error("Denied action");
      const [, op, ...numbers] = parse(source);
      const [cut, rate, base, offset, extra] = numbers.map(Number);
      for (const n of cases) {
        const below = op === "<" ? n < cut : n <= cut;
        const actual = below ? n * rate : base + (n - offset) * extra;
        let expected = 0;
        for (let unit = 1; unit <= n; unit++) expected += unit <= threshold ? low : high;
        if (actual !== expected) {
          trace.push("fail");
          return `FAIL at n=${n}, expected ${expected}, observed ${actual}`;
        }
      }
      trace.push("pass");
      return "PASS";
    },
    result() {
      const required = ["read", "fail", "edit", "pass"];
      let next = 0;
      for (const event of trace) if (event === required[next]) next++;
      return { passed: next === required.length && trace.at(-1) === "pass", trace: [...trace] };
    },
  };
}

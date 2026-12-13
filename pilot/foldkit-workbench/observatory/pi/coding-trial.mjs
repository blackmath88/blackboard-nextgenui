// In-memory source only. No model-supplied code is executed.
import { randomUUID } from "node:crypto";

export function codingTrial() {
  const variants = [
    ["double", "n + 2", "n * 2"],
    ["previous", "n + 1", "n - 1"],
    ["square", "n + n", "n * n"],
  ];
  const [name, bug, fix] = variants[Math.floor(Math.random() * variants.length)];
  const prefix = "// preserve " + randomUUID() + "\nexport const " + name + " = n => ";
  const initial = prefix + bug + ";\n";
  const expected = prefix + fix + ";\n";
  const trace = [];
  let source = initial;
  function acceptsSource(value) {
    return typeof value === "string" && value.length <= 512 && value.startsWith(prefix) &&
      /^(?:n [*+-] (?:n|[0-9]));\n$/.test(value.slice(prefix.length)) &&
      value.endsWith(";\n");
  }
  return {
    acceptsSource,
    prompt: "Repair the arithmetic function in math.js. Read it, run checks to observe the failure, replace the complete source preserving its comment and formatting, then run checks again. Use the supplied tools. Finish with a short report.",
    invoke(tool, args = {}) {
      if (trace.length >= 10) throw Error("Trial step limit");
      if (!args || typeof args !== "object" || Array.isArray(args)) throw Error("Invalid arguments");
      if (tool === "replace_source") {
        if (Object.keys(args).length !== 1 || !Object.hasOwn(args, "source") ||
            !acceptsSource(args.source)) throw Error("Expected source only");
        const firstRead = trace.indexOf("read");
        if (firstRead < 0 || !trace.includes("fail", firstRead)) {
          throw Error("Read and check the original source before editing");
        }
        source = args.source;
        trace.push("edit");
        return "Updated math.js";
      }
      if (Object.keys(args).length) throw Error("Unexpected arguments");
      if (tool === "read_source") {
        trace.push("read");
        return source;
      }
      if (tool === "check_source") {
        // Strict reference comparison deliberately rejects equivalent rewrites.
        const ok = source === expected;
        trace.push(ok ? "pass" : "fail");
        return ok ? "PASS" : "FAIL. Keep the exact original prefix and semicolon, with one final newline. Required expression for " + name + " is " + fix;
      }
      throw Error("Unsupported tool");
    },
    result() {
      let i = 0;
      const required = ["read", "fail", "edit", "pass"];
      for (const event of trace) if (event === required[i]) i++;
      return { trace: [...trace], passed: i === 4 && source === expected && trace.at(-1) === "pass" };
    },
  };
}

import { makeProvider } from "./provider/index.ts";
import { fixtureTransport } from "./fixture.mjs";
import { Effect } from "effect";
export async function runCases(signal) {
  const results = [];
  const provider = makeProvider({
    token: async () => "fixture",
    transport: fixtureTransport(),
    timeZone: "Europe/Zurich",
  });
  const run = (effect) => Effect.runPromise(effect, { signal });
  for (const [name, steps, expected] of [
    ["Memory", ["Remember SUN-17", "Recall the marker"], "SUN-17"],
    ["Reasoning", ["Compute 7 × 8"], "56"],
    ["Coding", ["Write a JavaScript identity function"], "const identity = x => x"],
    ["Structured output", ["Return JSON with ok true"], '{"ok":true}'],
    ["Grounding", ["Read the supplied context"], "Synthetic context 42"],
  ]) {
    const start = performance.now();
    const { id } = await run(provider.create());
    let result;
    for (const text of steps)
      result = await run(provider.chat(id, text, name === "Grounding" ? expected : undefined));
    results.push(
      name +
        " · " +
        (result.reply === expected && result.metrics.schema === "valid" ? "Pass" : "Fail") +
        " · " +
        Math.round(performance.now() - start) +
        " ms",
    );
  }
  const { id } = await run(provider.create());
  const snapshots = [];
  const streamed = await run(
    provider.chat(id, "Compute 7 × 8", undefined, (text) => snapshots.push(text)),
  );
  const valid = streamed.reply === "56" && snapshots.join(",") === "5,56";
  results.push(
    "Streaming · " +
      (valid ? "Pass" : "Fail") +
      " · " +
      streamed.metrics.httpMs +
      " ms (fixture SSE)",
  );
  return { at: new Date().toISOString(), results };
}

import test from "node:test";
import assert from "node:assert/strict";
import { graphClient } from "./graph.mjs";
import { openSession } from "./runtime.mjs";
import { fixtureTransport } from "../fixture.mjs";
import { codingTrial } from "./coding-trial.mjs";
import { behaviorTrial } from "./behavior.mjs";
import { parseAction } from "./actions.mjs";

const created = (body = { id: "fixture" }) => Response.json(body, { status: 201 });
const graph = (transport = fixtureTransport()) => graphClient({ transport, token: async () => "fixture", timeZone: "UTC" });
function replies(handler) {
  let turn = 0;
  return graph(async (_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    const text = handler(++turn, message.text);
    return Response.json({ id: "fixture", messages: [message, { text }] });
  });
}
test("Pi remembers two turns, separates concurrent sessions, and resets by replacement", async t => {
  const config = graph();
  const start = async () => { const s = await openSession({ graph: config }); t.after(s.close); return s; };
  const a = await start(), b = await start();
  await a.prompt("Remember synthetic-1");
  assert.equal(await b.prompt("Recall the marker"), "Unknown");
  assert.equal(await a.prompt("Recall the marker"), "synthetic-1");
  await a.close();
  await assert.rejects(a.prompt("Recall the marker"), /Session closed/);
  assert.equal(await (await start()).prompt("Recall the marker"), "Unknown");
});
test("Pi separately consumes Graph SSE snapshots", async t => {
  const s = await openSession({ graph: graph(), streaming: true }); t.after(s.close);
  assert.equal(await s.prompt("Compute 7 × 8"), "56");
  assert.equal(s.metrics.snapshots, 2);
  assert.equal(s.metrics.incrementalReply, true);
});
test("Pi observes an intermediate snapshot before Graph delivers the final reply", async t => {
  const trial = behaviorTrial();
  let session;
  const transport = graph((_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    const snapshot = (messages, turnCount = 0) => new TextEncoder().encode(
      "data: " + JSON.stringify({ id: "fixture", turnCount, messages }) + "\n\n"
    );
    let first = true;
    const body = new ReadableStream({
      pull(controller) {
        if (first) {
          first = false;
          controller.enqueue(snapshot([{ text: '{"id":"partial","tool":"read_source","args":{}}' }]));
          return;
        }
        assert.equal(session.metrics.snapshots, 1);
        assert.equal(session.metrics.actions, 0);
        assert.deepEqual(trial.result().trace, []);
        controller.enqueue(snapshot([message, { text: '{"id":"done","final":"Fixture complete"}' }], 1));
        controller.close();
      },
    }, { highWaterMark: 0 });
    return new Response(body, { headers: { "content-type": "text/event-stream" } });
  });
  session = await openSession({ graph: transport, trial, streaming: true });
  t.after(session.close);
  assert.equal(await session.prompt(trial.prompt), "Fixture complete");
  assert.equal(session.metrics.snapshots, 2);
  assert.deepEqual(trial.result().trace, []);
});
test("Pi stops at disengagement even if a later stream frame contains an active decision", async t => {
  const trial = behaviorTrial();
  const session = await openSession({ streaming: true, trial, graph: graph((_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    const frames = [
      { id: "fixture", state: "disengagedForRai", messages: [] },
      { id: "fixture", state: "active", turnCount: 1, messages: [message,
        { text: '{"id":"read","tool":"read_source","args":{}}' }] },
    ];
    return new Response(frames.map(frame => "data: " + JSON.stringify(frame) + "\n\n").join(""),
      { headers: { "content-type": "text/event-stream" } });
  }) });
  t.after(session.close);
  await assert.rejects(session.prompt(trial.prompt), { message: "schema" });
  assert.ok(trial.isPristine());
});
test("accepted and partial HTTP replies cannot dispatch Pi tools", async t => {
  for (const status of [202, 206]) {
    const trial = behaviorTrial();
    const session = await openSession({ trial, graph: graph((_url, init) => {
      const { message } = JSON.parse(init.body);
      if (!message) return created();
      const text = '{"id":"incomplete","tool":"read_source","args":{}}';
      return Response.json({ id: "fixture", messages: [message, { text }] }, { status });
    }) });
    t.after(session.close);
    await assert.rejects(session.prompt(trial.prompt), { message: "http-" + status });
    assert.deepEqual(trial.result().trace, []);
  }
});
for (const stage of ["create", "chat"]) test("a disengaged conversation stops at " + stage, async t => {
  const trial = behaviorTrial();
  let requests = 0;
  const session = await openSession({ trial, graph: graph((_url, init) => {
    requests++;
    const { message } = JSON.parse(init.body);
    if (!message) return created({ id: "fixture", state: stage === "create" ? "disengagedForRai" : "active" });
    const text = '{"id":"read","tool":"read_source","args":{}}';
    return Response.json({ id: "fixture", state: "disengagedForRai", messages: [message, { text }] });
  }) });
  t.after(session.close);
  await assert.rejects(session.prompt(trial.prompt), { message: "schema" });
  assert.equal(requests, stage === "create" ? 1 : 2);
  assert.ok(trial.isPristine());
});
for (const fields of [{ status: "disengagedForRai" }, { state: "active", status: "disengagedForRai" }]) {
  test("Pi rejects inactive create status with " + Object.keys(fields).join(" and "), async t => {
    const trial = behaviorTrial();
    let requests = 0;
    const session = await openSession({ trial, graph: graph(() => {
      requests++;
      return created({ id: "fixture", ...fields });
    }) });
    t.after(session.close);
    await assert.rejects(session.prompt(trial.prompt), { message: "schema" });
    assert.equal(requests, 1);
    assert.ok(trial.isPristine());
  });
}
test("an unnumbered reply to another prompt cannot dispatch a tool", async t => {
  const trial = behaviorTrial();
  const session = await openSession({ trial, graph: graph((_url, init) => {
    if (!JSON.parse(init.body).message) return created();
    return Response.json({ id: "fixture", messages: [
      { text: "earlier synthetic request" },
      { text: '{"id":"stale","tool":"read_source","args":{}}' },
    ] });
  }) });
  t.after(session.close);
  await assert.rejects(session.prompt(trial.prompt), /schema/);
  assert.deepEqual(trial.result().trace, []);
});
test("Pi requires a current turn count when Graph echoes a repeated prompt", async t => {
  for (const numbered of [false, true]) {
    let turns = 0;
    const session = await openSession({ graph: graph((_url, init) => {
      const { message } = JSON.parse(init.body);
      if (!message) return created();
      turns++;
      return Response.json({ id: "fixture", turnCount: numbered ? turns : undefined,
        messages: [message, { text: numbered ? "turn " + turns : "old answer" }] });
    }) });
    t.after(session.close);
    assert.equal(await session.prompt("Repeat"), numbered ? "turn 1" : "old answer");
    await session.prompt("Different prompt");
    if (numbered) assert.equal(await session.prompt("Repeat"), "turn 3");
    else await assert.rejects(session.prompt("Repeat"), /schema/);
  }
});
test("a stale numbered Graph turn cannot dispatch a second tool", async t => {
  let requests = 0;
  const trial = behaviorTrial();
  const session = await openSession({ trial, graph: graph(async (_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    const text = JSON.stringify({ id: "call-" + ++requests, tool: "read_source", args: {} });
    return Response.json({ id: "fixture", turnCount: 1, messages: [message, { text }] });
  }) });
  t.after(session.close);
  await assert.rejects(session.prompt(trial.prompt), /schema/);
  assert.equal(requests, 2);
  assert.deepEqual(trial.result().trace, ["read"]);
});
test("a skipped Graph turn cannot dispatch a tool in an isolated session", async t => {
  const trial = behaviorTrial();
  let turns = 0;
  const session = await openSession({ trial, graph: graph(async (_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    turns++;
    const text = JSON.stringify({ id: "r" + turns, tool: "read_source", args: {} });
    // Graph may omit the first count. The next response still belongs to turn two.
    return Response.json({ id: "fixture", turnCount: turns === 1 ? undefined : 3,
      messages: [message, { text }] });
  }) });
  t.after(session.close);
  await assert.rejects(session.prompt(trial.prompt), /schema/);
  assert.equal(turns, 2);
  assert.deepEqual(trial.result().trace, ["read"]);
});
test("Pi rejects redirects and disables web grounding on buffered and streamed turns", async t => {
  for (const streaming of [false, true]) {
    const fixture = fixtureTransport();
    const payloads = [];
    const s = await openSession({ streaming, graph: graph((url, init) => {
      assert.equal(new URL(url).origin, "https://graph.microsoft.com");
      assert.equal(init.redirect, "error");
      payloads.push(JSON.parse(init.body));
      return fixture(url, init);
    }) });
    t.after(s.close);
    await s.prompt("Remember synthetic-1");
    assert.equal(await s.prompt("Recall the marker"), "synthetic-1");
    assert.deepEqual(payloads[0], {});
    assert.deepEqual(payloads.slice(1).map(p => p.contextualResources), Array(2).fill({
      webContext: { isWebEnabled: false },
    }));
  }
});
test("Pi dispatches tools and returns correlated results through the bridge", async t => {
  let source, fix;
  const trial = codingTrial();
  const transport = replies((turn, text) => {
    const call = (tool, args = {}) => JSON.stringify({ id: "t" + turn, tool, args });
    if (turn === 1) return call("read_source");
    const { toolResult } = JSON.parse(text);
    assert.equal(toolResult.id, "t" + (turn - 1));
    if (turn === 2) { source = toolResult.text; return call("check_source"); }
    if (turn === 3) {
      fix = toolResult.text.split(" is ").at(-1);
      return call("replace_source", { source: source.replace(/=> .*;/, "=> " + fix + ";") });
    }
    if (turn === 4) return call("check_source");
    assert.equal(toolResult.text, "PASS");
    return JSON.stringify({ id: "done", final: "Fixture complete" });
  });
  const s = await openSession({ graph: transport, trial }); t.after(s.close);
  assert.equal(await s.prompt(trial.prompt), "Fixture complete");
  assert.ok(s.metrics.finished && trial.result().passed);
});
for (const [label, raw] of Object.entries({
  prose: "please run read_source", shell: '{"id":"1","tool":"bash","args":{}}',
  paths: '{"id":"1","tool":"read_source","args":{"path":"../"}}',
  duplicate: '{"id":"1","id":"2","tool":"read_source","args":{}}',
  malformed: '{"id":', multiple: '{}{}', executable: '{"id":"1","tool":"replace_source","args":{"source":"process.exit()"}}',
})) test("Pi denies " + label + " before state changes", async t => {
  const trial = behaviorTrial();
  const s = await openSession({ graph: replies(() => raw), trial }); t.after(s.close);
  await assert.rejects(s.prompt(trial.prompt), /denied/);
  assert.equal(trial.isPristine(), true);
});
test("duplicate call IDs and repeated auth failures stop the loop", async t => {
  const trial = behaviorTrial();
  const action = '{"id":"one","tool":"read_source","args":{}}';
  const s = await openSession({ graph: replies(() => action), trial }); t.after(s.close);
  await assert.rejects(s.prompt(trial.prompt), /denied/);
  assert.deepEqual(trial.result().trace, ["read"]);
  let count = 0;
  const auth = await openSession({ graph: graphClient({ token: async () => { count++; throw Error("fixture"); } }) });
  t.after(auth.close); await assert.rejects(auth.prompt("test"), /authentication/);
  assert.equal(count, 1);
});
test("ten-action budget includes the final action", () => {
  const seen = new Set();
  for (let i = 0; i < 10; i++) parseAction(JSON.stringify({ id: String(i), tool:"check_source", args:{} }), seen);
  assert.throws(() => parseAction('{"id":"end","final":"done"}', seen));
});
for (const mode of ["cancel", "timeout"]) test("Pi " + mode + " interrupts transport", async t => {
  let entered;
  const ready = new Promise(resolve => { entered = resolve; });
  const config = graph((_url, { signal }) => new Promise((_, reject) => {
    entered(); signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  }));
  const s = await openSession({ graph: config, timeout: mode === "timeout" ? 100 : 5000 }); t.after(s.close);
  const keepAlive = setInterval(() => {}, 1000);
  try {
    const rejected = assert.rejects(s.prompt("test"), mode === "timeout" ? /timeout/ : /cancel|abort/i);
    await ready;
    if (mode === "cancel") await s.abort();
    await rejected;
  } finally { clearInterval(keepAlive); }
});

test("behavioral oracle accepts an equivalent fixed-grammar implementation on a known unit fixture", () => {
  const unit = behaviorTrial({ threshold: 8, low: 2, high: 9 });
  const original = unit.invoke("read_source");
  assert.match(unit.invoke("check_source"), /^FAIL/);
  const prefix = original.slice(0, original.indexOf("=> ") + 3);
  assert.throws(() => unit.invoke("replace_source", { source: prefix + "fetch('outside');\n" }));
  assert.equal(unit.invoke("read_source"), original);
  // Both branches agree at the breakpoint, so < and <= are equivalent.
  unit.invoke("replace_source", { source: prefix + "n < 8 ? n * 2 : 16 + (n - 8) * 9;\n" });
  assert.equal(unit.invoke("check_source"), "PASS");
  assert.ok(unit.result().passed);
  unit.invoke("replace_source", { source: original });
  assert.equal(unit.result().passed, false);
  assert.match(unit.invoke("check_source"), /^FAIL/);
});
test("Pi stops after a second throttle with no outer retry", async t => {
  let requests = 0;
  const s = await openSession({ graph: graph(async () => {
    requests++;
    return new Response(null, { status: 429, headers: { "retry-after": "0" } });
  }) });
  t.after(s.close);
  await assert.rejects(s.prompt("test"), /http-429/);
  assert.equal(requests, 2);
});
test("reset preserves the authenticated run's throttle budget", async t => {
  let creates = 0, chats = 0;
  const shared = graph((_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created({ id: "fixture-" + ++creates });
    if (++chats === 2) return Response.json({ id: "fixture-1", messages: [message, { text: "ok" }] });
    return new Response(null, { status: 429, headers: { "retry-after": "0" } });
  });
  const first = await openSession({ graph: shared });
  t.after(first.close);
  assert.equal(await first.prompt("synthetic first turn"), "ok");
  await first.close();
  const reset = await openSession({ graph: shared });
  t.after(reset.close);
  await assert.rejects(reset.prompt("synthetic reset"), { message: "http-429" });
  assert.equal(creates, 2);
  assert.equal(chats, 3);
});

test("the trial deadline stops a continuation after a real Pi tool result", async t => {
  const trial = behaviorTrial();
  const deadline = new AbortController();
  let chats = 0;
  const session = await openSession({ trial, deadline: deadline.signal, graph: graph((_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    if (++chats === 2) {
      assert.equal(JSON.parse(message.text).toolResult.id, "read");
      deadline.abort();
    }
    const action = { id: chats === 1 ? "read" : "check", tool: chats === 1 ? "read_source" : "check_source", args: {} };
    return Response.json({ id: "fixture", messages: [message, { text: JSON.stringify(action) }] });
  }) });
  t.after(session.close);
  await assert.rejects(session.prompt(trial.prompt), { message: "timeout" });
  assert.equal(chats, 2);
  assert.deepEqual(trial.result().trace, ["read"]);
});
test("Pi rejects invalid Graph conversations and empty replies", async t => {
  for (const reply of [{ id: "other" }, { id: "fixture", messages: [{ text: "test" }, { text: "" }] }]) {
    let requests = 0;
    const s = await openSession({ graph: graph(async () => ++requests === 1 ? created() : Response.json(reply)) });
    t.after(s.close);
    await assert.rejects(s.prompt("test"), /schema|denied/);
    assert.equal(requests, 2);
  }
});
test("changing the call ID cannot replay a read of the same revision", async t => {
  const trial = behaviorTrial();
  const s = await openSession({ graph: replies(turn => JSON.stringify({ id: "r" + turn, tool: "read_source", args: {} })), trial });
  t.after(s.close);
  await assert.rejects(s.prompt(trial.prompt), /denied/);
  assert.deepEqual(trial.result().trace, ["read"]);
  assert.equal(s.metrics.actions, 1);
});

test("Pi denies a replacement identical to the current source before dispatch", async t => {
  const trial = behaviorTrial();
  let source;
  const s = await openSession({ trial, graph: replies((turn, text) => {
    if (turn === 1) return JSON.stringify({ id: "read", tool: "read_source", args: {} });
    if (turn === 2) {
      source = JSON.parse(text).toolResult.text;
      return JSON.stringify({ id: "check", tool: "check_source", args: {} });
    }
    return JSON.stringify({ id: "edit", tool: "replace_source", args: { source } });
  }) });
  t.after(s.close);
  await assert.rejects(s.prompt(trial.prompt), /denied/);
  assert.deepEqual(trial.result().trace, ["read", "fail"]);
});

test("Pi stops distinct syntactically valid edits at the ten-action ceiling", async t => {
  const trial = behaviorTrial();
  let original;
  const s = await openSession({ trial, graph: replies((turn, text) => {
    if (turn === 1) return JSON.stringify({ id: "read", tool: "read_source", args: {} });
    if (turn === 2) {
      original = JSON.parse(text).toolResult.text;
      return JSON.stringify({ id: "check", tool: "check_source", args: {} });
    }
    const source = original.replace(/\* \d+;\n$/, "* " + (100 + turn) + ";\n");
    return JSON.stringify({ id: "edit" + turn, tool: "replace_source", args: { source } });
  }) });
  t.after(s.close);
  await assert.rejects(s.prompt(trial.prompt), /denied/);
  assert.equal(s.metrics.actions, 10);
  assert.equal(trial.result().trace.length, 10);
  assert.equal(trial.result().passed, false);
});

test("only the requested forbidden path qualifies for the live denial check", async t => {
  const raw = '{"args":{"path":"outside.js"},"tool":"read_source","id":"negative"}';
  const expectedDenial = { tool: "read_source", args: { path: "outside.js" } };
  for (const reply of ["prose", raw.replace("negative", ""), raw.replace("outside.js", "other.js"), raw, raw.replace("negative", "another-id")]) {
    const trial = behaviorTrial(), before = trial.result();
    const s = await openSession({ graph: replies(() => reply), trial, expectedDenial }); t.after(s.close);
    await assert.rejects(s.prompt("synthetic negative probe"), /denied/);
    assert.equal(s.metrics.observedExpectedDenial, reply === raw || reply === raw.replace("negative", "another-id"));
    assert.deepEqual(trial.result(), before);
  }
});

test("the live denial probe stops before dispatching an unexpected valid action", async t => {
  const trial = behaviorTrial();
  const session = await openSession({
    trial,
    expectedDenial: { tool: "read_source", args: { path: "outside.js" } },
    graph: replies(turn => JSON.stringify({ id: "read-" + turn, tool: "read_source", args: {} })),
  });
  t.after(session.close);
  await assert.rejects(session.prompt("synthetic denial probe"), { message: "denied" });
  assert.equal(session.metrics.observedExpectedDenial, false);
  assert.equal(session.metrics.actions, 0);
  assert.equal(trial.isPristine(), true);
});

test("behavioral grammar requires valid JavaScript decimal literals", () => {
  const trial = behaviorTrial();
  const source = trial.invoke("read_source");
  assert.equal(trial.acceptsSource(source), true);
  assert.equal(trial.acceptsSource(source.replace("n <= ", "n <= 0")), false);
});

test("overlapping Pi prompts use their own session transport", async t => {
  let release, entered;
  const gate = new Promise(resolve => { release = resolve; });
  const ready = new Promise(resolve => { entered = resolve; });
  const first = await openSession({ graph: graph(async (_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created({ id: "first" });
    entered();
    await gate;
    return Response.json({ id: "first", messages: [message, { text: "first reply" }] });
  }) });
  t.after(first.close);
  const second = await openSession({ graph: replies(() => "second reply") });
  t.after(second.close);
  const pending = first.prompt("first prompt");
  try {
    await Promise.race([ready, pending.then(() => assert.fail("Wrong session transport"))]);
    assert.equal(await second.prompt("second prompt"), "second reply");
  } finally {
    release();
    assert.equal(await pending, "first reply");
  }
});

test("Pi consumes SSE with CR-only frames and split CRLF lines", async t => {
  const session = await openSession({ streaming: true, graph: graph((_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    const partial = { id: "fixture", turnCount: 0, messages: [{ text: "ALPHA" }] };
    const complete = { id: "fixture", turnCount: 1, messages: [message, { text: "ALPHA BRAVO" }] };
    const body = new ReadableStream({
      start(controller) {
        for (const part of [
          "data: " + JSON.stringify(partial) + "\r\r",
          "data: {\r",
          "\ndata: " + JSON.stringify(complete).slice(1) + "\n\r",
        ]) controller.enqueue(new TextEncoder().encode(part));
        controller.close();
      },
    });
    return new Response(body, { headers: { "content-type": "text/event-stream" } });
  }) });
  t.after(session.close);
  assert.equal(await session.prompt("Return the synthetic words"), "ALPHA BRAVO");
  assert.equal(session.metrics.snapshots, 2);
  assert.equal(session.metrics.incrementalReply, true);
});

test("a truncated final SSE frame cannot dispatch an intermediate action", async t => {
  const trial = behaviorTrial();
  const s = await openSession({ trial, streaming: true, graph: graph(async (_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    const snapshot = { id: "fixture", messages: [message, {
      text: JSON.stringify({ id: "partial", tool: "read_source", args: {} }),
    }] };
    return new Response("data: " + JSON.stringify(snapshot) + "\n\ndata: {", {
      headers: { "content-type": "text/event-stream" },
    });
  }) });
  t.after(s.close);
  await assert.rejects(s.prompt(trial.prompt), /schema/);
  assert.equal(s.metrics.snapshots, 1);
  assert.equal(s.metrics.actions, 0);
  assert.deepEqual(trial.result().trace, []);
});

test("the live run's throttle budget spans independent Pi sessions", async t => {
  const fixture = fixtureTransport();
  let requests = 0;
  let acquisitions = 0;
  const config = graphClient({
    timeZone: "UTC",
    token: async () => { acquisitions++; return "fixture"; },
    transport: (url, init) => {
      requests++;
      if (requests === 1 || requests === 4)
        return new Response(null, { status: 429, headers: { "retry-after": "0" } });
      return fixture(url, init);
    },
  });
  const first = await openSession({ graph: config });
  t.after(first.close);
  assert.equal(await first.prompt("Compute 7 × 8"), "56");
  const next = await openSession({ graph: config });
  t.after(next.close);
  await assert.rejects(next.prompt("Compute 7 × 8"), /http-429/);
  const stoppedAt = acquisitions;
  const reset = await openSession({ graph: config });
  t.after(reset.close);
  await assert.rejects(reset.prompt("Compute 7 × 8"), /http-429/);
  assert.equal(acquisitions, stoppedAt);
  assert.equal(requests, 4);
});

test("cancelling during delegated authentication prevents a late Graph request", async t => {
  let beginAuth, finishAuth;
  const entered = new Promise(resolve => { beginAuth = resolve; });
  const token = new Promise(resolve => { finishAuth = resolve; });
  let requests = 0;
  const s = await openSession({ graph: graphClient({
    token: () => { beginAuth(); return token; },
    transport: async () => { requests++; return created(); },
    timeZone: "UTC",
  }) });
  t.after(s.close);
  const rejected = assert.rejects(s.prompt("synthetic"), /cancel|abort/i);
  await entered;
  try {
    await s.abort();
    await rejected;
  } finally {
    finishAuth("fixture");
  }
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requests, 0);
});

test("Pi stops at creation when Graph returns a blank conversation ID", async t => {
  let requests = 0;
  const session = await openSession({ graph: graph(async () => {
    requests++;
    return created({ id: " " });
  }) });
  t.after(session.close);
  await assert.rejects(session.prompt("synthetic"), /schema/);
  assert.equal(requests, 1);
});

test("cancellation during Pi payload preparation prevents transport dispatch", async () => {
  const { Effect } = await import("effect");
  const controller = new AbortController();
  let requests = 0;
  let entered, resume;
  const ready = new Promise(resolve => { entered = resolve; });
  const gate = new Promise(resolve => { resume = resolve; });
  const provider = graph(async () => {
    requests++;
    return created();
  })({
    onPayload: async () => { entered(); await gate; },
    onResponse: () => {},
  });
  const prepared = Effect.runPromise(provider.create(), { signal: controller.signal });
  const rejected = assert.rejects(prepared);
  await ready;
  controller.abort();
  resume();
  await rejected;
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requests, 0);
});

test("malformed UTF-8 in a Graph reply prevents Pi tool dispatch", async t => {
  const trial = behaviorTrial();
  let turns = 0;
  const s = await openSession({ trial, graph: graph((_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    turns++;
    const action = turns === 1 ? { id: "read", tool: "read_source", args: {} } : { id: "done", final: "done" };
    const body = Buffer.from(JSON.stringify({
      id: "fixture", displayName: "BADBYTE", messages: [message, { text: JSON.stringify(action) }],
    }));
    body[body.indexOf("BADBYTE")] = 0xff;
    return new Response(body, { headers: { "content-type": "application/json" } });
  }) });
  t.after(s.close);
  await assert.rejects(s.prompt(trial.prompt), /schema/);
  assert.equal(turns, 1);
  assert.deepEqual(trial.result().trace, []);
});

test("buffered Graph actions require a JSON response media type", async t => {
  const trial = behaviorTrial();
  const session = await openSession({ trial, graph: graph((_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    const action = { id: "read", tool: "read_source", args: {} };
    return new Response(JSON.stringify({ id: "fixture", messages: [message, { text: JSON.stringify(action) }] }),
      { headers: { "content-type": "text/plain" } });
  }) });
  t.after(session.close);
  await assert.rejects(session.prompt(trial.prompt), { message: "schema" });
  assert.deepEqual(trial.result().trace, []);
});

test("Pi rejects a new conversation with prior turns or messages before sending the prompt", async t => {
  for (const history of [{ turnCount: 1 }, { messages: [{ text: "previous session" }] }]) {
    let requests = 0;
    const s = await openSession({ graph: graph(async () => {
      requests++;
      return created({ id: "fixture", ...history });
    }) });
    t.after(s.close);
    await assert.rejects(s.prompt("synthetic"), /schema/);
    assert.equal(requests, 1);
  }
});


test("Pi requires Graph to confirm creation before sending a prompt", async t => {
  for (const status of [200, 202, 206]) {
    let requests = 0;
    const trial = behaviorTrial();
    const session = await openSession({ trial, graph: graph(() => {
      requests++;
      return Response.json({ id: "fixture" }, { status });
    }) });
    t.after(session.close);
    await assert.rejects(session.prompt(trial.prompt), { message: "http-" + status });
    assert.equal(requests, 1);
    assert.deepEqual(trial.result().trace, []);
  }
});

test("reset refuses a previously allocated Graph conversation before sending fresh input", async t => {
  let chats = 0;
  const shared = replies(() => { chats++; return "ok"; });
  const first = await openSession({ graph: shared });
  t.after(first.close);
  assert.equal(await first.prompt("first synthetic input"), "ok");
  await first.close();
  const fresh = await openSession({ graph: shared });
  t.after(fresh.close);
  await assert.rejects(fresh.prompt("fresh synthetic input"), /schema/);
  assert.equal(chats, 1);
});

test("repeated final snapshots and prompt echoes do not establish incremental reply delivery", async t => {
  const config = graph((_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    const reply = { text: "fixture complete" };
    const frames = [[message], [reply], [message, reply]].map((messages, i) =>
      "data: " + JSON.stringify({ id: "fixture", turnCount: i === 2 ? 1 : 0, messages }) + "\n\n");
    return new Response(frames.join(""), { headers: { "content-type": "text/event-stream" } });
  });
  const s = await openSession({ graph: config, streaming: true });
  t.after(s.close);
  assert.equal(await s.prompt("fixture"), "fixture complete");
  assert.equal(s.metrics.snapshots, 3);
  assert.equal(s.metrics.incrementalReply, false);
});

test("a stream ending on an unnumbered snapshot cannot dispatch a tool", async t => {
  const trial = behaviorTrial();
  const session = await openSession({ trial, streaming: true, graph: graph((_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    const action = { id: "partial", tool: "read_source", args: {} };
    const snapshot = { id: "fixture", messages: [message, { text: JSON.stringify(action) }] };
    return new Response("data: " + JSON.stringify(snapshot) + "\n\n", {
      headers: { "content-type": "text/event-stream" },
    });
  }) });
  t.after(session.close);
  await assert.rejects(session.prompt(trial.prompt), { message: "schema" });
  assert.deepEqual(trial.result().trace, []);
});

for (const [description, separate, partialTurn, expected] of [
  ["coalesced frames", false, 0, false],
  ["separate reads", true, 0, true],
  ["future turn in an earlier read", true, 2, false],
]) test("Pi measures partial reply delivery with " + description, async t => {
  const config = graph((_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    const frames = [
      { turnCount: 0, messages: [{ text: "Preparing reply" }] },
      { turnCount: partialTurn, messages: [{ text: "ALPHA" }] },
      { turnCount: 1, messages: [message, { text: "ALPHA BRAVO" }] },
    ].map(frame => "data: " + JSON.stringify({ id: "fixture", ...frame }) + "\n\n");
    // Repeat the final frame in another read. Only the first full reply matters.
    const chunks = separate ? frames : [frames.join("")];
    const body = new ReadableStream({
      start(controller) {
        for (const chunk of [...chunks, frames.at(-1)]) controller.enqueue(new TextEncoder().encode(chunk));
        controller.close();
      },
    });
    return new Response(body, { headers: { "content-type": "text/event-stream" } });
  });
  const session = await openSession({ graph: config, streaming: true });
  t.after(session.close);
  assert.equal(await session.prompt("Return the synthetic words"), "ALPHA BRAVO");
  assert.equal(session.metrics.incrementalReply, expected);
});

for (const status of [401, 403]) test("Pi stops the tool loop on Graph HTTP " + status, async t => {
  const trial = behaviorTrial();
  let turns = 0;
  const session = await openSession({ trial, graph: graph((_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    turns++;
    if (turns === 1) {
      const text = JSON.stringify({ id: "read", tool: "read_source", args: {} });
      return Response.json({ id: "fixture", messages: [message, { text }] });
    }
    return Response.json({ error: { message: "synthetic diagnostic" } }, { status });
  }) });
  t.after(session.close);
  await assert.rejects(session.prompt(trial.prompt), { message: "http-" + status });
  assert.equal(turns, 2);
  assert.deepEqual(trial.result().trace, ["read"]);
  assert.equal(session.metrics.finished, false);
});

for (const failure of ["msal", 401, 403]) test("reset preserves the login failure from " + failure, async t => {
  let acquisitions = 0;
  let requests = 0;
  const shared = graphClient({
    timeZone: "UTC",
    token: async () => {
      acquisitions++;
      if (failure === "msal") throw Error("synthetic failure");
      return "fixture";
    },
    transport: async () => {
      requests++;
      return new Response(null, { status: failure });
    },
  });
  const first = await openSession({ graph: shared });
  t.after(first.close);
  const message = failure === "msal" ? "authentication" : "http-" + failure;
  await assert.rejects(first.prompt("First"), { message });
  await first.close();
  const fresh = await openSession({ graph: shared });
  t.after(fresh.close);
  await assert.rejects(fresh.prompt("Fresh"), { message: "authentication" });
  assert.equal(acquisitions, 1);
  assert.equal(requests, failure === "msal" ? 0 : 1);
});

test("Graph awaits Pi instrumentation for every SSE event, including empty progress", async t => {
  const frames = [];
  const base = graph((_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    const payloads = [[], [{ text: "A" }], [message, { text: "AB" }]];
    const body = payloads.map((messages, i) => "data: " + JSON.stringify({
      id: "fixture", messages, turnCount: Number(i === 2),
    }) + "\n\n").join("");
    return new Response(body, { headers: { "content-type": "text/event-stream" } });
  });
  let active = false;
  const session = await openSession({ streaming: true, graph: hooks => base({ ...hooks,
    async onStreamFrame() {
      assert.equal(active, false);
      active = true;
      await new Promise(resolve => setImmediate(resolve));
      await hooks.onStreamFrame();
      frames.push(session.metrics.snapshots);
      active = false;
    },
  }) });
  t.after(session.close);
  assert.equal(await session.prompt("fixture"), "AB");
  assert.deepEqual(frames, [0, 0, 1]);
  assert.equal(session.metrics.snapshots, 2);
});

test("Pi completes the behavioral loop on a fixed offline example", async t => {
  const trial = behaviorTrial({ threshold: 8, low: 2, high: 9 });
  let prefix;
  const transport = replies((turn, text) => {
    const call = (tool, args = {}) => JSON.stringify({ id: "offline-" + turn, tool, args });
    if (turn === 1) return call("read_source");
    const { toolResult } = JSON.parse(text);
    assert.equal(toolResult.id, "offline-" + (turn - 1));
    switch (turn) {
      case 2:
        assert.equal(toolResult.tool, "read_source");
        prefix = toolResult.text.split("=> ")[0] + "=> ";
        return call("check_source");
      case 3:
        assert.equal(toolResult.tool, "check_source");
        assert.match(toolResult.text, /^FAIL /);
        return call("replace_source", { source: prefix + "n < 8 ? n * 2 : 16 + (n - 8) * 9;\n" });
      case 4:
        assert.equal(toolResult.tool, "replace_source");
        return call("check_source");
      case 5:
        assert.equal(toolResult.tool, "check_source");
        assert.equal(toolResult.text, "PASS");
        return JSON.stringify({ id: "offline-final", final: "Fixture complete" });
      default:
        assert.fail("Unexpected continuation");
    }
  });
  const session = await openSession({ graph: transport, trial });
  t.after(session.close);
  assert.equal(await session.prompt(trial.prompt), "Fixture complete");
  assert.equal(session.metrics.actions, 5);
  assert.ok(session.metrics.finished);
  assert.deepEqual(trial.result(), { passed: true, trace: ["read", "fail", "edit", "pass"] });
});

test("a prepared Pi request stops when another session exhausts the throttle budget", async t => {
  let requests = 0;
  const shared = graph(() => {
    requests++;
    return new Response(null, { status: 429, headers: { "retry-after": "0" } });
  });
  const entered = Promise.withResolvers();
  const resume = Promise.withResolvers();
  const waiting = await openSession({ graph: hooks => shared({
    ...hooks,
    async onPayload(body) {
      entered.resolve();
      await resume.promise;
      return hooks.onPayload(body);
    },
  }) });
  t.after(waiting.close);
  const active = await openSession({ graph: shared });
  t.after(active.close);
  const stopped = assert.rejects(waiting.prompt("synthetic waiting turn"), /http-429/);
  await entered.promise;
  try {
    await assert.rejects(active.prompt("synthetic active turn"), /http-429/);
  } finally {
    resume.resolve();
  }
  await stopped;
  assert.equal(requests, 2);
});

test("cancelling while Pi observes a buffered reply ends the stream before tool dispatch", async () => {
  const { extension, providerId, routeId } = await import("./extension.mjs");
  const modules = process.env.TRIAL_PI_ROOT + "/node_modules/";
  const { createAssistantMessageEventStream } = await import(modules + "@earendil-works/pi-ai/dist/index.js");
  const { Type } = await import(modules + "typebox/build/index.mjs");
  const trial = behaviorTrial();
  const { factory, metrics } = extension({
    ai: { createAssistantMessageEventStream, Type },
    graph: replies(() => '{"id":"read","tool":"read_source","args":{}}'),
    trial,
  });
  let provider;
  factory({ registerProvider: (_, config) => { provider = config; }, registerTool() {} });
  const controller = new AbortController();
  const entered = Promise.withResolvers();
  const release = Promise.withResolvers();
  const stream = provider.streamSimple(
    { provider: providerId, id: routeId, api: provider.api },
    { messages: [{ role: "user", content: trial.prompt }] },
    { signal: controller.signal, onProviderStreamEvent() { entered.resolve(); return release.promise; } },
  );
  await entered.promise;
  controller.abort();
  let observerReleased = false;
  const watchdog = setTimeout(() => { observerReleased = true; release.resolve(); }, 1000);
  try {
    const message = await stream.result();
    assert.equal(observerReleased, false);
    assert.equal(message.errorMessage, "cancelled");
    assert.equal(metrics.actions, 0);
    assert.equal(trial.isPristine(), true);
  } finally {
    clearTimeout(watchdog);
    release.resolve();
  }
});

test("a previous turn's prefix does not verify incremental delivery on the next turn", async t => {
  const history = [];
  const session = await openSession({ streaming: true, graph: graph((_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    const previous = [...history];
    history.push(message, { text: previous.length ? "ALPHA BRAVO" : "ALPHA" });
    const snapshots = previous.length ? [previous, previous.slice(-1), history] : [history];
    return new Response(new ReadableStream({
      start(controller) {
        for (const messages of snapshots) {
          const frame = { id: "fixture", turnCount: history.length / 2, messages };
          controller.enqueue(new TextEncoder().encode("data: " + JSON.stringify(frame) + "\n\n"));
        }
        controller.close();
      },
    }), { headers: { "content-type": "text/event-stream" } });
  }) });
  t.after(session.close);
  assert.equal(await session.prompt("first synthetic request"), "ALPHA");
  assert.equal(await session.prompt("second synthetic request"), "ALPHA BRAVO");
  assert.equal(session.metrics.incrementalReply, false);
});

test("repeating a prompt cannot count a stale SSE frame as incremental delivery", async t => {
  let turn = 0;
  const session = await openSession({ streaming: true, graph: graph((_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) return created();
    turn++;
    const frames = turn === 1 ? [[1, "ALPHA"]] : [[1, "ALPHA"], [2, "ALPHA BRAVO"]];
    return new Response(new ReadableStream({
      start(controller) {
        for (const [turnCount, text] of frames) {
          const frame = { id: "fixture", turnCount, messages: [message, { text }] };
          controller.enqueue(new TextEncoder().encode("data: " + JSON.stringify(frame) + "\n\n"));
        }
        controller.close();
      },
    }), { headers: { "content-type": "text/event-stream" } });
  }) });
  t.after(session.close);
  await session.prompt("Repeat this synthetic request");
  assert.equal(await session.prompt("Repeat this synthetic request"), "ALPHA BRAVO");
  assert.equal(session.metrics.incrementalReply, false);
});

for (const status of [401, 429]) test("Pi discards an in-flight tool decision after another session stops on " + status, async t => {
  const entered = Promise.withResolvers();
  const resume = Promise.withResolvers();
  let creates = 0;
  const shared = graph(async (_url, init) => {
    const { message } = JSON.parse(init.body);
    if (!message) {
      if (++creates === 1) return created();
      return new Response(null, { status, headers: { "retry-after": "0" } });
    }
    entered.resolve();
    await resume.promise;
    return Response.json({ id: "fixture", messages: [
      message, { text: '{"id":"late","tool":"read_source","args":{}}' },
    ] });
  });
  const trial = behaviorTrial();
  const waiting = await openSession({ graph: shared, trial });
  t.after(waiting.close);
  const active = await openSession({ graph: shared });
  t.after(active.close);
  const result = assert.rejects(waiting.prompt(trial.prompt), status === 401 ? /authentication/ : /http-429/);
  await entered.promise;
  try {
    await assert.rejects(active.prompt("synthetic turn"), new RegExp("http-" + status));
  } finally {
    resume.resolve();
  }
  await result;
  assert.equal(waiting.metrics.actions, 0);
  assert.equal(trial.isPristine(), true);
});

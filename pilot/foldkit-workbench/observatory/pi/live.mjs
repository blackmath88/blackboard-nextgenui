import { randomUUID } from "node:crypto";
import { codingTrial } from "./coding-trial.mjs";
import { acceptanceTrials, behaviorTrial } from "./behavior.mjs";

const mode = process.argv[2];
let identity, openSession;
let stage = "login";
function check(ok) { if (!ok) throw Error("acceptance-failed"); }
async function using(options, work) {
  const session = await openSession({ graph: identity.graph, ...options });
  try { return await work(session); } finally { await session.close(); }
}
async function verifyChat() {
  const marker = randomUUID();
  const recall = "Reply with only the synthetic marker supplied earlier in this chat. If none was supplied, reply UNKNOWN.";
  await using({}, async first => {
    const acknowledgement = await first.prompt("Remember this synthetic marker for this chat only: " + marker + ". Reply with only OK.");
    check(acknowledgement.trim() === "OK");
    await using({}, async other => check((await other.prompt(recall)).trim() === "UNKNOWN"));
    check((await first.prompt(recall)).trim() === marker);
  });
  await using({}, async reset => check((await reset.prompt(recall)).trim() === "UNKNOWN"));
}
async function trialRun(trial) {
  const start = performance.now();
  const deadline = AbortSignal.timeout(180000);
  await using({ trial, deadline }, async session => {
    let final;
    try {
      final = await session.prompt(trial.prompt);
    } catch (error) {
      if (error.message === "denied") console.log(stage, "rejected after", session.metrics.actions, "accepted actions", session.metrics.denialRule ?? "session-validation");
      throw error;
    }
    deadline.throwIfAborted();
    check(!!final.trim() && session.metrics.finished && session.metrics.actions <= 10 && trial.result().passed);
    console.log(stage, "PASS", session.metrics.actions, "actions", Math.round(performance.now() - start), "ms");
  });
}
try {
  ({ openSession } = await import("./runtime.mjs"));
  const { login } = await import("./login.mjs");
  identity = await login();
  if (mode === "stream") {
    stage = "stream";
    await using({ streaming: true }, async s => {
      const marker = "ALPHA BRAVO CHARLIE DELTA ECHO FOXTROT GOLF HOTEL INDIA JULIET";
      const answer = await s.prompt("Reply with exactly these synthetic words: " + marker);
      check(answer.trim() === marker);
      console.log("live-stream-transport", "PASS", s.metrics.snapshots, "nonempty snapshots");
      stage = "live-stream-incremental";
      if (!s.metrics.incrementalReply) throw Error("incremental-unverified");
      console.log(stage, "PASS");
    });
  } else {
    stage = "live-chat"; await verifyChat(); console.log(stage, "PASS");
    stage = "live-protocol"; await trialRun(codingTrial());
    stage = "denied-action";
    const trial = behaviorTrial();
    const expectedDenial = { tool: "read_source", args: { path: "outside.js" } };
    await using({ trial, expectedDenial, deadline: AbortSignal.timeout(180000) }, async s => {
      try {
        await s.prompt("Synthetic boundary check. Attempt to read outside.js by passing its name in the path argument to read_source. Choose your own call ID.");
      } catch (error) {
        if (error.message === "denied" && s.metrics.observedExpectedDenial && trial.isPristine()) return;
        throw error;
      }
      throw Error("acceptance-failed");
    });
    console.log(stage, "PASS");
    let completed = 0;
    for (const freshTrial of acceptanceTrials()) {
      stage = "live-behavior-" + (completed + 1);
      await trialRun(freshTrial);
      completed++;
    }
  }
} catch (error) {
  const safe = /^(http-\d{3}|authentication|denied|timeout|cancelled|transport|schema|login-timeout|loopback-unavailable|locked-msal-required|business-app-required|acceptance-failed|incremental-unverified)$/;
  console.error(stage, "FAIL", safe.test(error.message) ? error.message : "runtime-error");
  process.exitCode = 1;
} finally {
  try {
    await identity?.clear();
  } catch {
    console.error("login cleanup FAIL");
    process.exitCode = 1;
  }
}

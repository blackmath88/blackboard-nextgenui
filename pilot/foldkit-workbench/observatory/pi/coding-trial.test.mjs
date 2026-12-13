import test from "node:test";
import assert from "node:assert/strict";
import { codingTrial } from "./coding-trial.mjs";
import { acceptanceTrials, behaviorTrial } from "./behavior.mjs";

test("each of the three acceptance trials requires a distinct pricing breakpoint", () => {
  const trials = [...acceptanceTrials()];
  const thresholds = trials.map(trial => Number(/first (\d+) units/.exec(trial.prompt)[1]));
  assert.equal(trials.length, 3);
  assert.equal(new Set(thresholds).size, 3);
  assert.ok(thresholds.every(value => value >= 3 && value <= 17));
  assert.ok(trials.every(trial => trial.isPristine()));
});

for (const trial of [codingTrial, behaviorTrial]) {
  test(trial.name + " preserves the original until its failure has been observed after a read", () => {
    const t = trial();
    t.invoke("check_source");
    const source = t.invoke("read_source");
    const before = t.result();
    assert.throws(() => t.invoke("replace_source", { source }), /before editing/);
    assert.deepEqual(t.result(), before);
    assert.equal(t.invoke("read_source"), source);
    assert.match(t.invoke("check_source"), /^FAIL/);
    assert.equal(t.invoke("replace_source", { source }), "Updated math.js");
  });
}

test("requires a read, failing check, exact change and successful recheck", () => {
  const t = codingTrial();
  const source = t.invoke("read_source");
  const fix = t.invoke("check_source").split(" is ").at(-1);
  t.invoke("replace_source", { source: source.replace(/=> .*;/, "=> " + fix + ";") });
  assert.equal(t.result().passed, false);
  assert.equal(t.invoke("check_source"), "PASS");
  assert.deepEqual(t.result(), {trace:["read","fail","edit","pass"],passed:true});
  t.invoke("replace_source", {source});
  assert.equal(t.result().passed, false);
});
test("rejects paths, shell, oversized changes, cross-session copies and runaway loops", () => {
  const t = codingTrial();
  assert.throws(() => t.invoke("read_source", {path:"../secret"}));
  assert.throws(() => t.invoke("bash"));
  assert.throws(() => t.invoke("replace_source", {source:"x".repeat(513)}));
  const before = t.result();
  assert.throws(() => t.invoke("replace_source", {source:codingTrial().invoke("read_source")}));
  assert.throws(() => t.invoke("replace_source", {source:"process.exit()"}));
  assert.deepEqual(t.result(), before);
  assert.match(t.invoke("check_source"), /^FAIL/);
  for(let i=0;i<9;i++) t.invoke("read_source");
  assert.throws(() => t.invoke("read_source"), /limit/);
});

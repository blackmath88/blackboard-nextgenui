import test from "node:test";
import assert from "node:assert/strict";
import { codingTrial } from "./coding-trial.mjs";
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
  t.invoke("replace_source", {source:codingTrial().invoke("read_source")});
  assert.match(t.invoke("check_source"), /^FAIL/);
  for(let i=0;i<8;i++) t.invoke("read_source");
  assert.throws(() => t.invoke("read_source"), /limit/);
});

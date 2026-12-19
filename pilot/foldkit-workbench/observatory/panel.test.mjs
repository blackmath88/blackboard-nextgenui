import assert from "node:assert/strict";
import { test } from "node:test";
import { Window } from "happy-dom";

test("embedded experiment handles fixture intent, host updates, history and live mode", async () => {
  const window = new Window({ url: "http://127.0.0.1:4327" });
  const document = window.document;
  const names = [
    "window",
    "document",
    "navigator",
    "HTMLElement",
    "Element",
    "Node",
    "Text",
    "CustomEvent",
    "MutationObserver",
    "requestAnimationFrame",
    "cancelAnimationFrame",
  ];
  const previous = new Map(names.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]));
  let handle;
  const button = (label) =>
    [...document.querySelectorAll("button")].find((b) => b.textContent === label);
  const wait = async (fn) => {
    for (let i = 0; i < 100; i++) {
      if (fn()) return;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    assert.fail("Timed out waiting for the experiment UI: " + document.body.textContent);
  };
  try {
    for (const name of names) {
      const value = name === "window" ? window : window[name];
      Object.defineProperty(globalThis, name, {
        value:
          typeof value === "function" && /AnimationFrame$/.test(name) ? value.bind(window) : value,
        configurable: true,
      });
    }
    const { mountEvaluation } = await import("./public/generated/evaluation.js");
    const root = document.createElement("div");
    root.id = "experiment-runtime";
    document.body.append(root);
    let requests = 0;
    handle = mountEvaluation(root, { enabled: true, busy: false, history: [] }, () => requests++);
    await wait(() => button("Run fixture suite"));
    button("Run fixture suite").click();
    await wait(() => requests === 1);
    const first = {
      at: "2026-12-03T10:00:00Z",
      cases: [{ name: "Memory", passed: true, elapsedMs: 7 }],
      legacy: [],
    };
    const second = {
      at: "2026-12-03T10:01:00Z",
      cases: [{ name: "Memory", passed: true, elapsedMs: 9 }],
      legacy: [],
    };
    handle.refresh({ enabled: true, busy: false, history: [first, second] });
    await wait(() => document.body.textContent.includes("+2 ms"));
    button("Previous run").click();
    await wait(() => document.body.textContent.includes("Run 1 of 2"));
    button("Next run").click();
    await wait(() => document.body.textContent.includes("Run 2 of 2"));
    handle.refresh({ enabled: false, busy: false, history: [] });
    await wait(() => button("Run fixture suite")?.disabled);
    button("Run fixture suite").click();
    assert.equal(requests, 1);
    assert.equal(document.body.textContent.includes("Memory"), false);
  } finally {
    handle?.dispose();
    await window.happyDOM.close();
    for (const [key, descriptor] of previous)
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
  }
});

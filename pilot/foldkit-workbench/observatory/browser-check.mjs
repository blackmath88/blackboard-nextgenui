import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const out = process.env.EVIDENCE_DIR;
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ?? "chromium",
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:" + (process.env.OBSERVATORY_PORT ?? 4327));
  await page.getByLabel("Message the offline fixture").waitFor();
  await page.getByText("Explain OAuth in three sentences", { exact: true }).click();
  await page.getByRole("button", { name: "Send ↑" }).click();
  await page.getByText("Authentication establishes who signed in.", { exact: false }).waitFor();
  await page.getByText("Fixture (not Copilot)", { exact: true }).waitFor();
  if (out) await page.screenshot({ path: out + "/conversation.png" });
  await page.getByRole("button", { name: "Inspector", exact: true }).click();
  await page.getByText("Sanitised response").waitFor();
  await page.selectOption("#theme", "aurora");
  if (out) await page.screenshot({ path: out + "/inspector.png" });
  await page.locator("#resize").focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.locator("#resize").getAttribute("aria-valuenow"), "62");
  await page.locator("#inspect").click();
  assert.equal(await page.locator("aside").isVisible(), false);
  await page.locator("#inspect").click();
  await page.getByRole("button", { name: "Evaluation", exact: true }).click();
  await page.getByRole("button", { name: "Run fixture suite" }).click();
  await page.getByRole("rowheader", { name: "Streaming" }).waitFor();
  assert.equal(await page.getByRole("cell", { name: "Pass", exact: true }).count(), 6);
  await page.getByRole("button", { name: "Run fixture suite" }).click();
  await page.getByRole("heading", { name: "Run 2 of 2" }).waitFor();
  await page.getByRole("button", { name: "Previous run" }).click();
  await page.getByRole("heading", { name: "Run 1 of 2" }).waitFor();
  await page.getByRole("button", { name: "Next run" }).click();
  await page.getByRole("heading", { name: "Run 2 of 2" }).waitFor();
  if (out) await page.screenshot({ path: out + "/experiments.png" });
  await page.selectOption("#theme", "manual");
  // CSP permits local scripts only. Playwright evaluation runs the checker in the page.
  await page.evaluate(await readFile(require.resolve("axe-core/axe.min.js"), "utf8"));
  const violations = await page.evaluate(async () =>
    (await window.axe.run()).violations.map((v) => v.id),
  );
  assert.deepEqual(violations, []);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.deepEqual(
    await page.evaluate(() =>
      [...document.querySelectorAll("body *")]
        .filter((n) => n.getBoundingClientRect().right > innerWidth + 1)
        .map((n) => n.id || n.tagName),
    ),
    [],
  );
  if (out) await page.screenshot({ path: out + "/mobile.png", fullPage: true });
  assert.deepEqual(errors, []);
  console.log(
    "Synthetic browser journey passed: chat, inspector, themes, resize, focus, six evaluations, accessibility and mobile overflow.",
  );
} finally {
  await browser.close();
}

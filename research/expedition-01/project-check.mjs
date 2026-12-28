import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright";
const { webkit, firefox } = createRequire(import.meta.url)(
  process.env.OTHER_BROWSERS || "playwright",
);
for (const engine of [chromium, webkit, firefox]) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.setDefaultTimeout(4000);
    const failures = [];
    page.on("pageerror", (e) => failures.push(e.message));
    await page.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (
        u.host !== "fixture.test" ||
        !/^\/(index\.html|app\.js|views\.js|model\.js|style\.css)$/.test(
          u.pathname,
        )
      )
        return r.abort();
      return r.fulfill({
        body: readFileSync("site/visualization" + u.pathname),
        contentType: u.pathname.endsWith(".js")
          ? "text/javascript"
          : u.pathname.endsWith(".css")
            ? "text/css"
            : "text/html",
      });
    });
    await page.goto("http://fixture.test/index.html#project");
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 910 });
      for (let index = 0; index < 4; index++) {
        await page.selectOption("select", String(index));
        const task = page.locator('svg [role=button][data-id="2"]').first();
        await task.focus();
        await page.keyboard.press("Enter");
        assert.equal(
          await page.locator("#key [aria-pressed=true]").innerText(),
          "Check",
        );
        assert.equal(
          await page.evaluate(() => document.activeElement.dataset.id),
          "2",
        );
        await page.locator("input").press("Home");
        assert.match(await page.locator("#caption").innerText(), /blocked/);
        await page.locator("input").press("End");
        assert.match(await page.locator("#caption").innerText(), /verified/);
      }
    }
    const results = await page.evaluate(async () => {
      const { render } = await import("./views.js");
      const issues = [];
      const rows = ["<img>", "Review", "Rebuild", "Report"].map((label, i) => ({
        id: "p" + i,
        label,
        start: i * 2,
        end: i * 2 + 2,
        depends: [[], ["p0"], ["p0"], ["p1", "p2"]][i],
        status: ["completed", "claimed", "verified", "blocked"][i],
        machine: i % 2 ? "Finch" : "Lark",
      }));
      const copy = JSON.stringify(rows);
      for (const width of [300, 940])
        for (const kind of ["matrix", "network", "timeline", "lanes"]) {
          const el = render(kind, rows, "p2", width);
          if (
            !(el instanceof SVGSVGElement) ||
            el.querySelector("img,image,script,foreignObject") ||
            new Set(
              [...el.querySelectorAll("[data-id]")].map((t) => t.dataset.id),
            ).size !== 4 ||
            copy !== JSON.stringify(rows)
          )
            issues.push({ kind, width });
        }
      return issues;
    });
    assert.deepEqual(results, []);
    assert.deepEqual(failures, []);
    console.log(
      engine.name(),
      browser.version(),
      "project selection, day changes, role focus and independent diamond passed",
    );
  } finally {
    await browser.close();
  }
}

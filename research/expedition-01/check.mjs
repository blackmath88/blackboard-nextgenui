import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import {
  chapters,
  change,
  initial,
  venue,
} from "./site/visualization/model.js";
import assert from "node:assert/strict";
assert.throws(() => change(initial, 0, "day", 1));
assert.throws(() => change(initial, 1, "price", 4));
assert.deepEqual(venue(initial).scores, [80, 60]);
assert.deepEqual(venue({ price: 0, quiet: 0 }).scores, [null, null]);
const browser = await chromium.launch();
const path = process.env.SHOTS;
if (path) mkdirSync(path, { recursive: true });
const errors = [];
try {
  for (const width of [360, 390, 768, 1024, 1280, 1440]) {
    const p = await browser.newPage({
      viewport: { width, height: 960 },
      reducedMotion: "reduce",
    });
    p.on("pageerror", (e) => errors.push(String(e)));
    await p.route("**/*", (r) => {
      const url = new URL(r.request().url());
      if (
        url.host !== "local" ||
        !/^\/visualization\/[\w.]+$/.test(url.pathname)
      )
        return r.abort();
      r.fulfill({
        body: readFileSync("site" + url.pathname),
        contentType: url.pathname.endsWith("js")
          ? "text/javascript"
          : url.pathname.endsWith("css")
            ? "text/css"
            : "text/html",
      });
    });
    await p.goto("http://local/visualization/index.html");
    await p.locator("input[name=quiet]").press("End");
    assert.match(await p.locator("#caption").innerText(), /Harbour Hall leads/);
    await p.locator("#key button").nth(1).click();
    for (const [section, [, , views]] of Object.entries(chapters)) {
      await p.locator('nav a[href="#' + section + '"]').click();
      await p.waitForFunction(
        (t) => document.querySelector("h1").textContent === t,
        chapters[section][0],
      );
      for (let i = 0; i < views.length; i++) {
        await p.selectOption("select", String(i));
        const issues = await p.evaluate(() => {
          const issues = [],
            labels = [...document.querySelectorAll("svg text")].map((el) => [
              el.textContent,
              el.getBoundingClientRect(),
            ]);
          if (document.documentElement.scrollWidth > innerWidth)
            issues.push("overflow");
          for (const [a, r] of labels) {
            if (r.left < 0 || r.right > innerWidth)
              issues.push("clipping " + a);
            for (const [b, s] of labels)
              if (
                a !== b &&
                r.right > s.left &&
                s.right > r.left &&
                r.bottom > s.top &&
                s.bottom > r.top
              )
                issues.push([a, b]);
          }
          return issues;
        });
        if (issues.length) errors.push({ section, i, width, issues });
        if (path && [360, 1440].includes(width))
          await p.screenshot({
            path: path + "/" + section + "-" + i + "-" + width + ".png",
            fullPage: true,
          });
      }
      if (section === "evidence") {
        await p.locator("#control button").click();
        assert.match(await p.locator("#caption").innerText(), /no longer/);
      }
    }
    await p.locator("nav a").first().click();
    await p.waitForSelector("[name=quiet]");
    assert.equal(await p.inputValue("[name=quiet]"), "3");
    assert.equal(
      await p.locator("[aria-pressed=true]").innerText(),
      "Harbour Hall",
    );
    await p.selectOption("select", "3");
    await p.click('[data-price="1"][data-quiet="1"]');
    assert.match(await p.locator("#caption").innerText(), /tied/);
    await p.selectOption("select", "1");
    assert.equal(
      await p.locator("svg text").filter({ hasText: "70" }).count(),
      1,
    );
    await p.click("#undo");
    assert.equal(await p.inputValue("[name=quiet]"), "3");
    const exportResult = p.waitForEvent("download");
    await p.click("#export");
    const download = await exportResult;
    assert.match(
      readFileSync(await download.path(), "utf8"),
      /Harbour Hall leads/,
    );
    await p.click("#reset");
    assert.equal(await p.inputValue("[name=quiet]"), "1");
    await p.close();
  }
  console.log("24 views × 6 widths", errors);
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}

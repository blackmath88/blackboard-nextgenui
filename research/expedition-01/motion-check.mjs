import { createRequire } from "node:module";
import { chromium } from "playwright";
const { webkit, firefox } = createRequire(import.meta.url)(
  process.env.OTHER_BROWSERS || "playwright",
);
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
for (const engine of [chromium, webkit, firefox]) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.setDefaultTimeout(3500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (r) =>
      r.request().url() === "https://motion.test/"
        ? r.fulfill({
            contentType: "text/html",
            body: readFileSync("site/motion/index.html"),
          })
        : r.abort(),
    );
    await page.goto("https://motion.test/");
    const press = (id) => page.locator("#" + id).press("Enter");
    for (const width of [360, 390, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (let i = 0; i < 4; i++) {
        await page.locator("#nav button").nth(i).click();
        await press("reset");
        const state = () => page.locator("#count").innerText();
        const shot = async (label) => {
          if (shots && [360, 1440].includes(width) && engine === chromium)
            await page.screenshot({
              path: shots + "/" + i + "-" + label + "-" + width + ".png",
              fullPage: true,
            });
        };
        await shot("start");
        await press("step");
        await press("fail");
        assert.equal(await state(), "Failed");
        await press("recover");
        for (
          let step = 0;
          step < 16 && (await state()) !== "Complete";
          step++
        ) {
          if ((await state()) === "Your choice") {
            assert.equal(i, 2);
            await shot("choice");
            await page.locator("#choices button").first().click();
          } else await press("step");
        }
        assert.equal(await state(), "Complete");
        await shot("end");
        assert.match(
          await page.locator("#status").innerText(),
          [/rejects/, /reports/, /r5/, /review .*open/][i],
        );
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
        );
        await press("prev");
        await page.locator("[value=before]").check();
        assert.match(await state(), /before/);
        await page.selectOption("#input", { index: 1 });
        assert.equal(await state(), "Ready");
        await page.selectOption("#input", { index: 0 });
      }
    }
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.locator("#nav button").first().click();
    await press("play");
    await press("play");
    await page.waitForTimeout(1150);
    assert.match(await page.locator("#what").innerText(), /No transition/);
    assert.equal(await page.locator("#count").innerText(), "Paused in transit");
    assert.match(await page.locator("#status").innerText(), /In transit/);
    await press("fail");
    assert.match(await page.locator("#status").innerText(), /lost/);
    await press("reset");
    assert.equal(await page.locator("#count").innerText(), "Ready");
    await page.locator("#nav button").nth(1).click();
    await press("reset");
    await press("play");
    await press("play");
    assert.doesNotMatch(await page.locator("#status").innerText(), /stored/);
    await press("fail");
    assert.match(await page.locator("#rows").innerText(), /18/);
    assert.deepEqual(errors, []);
    console.log(engine.name(), browser.version(), "4 scenes × 6 widths passed");
  } finally {
    await browser.close();
  }
}

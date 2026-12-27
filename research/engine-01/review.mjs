import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
for (const width of [390, 700, 1152]) {
  const page = await browser.newPage({
    viewport: { width, height: 840 },
    reducedMotion: "reduce",
  });
  page.on("pageerror", (e) => console.error(e));
  await page.goto(process.argv[2] || "http://localhost:44801");
  if (!process.argv[2]) {
    await page.click("#all");
    await page.waitForSelector("#choices button");
    await page.focus("#choices button");
    await page.keyboard.press("Enter");
  }
  await page.waitForTimeout(450);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({
    path: "/tmp/review" + width + ".png",
    fullPage: true,
  });
}
await browser.close();

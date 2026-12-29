"""Two topics, two figures: rate, choose, plan in days, put away, bring back, reload. Build first; Chromium, Firefox or WebKit, offline."""
import os
import sys
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
evidence = root.parent / "judge" / "figures"
evidence.mkdir(parents=True, exist_ok=True)
errors = []


def serve(route):
    url = urlparse(route.request.url)
    file = (dist / (url.path.lstrip("/") or "index.html")).resolve()
    if url.netloc == "localhost" and file.is_relative_to(dist) and file.is_file():
        route.fulfill(path=str(file))
    else:
        errors.append(url.path)
        route.abort()


def journey(browser, name, width):
    page = browser.new_page(viewport={"width": width, "height": 844 if width == 390 else 900}, reduced_motion="reduce")
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.route("**/*", serve)
    page.goto("http://localhost/")

    def ask(text):
        question = page.get_by_label("Question", exact=True)
        question.fill(text)
        question.press("Enter")
        page.locator(".cv-log").get_by_text(text, exact=True).first.wait_for()
        page.locator(".cv-cancel").wait_for(state="detached")

    def shot(step):
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{step} scrolls sideways at {width}"
        page.screenshot(path=evidence / f"{name}-{width}-{step}.png", full_page=True)

    ask("Three places to stay: Cabin, Farmhouse, Loft. Quiet and price matter.")
    houses = page.get_by_role("group", name="Comparison: places", exact=True)
    for option, quiet, price in (("Cabin", 5, 3), ("Farmhouse", 3, 4), ("Loft", 2, 5)):
        houses.get_by_role("group", name=f"{option}, QUIET").get_by_role("button", name=f"{quiet} of 5").click()
        houses.get_by_role("group", name=f"{option}, PRICE").get_by_role("button", name=f"{price} of 5").click()
    houses.get_by_role("slider", name="Weight for QUIET").press("End")
    houses.locator(".cmp-row").filter(has_text="Cabin").locator("button[aria-pressed]").first.click()
    before = houses.locator(".cmp").inner_text()

    ask("And for dinner: Noma or Barr, by food.")
    dinner = page.get_by_role("group", name="Comparison: Noma / Barr", exact=True)
    expect(dinner).to_be_visible()
    for option, food in (("Noma", 5), ("Barr", 4)):
        dinner.get_by_role("group", name=f"{option}, FOOD").get_by_role("button", name=f"{food} of 5").click()
    dinner.locator(".cmp-row").filter(has_text="Noma").locator("button[aria-pressed]").first.click()
    assert houses.locator(".cmp").inner_text() == before, "the second comparison changed the first"
    kept = page.get_by_role("region", name="Decisions", exact=True)
    expect(kept).to_contain_text("Cabin")
    expect(kept).to_contain_text("Noma")
    expect(kept).not_to_contain_text("Changed to")
    shot("two")

    ask("3 days in the city, then 4 days by the sea.")
    plan = page.get_by_role("group", name="Timeline: city · sea", exact=True)
    expect(plan).to_contain_text("Ends Day 7")
    expect(plan).to_contain_text("Day 4 – Day 7")
    shot("plan")

    houses.get_by_role("button", name="Put away Comparison: places (its work is kept)").click()
    expect(houses).to_have_count(0)
    page.locator(".cv-log").get_by_role("button", name="Bring back Comparison: places").click()
    assert houses.locator(".cmp").inner_text() == before, "bringing it back changed it"
    page.reload()
    assert houses.locator(".cmp").inner_text() == before, "a reload changed it"
    expect(dinner).to_be_visible()
    expect(plan).to_be_visible()
    shot("reloaded")
    page.close()


with sync_playwright() as runtime:
    for name in sys.argv[1:] or ["chromium"]:
        browser = getattr(runtime, name).launch(executable_path=os.environ.get("CHROMIUM") if name == "chromium" else None)
        for size in (1440, 390):
            journey(browser, name, size)
            print(name, size, "two topics, a plan in days, put away, back, reloaded")
        browser.close()
assert not errors, errors

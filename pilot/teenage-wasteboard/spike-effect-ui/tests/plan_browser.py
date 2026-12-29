"""A plan moved by hand: drag the end, drag the bar, arrow keys, buttons, Escape, undo, and a choice that changes. Build
first. python tests/plan_browser.py [chromium firefox webkit]"""
import os
import sys
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
evidence = root.parent / "judge" / "plan"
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
    question = page.get_by_label("Question", exact=True)

    def ask(text):
        question.fill(text)
        question.press("Enter")
        page.locator(".cv-log").get_by_text(text, exact=True).first.wait_for()
        page.locator(".cv-cancel").wait_for(state="detached")

    ask("Three places to stay: Cabin, Farmhouse, Loft. Quiet matters.")
    page.locator(".cmp-row").filter(has_text="Cabin").locator("button[aria-pressed]").first.click()
    ask("3 days in the city, then 4 days by the sea.")
    plan = page.get_by_role("group", name="Timeline: city · sea", exact=True)
    end = plan.get_by_role("status")
    expect(plan).to_contain_text("for Cabin")
    expect(end).to_have_text("Ends Day 7")
    records = lambda: int(page.get_by_text("RECORD ").inner_text().split()[1])

    def drag(grip, days, drop=True):
        """Pull a grip by so many days, using the plan's own scale."""
        grip.scroll_into_view_if_needed()
        track = plan.locator(".pl-track").nth(1).bounding_box()
        bar = plan.locator(".pl-bar").nth(1).bounding_box()
        day = bar["width"] / int(plan.locator(".pl-span").nth(1).inner_text().split(" · ")[1].split()[0])
        box = grip.bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        page.mouse.move(x, y)
        page.mouse.down()
        for i in range(1, 9):
            page.mouse.move(x + days * day * i / 8, y)
        if drop:
            page.mouse.up()
        assert track["width"] > 0

    # One change is recorded on release, none while dragging.
    n = records()
    drag(plan.locator(".pl-length").nth(1), 2, drop=False)
    expect(plan.locator(".pl-end").last).to_have_text("Ends Day 9")
    assert records() == n, "a drag in progress was recorded"
    page.screenshot(path=evidence / f"{name}-{width}-dragging.png")
    page.mouse.up()
    expect(end).to_have_text("Ends Day 9")
    assert records() == n + 1
    ask("What does that change?")
    expect(page.locator(".cv-a").last).to_contain_text("sea from 4 days to 6 days. The plan now ends 2 days later, on Day 9.")
    expect(page.locator(".cv-changes").last).to_contain_text("sea: 4 days → 6 days")
    page.screenshot(path=evidence / f"{name}-{width}-explained.png")

    # Escape gives a drag up.
    n = records()
    drag(plan.locator(".pl-gap").nth(1), 1, drop=False)
    page.keyboard.press("Escape")
    page.mouse.up()
    expect(end).to_have_text("Ends Day 9")
    assert records() == n, "an abandoned drag was recorded"
    drag(plan.locator(".pl-gap").nth(1), 1)
    expect(end).to_have_text("Ends Day 10")

    # Keyboard: arrow keys on the two sliders, and the buttons.
    length = plan.get_by_role("slider", name="Length of city, in days")
    length.focus()
    length.press("ArrowRight")
    expect(end).to_have_text("Ends Day 11")
    assert page.evaluate("document.activeElement.dataset.focus") == "t-city:days", "the focus left the slider"
    plan.get_by_role("button", name="sea: one day earlier").focus()
    page.keyboard.press("Enter")
    expect(end).to_have_text("Ends Day 10")

    page.get_by_role("button", name="Undo: before sea 1 day free to no free days").click()
    expect(end).to_have_text("Ends Day 11")

    # The choice changes: the plan says so and does not rewrite itself.
    if page.get_by_role("button", name="Go to Comparison: places").count() == 0 and width > 1180:
        raise AssertionError("the comparison has no link")
    page.locator(".cmp-row").filter(has_text="Loft").locator("button[aria-pressed]").first.click()
    expect(plan).to_contain_text("Made for Cabin. You have since chosen Loft.")
    expect(end).to_have_text("Ends Day 11")
    page.screenshot(path=evidence / f"{name}-{width}-outdated.png")
    plan.get_by_role("button", name="Keep", exact=True).click()
    expect(plan).to_contain_text("for Loft")
    expect(plan).not_to_contain_text("Made for")
    page.reload()
    expect(end).to_have_text("Ends Day 11")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.close()
    print(name, width, "dragged, abandoned, keys, explained, undone, choice changed, kept, reloaded")


with sync_playwright() as runtime:
    for name in sys.argv[1:] or ["chromium"]:
        browser = getattr(runtime, name).launch(executable_path=os.environ.get("CHROMIUM") if name == "chromium" else None)
        for size in (1440, 390):
            journey(browser, name, size)
        browser.close()
assert not errors, errors

"""Offline workspace journey. Build first, then use Python Playwright and an isolated Chromium."""
import os
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
evidence = root.parent / "judge" / "workspace"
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


def ask(page, text):
    question = page.get_by_label("Question", exact=True)
    question.fill(text)
    question.press("Enter")
    page.locator(".cv-log").get_by_text(text, exact=True).first.wait_for()
    page.locator(".cv-cancel").wait_for(state="detached")


def capture(page, name):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.screenshot(path=evidence / f"{name}.png", full_page=True)


def journey(browser, width, weeks, date):
    page = browser.new_page(viewport={"width": width, "height": 844 if width == 390 else 900},
                            offline=True, reduced_motion="reduce")
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", serve)
    page.goto("http://localhost/?experience=technology-selection")
    expect(page.locator(".cv-who")).to_contain_text("replay")
    prefix = f"{width}-{weeks}w"
    capture(page, prefix + "-empty")

    ask(page, "Help me choose a learning platform.")
    lumen = page.locator(".cmp-row").filter(has_text="Lumen")
    expect(lumen.locator(".cmp-score")).to_have_text("70")
    page.get_by_role("slider", name="Weight for TEACH").press("End")
    expect(lumen.locator(".cmp-score")).to_have_text("80")
    expect(lumen.locator(".cmp-delta")).to_have_text("+10")
    lumen.get_by_role("button").click()
    ask(page, "Include the consequences for our timeline.")
    shift = page.get_by_role("slider", name="Shift Pilot by weeks")
    for _ in range(weeks):
        shift.press("ArrowRight")
    expect(page.locator(".tl")).to_contain_text(date)
    capture(page, prefix + "-working")

    ask(page, "How could we compensate for that?")
    answer = page.locator(".cv-a").last
    expect(answer).to_contain_text(f"Pilot shift +{weeks} wks")
    print(width, date, answer.inner_text().splitlines()[0])
    page.locator('.cv button[aria-label^="Accept:"]').first.click()
    accepted = page.locator(".dr-item.is-accepted .dr-label")
    decision = accepted.inner_text()
    ask(page, "Remove the planning tools and return to our discussion.")
    page.get_by_role("button", name="Apply all").click()
    page.locator(".dr").wait_for(state="detached")
    page.reload()
    page.get_by_label("Add a module").select_option("decisions")
    page.get_by_role("button", name="Add", exact=True).click()
    expect(accepted).to_have_text(decision)
    capture(page, prefix + "-restored")

    page.goto("http://localhost/?app=comparison&experience=technology-selection")
    expect(lumen.get_by_role("button")).to_have_attribute("aria-pressed", "true")
    expect(lumen.locator(".cmp-delta")).to_have_text("+10")
    page.close()


with sync_playwright() as runtime:
    browser = runtime.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
    for width in (1440, 768, 390):
        journey(browser, width, 4, "27 Sep")
    journey(browser, 1440, 2, "13 Sep")
    browser.close()
    assert not errors, errors

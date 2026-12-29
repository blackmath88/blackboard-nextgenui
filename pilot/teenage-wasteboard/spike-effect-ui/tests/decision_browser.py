"""Decide, edit, close the browser, reopen. Build first; Python Playwright and an isolated Chromium, offline."""
import os
import tempfile
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
evidence = root.parent / "judge" / "decision"
evidence.mkdir(parents=True, exist_ok=True)
V1 = (root / "tests" / "fixtures" / "workspace.v1.open.json").read_text()
errors = []


def serve(route):
    url = urlparse(route.request.url)
    file = (dist / (url.path.lstrip("/") or "index.html")).resolve()
    if url.netloc == "localhost" and file.is_relative_to(dist) and file.is_file():
        route.fulfill(path=str(file))
    else:
        route.abort()


def opened(context, url="http://localhost/"):
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    return page


def browser(runtime, profile, width=1440):
    context = runtime.chromium.launch_persistent_context(
        profile, executable_path=os.environ.get("CHROMIUM"), offline=True, reduced_motion="reduce",
        viewport={"width": width, "height": 844 if width == 390 else 900})
    context.route("**/*", serve)
    return context


def capture(page, name):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{name} scrolls sideways"
    page.screenshot(path=evidence / f"{name}.png", full_page=True)


def kept(page):
    return page.get_by_role("region", name="Decisions", exact=True)


def journey(runtime, width):
    with tempfile.TemporaryDirectory() as profile:
        context = browser(runtime, profile, width)
        page = opened(context)
        question = page.get_by_label("Question", exact=True)
        question.fill("Help me choose between Old Mill and Harbour Hall based on price and noise.")
        question.press("Enter")
        for option, criterion, value in (("Old Mill", "PRICE", 5), ("Old Mill", "NOISE", 2), ("Harbour Hall", "PRICE", 2), ("Harbour Hall", "NOISE", 4)):
            page.get_by_role("group", name=f"{option}, {criterion}").get_by_role("button", name=f"{value} of 5").click()
        page.locator(".cmp-row").filter(has_text="Old Mill").locator("button[aria-pressed]").first.click()
        expect(kept(page)).to_contain_text("Old Mill")
        expect(kept(page)).to_contain_text("price ×1 · noise ×1")
        before = kept(page).inner_text()
        capture(page, f"{width}-decided")
        page.get_by_role("slider", name="Weight for NOISE").press("End")
        assert kept(page).inner_text() == before, "a later edit changed the decision"
        context.close()

        context = browser(runtime, profile, width)
        page = opened(context)
        assert kept(page).inner_text() == before, "the decision is not the same after reopening"
        capture(page, f"{width}-reopened")

        # A second tab is refused, says so, and the first tab's record stands.
        other = opened(context)
        page.get_by_role("slider", name="Weight for PRICE").press("End")
        record = page.evaluate("localStorage.getItem('wasteboard.workspace.v3.open')")
        other.get_by_role("slider", name="Weight for PRICE").press("Home")
        expect(other.get_by_role("alert")).to_contain_text("another tab")
        assert page.evaluate("localStorage.getItem('wasteboard.workspace.v3.open')") == record
        capture(other, f"{width}-other-tab")
        other.close()

        page.get_by_role("button", name="New conversation…").click()
        page.get_by_role("button", name="Delete, keep decisions").click()
        assert kept(page).inner_text() == before
        page.reload()
        assert kept(page).inner_text() == before, "a new conversation lost the decision"
        capture(page, f"{width}-new-conversation")

        page.evaluate("() => { window.realSet = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('full') } }")
        question = page.get_by_label("Question", exact=True)
        question.fill("Hello")
        question.press("Enter")
        expect(page.get_by_role("alert")).to_contain_text("Not saved")

        page.evaluate("v1 => { Storage.prototype.setItem = window.realSet; localStorage.clear(); localStorage.setItem('wasteboard.workspace.v1.open', v1) }", V1)
        page.reload()
        expect(kept(page)).to_contain_text("date not recorded")
        expect(kept(page)).to_contain_text("price ×2 · noise ×1")
        context.close()


with sync_playwright() as runtime:
    for size in (1440, 390):
        journey(runtime, size)
        print(size, "decided, edited, closed, reopened, second tab refused, new conversation, failed save, old record")
assert not errors, errors

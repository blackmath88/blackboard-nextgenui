"""One figure through its seven states and back, by mouse and by keyboard only. After every move: the same weights, ratings,
choice, draft and scroll position, and the focus on the same control (or on the link once the figure is closed).
Build first. python tests/movement_browser.py [chromium firefox webkit] [--motion]"""
import os
import sys
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
evidence = root.parent / "judge" / "movement"
evidence.mkdir(parents=True, exist_ok=True)
errors = []
motion = "--motion" in sys.argv
names = [a for a in sys.argv[1:] if not a.startswith("--")] or ["chromium"]


def serve(route):
    url = urlparse(route.request.url)
    file = (dist / (url.path.lstrip("/") or "index.html")).resolve()
    if url.netloc == "localhost" and file.is_relative_to(dist) and file.is_file():
        route.fulfill(path=str(file))
    else:
        errors.append(url.path)
        route.abort()


FOCUS = "document.activeElement?.closest('[data-focus]')?.dataset.focus ?? document.activeElement?.tagName"
SCROLL = "[document.querySelector('.cv-scroll')?.scrollTop ?? 0, scrollY].map(Math.round)"


def journey(browser, name, width, keyboard):
    page = browser.new_page(viewport={"width": width, "height": 844 if width == 390 else 900}, reduced_motion="no-preference" if motion else "reduce")
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.route("**/*", serve)
    page.goto("http://localhost/")
    question = page.get_by_label("Question", exact=True)
    tag = f"{name} {width} {'keyboard' if keyboard else 'mouse'}"

    def ask(text):
        question.fill(text)
        question.press("Enter")
        page.locator(".cv-log").get_by_text(text, exact=True).first.wait_for()
        page.locator(".cv-cancel").wait_for(state="detached")

    def key(k):
        return page.locator(f'[data-focus="{k}"]')

    def press(k):
        """Reach a control the way the person would, and use it."""
        if not keyboard:
            key(k).click()
            return
        # Safari reaches buttons with Option+Tab unless its keyboard setting says otherwise.
        for back in ("Alt+Tab", "Alt+Shift+Tab") if name == "webkit" else ("Tab", "Shift+Tab"):
            for _ in range(140):
                if page.evaluate(FOCUS) == k:
                    page.keyboard.press("Enter")
                    return
                page.keyboard.press(back)
        raise AssertionError(f"{tag}: {k} cannot be reached with Tab")

    def figure(i=1):
        return page.locator(f".inst.is-figure:has([data-focus='f{i}:title'])")

    def values(i=1):
        f = figure(i)
        return (f.locator(".cmp").inner_text(), [e.input_value() for e in f.get_by_role("slider").all()], [b.get_attribute("aria-label") or b.inner_text() for b in f.locator("[aria-pressed=true]").all() if not (b.get_attribute("data-focus") or "").endswith(":pin")])

    def at():
        c = figure().get_attribute("class") if figure().count() else ""
        return next((w for w in ("inline", "beside", "expanded") if f"at-{w}" in c), "away") + (" compact" if "is-compact" in c else "") + (" pinned" if "is-pinned" in c else "")

    ask("Three places to stay: Cabin, Farmhouse, Loft. Quiet and price matter.")
    assert at() == "inline", at()
    for option, quiet, price in (("Cabin", 5, 3), ("Farmhouse", 3, 4), ("Loft", 2, 5)):
        figure().get_by_role("group", name=f"{option}, QUIET").get_by_role("button", name=f"{quiet} of 5").click()
        figure().get_by_role("group", name=f"{option}, PRICE").get_by_role("button", name=f"{price} of 5").click()
    figure().get_by_role("slider", name="Weight for QUIET").press("End")
    figure().locator(".cmp-row").filter(has_text="Cabin").locator("button[aria-pressed]").first.click()
    question.fill("half a thou")
    want = values()
    page.screenshot(path=evidence / f"{name}-{width}-inline.png")

    opened = []

    def move(control, state, focus=None, full=True):
        if not keyboard:
            key(control).hover()  # brings it into view first, so that only the move itself is measured
        before = page.evaluate(SCROLL)
        if state == "expanded":
            opened[:] = before  # behind the large view the page may be shorter; closing it must bring this back
        elif opened:
            before = list(opened)
            opened.clear()
        press(control)
        for _ in range(60):
            if at() == state and page.evaluate(FOCUS) == (focus or control):
                break
            page.wait_for_timeout(25)
        page.wait_for_timeout(500 if motion else 60)
        assert at() == state, f"{tag}: after {control} it is {at()}, not {state}"
        got = page.evaluate(FOCUS)
        # Safari does not focus a button that is clicked, and pinning moves nothing that would need the focus put back.
        native = name == "webkit" and not keyboard and control.endswith(":pin")
        assert native or got == (focus or control), f"{tag}: after {control} the focus is on {got}, not {focus or control}"
        assert question.input_value() == "half a thou", f"{tag}: {control} lost the draft"
        # Tabbing scrolls to what is focused, as it should: positions are compared for the move itself, by mouse.
        after = page.evaluate(SCROLL)
        limit = page.evaluate("[(() => { const e = document.querySelector('.cv-scroll'); return e.scrollHeight - e.clientHeight })(), document.documentElement.scrollHeight - innerHeight].map(Math.round)")
        if not keyboard and state != "expanded":
            for b, a, most in zip(before, after, limit):
                assert abs(abs(b) - abs(a)) <= 2 or abs(a) >= most - 2, f"{tag}: {control} scrolled {before} to {after} of {limit}"
        if full and figure().count():
            assert values() == want, f"{tag}: {control} changed the values"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{tag}: {control} scrolls sideways"

    if width > 1180:
        move("f1:place", "beside")
        page.screenshot(path=evidence / f"{name}-{width}-beside.png")
        move("f1:compact", "beside compact", full=False)
        move("f1:compact", "beside")
        home = "beside"
    else:
        assert key("f1:place").count() == 0, "no room beside on a phone, so it is not offered"
        home = "inline"
    move("f1:pin", f"{home} pinned")
    move("f1:pin", home)
    move("f1:expand", "expanded")
    page.screenshot(path=evidence / f"{name}-{width}-expanded.png")
    move("f1:expand", home)
    press("f1:expand")
    page.locator(".ws-focus").wait_for()
    page.wait_for_timeout(500 if motion else 60)
    page.keyboard.press("Escape")
    page.locator(".ws-focus").wait_for(state="detached")
    move("f1:close", "away", "f1:link")
    page.screenshot(path=evidence / f"{name}-{width}-dormant.png")
    back = "f1:link" if home == "beside" else "f1:title"
    move("f1:link", home, back)
    move("f1:close", "away", "f1:link")
    move("f1:remove", "away", "f1:link")
    expect(page.get_by_role("region", name="Decisions", exact=True)).to_contain_text("Cabin")
    move("f1:link", home, back)
    if width > 1180:
        move("f1:place", "inline")

    # A second answer brings a second figure; each goes back to its own answer.
    question.fill("")
    ask("And for dinner: Noma or Barr, by food.")
    own = lambda i: page.evaluate(f"document.querySelector('[data-focus=\"f{i}:title\"]')?.closest('[data-turn]')?.dataset.turn")
    assert (own(1), own(2)) == ("req-1", "req-2"), (own(1), own(2))
    if width > 1180:
        for i in (2, 1):
            key(f"f{i}:place").click()
        page.wait_for_timeout(600 if motion else 60)
        assert (own(1), own(2)) == (None, None)
        for i in (1, 2):
            key(f"f{i}:place").click()
            page.wait_for_timeout(600 if motion else 60)
        assert (own(1), own(2)) == ("req-1", "req-2"), (own(1), own(2))
    assert values() == want
    page.reload()
    figure().wait_for()
    assert values() == want and (own(1), own(2)) == ("req-1", "req-2")
    page.close()
    print(tag, "seven states and back" if width > 1180 else "inline, pinned, expanded, put away, removed and back")


with sync_playwright() as runtime:
    for name in names:
        browser = getattr(runtime, name).launch(executable_path=os.environ.get("CHROMIUM") if name == "chromium" else None)
        for size in (1440, 390):
            for keys in (False, True):
                journey(browser, name, size, keys)
        browser.close()
assert not errors, errors

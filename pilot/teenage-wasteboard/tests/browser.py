"""Offline walkthrough of the built app (run `npx vite build` first; Playwright Python + Chromium).
Five turns through the engine via suggestion caps; the numbers come from host computation. Screenshots → judge/S2/."""
from os import environ
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
shots = root / "judge" / "S2"
shots.mkdir(parents=True, exist_ok=True)
errors = []


def serve(route):
    url = urlparse(route.request.url)
    local = (dist / (url.path.lstrip("/") or "index.html")).resolve()
    if url.netloc == "localhost" and local.is_relative_to(dist) and local.is_file():
        route.fulfill(path=str(local))
    else:
        errors.append(route.request.url)
        route.abort()


with sync_playwright() as runtime:
    browser = runtime.chromium.launch(executable_path=environ.get("CHROMIUM"))
    page = browser.new_page(viewport={"width": 1440, "height": 900}, offline=True)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.route("**/*", serve)
    page.goto("http://localhost/")
    page.evaluate("localStorage.clear()")
    page.reload()
    page.set_default_timeout(5000)
    find = page.locator
    label = lambda text: page.get_by_label(text, exact=True)

    NAMES = {"comparison": "COMPARISON", "evidence": "EVIDENCE", "timeline": "TIMELINE", "decisions": "DECISION MAP", "tasks": "PROJECT"}

    def ask(cap, specimen, turn):
        find(".sug").filter(has_text=cap).click()
        expect(find(f'.po[data-specimen="{specimen}"]')).to_have_count(1)
        expect(find(".slip.token").filter(has_text=NAMES[specimen])).to_have_count(1)
        expect(find(".turn.u")).to_have_count(turn)
        page.wait_for_timeout(800)  # let the lift finish before the screenshot
        print("Turn", turn, specimen, "on the board")

    def shot(name):
        page.screenshot(path=str(shots / f"{name}.png"))

    # Turn 1 · comparison (right) with 75 / 70 / 65
    ask("options", "comparison", 1)
    rows = find(".comparison .mrow")
    expect(rows).to_have_count(3)
    for name, value in [("Harbor", 75), ("Lumen", 70), ("Kiln", 65)]:
        expect(label(f"{name} {value}")).to_be_visible()
    expect(find(".comparison")).to_have_attribute("data-face", "full")
    assert find(".side.right .comparison").count() == 1, "comparison sits on the right (from its specimen)"
    shot("turn1")
    # weight → 80, select Lumen
    label("TEACH").press("End")
    expect(label("Lumen 80")).to_be_visible()
    label("Lumen 80").click()
    expect(find(".ctx")).to_contain_text("Selected Lumen")
    # "?" sheet: host-computed why, not the reply prose
    find(".comparison .mini").click()
    expect(find(".comparison .why")).to_contain_text("WHY SHOWN")
    expect(find(".comparison .why")).to_contain_text("NOT SHOWN")
    expect(find(".comparison .why")).to_contain_text("Score Lumen 80")
    find(".comparison .mini").click()
    # sharing off: what the model saw has no board
    find(".chip").filter(has_text="Board context").click()
    expect(find(".ctx")).to_be_empty()
    find(".chip").filter(has_text="Board context off").click()

    # Turn 2 · evidence (right), comparison compact keeps the weight
    ask("against", "evidence", 2)
    expect(find(".evidence .conf")).to_contain_text("Migration took 14 weeks")
    expect(find(".comparison")).to_have_attribute("data-face", "compact")
    expect(label("Lumen 80")).to_be_visible()
    # linked highlighting by atom id: a prose entity link lights the comparison pill
    find(".turn.a .ent").filter(has_text="Lumen").first.click()
    expect(find(".comparison .pill.lit")).to_have_count(1)
    shot("turn2")
    # compact ↔ full keeps the weights
    find(".comparison .nm").click()
    expect(find(".comparison")).to_have_attribute("data-face", "full")
    expect(find(".comparison .wts .lg").filter(has_text="TEACH")).to_contain_text("×3.0")
    find(".comparison .nm").click()
    # the human entry shows what the model saw
    find(".saw summary").first.click()
    expect(find(".saw").first).to_contain_text("Board revision")

    # Turn 3 · timeline (right): 30 Aug
    ask("deadline", "timeline", 3)
    expect(find(".timeline .big").first).to_have_text("30 Aug")
    expect(find(".timeline .mg")).to_contain_text("15 DAYS EARLY")
    shot("turn3")
    # drag the pilot bar 4 weeks by its handle
    page.wait_for_timeout(300)
    bar = find(".timeline .bar2.flex").bounding_box()
    x, y = bar["x"] + bar["width"] / 2, bar["y"] + bar["height"] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + bar["width"] * 4 / 6, y, steps=12)
    page.mouse.up()
    expect(find(".timeline .big").first).to_have_text("27 Sep")
    # keyboard arrows on the same assumption
    label("Pilot shift in weeks").press("ArrowRight")
    expect(find(".timeline .big").first).not_to_have_text("27 Sep")
    label("Pilot shift in weeks").press("ArrowLeft")
    expect(find(".timeline .big").first).to_have_text("27 Sep")

    # Turn 4 · decisions (left) + proposals on the timeline
    ask("compensate", "decisions", 4)
    assert find(".side.left .decisions").count() == 1
    expect(find(".timeline .prop")).to_have_count(2)
    shot("turn4")
    accept = label("Accept Run Training in parallel with Migration")
    accept.click()
    expect(find(".timeline .big").first).to_have_text("6 Sep")
    label("Withdraw Run Training in parallel with Migration").click()
    expect(find(".timeline .big").first).to_have_text("27 Sep")
    label("Accept Run Training in parallel with Migration").click()
    expect(find(".timeline .big").first).to_have_text("6 Sep")
    # undo reverts the acceptance, redo by accepting again
    find(".chip").filter(has_text="Undo").click()
    expect(find(".timeline .big").first).to_have_text("27 Sep")
    label("Accept Run Training in parallel with Migration").click()
    expect(find(".timeline .big").first).to_have_text("6 Sep")

    # Turn 5 · tasks (left)
    ask("project plan", "tasks", 5)
    cards = find(".tasks .kcard")
    assert cards.count() >= 5, cards.count()
    shot("turn5")
    find(".tasks .btn").filter(has_text="Adopt project").click()
    sandbox = find(".tasks .kcard").filter(has_text="Request Lumen sandbox")
    sandbox.focus()
    page.keyboard.press("ArrowRight")
    expect(find(".tasks .kb").first.locator(".kc").nth(1)).to_contain_text("Request Lumen sandbox")
    label("Move Request Lumen sandbox").select_option("done")
    done = find(".tasks .kb").first.locator(".kc").nth(2)
    expect(done).to_contain_text("Request Lumen sandbox")

    # Changing my mind: Harbor is a preview; accepted dates and tasks unchanged; survives reload
    find(".comparison .nm").click()  # full face carries the deliberate preview control
    label("Preview Harbor").click()
    expect(find(".comparison .pvtag")).to_have_count(3)
    expect(find(".scbar")).to_contain_text("Harbor")
    expect(find(".timeline .big").first).to_have_text("6 Sep")
    expect(done).to_contain_text("Request Lumen sandbox")
    page.reload()
    expect(find(".scbar")).to_contain_text("Harbor")
    expect(find(".tasks .kb").first.locator(".kc").nth(2)).to_contain_text("Request Lumen sandbox")
    expect(find(".timeline .big").first).to_have_text("6 Sep")
    shot("preview")
    find(".scbar .btn").filter(has_text="Discard").click()
    expect(find(".scbar")).to_have_count(0)
    find(".comparison .nm").click()

    # Widths: no clipping; narrow uses chat/board tabs
    page.emulate_media(reduced_motion="reduce")
    for width, height in [(1920, 1080), (1440, 900), (1280, 800), (390, 844)]:
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(200)
        if width == 390:
            page.get_by_role("tab", name="Chat").click()
            expect(find(".chat")).to_be_visible()
            shot("w390-chat")
            page.get_by_role("tab").filter(has_text="Board").click()
            expect(find(".board")).to_be_visible()
        expect(find(".po[data-view]")).to_have_count(5)
        assert page.evaluate("document.documentElement.scrollWidth") <= width, width
        clipped = find(".po .face").evaluate_all("els=>els.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.closest('.po').dataset.specimen)")
        assert not clipped, (width, clipped)
        shot(f"w{width}")
        print("Width", width, "OK")
    assert not errors, errors
    print("Browser walkthrough OK · 0 page errors")
    browser.close()

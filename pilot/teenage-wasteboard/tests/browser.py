"""Run after npm run check, with Playwright Python and Chromium available."""
from os import environ
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

dist = Path(__file__).resolve().parents[1] / "dist"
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
    page.set_default_timeout(5000)
    find = page.locator

    def send(turn):
        find(".sug").click()
        expect(find(".pv")).to_be_visible()
        expect(find(".slip.token")).to_have_count(turn)
        expect(find(".po")).to_have_count(turn+1)
        print("Turn", turn, "landed")

    find(".sug").click()
    page.get_by_label("Stop", exact=True).click()
    page.wait_for_timeout(1500)
    expect(find(".po")).to_have_count(0)
    send(1)
    page.get_by_label("TEACH", exact=True).press("End")
    page.get_by_label("Lumen 80").click()
    expect(find(".ctx")).to_contain_text("Selected Lumen")
    find(".chip").click()
    expect(find(".ctx")).to_be_empty()
    find(".sug").click()
    expect(find(".fine")).to_contain_text("No request sent")
    find(".chip").click()
    send(2)
    find(".evidence .mini").click()
    expect(find(".why")).to_contain_text("LEFT OUT")
    find(".evidence .mini").click()
    find(".slip.token").first.click()
    expect(find(".matrix .mrow")).to_have_count(3)
    find(".matrix .nm").click()
    find(".evidence .conf").click()
    expect(find(".ctx")).to_contain_text("14 weeks")
    send(3)
    expect(find(".big")).to_have_text("30 Aug")
    page.wait_for_timeout(750)
    rect = find(".bar2.flex").bounding_box()
    x, y = rect["x"] + rect["width"]/2, rect["y"] + rect["height"]/2
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+rect["width"]*4/6,y,steps=12)
    page.mouse.up()
    expect(find(".big")).to_have_text("27 Sep")
    send(4)
    page.get_by_label("Accept Parallel training").click()
    expect(find(".big")).to_have_text("6 Sep")
    page.get_by_label("Undo Parallel training").click()
    expect(find(".big")).to_have_text("27 Sep")
    page.get_by_label("Accept Parallel training").click()
    send(5)
    expect(find(".kcard")).to_have_count(9)
    page.wait_for_timeout(750)
    done = find(".kc").nth(2)
    find(".kcard").filter(has_text="Request Lumen sandbox").drag_to(done)
    expect(done).to_contain_text("Request Lumen sandbox")
    menu = page.get_by_label("Move Verify the disputed claim")
    menu.press("ArrowDown")
    expect(find(".kc").nth(1)).to_contain_text("Verify the disputed claim")
    find(".matrix .pill").filter(has_text="Harbor").click()
    expect(find(".preview")).to_contain_text("Harbor")
    page.reload()
    expect(done).to_contain_text("Request Lumen sandbox")
    expect(find(".preview")).to_contain_text("Harbor")
    page.get_by_label("Snapshot 3").click()
    expect(find(".big")).to_have_text("30 Aug")
    page.get_by_text("LIVE", exact=True).click()
    expect(find(".preview")).to_be_visible()
    page.emulate_media(reduced_motion="reduce")
    for width, height in [(1920,1080),(1440,900),(1280,800),(390,844)]:
        page.set_viewport_size({"width":width,"height":height})
        expect(find(".po")).to_have_count(6)
        assert page.evaluate("document.documentElement.scrollWidth") <= width
        assert find(".po .face").evaluate_all("els=>els.every(e=>e.scrollWidth<=e.clientWidth)")
        print("Width", width, "OK")
    assert not errors, errors
    browser.close()

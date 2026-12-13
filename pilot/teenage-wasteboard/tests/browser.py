"""Offline walkthrough of the built app (run `npx vite build` first; Playwright Python + Chromium).
Five turns through the engine via suggestion caps; the numbers come from host computation. Screenshots → judge/S3/port/.
Every wait is on state (attributes, counts, focus), never on a fixed delay — except the one mid-lift frame."""
from os import environ
from pathlib import Path
from urllib.parse import urlparse

import re

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
shots = root / "judge" / "S3" / "port"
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

    SIDES = {"comparison": "right", "evidence": "right", "timeline": "right", "decisions": "left", "tasks": "left"}
    NAMES = {"comparison": "COMPARISON", "evidence": "EVIDENCE", "timeline": "TIMELINE", "decisions": "DECISION MAP", "tasks": "PROJECT"}

    def ask(cap, specimen, turn, midlift=None):
        find(".sug").filter(has_text=cap).click()
        # the measured lift: the inline specimen is the origin, the board panel travels (transform) and lands
        expect(find(".slip.lifting.departed")).to_have_count(1)
        panel = find(f'.po[data-specimen="{specimen}"]')
        expect(panel).to_have_count(1)
        moving = panel.evaluate("e => e.getAnimations().length > 0 && getComputedStyle(e).transform !== 'none'")
        assert moving, f"{specimen}: the panel travels from the inline rect"
        if midlift:
            page.wait_for_timeout(midlift)  # the only timed wait: a frame inside the 680 ms flight
            shot(f"turn{turn}-midlift")
        expect(find(".po.lift")).to_have_count(0)  # Landed came back from the Mount
        expect(find(".slip.lifting")).to_have_count(0)
        expect(find(".slip.token").filter(has_text=NAMES[specimen])).to_have_count(1)  # the return token stays in chat
        expect(find(".turn.u")).to_have_count(turn)
        expect(find(".announce")).to_contain_text(f"on the board, {SIDES[specimen]}")
        assert panel.evaluate("e => getComputedStyle(e).transform") == "none"
        print("Turn", turn, specimen, "landed")

    def focus_path():
        # Focus path: chat → suggestions → board views, with a visible ring
        find(".turn.u").last.focus()
        regions = []
        for _ in range(160):
            page.keyboard.press("Tab")
            region = page.evaluate("""() => { const a = document.activeElement
              return a.closest('.sugs') ? 'sugs' : a.closest('.composer') ? 'composer' : a.closest('.thread') ? 'chat' : a.closest('.board') ? 'board' : 'other' }""")
            regions.append(region)
            if region == "board":
                ring = page.evaluate("() => { const a = document.activeElement, s = getComputedStyle(a); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2 }")
                assert ring, "focused board element shows a ring"
                break
        seq = [r for i, r in enumerate(regions) if i == 0 or r != regions[i - 1]]
        assert seq[-1] == "board" and "sugs" in seq and seq.index("sugs") < seq.index("board"), seq
        assert seq[0] == "chat" and seq.index("chat") < seq.index("sugs"), seq
        print("Focus path", " → ".join(seq))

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
    focus_path()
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
    # compact ↔ full on the same object keeps the weights and the focus (presentation only: no store event)
    stored = lambda: page.evaluate("localStorage.getItem(Object.keys(localStorage)[0])")
    before = stored()
    toggle = find(".comparison .nm")
    toggle.focus()
    page.keyboard.press("Enter")
    expect(find(".comparison")).to_have_attribute("data-face", "full")
    expect(find(".comparison .wts .lg").filter(has_text="TEACH")).to_contain_text("×3.0")
    expect(label("TEACH")).to_have_value("3")
    expect(toggle).to_be_focused()
    page.keyboard.press("Enter")
    expect(find(".comparison")).to_have_attribute("data-face", "compact")
    expect(toggle).to_be_focused()
    expect(label("Lumen 80")).to_be_visible()
    assert stored() == before, "compact/full writes no store event"
    # the human entry shows what the model saw
    find(".saw summary").first.click()
    expect(find(".saw").first).to_contain_text("Board revision")

    # Turn 3 · timeline (right): 30 Aug
    ask("deadline", "timeline", 3, midlift=150)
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
    # keyboard arrows on the same assumption; the value text carries the date
    expect(label("Pilot shift in weeks")).to_have_attribute("aria-valuetext", re.compile(r"\+4 weeks .* go-live 27 Sep"))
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
    expect(find(".tasks .adopt")).to_have_count(0)  # wait for the adopted state, not for time
    sandbox = find('.tasks .kb.lanes:not(.pv) .kcard').filter(has_text="Request Lumen trial access")
    sandbox.focus()
    expect(sandbox).to_be_focused()
    page.keyboard.press("ArrowRight")
    expect(sandbox).to_have_attribute("data-status", "doing")
    expect(sandbox).to_be_focused()  # same element, new lane: focus stays on the moved card
    page.keyboard.press("ArrowRight")
    expect(sandbox).to_have_attribute("data-status", "done")
    expect(sandbox).to_be_focused()
    page.keyboard.press("ArrowLeft")
    expect(sandbox).to_have_attribute("data-status", "doing")
    page.keyboard.press("ArrowRight")
    expect(sandbox).to_have_attribute("data-status", "done")
    # pointer drag between lanes (DraggedTask → MovedTask)
    other = find('.tasks .kb.lanes:not(.pv) .kcard[data-status="todo"]').first
    other_id = other.get_attribute("data-task")
    src, dst = other.bounding_box(), find(".tasks .kb.lanes:not(.pv) .kh").nth(1).bounding_box()
    page.mouse.move(src["x"] + 12, src["y"] + 10)
    page.mouse.down()
    page.mouse.move(src["x"] + 30, src["y"] + 24, steps=4)
    expect(find(".tasks .kcard.dragged")).to_have_count(1)  # DraggedTask is in the model before the drop
    page.mouse.move(dst["x"] + dst["width"] / 2, dst["y"] + dst["height"] / 2, steps=8)
    page.mouse.up()
    expect(find(f'.tasks .kcard[data-task="{other_id}"]')).to_have_attribute("data-status", "doing")
    expect(find(".tasks .kcard.dragged")).to_have_count(0)
    done = sandbox

    # Changing my mind: Harbor is a preview; accepted dates and tasks unchanged; survives reload
    find(".comparison .nm").click()  # full face carries the deliberate preview control
    label("Preview Harbor").click()
    expect(find(".comparison .pvtag")).to_have_count(3)
    expect(find(".scbar")).to_contain_text("Harbor")
    expect(find(".timeline .big").first).to_have_text("6 Sep")
    expect(done).to_have_attribute("data-status", "done")
    page.reload()
    expect(find(".scbar")).to_contain_text("Harbor")
    expect(sandbox).to_have_attribute("data-status", "done")
    expect(find(".timeline .big").first).to_have_text("6 Sep")
    shot("preview")
    find(".scbar .btn").filter(has_text="Discard").click()
    expect(find(".scbar")).to_have_count(0)
    if find(".comparison").get_attribute("data-face") == "full":
        find(".comparison .nm").click()
        expect(find(".comparison")).to_have_attribute("data-face", "compact")

    # Widths: surround down to 1280 (no clipping, no overlap, no stacking); 390 uses chat/board tabs
    page.emulate_media(reduced_motion="reduce")
    for width, height in [(1920, 1080), (1440, 900), (1280, 800), (390, 844)]:
        page.set_viewport_size({"width": width, "height": height})
        expect(find(".po[data-view]")).to_have_count(5)
        if width == 390:
            page.get_by_role("tab", name="Chat").click()
            expect(find(".chat")).to_be_visible()
            expect(find(".board")).to_be_hidden()
            shot("w390-chat")
            page.get_by_role("tab").filter(has_text="Board").click()
            expect(find(".board")).to_be_visible()
            expect(find(".chat")).to_be_hidden()
        else:
            boxes = page.evaluate("""() => { const r = e => e.getBoundingClientRect()
              const chat = r(document.querySelector('.chat'))
              return [...document.querySelectorAll('.po.on')].map(p => { const b = r(p)
                return { s: p.dataset.specimen || 'memory', overlap: b.right > chat.left && b.left < chat.right, out: b.left < 0 || b.right > innerWidth, below: b.top > chat.bottom } }) }""")
            bad = [b for b in boxes if b["overlap"] or b["out"] or b["below"]]
            assert not bad, (width, bad)  # surround: chat centred, boards on its sides
        assert page.evaluate("document.documentElement.scrollWidth") <= width, width
        clipped = find(".po .face").evaluate_all("els=>els.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.closest('.po').dataset.specimen)")
        assert not clipped, (width, clipped)
        shot(f"w{width}")
        print("Width", width, "OK")

    # Reduced motion from the first frame: placement + an announcement, no travel
    rm = browser.new_page(viewport={"width": 1440, "height": 900}, offline=True, reduced_motion="reduce")
    rm.on("pageerror", lambda err: errors.append(str(err)))
    rm.route("**/*", serve)
    rm.goto("http://localhost/")
    rm.evaluate("localStorage.clear()")
    rm.reload()
    rm.locator(".sug").first.click()
    expect(rm.locator('.po[data-specimen="comparison"]')).to_have_count(1)
    expect(rm.locator(".announce")).to_have_text("Comparison placed on the board, right")
    expect(rm.locator(".slip.token")).to_have_count(1)
    assert rm.locator(".slip.lifting").count() == 0 and rm.locator(".po.lift, .po.flying").count() == 0
    assert rm.locator(".po.comparison").evaluate("e => e.getAnimations().length") == 0
    rm.close()
    print("Reduced motion: placed and announced, no travel")

    # S4 · Second domain: ?fixture=typeface boots the typeface data through the same engine, mock and views
    s4 = root / "judge" / "S4"
    s4.mkdir(parents=True, exist_ok=True)
    tf = browser.new_page(viewport={"width": 1440, "height": 900}, offline=True, reduced_motion="reduce")
    tf.on("pageerror", lambda err: errors.append(str(err)))
    tf.route("**/*", serve)
    tf.goto("http://localhost/?fixture=typeface")
    tf.evaluate("localStorage.clear()")
    tf.reload()
    tf.set_default_timeout(5000)
    tf.locator(".sug").filter(has_text="options").click()
    expect(tf.locator('.po[data-specimen="comparison"]')).to_have_count(1)
    expect(tf.get_by_label("Ledger Mono 80", exact=True)).to_be_visible()
    expect(tf.get_by_label("Quarry Sans 75", exact=True)).to_be_visible()
    tf.get_by_label("Ledger Mono 80", exact=True).click()
    expect(tf.locator(".ctx")).to_contain_text("Selected Ledger Mono")
    tf.locator(".sug").filter(has_text="against").click()
    expect(tf.locator('.po[data-specimen="evidence"]')).to_have_count(1)
    expect(tf.locator(".evidence")).to_contain_text("Web licence capped at 1M views")
    expect(tf.locator(".turn.u")).to_have_count(2)
    body = tf.locator("body").inner_text()
    assert not re.search(r"harbor|lumen|kiln|moodle|semester|migration|sandbox", body, re.I), "typeface board leaks learning-platform words"
    tf.screenshot(path=str(s4 / "typeface-turn2.png"))
    tf.close()
    print("Second domain (typeface): 2 turns, Ledger Mono 80, evidence placed")
    assert not errors, errors
    print("Browser walkthrough OK · 0 page errors")
    browser.close()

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
# N2 · before/after evidence for the judge: `N2_PHASE=before` while the old UI is built, default `after`.
n2 = root / "judge" / "N2" / environ.get("N2_PHASE", "after")
n2.mkdir(parents=True, exist_ok=True)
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

    def n2shot(name, full=False):
        page.screenshot(path=str(n2 / f"{name}.png"), full_page=full)

    # N2 · B1: header text never overlaps other header text, never overflows its box (an ellipsis is allowed only
    # when the element names the full text in its label), and no face text sits left of its panel face.
    HEADERS = ".po .poh, .po .gro, .po .pvlabel, .po .kb.lanes > .kh, .po .mhead, .po .adopt, .scbar, .shdr, .turn.note .nh, .slip .sh, .dock .foot"

    def header_check(where):
        bad = page.evaluate("""(sel) => {
          const out = [], range = document.createRange()
          const texts = el => { const res = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n
            while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; range.selectNodeContents(n)
              for (const b of range.getClientRects()) if (b.width > 0 && b.height > 0) res.push({ n, b }) }
            return res }
          // glyph boxes include the font's ascent beyond a tight line-height, so stacked lines may touch: count a real overlap
          const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.25 * Math.min(a.height, b.height)
          const blockOf = n => { let e = n.parentElement; while (e && getComputedStyle(e).display === 'inline') e = e.parentElement; return e }
          const sameLine = (a, b) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5 * Math.min(a.height, b.height)
          for (const c of document.querySelectorAll(sel)) {
            if (!c.getClientRects().length) continue
            const t = texts(c)
            for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
              const [a, b] = [t[i], t[j]]
              if (a.n.parentElement === b.n.parentElement) continue
              if (hit(a.b, b.b)) out.push(`overlap: "${a.n.textContent.trim()}" x "${b.n.textContent.trim()}"`)
              // run together: separate boxes on one line with (almost) no gap, e.g. "GO-LIVE · LUMENPREVIEW · HARBOR"
              else if (blockOf(a.n) !== blockOf(b.n) && sameLine(a.b, b.b) && Math.max(a.b.left, b.b.left) - Math.min(a.b.right, b.b.right) < 3)
                out.push(`run together: "${a.n.textContent.trim()}" + "${b.n.textContent.trim()}"`)
            }
            for (const e of [c, ...c.querySelectorAll('*')]) {
              if (!e.clientWidth || !e.textContent.trim() || e.scrollWidth <= e.clientWidth + 1) continue
              const named = (e.getAttribute('aria-label') || e.title || '').toLowerCase()
              if (getComputedStyle(e).textOverflow === 'ellipsis' && named.includes(e.textContent.trim().toLowerCase())) continue
              out.push(`clipped: "${e.textContent.trim()}" ${e.scrollWidth}>${e.clientWidth}`)
            }
          }
          for (const f of document.querySelectorAll('.po .face')) {
            if (!f.getClientRects().length) continue
            const left = f.getBoundingClientRect().left
            for (const { n, b } of texts(f)) if (b.left < left - 1) out.push(`left of face: "${n.textContent.trim()}"`)
          }
          return out }""", HEADERS)
        assert not bad, (where, bad)

    # Turn 1 · comparison (right) with 75 / 70 / 65
    ask("options", "comparison", 1)
    rows = find(".comparison .mrow")
    expect(rows).to_have_count(3)
    for name, value in [("Harbor", 75), ("Lumen", 70), ("Kiln", 65)]:
        expect(page.get_by_role("button", name=f"{name} {value}", exact=True)).to_be_visible()
    expect(find(".comparison")).to_have_attribute("data-face", "full")
    assert find(".side.right .comparison").count() == 1, "comparison sits on the right (from its specimen)"
    shot("turn1")
    focus_path()
    # weight → 80, select Lumen
    expect(find(".comparison .mhead").first).to_contain_text("PLATFORM")  # host-owned noun from the fixture, not the model
    label("TEACH").press("End")
    expect(page.get_by_role("button", name="Lumen 80", exact=True)).to_be_visible()
    lumen = page.get_by_role("button", name="Lumen 80", exact=True)
    expect(lumen.locator(".score-delta")).to_have_text("+10")
    expect(lumen).to_have_accessible_description("Lumen 80 · Rang 1 · +10 Punkte gegenüber Gleichgewichtung")
    lumen.click()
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
    expect(page.get_by_role("button", name="Lumen 80", exact=True)).to_be_visible()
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
    expect(page.get_by_role("button", name="Lumen 80", exact=True)).to_be_visible()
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
    # N2 · B3: the decision map is a node graph; proposals are dashed until accepted
    graph = find(".decisions .dm svg")
    expect(graph.locator(".node")).to_have_count(7)
    expect(graph.locator(".dn.prop")).to_have_count(2)
    expect(graph.locator(".dn.prop.on")).to_have_count(0)
    expect(graph.locator(".de.dashed")).to_have_count(2)
    header_check("turn 4")
    shot("turn4")
    n2shot("decision-map-1440")
    accept = label("Accept Run Training in parallel with Migration")
    accept.click()
    expect(find(".timeline .big").first).to_have_text("6 Sep")
    expect(graph.locator(".dn.prop.on")).to_have_count(1)
    expect(graph.locator(".node").filter(has_text="Go-live 6 Sep")).to_have_count(1)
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
    label("Preview Harbor beside Lumen").click()
    expect(find(".comparison .pvtag")).to_have_count(3)
    expect(find(".scbar")).to_contain_text("Harbor")
    expect(find(".timeline .big").first).to_have_text("6 Sep")
    expect(done).to_have_attribute("data-status", "done")
    page.reload()
    expect(find(".scbar")).to_contain_text("Harbor")
    expect(sandbox).to_have_attribute("data-status", "done")
    expect(find(".timeline .big").first).to_have_text("6 Sep")
    shot("preview")
    header_check("preview 1440")
    n2shot("preview-1440")
    find(".timeline").screenshot(path=str(n2 / "preview-timeline-1440.png"))
    page.set_viewport_size({"width": 390, "height": 844})
    page.get_by_role("tab").filter(has_text="Board").click()
    find(".timeline .gro").scroll_into_view_if_needed()
    header_check("preview 390")
    n2shot("preview-390")
    find(".timeline").screenshot(path=str(n2 / "preview-timeline-390.png"))
    page.get_by_role("tab", name="Chat").click()
    page.set_viewport_size({"width": 1440, "height": 900})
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
        n2shot(f"board-{width}", full=width == 390)
        header_check(f"board {width}")
        print("Width", width, "OK")

    # ── N2 · B2 live-call states: the mock with an injected fault; the stored 5-view board restores under each ──
    def board():
        return page.evaluate("""() => { const env = JSON.parse(localStorage.getItem(Object.keys(localStorage)[0]))
          const s = JSON.parse(env.state); return JSON.stringify([s.atoms, s.accepted, s.scenarios, s.views]) }""")

    def live(fault):
        page.set_viewport_size({"width": 1440, "height": 900})
        page.goto(f"http://localhost/?fault={fault}")
        expect(find(".po[data-view]")).to_have_count(5)
        expect(find(".foot .prov")).to_have_text(f"mock · fault {fault}")
        return board(), find(".board").inner_html()

    def stored_state():
        return page.evaluate("""() => JSON.parse(JSON.parse(localStorage.getItem(Object.keys(localStorage)[0])).state)""")

    def unchanged(before, what):
        assert board() == before[0], f"{what}: stored board changed"
        assert find(".board").inner_html() == before[1], f"{what}: board DOM changed"

    def ask_text(q):
        label("Question").fill(q)
        label("Question").press("Enter")

    def both(name):
        header_check(f"{name} 1440")
        n2shot(f"{name}-1440")
        page.set_viewport_size({"width": 390, "height": 844})
        header_check(f"{name} 390")
        n2shot(f"{name}-390")
        page.set_viewport_size({"width": 1440, "height": 900})

    # provider error: plain words, Retry, board untouched; Retry resends and fails the same way
    before = live("error")
    ask_text("What changed since yesterday?")
    failed = find(".turn.note.failed")
    expect(failed).to_have_count(1)
    expect(failed).to_contain_text("Nothing reached the board")
    expect(failed.get_by_role("button", name="Retry")).to_be_visible()
    unchanged(before, "provider error")
    both("error")
    failed.get_by_role("button", name="Retry").click()
    expect(failed).to_have_count(2)
    expect(find(".turn.u").last).to_contain_text("What changed since yesterday?")
    expect(find(".turn.note.failed").first.get_by_role("button", name="Retry")).to_have_count(0)  # only the latest offers it
    unchanged(before, "retry")
    print("Provider error: retry offered, board unchanged")

    # rejected reply: refused at unknown-id, reads as "not applied", the raw reply and the check under the disclosure
    before = live("reject")
    pre = stored_state()
    tokens = find(".slip.token").count()
    ask_text("What are our options?")
    refused = find(".turn.note.refused")
    expect(refused).to_have_count(1)
    expect(refused).to_contain_text("The model's reply was not applied.")
    expect(refused).to_contain_text("CHECK · UNKNOWN ITEM")
    expect(refused).to_contain_text("not on the board")
    expect(refused.locator("p.nd")).to_have_text("Board unchanged")  # collapsed: no technical detail
    expect(label("Question")).to_be_focused()  # sent with Enter, refused: focus did not fall to <body>, it is back in the field
    # storage holds the rejected turn: exactly one appended event, the matching reply-rejected audit line
    reply_id = page.evaluate("() => JSON.parse(localStorage.getItem(Object.keys(localStorage)[0])).chat.at(-1).id")
    page.wait_for_function("""([n, id]) => { const s = JSON.parse(JSON.parse(localStorage.getItem(Object.keys(localStorage)[0])).state)
      return s.events.length === n + 1 && s.events.at(-1).type === 'reply-rejected' && s.events.at(-1).fromMessage === id }""", arg=[len(pre["events"]), reply_id])
    post = stored_state()
    assert post["events"][:-1] == pre["events"], "only the audit event is appended"
    assert post["events"][-1]["type"] == "reply-rejected" and post["events"][-1]["fromMessage"] == reply_id
    for field in ("atoms", "accepted", "scenarios", "views", "sharing", "focus"):
        assert post[field] == pre[field], f"rejected reply changed {field}"
    log = lambda ids: {k: v for k, v in ids.items() if k != "lg"}
    assert log(post["nextId"]) == log(pre["nextId"]), "rejected reply minted a non-log id"
    assert post["inFlight"] is None
    unchanged(before, "rejected reply")
    assert find(".slip.token").count() == tokens, "a refused reply places nothing"
    refused.locator("details.saw summary").click()
    expect(refused.locator(".rawtext")).to_contain_text("zz-999")
    expect(refused.locator("details.saw")).to_contain_text("REFUSED AT · UNKNOWN-ID")
    expect(refused.locator("details.saw")).to_contain_text("QUESTION · What are our options?")
    expect(refused.locator(".sawbody")).to_contain_text("Detail: ")
    # open at 390: the plain outcome stays in view at the top; the JSON scrolls inside its own capped frame
    page.set_viewport_size({"width": 390, "height": 844})
    inview = refused.locator("p").first.evaluate("""p => { const a = p.getBoundingClientRect(), v = p.closest('.scroll').getBoundingClientRect()
      return a.top >= v.top - 1 && a.bottom <= v.bottom + 1 }""")
    assert inview, "refusal outcome stays visible with the disclosure open at 390"
    raw = refused.locator(".rawtext").evaluate("e => [e.scrollHeight, e.clientHeight, getComputedStyle(e).overflowY]")
    assert raw[1] <= 160 and raw[2] == "auto", raw
    page.set_viewport_size({"width": 1440, "height": 900})
    both("rejected")
    print("Rejected reply: not applied, check named, raw reply shown, board unchanged")

    # stale refusal (the reply echoes a board version the host never captured): plain copy + one-click "Ask again"
    before = live("stale")
    pre = stored_state()
    n0 = find(".turn.note.refused").count()
    ask_text("What are our options?")
    expect(find(".turn.note.refused")).to_have_count(n0 + 1)
    stale = find(".turn.note.refused").last
    expect(stale).to_contain_text("CHECK · BOARD VERSION")
    expect(stale).to_contain_text("did not match the board version")
    expect(stale.get_by_role("button", name="Ask again")).to_be_visible()
    stale.get_by_role("button", name="Ask again").click()
    expect(find(".turn.note.refused")).to_have_count(n0 + 2)  # asked again; the fault answers stale again
    expect(find(".turn.note.refused").nth(n0).get_by_role("button", name="Ask again")).to_have_count(0)  # only the newest offers it
    expect(find(".turn.note.refused").last.get_by_role("button", name="Ask again")).to_be_visible()
    post = stored_state()
    for field in ("atoms", "accepted", "scenarios", "views"):
        assert post[field] == pre[field], f"stale refusal changed {field}"
    unchanged(before, "stale refusal")
    print("Stale refusal: board version named, Ask again re-asks, board unchanged")

    # budget exhausted: calm, distinct, no Retry
    before = live("budget")
    ask_text("What changed since yesterday?")
    spent = find(".turn.note.budget")
    expect(spent).to_have_count(1)
    expect(spent).to_contain_text("BUDGET SPENT")
    expect(spent.get_by_role("button", name="Retry")).to_have_count(0)
    unchanged(before, "budget")
    both("budget")
    print("Budget spent: no retry, board unchanged")

    # keyboard path: Enter sends, focus lands on Cancel (the field is disabled), Enter cancels, focus returns to the field
    before = live("hang")
    label("Question").fill("What changed since yesterday?")
    label("Question").press("Enter")
    cancel = page.get_by_role("button", name="Cancel question")
    expect(cancel).to_be_focused()
    ring = cancel.evaluate("e => { const s = getComputedStyle(e); return e.matches(':focus-visible') ? s.outlineStyle !== 'none' : true }")
    assert ring, "Cancel shows a focus ring"
    expect(find(".lcd")).to_have_attribute("aria-label", "Thinking")
    page.keyboard.press("Enter")
    expect(find(".slip.wait")).to_have_count(0)
    expect(label("Question")).to_be_focused()
    expect(find(".lcd")).to_have_attribute("aria-label", "Ready")
    unchanged(before, "keyboard cancel")
    print("Keyboard: Enter → focus on Cancel → Enter cancels → focus back in the field")

    # waiting: the thinking slit with Cancel; past 5 s it shows the elapsed time; Cancel works while it hangs
    before = live("hang")
    ask_text("What changed since yesterday?")
    wait = find(".slip.wait")
    expect(wait).to_contain_text("THINKING")
    expect(label("Question")).to_be_disabled()
    expect(wait.locator(".el")).to_have_count(0)
    both("waiting")
    expect(wait.locator(".el")).to_be_visible(timeout=9000)
    assert int(wait.locator(".el").inner_text().split()[0]) > 5
    both("slow")
    wait.get_by_role("button", name="Cancel question").click()
    expect(wait).to_have_count(0)
    expect(find(".sysline").last).to_have_text("Cancelled · nothing reached the board")
    unchanged(before, "cancel")
    print("Waiting: cancel works while it hangs; elapsed shown past 5 s")

    # slow reply (7 s): elapsed shows, then the reply applies normally
    live("slow")
    answers = find(".turn.a").count()
    ask_text("What are our options?")
    expect(page.get_by_role("button", name="Cancel question")).to_be_focused()
    elsewhere = find(".comparison .nm")  # the user moves focus to the board while waiting
    elsewhere.focus()
    expect(find(".slip.wait .el")).to_be_visible(timeout=9000)
    expect(find(".slip.wait")).to_have_count(0, timeout=5000)
    expect(find(".turn.a")).to_have_count(answers + 1)
    expect(elsewhere).to_be_focused()  # the reply landed; focus the user moved stays on the board control
    print("Slow reply: elapsed shown, then applied; focus moved to the board stays there")

    # Reload a conversation that ends in a reply: no question ended in THIS session, so focus is not pulled anywhere
    page.reload()
    expect(find(".turn.a").first).to_be_visible()
    page.wait_for_timeout(300)  # give a (wrong) mount-time focus a chance to happen
    assert page.evaluate("document.activeElement === document.body"), "reload must not move focus into the composer"
    print("Reload: restored conversation leaves focus alone")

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
    expect(tf.get_by_role("button", name="Ledger Mono 80", exact=True)).to_be_visible()
    expect(tf.locator(".comparison .mhead").first).to_contain_text("FAMILY")
    expect(tf.get_by_role("button", name="Quarry Sans 75", exact=True)).to_be_visible()
    tf.get_by_role("button", name="Ledger Mono 80", exact=True).click()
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
